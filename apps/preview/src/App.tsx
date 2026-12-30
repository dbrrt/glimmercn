import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  applyJsonPatch,
  computeChartDigest,
  computeDashboardDigest,
  estimateTokenCount,
  specToTsx,
  validateChartSpec,
  type ChartSpec,
  type DashboardSpec
} from "@glimmercn/digest";
import { PREVIEW_FIXTURES, getPreviewFixture } from "@glimmercn/digest/fixtures";
import { Chart, DashboardGrid, StreamingChart } from "@glimmercn/react";
import { callMcpTool, renderBrailleChart } from "@glimmercn/cli";

type ThemePreset = "light" | "dark" | "high-contrast" | "cvd-safe";
type VisionMode = "normal" | "deuteranopia" | "protanopia" | "tritanopia" | "monochrome";
type StressMode = "normal" | "empty" | "single" | "null-gaps" | "high-density-2k";
type InspectorTab = "xray" | "code" | "mcp" | "a11y";
type ActiveMode =
  | { readonly type: "fixture"; readonly id: string }
  | { readonly type: "dashboard" }
  | { readonly type: "streaming" };

const VIEWPORT_PRESETS: readonly { readonly label: string; readonly w: number; readonly h: number }[] = [
  { label: "Mobile 360×240", w: 360, h: 240 },
  { label: "Card 480×300", w: 480, h: 300 },
  { label: "Dashboard 760×380", w: 760, h: 380 },
  { label: "Ultrawide 1060×430", w: 1060, h: 430 }
];

const VISION_FILTERS: Record<VisionMode, string> = {
  normal: "none",
  deuteranopia: "url(#glimmer-cvd-deuteranopia)",
  protanopia: "url(#glimmer-cvd-protanopia)",
  tritanopia: "url(#glimmer-cvd-tritanopia)",
  monochrome: "grayscale(100%)"
};

function applyStressToSpec(
  base: ChartSpec<Record<string, unknown>>,
  stress: StressMode
): ChartSpec<Record<string, unknown>> {
  if (stress === "normal") return base;
  if (stress === "empty") {
    return {
      ...base,
      data: [],
      ...(base.hierarchyRoot ? { hierarchyRoot: { name: "Empty", children: [] } } : {})
    };
  }
  if (stress === "single") {
    return {
      ...base,
      data: base.data.slice(0, 1)
    };
  }
  if (stress === "null-gaps") {
    const mutated = base.data.map((row, idx) => {
      if (idx % 3 !== 1) return row;
      const clone: Record<string, unknown> = { ...row };
      for (const s of base.series) {
        if (typeof s.key === "string") {
          clone[s.key] = null;
        }
      }
      return clone;
    });
    return { ...base, data: mutated };
  }

  // high-density-2k: 2,000 synthetic points exercising LTTB downsampling & 60fps crosshair
  const xField = base.x?.field ?? "step";
  const seriesKeys = base.series
    .map((s) => (typeof s.key === "string" ? s.key : null))
    .filter((k): k is string => k !== null);
  const denseRows: Record<string, unknown>[] = [];
  for (let i = 0; i < 2000; i++) {
    const row: Record<string, unknown> = { [xField]: `T+${i}` };
    seriesKeys.forEach((k, sIdx) => {
      const wave = Math.sin(i / 42 + sIdx * 1.1) * 45 + Math.cos(i / 13) * 14;
      row[k] = Number((120 + sIdx * 35 + wave + (i * 0.04)).toFixed(2));
    });
    denseRows.push(row);
  }
  return {
    ...base,
    kind: "cartesian",
    title: `${base.title ?? "High-Density"} (2,000 pts · LTTB)`,
    data: denseRows,
    series: base.series.map((s) => ({
      ...s,
      mark: s.mark === "bar" ? "line" : s.mark,
      showDots: false,
      downsample: "lttb"
    }))
  };
}

function buildExecutiveDashboardSpec(): DashboardSpec {
  const fLine = getPreviewFixture("line-multi-series")!.spec;
  const fBar = getPreviewFixture("bar-grouped-regional")!.spec;
  const fDonut = getPreviewFixture("donut-traffic-share")!.spec;
  const fWaterfall = getPreviewFixture("waterfall-cashflow")!.spec;

  return {
    id: "exec-telemetry-dashboard",
    title: "Executive Revenue & Cashflow Telemetry",
    columns: 12,
    panels: [
      { panelId: "rev-cost", span: 6, chart: { ...fLine, height: 270 } },
      { panelId: "regional-arr", span: 6, chart: { ...fBar, height: 270 } },
      { panelId: "traffic-share", span: 6, chart: { ...fDonut, height: 270 } },
      { panelId: "cashflow-bridge", span: 6, chart: { ...fWaterfall, height: 270 } }
    ]
  };
}

export function App(): React.ReactElement {
  const [search, setSearch] = useState("");
  const searchRef = useRef<HTMLInputElement | null>(null);

  const [activeMode, setActiveMode] = useState<ActiveMode>({
    type: "fixture",
    id: PREVIEW_FIXTURES[0]!.id
  });
  const [width, setWidth] = useState(760);
  const [height, setHeight] = useState(380);
  const [theme, setTheme] = useState<ThemePreset>("dark");
  const [vision, setVision] = useState<VisionMode>("normal");
  const [stress, setStress] = useState<StressMode>("normal");
  const [tab, setTab] = useState<InspectorTab>("xray");

  // Editable JSON state synchronized with selected fixture
  const currentFixture =
    activeMode.type === "fixture"
      ? (getPreviewFixture(activeMode.id) ?? PREVIEW_FIXTURES[0]!)
      : PREVIEW_FIXTURES[0]!;

  const [customSpecJson, setCustomSpecJson] = useState<string>(() =>
    JSON.stringify(currentFixture.spec, null, 2)
  );
  const [jsonParseError, setJsonParseError] = useState<string | null>(null);

  useEffect(() => {
    if (activeMode.type === "fixture") {
      const f = getPreviewFixture(activeMode.id);
      if (f) {
        setCustomSpecJson(JSON.stringify(f.spec, null, 2));
        setJsonParseError(null);
      }
    }
  }, [activeMode]);

  // Cmd+K / Ctrl+K focus shortcut for sidebar catalog search
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Streaming demo state
  const streamingFullJson = useMemo(
    () => JSON.stringify(getPreviewFixture("area-stacked-cloud")!.spec, null, 2),
    []
  );
  const [streamCursor, setStreamCursor] = useState<number>(Math.floor(streamingFullJson.length * 0.55));
  const [isStreaming, setIsStreaming] = useState<boolean>(false);

  useEffect(() => {
    if (!isStreaming || activeMode.type !== "streaming") return;
    const timer = window.setInterval(() => {
      setStreamCursor((prev) => {
        if (prev >= streamingFullJson.length) {
          setIsStreaming(false);
          return streamingFullJson.length;
        }
        return Math.min(streamingFullJson.length, prev + 28);
      });
    }, 55);
    return () => window.clearInterval(timer);
  }, [isStreaming, activeMode, streamingFullJson]);

  // Parse edited JSON spec (falling back to fixture spec if temporarily mid-edit)
  const parsedBaseSpec = useMemo<ChartSpec<Record<string, unknown>>>(() => {
    try {
      const obj = JSON.parse(customSpecJson) as ChartSpec<Record<string, unknown>>;
      return obj;
    } catch {
      return currentFixture.spec;
    }
  }, [customSpecJson, currentFixture]);

  const effectiveSpec = useMemo(
    () => applyStressToSpec({ ...parsedBaseSpec, theme }, stress),
    [parsedBaseSpec, theme, stress]
  );

  const digest = useMemo(() => computeChartDigest(effectiveSpec), [effectiveSpec]);
  const validation = useMemo(() => validateChartSpec(effectiveSpec), [effectiveSpec]);
  const braillePlot = useMemo(
    () => renderBrailleChart(effectiveSpec, { cols: 54, rows: 12 }),
    [effectiveSpec]
  );
  const generatedTsx = useMemo(() => specToTsx(effectiveSpec), [effectiveSpec]);
  const digestJson = useMemo(() => JSON.stringify(digest, null, 2), [digest]);
  const digestTokens = useMemo(() => estimateTokenCount(digestJson), [digestJson]);

  const dashboardSpec = useMemo(() => buildExecutiveDashboardSpec(), []);
  const dashboardDigest = useMemo(() => computeDashboardDigest(dashboardSpec), [dashboardSpec]);

  // MCP Sandbox state
  const [mcpToolName, setMcpToolName] = useState<string>("glimmer_validate_spec");
  const [mcpOutput, setMcpOutput] = useState<string>("");

  const runMcpSandbox = async (tool: string) => {
    setMcpToolName(tool);
    let args: Record<string, unknown> = {};
    if (tool === "glimmer_validate_spec") {
      args = { spec: effectiveSpec };
    } else if (tool === "glimmer_preview_chart") {
      args = { spec: effectiveSpec, width, height, theme };
    } else if (tool === "glimmer_recommend_chart") {
      args = {
        data: effectiveSpec.data.slice(0, 24),
        intent: "compare key metrics clearly"
      };
    }
    const res = await callMcpTool(tool, args);
    setMcpOutput(JSON.stringify(res, null, 2));
  };

  useEffect(() => {
    if (tab === "mcp") {
      void runMcpSandbox(mcpToolName);
    }
  }, [tab, effectiveSpec]);

  const handleJsonChange = (nextText: string) => {
    setCustomSpecJson(nextText);
    try {
      JSON.parse(nextText);
      setJsonParseError(null);
    } catch (err) {
      setJsonParseError(err instanceof Error ? err.message : "Invalid JSON");
    }
  };

  const handleApplyAutoFix = () => {
    const patchOps = digest.diagnostics.flatMap((d) => d.patch ?? []);
    if (patchOps.length > 0) {
      const patched = applyJsonPatch(parsedBaseSpec, patchOps);
      setCustomSpecJson(JSON.stringify(patched, null, 2));
      setJsonParseError(null);
      return;
    }
    if (validation.repairedSpec) {
      setCustomSpecJson(JSON.stringify(validation.repairedSpec, null, 2));
      setJsonParseError(null);
    }
  };

  const filteredFixtures = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return PREVIEW_FIXTURES;
    return PREVIEW_FIXTURES.filter(
      (f) =>
        f.title.toLowerCase().includes(q) ||
        f.id.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q) ||
        f.wave.toLowerCase().includes(q)
    );
  }, [search]);

  const categories = useMemo(
    () => [...new Set(filteredFixtures.map((f) => f.category))],
    [filteredFixtures]
  );

  return (
    <div className="wb-shell">
      {/* Hidden SVG Color-Vision Deficiency Matrices */}
      <svg width={0} height={0} style={{ position: "absolute" }} aria-hidden="true">
        <defs>
          <filter id="glimmer-cvd-deuteranopia">
            <feColorMatrix
              type="matrix"
              values="0.625 0.375 0 0 0  0.7 0.3 0 0 0  0 0.3 0.7 0 0  0 0 0 1 0"
            />
          </filter>
          <filter id="glimmer-cvd-protanopia">
            <feColorMatrix
              type="matrix"
              values="0.567 0.433 0 0 0  0.558 0.442 0 0 0  0 0.242 0.758 0 0  0 0 0 1 0"
            />
          </filter>
          <filter id="glimmer-cvd-tritanopia">
            <feColorMatrix
              type="matrix"
              values="0.95 0.05 0 0 0  0 0.433 0.567 0 0  0 0.475 0.525 0 0  0 0 0 1 0"
            />
          </filter>
        </defs>
      </svg>

      {/* Left Wave & Chart Catalog Sidebar */}
      <aside className="wb-sidebar">
        <div className="wb-brand">
          <div className="wb-brand-title">
            <span>glimmercn workbench</span>
            <span className="wb-badge">90-Wave Spec</span>
          </div>
          <input
            ref={searchRef}
            type="search"
            className="wb-search"
            placeholder="Filter charts & waves (⌘K)…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>

        <nav className="wb-nav" aria-label="Chart preview catalog">
          <div className="wb-cat-header">Co-Pilot &amp; Multi-Chart Modes</div>
          <button
            type="button"
            className={`wb-nav-btn ${activeMode.type === "dashboard" ? "active" : ""}`}
            onClick={() => setActiveMode({ type: "dashboard" })}
          >
            <div className="wb-nav-btn-top">
              <span>Executive DashboardGrid</span>
              <span className="wb-nav-wave">Wave 72</span>
            </div>
            <div className="wb-nav-sub">4-panel coordinated grid + DashboardDigest</div>
          </button>

          <button
            type="button"
            className={`wb-nav-btn ${activeMode.type === "streaming" ? "active" : ""}`}
            onClick={() => {
              setActiveMode({ type: "streaming" });
              setStreamCursor(160);
              setIsStreaming(true);
            }}
          >
            <div className="wb-nav-btn-top">
              <span>Live AI StreamingChart</span>
              <span className="wb-nav-wave">Wave 74</span>
            </div>
            <div className="wb-nav-sub">Partial-JSON token stream progressive render</div>
          </button>

          {categories.map((cat) => (
            <React.Fragment key={cat}>
              <div className="wb-cat-header">{cat}</div>
              {filteredFixtures
                .filter((f) => f.category === cat)
                .map((f) => {
                  const isActive = activeMode.type === "fixture" && activeMode.id === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      className={`wb-nav-btn ${isActive ? "active" : ""}`}
                      onClick={() => setActiveMode({ type: "fixture", id: f.id })}
                    >
                      <div className="wb-nav-btn-top">
                        <span>{f.title}</span>
                        <span className="wb-nav-wave">{f.wave}</span>
                      </div>
                      <div className="wb-nav-sub">{f.id}</div>
                    </button>
                  );
                })}
            </React.Fragment>
          ))}
        </nav>
      </aside>

      {/* Main Viewport Stage & Dual Human/AI Inspector */}
      <main className="wb-main">
        <header className="wb-toolbar">
          <div className="wb-control-group">
            <span className="wb-control-label">Viewport</span>
            {VIEWPORT_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                className={`wb-pill-btn ${width === p.w && height === p.h ? "active" : ""}`}
                onClick={() => {
                  setWidth(p.w);
                  setHeight(p.h);
                }}
              >
                {p.label}
              </button>
            ))}
            <input
              type="range"
              min={280}
              max={1140}
              value={width}
              aria-label="Chart width"
              onChange={(e) => setWidth(Number(e.target.value))}
            />
            <span style={{ fontVariantNumeric: "tabular-nums" }}>
              {width}×{height}
            </span>
          </div>

          <div className="wb-control-group">
            <span className="wb-control-label">Theme</span>
            {(["light", "dark", "high-contrast", "cvd-safe"] as const).map((t) => (
              <button
                key={t}
                type="button"
                className={`wb-pill-btn ${theme === t ? "active" : ""}`}
                onClick={() => setTheme(t)}
              >
                {t}
              </button>
            ))}
          </div>

          <div className="wb-control-group">
            <span className="wb-control-label">Vision</span>
            <select
              className="wb-select"
              aria-label="CVD vision simulator"
              value={vision}
              onChange={(e) => setVision(e.target.value as VisionMode)}
            >
              <option value="normal">Normal Trichromacy</option>
              <option value="deuteranopia">Deuteranopia (Red-Green)</option>
              <option value="protanopia">Protanopia (Red-Weak)</option>
              <option value="tritanopia">Tritanopia (Blue-Yellow)</option>
              <option value="monochrome">Achromatopsia (Monochrome)</option>
            </select>
          </div>

          {activeMode.type === "fixture" ? (
            <div className="wb-control-group">
              <span className="wb-control-label">Stress</span>
              <select
                className="wb-select"
                aria-label="Dataset stress simulator"
                value={stress}
                onChange={(e) => setStress(e.target.value as StressMode)}
              >
                <option value="normal">Normal Dataset</option>
                <option value="empty">Empty (0 rows)</option>
                <option value="single">Single Datum (1 row)</option>
                <option value="null-gaps">Null Gaps (missing values)</option>
                <option value="high-density-2k">High-Density (2,000 pts LTTB)</option>
              </select>
            </div>
          ) : null}
        </header>

        {/* Interactive Chart Stage */}
        <section className="wb-stage-wrap">
          {activeMode.type === "dashboard" ? (
            <div
              style={{
                width: "100%",
                maxWidth: 1120,
                filter: VISION_FILTERS[vision]
              }}
            >
              <DashboardGrid spec={dashboardSpec} theme={theme} />
            </div>
          ) : activeMode.type === "streaming" ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
              <div className="wb-control-group">
                <button
                  type="button"
                  className="wb-action-btn"
                  onClick={() => {
                    if (streamCursor >= streamingFullJson.length) setStreamCursor(120);
                    setIsStreaming((s) => !s);
                  }}
                >
                  {isStreaming ? "Pause Token Stream" : "Replay LLM Stream"}
                </button>
                <input
                  type="range"
                  min={40}
                  max={streamingFullJson.length}
                  value={streamCursor}
                  onChange={(e) => {
                    setIsStreaming(false);
                    setStreamCursor(Number(e.target.value));
                  }}
                  style={{ width: 260 }}
                />
                <span style={{ fontSize: 12, fontVariantNumeric: "tabular-nums" }}>
                  {streamCursor} / {streamingFullJson.length} chars streamed
                </span>
              </div>
              <div className="wb-stage-card" style={{ filter: VISION_FILTERS[vision] }}>
                <StreamingChart
                  partialJson={streamingFullJson.slice(0, streamCursor)}
                  width={width}
                  height={height}
                  theme={theme}
                />
              </div>
            </div>
          ) : (
            <div className="wb-stage-card" style={{ filter: VISION_FILTERS[vision] }}>
              <Chart spec={effectiveSpec} width={width} height={height} theme={theme} />
            </div>
          )}
        </section>

        {/* Dual Human / AI-Agent Inspector Drawer */}
        <section className="wb-inspector">
          <div className="wb-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "xray"}
              className={`wb-tab ${tab === "xray" ? "active" : ""}`}
              onClick={() => setTab("xray")}
            >
              AI-Agent X-Ray &amp; Braille Mirror
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "code"}
              className={`wb-tab ${tab === "code" ? "active" : ""}`}
              onClick={() => setTab("code")}
            >
              Spec JSON ↔ TSX Source
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "mcp"}
              className={`wb-tab ${tab === "mcp" ? "active" : ""}`}
              onClick={() => setTab("mcp")}
            >
              Live MCP Tool Sandbox
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "a11y"}
              className={`wb-tab ${tab === "a11y" ? "active" : ""}`}
              onClick={() => setTab("a11y")}
            >
              Accessibility &amp; DOM Selectors
            </button>
          </div>

          <div className="wb-tab-body">
            {tab === "xray" ? (
              <>
                {digest.diagnostics.length > 0 && activeMode.type === "fixture" ? (
                  <div className="wb-fix-banner">
                    <div>
                      <strong>Self-Healing Diagnostic ({digest.diagnostics[0]!.code}):</strong>{" "}
                      {digest.diagnostics[0]!.message} — <em>{digest.diagnostics[0]!.suggestion}</em>
                    </div>
                    <button type="button" className="wb-action-btn" onClick={handleApplyAutoFix}>
                      Apply RFC 6902 Auto-Fix Patch
                    </button>
                  </div>
                ) : null}

                <div className="wb-grid-2">
                  <div className="wb-card">
                    <div className="wb-card-title">
                      <span>2×4 Unicode Braille CLI Terminal Mirror</span>
                      <span>@glimmercn/cli</span>
                    </div>
                    <pre className="wb-pre">{braillePlot}</pre>
                  </div>

                  <div className="wb-card">
                    <div className="wb-card-title">
                      <span>Semantic ChartDigest Telemetry</span>
                      <span>
                        status={digest.status} · ≈{digestTokens} tokens (&lt;1.5KB budget)
                      </span>
                    </div>
                    <p style={{ margin: "0 0 10px", fontSize: 12.5, color: "#cbd5e1" }}>
                      {activeMode.type === "dashboard"
                        ? `Coordinated DashboardDigest across ${dashboardDigest.panels.length} panels.`
                        : digest.caption}
                    </p>
                    {digest.series.length > 0 ? (
                      <table className="wb-table" style={{ marginBottom: 10 }}>
                        <thead>
                          <tr>
                            <th>Series</th>
                            <th>Mark</th>
                            <th>Min</th>
                            <th>Median</th>
                            <th>Max</th>
                            <th>Trend</th>
                          </tr>
                        </thead>
                        <tbody>
                          {digest.series.map((s) => (
                            <tr key={s.id}>
                              <td>{s.label}</td>
                              <td>{s.mark}</td>
                              <td>{s.min?.y ?? "—"}</td>
                              <td>{s.median ?? "—"}</td>
                              <td>{s.max?.y ?? "—"}</td>
                              <td>{s.trend}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : null}
                    <pre className="wb-pre" style={{ maxHeight: 190, overflowY: "auto" }}>
                      {activeMode.type === "dashboard"
                        ? JSON.stringify(dashboardDigest, null, 2)
                        : digestJson}
                    </pre>
                  </div>
                </div>
              </>
            ) : null}

            {tab === "code" ? (
              <div className="wb-grid-2">
                <div className="wb-card">
                  <div className="wb-card-title">
                    <span>Live Editable ChartSpec JSON</span>
                    {jsonParseError ? (
                      <span style={{ color: "#fb7185" }}>{jsonParseError}</span>
                    ) : (
                      <button
                        type="button"
                        className="wb-pill-btn"
                        onClick={() =>
                          handleJsonChange(JSON.stringify(currentFixture.spec, null, 2))
                        }
                      >
                        Reset Fixture
                      </button>
                    )}
                  </div>
                  <textarea
                    className="wb-editor"
                    aria-label="Editable ChartSpec JSON"
                    value={customSpecJson}
                    onChange={(e) => handleJsonChange(e.target.value)}
                  />
                </div>

                <div className="wb-card">
                  <div className="wb-card-title">
                    <span>1:1 Idiomatic TSX Output (specToTsx)</span>
                    <button
                      type="button"
                      className="wb-pill-btn"
                      onClick={() => {
                        void navigator.clipboard?.writeText(generatedTsx);
                      }}
                    >
                      Copy TSX
                    </button>
                  </div>
                  <pre className="wb-pre" style={{ minHeight: 270 }}>
                    {generatedTsx}
                  </pre>
                </div>
              </div>
            ) : null}

            {tab === "mcp" ? (
              <div className="wb-card">
                <div className="wb-card-title">
                  <span>Model Context Protocol (glimmer mcp) Live Runner</span>
                  <div className="wb-control-group">
                    {(
                      [
                        "glimmer_validate_spec",
                        "glimmer_preview_chart",
                        "glimmer_recommend_chart"
                      ] as const
                    ).map((tool) => (
                      <button
                        key={tool}
                        type="button"
                        className={`wb-pill-btn ${mcpToolName === tool ? "active" : ""}`}
                        onClick={() => void runMcpSandbox(tool)}
                      >
                        {tool}
                      </button>
                    ))}
                  </div>
                </div>
                <pre className="wb-pre" style={{ maxHeight: 320, overflowY: "auto" }}>
                  {mcpOutput}
                </pre>
              </div>
            ) : null}

            {tab === "a11y" ? (
              <div className="wb-grid-2">
                <div className="wb-card">
                  <div className="wb-card-title">
                    <span>WCAG 2.2 AA Keyboard &amp; Screen-Reader Guide</span>
                  </div>
                  <table className="wb-table">
                    <thead>
                      <tr>
                        <th>Key</th>
                        <th>Chart Behavior</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>Tab</td>
                        <td>Focus chart root (`role=&quot;graphics-document&quot;`)</td>
                      </tr>
                      <tr>
                        <td>ArrowLeft / ArrowRight</td>
                        <td>Step across X data points &amp; announce via `aria-live=&quot;polite&quot;`</td>
                      </tr>
                      <tr>
                        <td>ArrowUp / ArrowDown</td>
                        <td>Cycle focused series in multi-series charts</td>
                      </tr>
                      <tr>
                        <td>Home / End</td>
                        <td>Jump to first or final datum</td>
                      </tr>
                      <tr>
                        <td>Enter / Space / Escape</td>
                        <td>Pin or dismiss active tooltip &amp; magnetic crosshair</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="wb-card">
                  <div className="wb-card-title">
                    <span>Deterministic Agent DOM Selectors</span>
                  </div>
                  <pre className="wb-pre">
                    {[
                      `[data-glimmer-chart="${digest.chartId}"]`,
                      `[data-glimmer-kind="${digest.kind}"]`,
                      `[data-glimmer-status="${digest.status}"]`,
                      `[data-glimmer-role="plot-area"]`,
                      ...digest.series.map((s) => `[data-glimmer-series="${s.id}"]`),
                      `script[data-glimmer-digest="${digest.chartId}"]`
                    ].join("\n")}
                  </pre>
                </div>
              </div>
            ) : null}
          </div>
        </section>
      </main>
    </div>
  );
}
