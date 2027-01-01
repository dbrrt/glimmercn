import React, { useEffect, useMemo, useState } from "react";
import {
  accessibleForeground,
  arcPath,
  computeHexbinLayout,
  computeRegressionCurve,
  computeStreamgraphStacks,
  formatValue,
  hierarchy,
  interpolateOklch,
  isFiniteNumber,
  scaleLinear,
  treeLayout,
  type GraphLinkInput,
  type GraphNodeInput,
  type RegressionModelType
} from "@glimmercn/primitives";
import {
  computeChartDigest,
  humanizeKey,
  type ChartSpec,
  type DigestOptions,
  type HierarchyDatum
} from "@glimmercn/digest";
import {
  ChartRoot,
  resolveThemeTokens,
  solveAutoMargins,
  type ChartThemeProp
} from "../context/ChartContext.js";
import { RenderTooltipOverlay } from "../interaction/Overlays.js";

function numAt(r: Record<string, unknown> | undefined, field: string, fallback = 0): number {
  if (!r) return fallback;
  const v = r[field];
  if (isFiniteNumber(v)) return v;
  const parsed = Number(v);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export interface EChartsCommonProps {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: ChartThemeProp;
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}

/* ============================================================================
 * 1. BumpChart — ECharts `bump-chart: Bump Chart (Ranking)`
 * ========================================================================== */
export interface BumpChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly xField?: string;
  readonly seriesFields?: readonly string[];
}

export function BumpChart<TDatum = Record<string, unknown>>(
  props: BumpChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? "period";

  const seriesKeys = useMemo<readonly string[]>(() => {
    if (props.seriesFields && props.seriesFields.length > 0) return props.seriesFields;
    if (props._specOverride && props._specOverride.series.length > 0) {
      return props._specOverride.series.map((s, i) => (typeof s.key === "string" ? s.key : `s${i}`));
    }
    const sample = rows[0] ?? {};
    return Object.keys(sample).filter((k) => k !== xField && isFiniteNumber(sample[k]));
  }, [props.seriesFields, props._specOverride, rows, xField]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "bump",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: xField },
        series: seriesKeys.map((k) => ({ id: k, mark: "bump", key: k, label: humanizeKey(k) }))
      },
    [props._specOverride, props.id, props.title, rows, xField, seriesKeys]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 20, right: 108, bottom: 32, left: 44 } }),
    [width, height]
  );

  const maxRank = useMemo(() => {
    let m = Math.max(1, seriesKeys.length);
    for (const r of rows) {
      for (const k of seriesKeys) {
        const v = numAt(r, k, 1);
        if (v > m) m = v;
      }
    }
    return m;
  }, [rows, seriesKeys]);

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const xAt = (i: number) => (rows.length <= 1 ? pw / 2 : (i / (rows.length - 1)) * pw);
  const yAt = (rank: number) =>
    maxRank <= 1 ? ph / 2 : ((Math.max(1, Math.min(maxRank, rank)) - 1) / (maxRank - 1)) * ph;

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="bump"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={Math.max(1, seriesKeys.length)}
      onContainerMeasure={setSize}
      resolveKeyboardItems={(dIdx) => {
        const row = rows[dIdx];
        if (!row) return null;
        const xLbl = String(row[xField] ?? dIdx + 1);
        return {
          xLabel: xLbl,
          px: viewport.plotBox.x + xAt(dIdx),
          py: viewport.plotBox.y + ph / 2,
          items: seriesKeys.map((k, sIdx) => ({
            seriesId: k,
            label: humanizeKey(k),
            color: themeTokens.palette[sIdx % themeTokens.palette.length] ?? "#2563eb",
            value: numAt(row, k, 1),
            formattedValue: `#${numAt(row, k, 1)}`
          }))
        };
      }}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Rank horizontal guides */}
          {Array.from({ length: maxRank }, (_, idx) => {
            const rank = idx + 1;
            const py = yAt(rank);
            return (
              <g key={`rank-grid-${rank}`}>
                <line x1={0} y1={py} x2={pw} y2={py} stroke={themeTokens.gridColor} strokeDasharray="3 3" />
                <text x={-10} y={py + 4} textAnchor="end" fontSize={11} fill={themeTokens.mutedForeground}>
                  #{rank}
                </text>
              </g>
            );
          })}
          {/* X period labels */}
          {rows.map((r, i) => (
            <text
              key={`bump-x-${i}`}
              x={xAt(i)}
              y={ph + 22}
              textAnchor="middle"
              fontSize={11}
              fill={themeTokens.mutedForeground}
            >
              {String(r[xField] ?? i + 1)}
            </text>
          ))}
          {/* Smooth S-curve trajectories + rank nodes */}
          {seriesKeys.map((key, sIdx) => {
            const color = themeTokens.palette[sIdx % themeTokens.palette.length] ?? "#2563eb";
            const pts = rows.map((r, i) => ({
              x: xAt(i),
              y: yAt(numAt(r, key, sIdx + 1)),
              rank: numAt(r, key, sIdx + 1),
              period: String(r[xField] ?? i + 1)
            }));
            const pathCmds = pts
              .map((pt, i) => {
                if (i === 0) return `M${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
                const prev = pts[i - 1]!;
                const midX = (prev.x + pt.x) / 2;
                return `C${midX.toFixed(1)},${prev.y.toFixed(1)} ${midX.toFixed(1)},${pt.y.toFixed(1)} ${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
              })
              .join(" ");
            const lastPt = pts[pts.length - 1];
            const fg = accessibleForeground(color);

            return (
              <g key={`bump-series-${key}`}>
                <path d={pathCmds} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" />
                {pts.map((pt, i) => (
                  <g
                    key={`bump-node-${key}-${i}`}
                    data-glimmer-role="datum"
                    onPointerMove={() =>
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: i,
                        focusedSeriesIndex: sIdx,
                        activeXLabel: pt.period,
                        pointerX: viewport.plotBox.x + pt.x,
                        pointerY: viewport.plotBox.y + pt.y,
                        items: [
                          {
                            seriesId: key,
                            label: humanizeKey(key),
                            color,
                            value: pt.rank,
                            formattedValue: `Rank #${pt.rank}`
                          }
                        ]
                      })
                    }
                  >
                    <circle cx={pt.x} cy={pt.y} r={10} fill={color} stroke={themeTokens.background} strokeWidth={2} />
                    <text x={pt.x} y={pt.y + 3.5} textAnchor="middle" fontSize={9.5} fontWeight={700} fill={fg}>
                      {pt.rank}
                    </text>
                  </g>
                ))}
                {lastPt && (
                  <text
                    x={lastPt.x + 16}
                    y={lastPt.y + 4}
                    fontSize={11.5}
                    fontWeight={600}
                    fill={color}
                  >
                    {humanizeKey(key)}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 2. PolarLineChart — ECharts `line-polar` / `line-polar2` (Two Value-Axes in Polar)
 * ========================================================================== */
export interface PolarLineChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly angleField?: string;
  readonly radiusField?: string;
  readonly angleUnit?: "deg" | "rad";
  readonly closed?: boolean;
  readonly showArea?: boolean;
}

export function PolarLineChart<TDatum = Record<string, unknown>>(
  props: PolarLineChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 520, height: props.height ?? 380 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const angleField = props.angleField ?? props._specOverride?.x?.field ?? "angle";
  const radiusField =
    props.radiusField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "radius");
  const angleUnit = props.angleUnit ?? "deg";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "polarLine",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: angleField },
        series: [{ id: radiusField, mark: "polarLine", key: radiusField, label: humanizeKey(radiusField) }]
      },
    [props._specOverride, props.id, props.title, rows, angleField, radiusField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 20, right: 20, bottom: 20, left: 20 } }),
    [width, height]
  );

  const cx = viewport.plotBox.width / 2;
  const cy = viewport.plotBox.height / 2;
  const maxR = Math.max(24, Math.min(cx, cy) - 24);
  const maxVal = useMemo(() => {
    let m = 0;
    for (const r of rows) {
      const v = Math.abs(numAt(r, radiusField, 0));
      if (v > m) m = v;
    }
    return m || 1;
  }, [rows, radiusField]);

  const points = useMemo(
    () =>
      rows.map((r, i) => {
        const rawAngle = numAt(r, angleField, (i / Math.max(1, rows.length)) * 360);
        const rad = (angleUnit === "rad" ? rawAngle : (rawAngle * Math.PI) / 180) - Math.PI / 2;
        const val = numAt(r, radiusField, 0);
        const dist = (Math.abs(val) / maxVal) * maxR;
        return {
          px: cx + dist * Math.cos(rad),
          py: cy + dist * Math.sin(rad),
          angle: rawAngle,
          val
        };
      }),
    [rows, angleField, radiusField, angleUnit, maxVal, maxR, cx, cy]
  );

  const pathD = useMemo(() => {
    if (points.length === 0) return "";
    const cmds = points.map((p, i) => `${i === 0 ? "M" : "L"}${p.px.toFixed(2)},${p.py.toFixed(2)}`);
    if (props.closed) cmds.push("Z");
    return cmds.join(" ");
  }, [points, props.closed]);

  const primaryColor = themeTokens.palette[0] ?? "#2563eb";

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="polarLine"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {[0.25, 0.5, 0.75, 1].map((t) => (
            <circle
              key={`pr-${t}`}
              cx={cx}
              cy={cy}
              r={maxR * t}
              fill="none"
              stroke={themeTokens.gridColor}
              strokeDasharray="3 3"
            />
          ))}
          {Array.from({ length: 12 }, (_, idx) => {
            const deg = idx * 30;
            const rad = ((deg - 90) * Math.PI) / 180;
            const x2 = cx + maxR * Math.cos(rad);
            const y2 = cy + maxR * Math.sin(rad);
            const lx = cx + (maxR + 14) * Math.cos(rad);
            const ly = cy + (maxR + 14) * Math.sin(rad);
            return (
              <g key={`ps-${deg}`}>
                <line x1={cx} y1={cy} x2={x2} y2={y2} stroke={themeTokens.gridColor} strokeOpacity={0.7} />
                <text x={lx} y={ly + 3.5} textAnchor="middle" fontSize={10} fill={themeTokens.mutedForeground}>
                  {deg}°
                </text>
              </g>
            );
          })}
          {pathD && props.showArea && (
            <path d={`${pathD} Z`} fill={primaryColor} fillOpacity={0.18} />
          )}
          {pathD && (
            <path d={pathD} fill="none" stroke={primaryColor} strokeWidth={2.2} />
          )}
          {points.length <= 72 &&
            points.map((p, idx) => (
              <circle
                key={`pd-${idx}`}
                data-glimmer-role="datum"
                cx={p.px}
                cy={p.py}
                r={3}
                fill={primaryColor}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: `${p.angle.toFixed(0)}°`,
                    pointerX: viewport.plotBox.x + p.px,
                    pointerY: viewport.plotBox.y + p.py,
                    items: [
                      {
                        seriesId: radiusField,
                        label: humanizeKey(radiusField),
                        color: primaryColor,
                        value: p.val,
                        formattedValue: formatValue(p.val, "number")
                      }
                    ]
                  })
                }
              />
            ))}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 3. BarRaceChart — ECharts `bar-race` / `bar-race-country`
 * ========================================================================== */
export interface BarRaceChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly frameField?: string;
  readonly categoryField?: string;
  readonly valueField?: string;
  readonly maxBars?: number;
  readonly autoPlay?: boolean;
  readonly intervalMs?: number;
}

export function BarRaceChart<TDatum = Record<string, unknown>>(
  props: BarRaceChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 360 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const frameField = props.frameField ?? props._specOverride?.frameField ?? "year";
  const catField =
    props.categoryField ?? props._specOverride?.series[0]?.categoryKey ?? props._specOverride?.x?.field ?? "name";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");
  const maxBars = Math.max(2, props.maxBars ?? 8);

  const frames = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const r of rows) {
      const f = r[frameField] !== undefined ? String(r[frameField]) : "Current";
      if (!seen.has(f)) {
        seen.add(f);
        list.push(f);
      }
    }
    return list.length > 0 ? list : ["Current"];
  }, [rows, frameField]);

  const [frameIdx, setFrameIdx] = useState(() => Math.max(0, frames.length - 1));
  const [playing, setPlaying] = useState(Boolean(props.autoPlay));

  useEffect(() => {
    if (!playing || frames.length <= 1) return;
    const timer = setInterval(() => {
      setFrameIdx((prev) => (prev + 1) % frames.length);
    }, Math.max(250, props.intervalMs ?? 900));
    return () => clearInterval(timer);
  }, [playing, frames.length, props.intervalMs]);

  const clampedFrameIdx = Math.min(frameIdx, Math.max(0, frames.length - 1));
  const activeFrame = frames[clampedFrameIdx] ?? "Current";

  const allCategories = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) set.add(String(r[catField] ?? ""));
    return [...set];
  }, [rows, catField]);

  const activeBars = useMemo(() => {
    const filtered = rows.filter((r) =>
      r[frameField] !== undefined ? String(r[frameField]) === activeFrame : true
    );
    return [...filtered]
      .sort((a, b) => numAt(b, valField, 0) - numAt(a, valField, 0))
      .slice(0, maxBars);
  }, [rows, frameField, activeFrame, valField, maxBars]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "barRace",
        ...(props.title ? { title: props.title } : {}),
        frameField,
        activeFrame,
        data: rows,
        x: { field: catField },
        series: [{ id: valField, mark: "barRace", key: valField, categoryKey: catField }]
      },
    [props._specOverride, props.id, props.title, frameField, activeFrame, rows, catField, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 14, right: 72, bottom: 20, left: 108 } }),
    [width, height]
  );

  const maxVal = useMemo(() => {
    let m = 0;
    for (const r of activeBars) {
      const v = numAt(r, valField, 0);
      if (v > m) m = v;
    }
    return m || 1;
  }, [activeBars, valField]);

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const rowH = ph / Math.max(1, activeBars.length);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="barRace"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={activeBars.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      footerSlot={
        frames.length > 1 ? (
          <div style={{ display: "flex", alignItems: "center", gap: 8, paddingTop: 4, fontSize: 12 }}>
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              style={{
                border: `1px solid ${themeTokens.axisColor}`,
                background: themeTokens.background,
                color: themeTokens.foreground,
                borderRadius: 4,
                padding: "2px 8px",
                cursor: "pointer",
                fontSize: 11
              }}
            >
              {playing ? "Pause" : "Play"}
            </button>
            <input
              type="range"
              aria-label="Race timeline frame"
              min={0}
              max={frames.length - 1}
              value={clampedFrameIdx}
              onChange={(e) => {
                setPlaying(false);
                setFrameIdx(Number(e.target.value));
              }}
              style={{ flex: 1 }}
            />
            <span style={{ color: themeTokens.mutedForeground, fontVariantNumeric: "tabular-nums" }}>
              {activeFrame}
            </span>
          </div>
        ) : undefined
      }
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Watermark active period */}
          <text
            x={pw - 4}
            y={ph - 10}
            textAnchor="end"
            fontSize={Math.min(54, Math.max(24, ph * 0.22))}
            fontWeight={800}
            fill={themeTokens.mutedForeground}
            fillOpacity={0.22}
          >
            {activeFrame}
          </text>
          {activeBars.map((r, idx) => {
            const cat = String(r[catField] ?? `Item ${idx + 1}`);
            const val = numAt(r, valField, 0);
            const barW = Math.max(3, (val / maxVal) * pw);
            const colorIdx = Math.max(0, allCategories.indexOf(cat));
            const color = themeTokens.palette[colorIdx % themeTokens.palette.length] ?? "#2563eb";
            const y0 = idx * rowH + 3;
            const bh = Math.max(8, rowH - 7);

            return (
              <g
                key={`race-${cat}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: `${cat} (${activeFrame})`,
                    pointerX: viewport.plotBox.x + barW,
                    pointerY: viewport.plotBox.y + y0 + bh / 2,
                    items: [
                      {
                        seriesId: valField,
                        label: cat,
                        color,
                        value: val,
                        formattedValue: formatValue(val, "compact")
                      }
                    ]
                  })
                }
              >
                <text
                  x={-8}
                  y={y0 + bh / 2 + 4}
                  textAnchor="end"
                  fontSize={11.5}
                  fontWeight={600}
                  fill={themeTokens.foreground}
                >
                  {cat}
                </text>
                <rect x={0} y={y0} width={barW} height={bh} rx={4} fill={color} />
                <text
                  x={barW + 6}
                  y={y0 + bh / 2 + 4}
                  fontSize={11}
                  fontWeight={600}
                  fill={themeTokens.mutedForeground}
                >
                  {formatValue(val, "compact")}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 4. HalfDonutChart — ECharts `pie-half-donut: Half Doughnut Chart`
 * ========================================================================== */
export interface HalfDonutChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly categoryField?: string;
  readonly valueField?: string;
  readonly centerLabel?: string;
  readonly centerValue?: string;
}

export function HalfDonutChart<TDatum = Record<string, unknown>>(
  props: HalfDonutChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 560, height: props.height ?? 300 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "name";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "halfDonut",
        ...(props.title ? { title: props.title } : {}),
        ...(props.centerLabel ? { centerLabel: props.centerLabel } : {}),
        ...(props.centerValue ? { centerValue: props.centerValue } : {}),
        data: rows,
        x: { field: catField },
        series: [{ id: valField, mark: "halfDonut", key: valField, categoryKey: catField }]
      },
    [props._specOverride, props.id, props.title, props.centerLabel, props.centerValue, rows, catField, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 20, right: 24, bottom: 24, left: 24 } }),
    [width, height]
  );

  const total = useMemo(
    () => rows.reduce((acc, r) => acc + Math.max(0, numAt(r, valField, 0)), 0) || 1,
    [rows, valField]
  );
  const cx = viewport.plotBox.width / 2;
  const cy = viewport.plotBox.height * 0.86;
  const outerR = Math.max(36, Math.min(cx - 28, viewport.plotBox.height * 0.78));
  const innerR = outerR * 0.56;

  let cursor = -Math.PI / 2;
  const slices = rows.map((r, idx) => {
    const val = Math.max(0, numAt(r, valField, 0));
    const span = (val / total) * Math.PI;
    const startAngle = cursor;
    const endAngle = cursor + span;
    cursor = endAngle;
    const mid = (startAngle + endAngle) / 2;
    return {
      idx,
      label: String(r[catField] ?? `Slice ${idx + 1}`),
      val,
      startAngle,
      endAngle,
      mid,
      color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
    };
  });

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="halfDonut"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {slices.map((s) => {
            const d = arcPath({
              innerRadius: innerR,
              outerRadius: outerR,
              startAngle: s.startAngle,
              endAngle: s.endAngle,
              padAngle: 0.015
            });
            const lx = cx + (outerR + 16) * Math.cos(s.mid - Math.PI / 2);
            const ly = cy + (outerR + 16) * Math.sin(s.mid - Math.PI / 2);
            return (
              <g
                key={`hd-${s.idx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: s.idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: s.label,
                    pointerX: viewport.plotBox.x + lx,
                    pointerY: viewport.plotBox.y + ly,
                    items: [
                      {
                        seriesId: valField,
                        label: s.label,
                        color: s.color,
                        value: s.val,
                        formattedValue: `${formatValue(s.val, "compact")} (${((s.val / total) * 100).toFixed(1)}%)`
                      }
                    ]
                  })
                }
              >
                <path transform={`translate(${cx},${cy})`} d={d} fill={s.color} />
                <text
                  x={lx}
                  y={ly}
                  textAnchor={lx < cx - 6 ? "end" : lx > cx + 6 ? "start" : "middle"}
                  fontSize={10.5}
                  fill={themeTokens.mutedForeground}
                >
                  {s.label}
                </text>
              </g>
            );
          })}
          <text x={cx} y={cy - 22} textAnchor="middle" fontSize={20} fontWeight={700} fill={themeTokens.foreground}>
            {props.centerValue ?? spec.centerValue ?? formatValue(total, "compact")}
          </text>
          <text x={cx} y={cy - 4} textAnchor="middle" fontSize={11} fill={themeTokens.mutedForeground}>
            {props.centerLabel ?? spec.centerLabel ?? "Total"}
          </text>
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 5. NestedPieChart — ECharts `pie-nest: Nested Pies`
 * ========================================================================== */
export interface NestedPieChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly innerData?: readonly Record<string, unknown>[];
  readonly groupField?: string;
  readonly categoryField?: string;
  readonly valueField?: string;
}

export function NestedPieChart<TDatum = Record<string, unknown>>(
  props: NestedPieChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 560, height: props.height ?? 360 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const groupField = props.groupField ?? "group";
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "name";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");

  const innerGroups = useMemo(() => {
    if (props.innerData && props.innerData.length > 0) {
      return props.innerData.map((r, idx) => ({
        label: String(r[catField] ?? r[groupField] ?? `Group ${idx + 1}`),
        value: Math.max(0, numAt(r, valField, 0))
      }));
    }
    const map = new Map<string, number>();
    rows.forEach((r, idx) => {
      const g = String(r[groupField] ?? (idx < rows.length / 2 ? "Primary" : "Secondary"));
      map.set(g, (map.get(g) ?? 0) + Math.max(0, numAt(r, valField, 0)));
    });
    return [...map.entries()].map(([label, value]) => ({ label, value }));
  }, [props.innerData, rows, groupField, catField, valField]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "nestedPie",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: catField },
        series: [{ id: valField, mark: "nestedPie", key: valField, categoryKey: catField }]
      },
    [props._specOverride, props.id, props.title, rows, catField, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 20, right: 24, bottom: 20, left: 24 } }),
    [width, height]
  );

  const cx = viewport.plotBox.width / 2;
  const cy = viewport.plotBox.height / 2;
  const outerR = Math.max(48, Math.min(cx, cy) - 26);
  const midR = outerR * 0.62;
  const innerR = outerR * 0.52;

  const innerTotal = innerGroups.reduce((a, g) => a + g.value, 0) || 1;
  const outerTotal = rows.reduce((a, r) => a + Math.max(0, numAt(r, valField, 0)), 0) || 1;

  let innerCursor = 0;
  const innerArcs = innerGroups.map((g, idx) => {
    const span = (g.value / innerTotal) * Math.PI * 2;
    const startAngle = innerCursor;
    const endAngle = innerCursor + span;
    innerCursor = endAngle;
    return {
      ...g,
      idx,
      startAngle,
      endAngle,
      mid: (startAngle + endAngle) / 2,
      color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
    };
  });

  let outerCursor = 0;
  const outerArcs = rows.map((r, idx) => {
    const val = Math.max(0, numAt(r, valField, 0));
    const span = (val / outerTotal) * Math.PI * 2;
    const startAngle = outerCursor;
    const endAngle = outerCursor + span;
    outerCursor = endAngle;
    return {
      idx,
      label: String(r[catField] ?? `Item ${idx + 1}`),
      val,
      startAngle,
      endAngle,
      mid: (startAngle + endAngle) / 2,
      color: themeTokens.palette[(idx + innerGroups.length) % themeTokens.palette.length] ?? "#10b981"
    };
  });

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="nestedPie"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={2}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Inner group pie */}
          {innerArcs.map((a) => {
            const d = arcPath({
              innerRadius: 0,
              outerRadius: innerR,
              startAngle: a.startAngle,
              endAngle: a.endAngle,
              padAngle: 0.012
            });
            const lx = cx + innerR * 0.56 * Math.cos(a.mid - Math.PI / 2);
            const ly = cy + innerR * 0.56 * Math.sin(a.mid - Math.PI / 2);
            const fg = accessibleForeground(a.color);
            return (
              <g key={`np-in-${a.idx}`}>
                <path transform={`translate(${cx},${cy})`} d={d} fill={a.color} />
                {a.endAngle - a.startAngle > 0.35 && (
                  <text x={lx} y={ly + 3} textAnchor="middle" fontSize={10} fontWeight={700} fill={fg}>
                    {a.label}
                  </text>
                )}
              </g>
            );
          })}
          {/* Outer subcategory ring */}
          {outerArcs.map((a) => {
            const d = arcPath({
              innerRadius: midR,
              outerRadius: outerR,
              startAngle: a.startAngle,
              endAngle: a.endAngle,
              padAngle: 0.012
            });
            const lx = cx + (outerR + 14) * Math.cos(a.mid - Math.PI / 2);
            const ly = cy + (outerR + 14) * Math.sin(a.mid - Math.PI / 2);
            return (
              <g
                key={`np-out-${a.idx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: a.idx,
                    focusedSeriesIndex: 1,
                    activeXLabel: a.label,
                    pointerX: viewport.plotBox.x + lx,
                    pointerY: viewport.plotBox.y + ly,
                    items: [
                      {
                        seriesId: valField,
                        label: a.label,
                        color: a.color,
                        value: a.val,
                        formattedValue: formatValue(a.val, "compact")
                      }
                    ]
                  })
                }
              >
                <path transform={`translate(${cx},${cy})`} d={d} fill={a.color} />
                {a.endAngle - a.startAngle > 0.22 && (
                  <text
                    x={lx}
                    y={ly + 3}
                    textAnchor={lx < cx ? "end" : "start"}
                    fontSize={10}
                    fill={themeTokens.mutedForeground}
                  >
                    {a.label}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 6. EffectScatterChart — ECharts `scatter-effect: Effect Scatter Chart`
 * ========================================================================== */
export interface EffectScatterChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly xField?: string;
  readonly yField?: string;
  readonly sizeField?: string;
  readonly effectField?: string;
  readonly labelField?: string;
}

export function EffectScatterChart<TDatum = Record<string, unknown>>(
  props: EffectScatterChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? "x";
  const yField =
    props.yField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "y");
  const sizeField = props.sizeField ?? props._specOverride?.series[0]?.sizeKey;
  const effectField = props.effectField ?? "effect";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "effectScatter",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: xField },
        series: [
          {
            id: yField,
            mark: "effectScatter",
            key: yField,
            ...(sizeField ? { sizeKey: sizeField } : {})
          }
        ]
      },
    [props._specOverride, props.id, props.title, rows, xField, yField, sizeField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 20, right: 24, bottom: 32, left: 48 } }),
    [width, height]
  );

  const xs = rows.map((r, i) => numAt(r, xField, i));
  const ys = rows.map((r) => numAt(r, yField, 0));
  const minX = Math.min(...xs, 0);
  const maxX = Math.max(...xs, 1);
  const minY = Math.min(...ys, 0);
  const maxY = Math.max(...ys, 1);

  const xScale = scaleLinear({ domain: [minX, maxX === minX ? minX + 1 : maxX], range: [0, viewport.plotBox.width], nice: true });
  const yScale = scaleLinear({ domain: [minY, maxY === minY ? minY + 1 : maxY], range: [viewport.plotBox.height, 0], nice: true });

  // Top 30% Y values get ripple rings by default unless `effectField` boolean is explicit
  const sortedY = [...ys].sort((a, b) => a - b);
  const autoCutoff = sortedY[Math.floor(sortedY.length * 0.7)] ?? 0;
  const primaryColor = themeTokens.palette[0] ?? "#2563eb";
  const accentColor = themeTokens.palette[2] ?? "#ef4444";

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="effectScatter"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {yScale.ticks(5).map((t) => (
            <g key={`esy-${t}`}>
              <line x1={0} y1={yScale(t)} x2={viewport.plotBox.width} y2={yScale(t)} stroke={themeTokens.gridColor} strokeDasharray="3 3" />
              <text x={-8} y={yScale(t) + 4} textAnchor="end" fontSize={10.5} fill={themeTokens.mutedForeground}>
                {formatValue(t, "compact")}
              </text>
            </g>
          ))}
          {xScale.ticks(6).map((t) => (
            <text key={`esx-${t}`} x={xScale(t)} y={viewport.plotBox.height + 20} textAnchor="middle" fontSize={10.5} fill={themeTokens.mutedForeground}>
              {formatValue(t, "compact")}
            </text>
          ))}
          {rows.map((r, idx) => {
            const xv = xs[idx] ?? 0;
            const yv = ys[idx] ?? 0;
            const px = xScale(xv);
            const py = yScale(yv);
            const hasEffect =
              r[effectField] !== undefined ? Boolean(r[effectField]) : yv >= autoCutoff;
            const baseR = sizeField ? Math.max(4, Math.min(16, Math.sqrt(Math.abs(numAt(r, sizeField, 25))))) : 5.5;
            const color = hasEffect ? accentColor : primaryColor;
            const lbl = props.labelField && r[props.labelField] ? String(r[props.labelField]) : `${xv}, ${yv}`;

            return (
              <g
                key={`ef-pt-${idx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: lbl,
                    pointerX: viewport.plotBox.x + px,
                    pointerY: viewport.plotBox.y + py,
                    items: [
                      {
                        seriesId: yField,
                        label: hasEffect ? `${humanizeKey(yField)} (Effect)` : humanizeKey(yField),
                        color,
                        value: yv,
                        formattedValue: formatValue(yv, "number")
                      }
                    ]
                  })
                }
              >
                {hasEffect && (
                  <>
                    <circle cx={px} cy={py} r={baseR * 2.5} fill={color} fillOpacity={0.14} stroke={color} strokeOpacity={0.35} />
                    <circle cx={px} cy={py} r={baseR * 1.7} fill={color} fillOpacity={0.22} stroke={color} strokeOpacity={0.55} />
                  </>
                )}
                <circle cx={px} cy={py} r={baseR} fill={color} fillOpacity={0.9} />
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 7. ScatterRegressionChart — ECharts Linear / Polynomial / Exponential / Log Regression
 * ========================================================================== */
export interface ScatterRegressionChartProps<TDatum = Record<string, unknown>>
  extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly xField?: string;
  readonly yField?: string;
  readonly model?: RegressionModelType;
  readonly degree?: number;
}

export function ScatterRegressionChart<TDatum = Record<string, unknown>>(
  props: ScatterRegressionChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? "x";
  const yField =
    props.yField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "y");
  const model = props.model ?? props._specOverride?.regressionModel ?? "linear";
  const degree = props.degree ?? props._specOverride?.regressionDegree ?? 2;

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "scatterRegression",
        ...(props.title ? { title: props.title } : {}),
        regressionModel: model,
        regressionDegree: degree,
        data: rows,
        x: { field: xField },
        series: [{ id: yField, mark: "scatterRegression", key: yField }]
      },
    [props._specOverride, props.id, props.title, model, degree, rows, xField, yField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 24, right: 24, bottom: 32, left: 48 } }),
    [width, height]
  );

  const rawPts = useMemo(
    () => rows.map((r, i) => ({ x: numAt(r, xField, i + 1), y: numAt(r, yField, 0) })),
    [rows, xField, yField]
  );
  const reg = useMemo(
    () => computeRegressionCurve(rawPts, { model, degree, sampleCount: 64 }),
    [rawPts, model, degree]
  );

  const allX = [...rawPts.map((p) => p.x), ...reg.curvePoints.map((p) => p.x)];
  const allY = [...rawPts.map((p) => p.y), ...reg.curvePoints.map((p) => p.y)];
  const minX = allX.length > 0 ? Math.min(...allX) : 0;
  const maxX = allX.length > 0 ? Math.max(...allX) : 1;
  const minY = allY.length > 0 ? Math.min(...allY) : 0;
  const maxY = allY.length > 0 ? Math.max(...allY) : 1;

  const xScale = scaleLinear({ domain: [minX, maxX === minX ? minX + 1 : maxX], range: [0, viewport.plotBox.width], nice: true });
  const yScale = scaleLinear({ domain: [minY, maxY === minY ? minY + 1 : maxY], range: [viewport.plotBox.height, 0], nice: true });

  const curveD = reg.curvePoints
    .map((p, i) => `${i === 0 ? "M" : "L"}${xScale(p.x).toFixed(2)},${yScale(p.y).toFixed(2)}`)
    .join(" ");

  const ptColor = themeTokens.palette[0] ?? "#2563eb";
  const lineColor = themeTokens.palette[1] ?? "#dc2626";

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="scatterRegression"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={2}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {yScale.ticks(5).map((t) => (
            <g key={`sry-${t}`}>
              <line x1={0} y1={yScale(t)} x2={viewport.plotBox.width} y2={yScale(t)} stroke={themeTokens.gridColor} strokeDasharray="3 3" />
              <text x={-8} y={yScale(t) + 4} textAnchor="end" fontSize={10.5} fill={themeTokens.mutedForeground}>
                {formatValue(t, "compact")}
              </text>
            </g>
          ))}
          {xScale.ticks(6).map((t) => (
            <text key={`srx-${t}`} x={xScale(t)} y={viewport.plotBox.height + 20} textAnchor="middle" fontSize={10.5} fill={themeTokens.mutedForeground}>
              {formatValue(t, "compact")}
            </text>
          ))}
          {rawPts.map((p, idx) => (
            <circle
              key={`sr-pt-${idx}`}
              data-glimmer-role="datum"
              cx={xScale(p.x)}
              cy={yScale(p.y)}
              r={4.5}
              fill={ptColor}
              fillOpacity={0.78}
              onPointerMove={() =>
                ctx.setInteraction({
                  mode: "hovering",
                  activeIndex: idx,
                  focusedSeriesIndex: 0,
                  activeXLabel: `x = ${formatValue(p.x, "number")}`,
                  pointerX: viewport.plotBox.x + xScale(p.x),
                  pointerY: viewport.plotBox.y + yScale(p.y),
                  items: [
                    {
                      seriesId: yField,
                      label: "Observed",
                      color: ptColor,
                      value: p.y,
                      formattedValue: formatValue(p.y, "number")
                    },
                    {
                      seriesId: "fit",
                      label: `Fitted (${model})`,
                      color: lineColor,
                      value: reg.predict(p.x),
                      formattedValue: formatValue(reg.predict(p.x), "number")
                    }
                  ]
                })
              }
            />
          ))}
          {curveD && (
            <path d={curveD} fill="none" stroke={lineColor} strokeWidth={2.4} strokeDasharray="6 3" />
          )}
          {/* Regression Equation + R^2 callout badge */}
          <g transform="translate(10, 6)">
            <rect
              x={0}
              y={0}
              width={Math.min(viewport.plotBox.width - 20, Math.max(180, reg.equation.length * 7 + 76))}
              height={24}
              rx={5}
              fill={themeTokens.background}
              stroke={themeTokens.axisColor}
            />
            <text x={10} y={16} fontSize={11} fontWeight={600} fill={lineColor}>
              {reg.equation} · R² = {reg.rSquared.toFixed(3)}
            </text>
          </g>
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 8. SingleAxisScatterChart — ECharts `scatter-single-axis` & `scatter-punchCard`
 * ========================================================================== */
export interface SingleAxisScatterChartProps<TDatum = Record<string, unknown>>
  extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly xField?: string;
  readonly rowField?: string;
  readonly valueField?: string;
}

export function SingleAxisScatterChart<TDatum = Record<string, unknown>>(
  props: SingleAxisScatterChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 240 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? "hour";
  const rowField = props.rowField ?? props._specOverride?.series[0]?.yField;
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "singleAxisScatter",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: xField },
        series: [
          {
            id: valField,
            mark: "singleAxisScatter",
            key: valField,
            ...(rowField ? { yField: rowField } : {})
          }
        ]
      },
    [props._specOverride, props.id, props.title, rows, xField, rowField, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);

  const lanes = useMemo(() => {
    if (!rowField) return ["Axis"];
    const set = new Set<string>();
    for (const r of rows) if (r[rowField] !== undefined) set.add(String(r[rowField]));
    return set.size > 0 ? [...set] : ["Axis"];
  }, [rows, rowField]);

  const xCats = useMemo(() => {
    const set = new Set<string>();
    for (const r of rows) set.add(String(r[xField] ?? ""));
    return [...set];
  }, [rows, xField]);

  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        userMargin: { top: 18, right: 24, bottom: 30, left: rowField ? 72 : 24 }
      }),
    [width, height, rowField]
  );

  const maxVal = useMemo(() => {
    let m = 0;
    for (const r of rows) {
      const v = numAt(r, valField, 0);
      if (v > m) m = v;
    }
    return m || 1;
  }, [rows, valField]);

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const laneH = ph / Math.max(1, lanes.length);
  const maxR = Math.min(22, laneH * 0.42);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="singleAxisScatter"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={lanes.length}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {lanes.map((ln, lIdx) => {
            const cy = (lIdx + 0.5) * laneH;
            return (
              <g key={`lane-${ln}`}>
                <line x1={0} y1={cy} x2={pw} y2={cy} stroke={themeTokens.gridColor} />
                {rowField && (
                  <text x={-10} y={cy + 4} textAnchor="end" fontSize={11} fill={themeTokens.mutedForeground}>
                    {ln}
                  </text>
                )}
              </g>
            );
          })}
          {xCats.map((xc, idx) => {
            const step = Math.max(1, Math.ceil(xCats.length / 12));
            if (idx % step !== 0) return null;
            const px = xCats.length <= 1 ? pw / 2 : (idx / (xCats.length - 1)) * pw;
            return (
              <text key={`sx-${xc}`} x={px} y={ph + 20} textAnchor="middle" fontSize={10} fill={themeTokens.mutedForeground}>
                {xc}
              </text>
            );
          })}
          {rows.map((r, idx) => {
            const val = Math.max(0, numAt(r, valField, 0));
            if (val <= 0) return null;
            const xc = String(r[xField] ?? "");
            const xIdx = Math.max(0, xCats.indexOf(xc));
            const px = xCats.length <= 1 ? pw / 2 : (xIdx / (xCats.length - 1)) * pw;
            const lIdx = rowField ? Math.max(0, lanes.indexOf(String(r[rowField] ?? ""))) : 0;
            const cy = (lIdx + 0.5) * laneH;
            const rad = Math.max(2.5, Math.sqrt(val / maxVal) * maxR);
            const color = themeTokens.palette[lIdx % themeTokens.palette.length] ?? "#2563eb";

            return (
              <circle
                key={`sa-dot-${idx}`}
                data-glimmer-role="datum"
                cx={px}
                cy={cy}
                r={rad}
                fill={color}
                fillOpacity={0.78}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: lIdx,
                    activeXLabel: rowField ? `${lanes[lIdx]} · ${xc}` : xc,
                    pointerX: viewport.plotBox.x + px,
                    pointerY: viewport.plotBox.y + cy,
                    items: [
                      {
                        seriesId: valField,
                        label: humanizeKey(valField),
                        color,
                        value: val,
                        formattedValue: formatValue(val, "compact")
                      }
                    ]
                  })
                }
              />
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 9. ScatterMatrixChart — ECharts `scatter-matrix` (SPLOM)
 * ========================================================================== */
export interface ScatterMatrixChartProps<TDatum = Record<string, unknown>>
  extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly dimensions?: readonly string[];
  readonly categoryField?: string;
}

export function ScatterMatrixChart<TDatum = Record<string, unknown>>(
  props: ScatterMatrixChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 580, height: props.height ?? 520 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];

  const dims = useMemo<readonly string[]>(() => {
    if (props.dimensions && props.dimensions.length >= 2) return props.dimensions.slice(0, 5);
    if (props._specOverride?.matrixDimensions && props._specOverride.matrixDimensions.length >= 2) {
      return props._specOverride.matrixDimensions.slice(0, 5);
    }
    const sample = rows[0] ?? {};
    const numCols = Object.keys(sample).filter((k) => k !== props.categoryField && isFiniteNumber(sample[k]));
    return numCols.length >= 2 ? numCols.slice(0, 4) : ["x", "y"];
  }, [props.dimensions, props._specOverride, rows, props.categoryField]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "scatterMatrix",
        ...(props.title ? { title: props.title } : {}),
        matrixDimensions: dims,
        data: rows,
        x: { field: dims[0] ?? "x" },
        series: dims.map((d) => ({ id: d, mark: "scatterMatrix", key: d, label: humanizeKey(d) }))
      },
    [props._specOverride, props.id, props.title, dims, rows]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 18, right: 18, bottom: 18, left: 18 } }),
    [width, height]
  );

  const categories = useMemo(() => {
    if (!props.categoryField) return ["all"];
    const set = new Set<string>();
    for (const r of rows) set.add(String(r[props.categoryField] ?? "all"));
    return [...set];
  }, [rows, props.categoryField]);

  const extents = useMemo(() => {
    return dims.map((d) => {
      const vals = rows.map((r) => numAt(r, d, 0));
      const lo = vals.length > 0 ? Math.min(...vals) : 0;
      const hi = vals.length > 0 ? Math.max(...vals) : 1;
      return [lo, hi === lo ? lo + 1 : hi] as const;
    });
  }, [dims, rows]);

  const k = dims.length;
  const pad = 8;
  const cellW = (viewport.plotBox.width - pad * (k - 1)) / Math.max(1, k);
  const cellH = (viewport.plotBox.height - pad * (k - 1)) / Math.max(1, k);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="scatterMatrix"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={dims.length}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {dims.map((rowDim, rIdx) =>
            dims.map((colDim, cIdx) => {
              const ox = cIdx * (cellW + pad);
              const oy = rIdx * (cellH + pad);
              const [minX, maxX] = extents[cIdx] ?? [0, 1];
              const [minY, maxY] = extents[rIdx] ?? [0, 1];

              return (
                <g key={`splom-${rIdx}-${cIdx}`} transform={`translate(${ox},${oy})`}>
                  <rect
                    x={0}
                    y={0}
                    width={cellW}
                    height={cellH}
                    rx={4}
                    fill={themeTokens.background}
                    stroke={themeTokens.axisColor}
                  />
                  {rIdx === cIdx ? (
                    <text
                      x={cellW / 2}
                      y={cellH / 2 + 4}
                      textAnchor="middle"
                      fontSize={12}
                      fontWeight={700}
                      fill={themeTokens.foreground}
                    >
                      {humanizeKey(rowDim)}
                    </text>
                  ) : (
                    rows.map((row, idx) => {
                      const xv = numAt(row, colDim, 0);
                      const yv = numAt(row, rowDim, 0);
                      const px = 8 + ((xv - minX) / (maxX - minX)) * Math.max(4, cellW - 16);
                      const py = cellH - 8 - ((yv - minY) / (maxY - minY)) * Math.max(4, cellH - 16);
                      const catIdx = props.categoryField
                        ? Math.max(0, categories.indexOf(String(row[props.categoryField] ?? "all")))
                        : 0;
                      const color = themeTokens.palette[catIdx % themeTokens.palette.length] ?? "#2563eb";
                      return (
                        <circle
                          key={`sp-${idx}`}
                          data-glimmer-role="datum"
                          cx={px}
                          cy={py}
                          r={2.8}
                          fill={color}
                          fillOpacity={0.76}
                          onPointerMove={() =>
                            ctx.setInteraction({
                              mode: "hovering",
                              activeIndex: idx,
                              focusedSeriesIndex: cIdx,
                              activeXLabel: `${humanizeKey(colDim)} vs ${humanizeKey(rowDim)}`,
                              pointerX: viewport.plotBox.x + ox + px,
                              pointerY: viewport.plotBox.y + oy + py,
                              items: [
                                {
                                  seriesId: colDim,
                                  label: humanizeKey(colDim),
                                  color,
                                  value: xv,
                                  formattedValue: formatValue(xv, "number")
                                },
                                {
                                  seriesId: rowDim,
                                  label: humanizeKey(rowDim),
                                  color,
                                  value: yv,
                                  formattedValue: formatValue(yv, "number")
                                }
                              ]
                            })
                          }
                        />
                      );
                    })
                  )}
                </g>
              );
            })
          )}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 10. HexbinChart — ECharts `custom-hexbin: Hexagonal Binning`
 * ========================================================================== */
export interface HexbinChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly xField?: string;
  readonly yField?: string;
  readonly hexRadius?: number;
  readonly showCounts?: boolean;
}

export function HexbinChart<TDatum = Record<string, unknown>>(
  props: HexbinChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 360 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? "x";
  const yField =
    props.yField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "y");
  const hexRadius = props.hexRadius ?? props._specOverride?.hexRadius ?? 20;

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "hexbin",
        ...(props.title ? { title: props.title } : {}),
        hexRadius,
        data: rows,
        x: { field: xField },
        series: [{ id: yField, mark: "hexbin", key: yField }]
      },
    [props._specOverride, props.id, props.title, hexRadius, rows, xField, yField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 20, right: 24, bottom: 32, left: 48 } }),
    [width, height]
  );

  const xs = rows.map((r, i) => numAt(r, xField, i));
  const ys = rows.map((r) => numAt(r, yField, 0));
  const minX = xs.length > 0 ? Math.min(...xs) : 0;
  const maxX = xs.length > 0 ? Math.max(...xs) : 1;
  const minY = ys.length > 0 ? Math.min(...ys) : 0;
  const maxY = ys.length > 0 ? Math.max(...ys) : 1;

  const xScale = scaleLinear({
    domain: [minX, maxX === minX ? minX + 1 : maxX],
    range: [hexRadius, Math.max(hexRadius + 1, viewport.plotBox.width - hexRadius)]
  });
  const yScale = scaleLinear({
    domain: [minY, maxY === minY ? minY + 1 : maxY],
    range: [Math.max(hexRadius + 1, viewport.plotBox.height - hexRadius), hexRadius]
  });

  const hex = useMemo(
    () =>
      computeHexbinLayout(rows, {
        getX: (r, i) => xScale(numAt(r, xField, i)),
        getY: (r) => yScale(numAt(r, yField, 0)),
        radius: hexRadius
      }),
    [rows, xField, yField, hexRadius, viewport.plotBox.width, viewport.plotBox.height]
  );

  const resolvedTheme = props.theme ?? spec.theme ?? "auto";
  const lowColor = resolvedTheme === "dark" || resolvedTheme === "high-contrast" ? "#1e293b" : "#dbeafe";
  const highColor = themeTokens.palette[0] ?? "#2563eb";

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="hexbin"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={hex.cells.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {yScale.ticks(4).map((t) => (
            <text key={`hy-${t}`} x={-8} y={yScale(t) + 4} textAnchor="end" fontSize={10} fill={themeTokens.mutedForeground}>
              {formatValue(t, "compact")}
            </text>
          ))}
          {xScale.ticks(5).map((t) => (
            <text key={`hx-${t}`} x={xScale(t)} y={viewport.plotBox.height + 20} textAnchor="middle" fontSize={10} fill={themeTokens.mutedForeground}>
              {formatValue(t, "compact")}
            </text>
          ))}
          {hex.cells.map((cell, idx) => {
            const t = hex.maxCount <= 1 ? 1 : (cell.count - 1) / (hex.maxCount - 1);
            const fill = interpolateOklch(lowColor, highColor)(0.18 + 0.82 * t);
            const fg = accessibleForeground(fill);
            return (
              <g
                key={`hex-${cell.q}-${cell.r}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: `Hex (${cell.q}, ${cell.r})`,
                    pointerX: viewport.plotBox.x + cell.cx,
                    pointerY: viewport.plotBox.y + cell.cy,
                    items: [
                      {
                        seriesId: "count",
                        label: "Bin Count",
                        color: fill,
                        value: cell.count,
                        formattedValue: `${cell.count} pts`
                      }
                    ]
                  })
                }
              >
                <path d={cell.path} fill={fill} stroke={themeTokens.background} strokeWidth={1} />
                {(props.showCounts ?? hexRadius >= 18) && (
                  <text x={cell.cx} y={cell.cy + 3.5} textAnchor="middle" fontSize={9.5} fontWeight={600} fill={fg}>
                    {cell.count}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 11. PolarHeatmapChart — ECharts `custom-polar-heatmap: Polar Heatmap`
 * ========================================================================== */
export interface PolarHeatmapChartProps<TDatum = Record<string, unknown>>
  extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly angleField?: string;
  readonly radiusField?: string;
  readonly valueField?: string;
}

export function PolarHeatmapChart<TDatum = Record<string, unknown>>(
  props: PolarHeatmapChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 520, height: props.height ?? 380 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const angleField = props.angleField ?? props._specOverride?.x?.field ?? "angle";
  const radiusField = props.radiusField ?? props._specOverride?.series[0]?.yField ?? "radius";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "polarHeatmap",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: angleField },
        series: [{ id: valField, mark: "polarHeatmap", key: valField, yField: radiusField }]
      },
    [props._specOverride, props.id, props.title, rows, angleField, radiusField, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 20, right: 20, bottom: 20, left: 20 } }),
    [width, height]
  );

  const angleCats = useMemo(() => [...new Set(rows.map((r) => String(r[angleField] ?? "")))], [rows, angleField]);
  const radiusCats = useMemo(() => [...new Set(rows.map((r) => String(r[radiusField] ?? "")))], [rows, radiusField]);
  const vals = rows.map((r) => numAt(r, valField, 0));
  const minV = vals.length > 0 ? Math.min(...vals) : 0;
  const maxV = vals.length > 0 ? Math.max(...vals) : 1;

  const cx = viewport.plotBox.width / 2;
  const cy = viewport.plotBox.height / 2;
  const outerR = Math.max(44, Math.min(cx, cy) - 24);
  const holeR = outerR * 0.22;
  const ringStep = (outerR - holeR) / Math.max(1, radiusCats.length);
  const angleStep = (Math.PI * 2) / Math.max(1, angleCats.length);

  const resolvedTheme = props.theme ?? spec.theme ?? "auto";
  const lowColor = resolvedTheme === "dark" || resolvedTheme === "high-contrast" ? "#1e293b" : "#eff6ff";
  const highColor = themeTokens.palette[0] ?? "#2563eb";

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="polarHeatmap"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {rows.map((r, idx) => {
            const aLbl = String(r[angleField] ?? "");
            const rLbl = String(r[radiusField] ?? "");
            const aIdx = Math.max(0, angleCats.indexOf(aLbl));
            const rIdx = Math.max(0, radiusCats.indexOf(rLbl));
            const v = numAt(r, valField, 0);
            const t = maxV === minV ? 0.5 : (v - minV) / (maxV - minV);
            const fill = interpolateOklch(lowColor, highColor)(t);
            const startAngle = aIdx * angleStep;
            const endAngle = (aIdx + 1) * angleStep;
            const r0 = holeR + rIdx * ringStep;
            const r1 = r0 + ringStep - 1;
            const d = arcPath({ innerRadius: r0, outerRadius: r1, startAngle, endAngle, padAngle: 0.008 });
            const mid = (startAngle + endAngle) / 2 - Math.PI / 2;
            const px = cx + ((r0 + r1) / 2) * Math.cos(mid);
            const py = cy + ((r0 + r1) / 2) * Math.sin(mid);

            return (
              <path
                key={`ph-${idx}`}
                data-glimmer-role="datum"
                transform={`translate(${cx},${cy})`}
                d={d}
                fill={fill}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: `${rLbl} · ${aLbl}`,
                    pointerX: viewport.plotBox.x + px,
                    pointerY: viewport.plotBox.y + py,
                    items: [
                      {
                        seriesId: valField,
                        label: humanizeKey(valField),
                        color: fill,
                        value: v,
                        formattedValue: formatValue(v, "number")
                      }
                    ]
                  })
                }
              />
            );
          })}
          {angleCats.map((aLbl, aIdx) => {
            const step = Math.max(1, Math.ceil(angleCats.length / 12));
            if (aIdx % step !== 0) return null;
            const mid = (aIdx + 0.5) * angleStep - Math.PI / 2;
            const lx = cx + (outerR + 13) * Math.cos(mid);
            const ly = cy + (outerR + 13) * Math.sin(mid);
            return (
              <text key={`pha-${aLbl}`} x={lx} y={ly + 3.5} textAnchor="middle" fontSize={10} fill={themeTokens.mutedForeground}>
                {aLbl}
              </text>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 12. CircularGraphChart — ECharts `graph-circular-layout: Les Miserables`
 * ========================================================================== */
export interface CircularGraphChartProps extends EChartsCommonProps {
  readonly nodes?: readonly GraphNodeInput[];
  readonly links?: readonly GraphLinkInput[];
}

export function CircularGraphChart(props: CircularGraphChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 560, height: props.height ?? 420 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const nodes = props._specOverride?.graph?.nodes ?? props.nodes ?? [];
  const links = props._specOverride?.graph?.links ?? props.links ?? [];

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "circularGraph",
        ...(props.title ? { title: props.title } : {}),
        data: [],
        graph: { nodes, links },
        series: [{ id: "degree", mark: "circularGraph", key: "value", label: "Connections" }]
      },
    [props._specOverride, props.id, props.title, nodes, links]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 24, right: 24, bottom: 24, left: 24 } }),
    [width, height]
  );

  const cx = viewport.plotBox.width / 2;
  const cy = viewport.plotBox.height / 2;
  const ringR = Math.max(40, Math.min(cx, cy) - 52);

  const groups = useMemo(() => {
    const set = new Set<string>();
    for (const n of nodes) set.add(String(n.group ?? "default"));
    return [...set];
  }, [nodes]);

  const placedNodes = useMemo(() => {
    const sorted = [...nodes].sort((a, b) =>
      String(a.group ?? "").localeCompare(String(b.group ?? ""))
    );
    const total = Math.max(1, sorted.length);
    return sorted.map((n, idx) => {
      const angle = (idx / total) * Math.PI * 2 - Math.PI / 2;
      const deg = links.filter((l) => l.source === n.id || l.target === n.id).length;
      const weight = n.value ?? deg;
      const gIdx = Math.max(0, groups.indexOf(String(n.group ?? "default")));
      return {
        ...n,
        idx,
        angle,
        px: cx + ringR * Math.cos(angle),
        py: cy + ringR * Math.sin(angle),
        weight,
        r: Math.max(4.5, Math.min(14, 4 + Math.sqrt(weight) * 1.8)),
        color: themeTokens.palette[gIdx % themeTokens.palette.length] ?? "#2563eb"
      };
    });
  }, [nodes, links, groups, cx, cy, ringR, themeTokens.palette]);

  const byId = useMemo(() => new Map(placedNodes.map((n) => [n.id, n])), [placedNodes]);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="circularGraph"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={placedNodes.length}
      seriesCount={Math.max(1, groups.length)}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Curved center chords */}
          {links.map((lk, idx) => {
            const s = byId.get(lk.source);
            const t = byId.get(lk.target);
            if (!s || !t) return null;
            return (
              <path
                key={`cg-lk-${idx}`}
                d={`M${s.px.toFixed(1)},${s.py.toFixed(1)} Q${cx.toFixed(1)},${cy.toFixed(1)} ${t.px.toFixed(1)},${t.py.toFixed(1)}`}
                fill="none"
                stroke={s.color}
                strokeOpacity={0.34}
                strokeWidth={Math.max(1, Math.min(3.5, Math.sqrt(lk.weight ?? 1)))}
              />
            );
          })}
          {/* Perimeter nodes & radial labels */}
          {placedNodes.map((n) => {
            const lx = cx + (ringR + n.r + 8) * Math.cos(n.angle);
            const ly = cy + (ringR + n.r + 8) * Math.sin(n.angle);
            const label = n.label ?? n.id;
            return (
              <g
                key={`cg-nd-${n.id}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: n.idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: label,
                    pointerX: viewport.plotBox.x + n.px,
                    pointerY: viewport.plotBox.y + n.py,
                    items: [
                      {
                        seriesId: "weight",
                        label: n.group ? `Group ${n.group}` : "Weight",
                        color: n.color,
                        value: n.weight,
                        formattedValue: formatValue(n.weight, "number")
                      }
                    ]
                  })
                }
              >
                <circle cx={n.px} cy={n.py} r={n.r} fill={n.color} stroke={themeTokens.background} strokeWidth={1.5} />
                <text
                  x={lx}
                  y={ly + 3.5}
                  textAnchor={Math.cos(n.angle) >= 0 ? "start" : "end"}
                  fontSize={10.5}
                  fill={themeTokens.foreground}
                >
                  {label}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 13. RadialTreeChart — ECharts `tree-radial: Radial Tree`
 * ========================================================================== */
export interface RadialTreeChartProps extends EChartsCommonProps {
  readonly root?: HierarchyDatum;
}

export function RadialTreeChart(props: RadialTreeChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 560, height: props.height ?? 420 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rootDatum = props._specOverride?.hierarchyRoot ?? props.root ?? { name: "Root", children: [] };

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "radialTree",
        ...(props.title ? { title: props.title } : {}),
        data: [],
        hierarchyRoot: rootDatum,
        series: [{ id: "value", mark: "radialTree", key: "value", label: "Node" }]
      },
    [props._specOverride, props.id, props.title, rootDatum]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 24, right: 24, bottom: 24, left: 24 } }),
    [width, height]
  );

  const cx = viewport.plotBox.width / 2;
  const cy = viewport.plotBox.height / 2;
  const maxR = Math.max(40, Math.min(cx, cy) - 48);

  const layout = useMemo(() => {
    const h = hierarchy(rootDatum, (d) => d.children).sum((d) => d.value ?? 1);
    return treeLayout(h, { width: Math.PI * 2, height: maxR, orientation: "vertical" });
  }, [rootDatum, maxR]);

  const toPolar = (angle: number, radius: number) => {
    const a = angle - Math.PI / 2;
    return { px: cx + radius * Math.cos(a), py: cy + radius * Math.sin(a), a };
  };

  const descendants = layout.descendants();
  const treeLinks = layout.links();

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="radialTree"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={descendants.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {treeLinks.map((lk, idx) => {
            const s = toPolar(lk.source.x, lk.source.y);
            const t = toPolar(lk.target.x, lk.target.y);
            const midR = (lk.source.y + lk.target.y) / 2;
            const c1 = toPolar(lk.source.x, midR);
            const c2 = toPolar(lk.target.x, midR);
            return (
              <path
                key={`rt-lk-${idx}`}
                d={`M${s.px.toFixed(1)},${s.py.toFixed(1)} C${c1.px.toFixed(1)},${c1.py.toFixed(1)} ${c2.px.toFixed(1)},${c2.py.toFixed(1)} ${t.px.toFixed(1)},${t.py.toFixed(1)}`}
                fill="none"
                stroke={themeTokens.axisColor}
                strokeWidth={1.4}
              />
            );
          })}
          {descendants.map((nd, idx) => {
            const p = toPolar(nd.x, nd.y);
            const color =
              nd.data.color ?? themeTokens.palette[nd.depth % themeTokens.palette.length] ?? "#2563eb";
            const isLeaf = !nd.children || nd.children.length === 0;
            const lx = cx + (nd.y + (isLeaf ? 10 : -10)) * Math.cos(p.a);
            const ly = cy + (nd.y + (isLeaf ? 10 : -10)) * Math.sin(p.a);
            return (
              <g
                key={`rt-nd-${idx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: nd.data.name,
                    pointerX: viewport.plotBox.x + p.px,
                    pointerY: viewport.plotBox.y + p.py,
                    items: [
                      {
                        seriesId: "value",
                        label: `Depth ${nd.depth}`,
                        color,
                        value: nd.value,
                        formattedValue: formatValue(nd.value, "compact")
                      }
                    ]
                  })
                }
              >
                <circle cx={p.px} cy={p.py} r={nd.depth === 0 ? 6 : 4} fill={color} stroke={themeTokens.background} strokeWidth={1.5} />
                <text
                  x={nd.depth === 0 ? p.px : lx}
                  y={(nd.depth === 0 ? p.py - 10 : ly) + 3.5}
                  textAnchor={
                    nd.depth === 0 ? "middle" : Math.cos(p.a) >= 0 ? (isLeaf ? "start" : "end") : isLeaf ? "end" : "start"
                  }
                  fontSize={10}
                  fill={themeTokens.foreground}
                >
                  {nd.data.name}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 14. RingGaugeChart — ECharts `gauge-ring: Ring Gauge`
 * ========================================================================== */
export interface RingGaugeChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly categoryField?: string;
  readonly valueField?: string;
  readonly max?: number;
}

export function RingGaugeChart<TDatum = Record<string, unknown>>(
  props: RingGaugeChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 480, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "name";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");
  const max = props.max ?? props._specOverride?.max ?? 100;

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "ringGauge",
        ...(props.title ? { title: props.title } : {}),
        max,
        data: rows,
        x: { field: catField },
        series: [{ id: valField, mark: "ringGauge", key: valField, categoryKey: catField }]
      },
    [props._specOverride, props.id, props.title, max, rows, catField, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 18, right: 18, bottom: 18, left: 18 } }),
    [width, height]
  );

  const cx = viewport.plotBox.width / 2;
  const cy = viewport.plotBox.height / 2;
  const outerR = Math.max(48, Math.min(cx, cy) - 14);
  const ringCount = Math.max(1, rows.length);
  const strokeW = Math.max(8, Math.min(16, (outerR * 0.48) / ringCount));
  const ringGap = strokeW + 6;

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="ringGauge"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={ringCount}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {rows.map((r, idx) => {
            const rad = Math.max(18, outerR - idx * ringGap);
            const circumference = 2 * Math.PI * rad;
            const val = Math.max(0, Math.min(max, numAt(r, valField, 0)));
            const ratio = val / Math.max(1, max);
            const dash = ratio * circumference;
            const color = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
            const label = String(r[catField] ?? `Ring ${idx + 1}`);

            return (
              <g
                key={`rg-${idx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: idx,
                    activeXLabel: label,
                    pointerX: viewport.plotBox.x + cx,
                    pointerY: viewport.plotBox.y + cy - rad,
                    items: [
                      {
                        seriesId: label,
                        label,
                        color,
                        value: val,
                        formattedValue: `${val.toFixed(0)}%`
                      }
                    ]
                  })
                }
              >
                <circle
                  cx={cx}
                  cy={cy}
                  r={rad}
                  fill="none"
                  stroke={themeTokens.gridColor}
                  strokeWidth={strokeW}
                />
                <circle
                  cx={cx}
                  cy={cy}
                  r={rad}
                  fill="none"
                  stroke={color}
                  strokeWidth={strokeW}
                  strokeLinecap="round"
                  strokeDasharray={`${dash.toFixed(2)} ${circumference.toFixed(2)}`}
                  transform={`rotate(-90 ${cx} ${cy})`}
                />
              </g>
            );
          })}
          {/* Center stacked readout */}
          {rows.slice(0, 3).map((r, idx) => {
            const val = numAt(r, valField, 0);
            const label = String(r[catField] ?? `Ring ${idx + 1}`);
            const color = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
            const offsetY = (idx - (Math.min(3, rows.length) - 1) / 2) * 20;
            return (
              <text
                key={`rg-lbl-${idx}`}
                x={cx}
                y={cy + offsetY + 4}
                textAnchor="middle"
                fontSize={11.5}
                fontWeight={700}
                fill={color}
              >
                {label}: {val.toFixed(0)}%
              </text>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 15. PictorialBarChart — ECharts `pictorialBar-hill` / `pictorialBar-dotted`
 * ========================================================================== */
export interface PictorialBarChartProps<TDatum = Record<string, unknown>>
  extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly categoryField?: string;
  readonly valueField?: string;
  readonly variant?: "hill" | "dotted" | "symbol";
}

export function PictorialBarChart<TDatum = Record<string, unknown>>(
  props: PictorialBarChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "name";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");
  const variant = props.variant ?? props._specOverride?.pictorialVariant ?? "hill";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "pictorialBar",
        ...(props.title ? { title: props.title } : {}),
        pictorialVariant: variant,
        data: rows,
        x: { field: catField },
        series: [{ id: valField, mark: "pictorialBar", key: valField, categoryKey: catField }]
      },
    [props._specOverride, props.id, props.title, variant, rows, catField, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 24, right: 24, bottom: 32, left: 44 } }),
    [width, height]
  );

  const maxVal = useMemo(
    () => Math.max(1, ...rows.map((r) => numAt(r, valField, 0))),
    [rows, valField]
  );
  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const bandW = pw / Math.max(1, rows.length);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="pictorialBar"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          <line x1={0} y1={ph} x2={pw} y2={ph} stroke={themeTokens.axisColor} />
          {rows.map((r, idx) => {
            const val = Math.max(0, numAt(r, valField, 0));
            const label = String(r[catField] ?? `Item ${idx + 1}`);
            const barH = (val / maxVal) * (ph - 16);
            const peakY = ph - barH;
            const cx = (idx + 0.5) * bandW;
            const color = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";

            const halfBase = bandW * 0.72;
            const hillD = [
              `M${(cx - halfBase).toFixed(1)},${ph}`,
              `C${(cx - halfBase * 0.32).toFixed(1)},${ph} ${(cx - halfBase * 0.14).toFixed(1)},${peakY.toFixed(1)} ${cx.toFixed(1)},${peakY.toFixed(1)}`,
              `C${(cx + halfBase * 0.14).toFixed(1)},${peakY.toFixed(1)} ${(cx + halfBase * 0.32).toFixed(1)},${ph} ${(cx + halfBase).toFixed(1)},${ph}`,
              "Z"
            ].join(" ");

            const dotPitch = 8;
            const dotCount = Math.max(1, Math.round(barH / dotPitch));

            return (
              <g
                key={`pb-${idx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: label,
                    pointerX: viewport.plotBox.x + cx,
                    pointerY: viewport.plotBox.y + peakY,
                    items: [
                      {
                        seriesId: valField,
                        label,
                        color,
                        value: val,
                        formattedValue: formatValue(val, "compact")
                      }
                    ]
                  })
                }
              >
                {variant === "hill" ? (
                  <path d={hillD} fill={color} fillOpacity={0.76} stroke={color} strokeWidth={1.2} />
                ) : variant === "dotted" ? (
                  Array.from({ length: dotCount }, (_, dIdx) => (
                    <rect
                      key={`dot-${dIdx}`}
                      x={cx - Math.min(18, bandW * 0.28)}
                      y={ph - (dIdx + 1) * dotPitch + 2}
                      width={Math.min(36, bandW * 0.56)}
                      height={4.5}
                      rx={1.5}
                      fill={color}
                    />
                  ))
                ) : (
                  Array.from({ length: Math.max(1, Math.round(barH / 16)) }, (_, sIdx) => {
                    const sy = ph - sIdx * 16 - 8;
                    return (
                      <polygon
                        key={`sym-${sIdx}`}
                        points={`${cx},${sy - 6} ${cx + 7},${sy} ${cx},${sy + 6} ${cx - 7},${sy}`}
                        fill={color}
                      />
                    );
                  })
                )}
                <text x={cx} y={peakY - 6} textAnchor="middle" fontSize={10.5} fontWeight={700} fill={color}>
                  {formatValue(val, "compact")}
                </text>
                <text x={cx} y={ph + 20} textAnchor="middle" fontSize={11} fill={themeTokens.mutedForeground}>
                  {label}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 16. ThemeRiverChart — ECharts `themeRiver-basic` / `themeRiver-lastfm`
 * ========================================================================== */
export interface ThemeRiverChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly xField?: string;
  readonly themeField?: string;
  readonly valueField?: string;
  readonly seriesFields?: readonly string[];
}

export function ThemeRiverChart<TDatum = Record<string, unknown>>(
  props: ThemeRiverChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rawRows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? "date";
  const themeField = props.themeField ?? "theme";
  const valueField = props.valueField ?? "value";

  // Pivot long ECharts ThemeRiver rows `{ date, theme, value }` or accept wide multi-series rows
  const { wideRows, themes } = useMemo(() => {
    const first = rawRows[0];
    if (first && first[themeField] !== undefined && first[valueField] !== undefined && !props.seriesFields) {
      const xOrder: string[] = [];
      const themeSet = new Set<string>();
      const byX = new Map<string, Record<string, unknown>>();
      for (const r of rawRows) {
        const xv = String(r[xField] ?? "");
        const tv = String(r[themeField] ?? "");
        const val = numAt(r, valueField, 0);
        themeSet.add(tv);
        if (!byX.has(xv)) {
          xOrder.push(xv);
          byX.set(xv, { [xField]: xv });
        }
        byX.get(xv)![tv] = val;
      }
      const themeList = [...themeSet];
      const pivoted = xOrder.map((xv) => {
        const row = byX.get(xv)!;
        for (const t of themeList) if (row[t] === undefined) row[t] = 0;
        return row;
      });
      return { wideRows: pivoted, themes: themeList };
    }

    const keys =
      props.seriesFields && props.seriesFields.length > 0
        ? props.seriesFields
        : props._specOverride && props._specOverride.series.length > 0
          ? props._specOverride.series.map((s, i) => (typeof s.key === "string" ? s.key : `s${i}`))
          : Object.keys(first ?? {}).filter((k) => k !== xField && isFiniteNumber(first?.[k]));
    return { wideRows: rawRows, themes: keys };
  }, [rawRows, xField, themeField, valueField, props.seriesFields, props._specOverride]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "themeRiver",
        ...(props.title ? { title: props.title } : {}),
        data: wideRows,
        x: { field: xField },
        series: themes.map((t) => ({ id: t, mark: "themeRiver", key: t, label: humanizeKey(t) }))
      },
    [props._specOverride, props.id, props.title, wideRows, xField, themes]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 20, right: 24, bottom: 32, left: 24 } }),
    [width, height]
  );

  const layers = useMemo(() => computeStreamgraphStacks(wideRows, themes), [wideRows, themes]);
  const { minY, maxY } = useMemo(() => {
    let lo = 0;
    let hi = 1;
    for (const l of layers) {
      for (const p of l.points) {
        if (p.y0 < lo) lo = p.y0;
        if (p.y1 > hi) hi = p.y1;
      }
    }
    return { minY: lo, maxY: hi === lo ? lo + 1 : hi };
  }, [layers]);

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const xAt = (i: number) => (wideRows.length <= 1 ? pw / 2 : (i / (wideRows.length - 1)) * pw);
  const yScale = scaleLinear({ domain: [minY, maxY], range: [ph - 8, 8] });

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="themeRiver"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={wideRows.length}
      seriesCount={Math.max(1, themes.length)}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {wideRows.map((r, i) => {
            const step = Math.max(1, Math.ceil(wideRows.length / 8));
            if (i % step !== 0 && i !== wideRows.length - 1) return null;
            return (
              <g key={`tr-x-${i}`}>
                <line x1={xAt(i)} y1={0} x2={xAt(i)} y2={ph} stroke={themeTokens.gridColor} strokeDasharray="2 3" />
                <text x={xAt(i)} y={ph + 20} textAnchor="middle" fontSize={10.5} fill={themeTokens.mutedForeground}>
                  {String(r[xField] ?? i + 1)}
                </text>
              </g>
            );
          })}
          {layers.map((layer, sIdx) => {
            const color = themeTokens.palette[sIdx % themeTokens.palette.length] ?? "#2563eb";
            const pts = layer.points;
            if (pts.length === 0) return null;
            const upper = pts
              .map((p, i) => {
                const x = xAt(i);
                const y = yScale(p.y1);
                if (i === 0) return `M${x.toFixed(1)},${y.toFixed(1)}`;
                const prevX = xAt(i - 1);
                const prevY = yScale(pts[i - 1]!.y1);
                const mx = (prevX + x) / 2;
                return `C${mx.toFixed(1)},${prevY.toFixed(1)} ${mx.toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`;
              })
              .join(" ");
            const lower = [...pts]
              .map((p, revIdx) => {
                const i = pts.length - 1 - revIdx;
                const x = xAt(i);
                const y = yScale(p.y0);
                if (revIdx === 0) return `L${x.toFixed(1)},${y.toFixed(1)}`;
                const nextX = xAt(i + 1);
                const nextY = yScale(pts[i + 1]!.y0);
                const mx = (nextX + x) / 2;
                return `C${mx.toFixed(1)},${nextY.toFixed(1)} ${mx.toFixed(1)},${y.toFixed(1)} ${x.toFixed(1)},${y.toFixed(1)}`;
              })
              .join(" ");

            // Peak thickness index for inline stream label
            let bestIdx = 0;
            let bestSpan = 0;
            pts.forEach((p, i) => {
              const sp = Math.abs(yScale(p.y0) - yScale(p.y1));
              if (sp > bestSpan) {
                bestSpan = sp;
                bestIdx = i;
              }
            });
            const labelMidY = (yScale(pts[bestIdx]!.y0) + yScale(pts[bestIdx]!.y1)) / 2;
            const fg = accessibleForeground(color);

            return (
              <g
                key={`tr-layer-${layer.key}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: bestIdx,
                    focusedSeriesIndex: sIdx,
                    activeXLabel: String(wideRows[bestIdx]?.[xField] ?? ""),
                    pointerX: viewport.plotBox.x + xAt(bestIdx),
                    pointerY: viewport.plotBox.y + labelMidY,
                    items: [
                      {
                        seriesId: layer.key,
                        label: humanizeKey(layer.key),
                        color,
                        value: numAt(wideRows[bestIdx], layer.key, 0),
                        formattedValue: formatValue(numAt(wideRows[bestIdx], layer.key, 0), "compact")
                      }
                    ]
                  })
                }
              >
                <path d={`${upper} ${lower} Z`} fill={color} fillOpacity={0.86} />
                {bestSpan >= 14 && (
                  <text
                    x={xAt(bestIdx)}
                    y={labelMidY + 3.5}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontWeight={700}
                    fill={fg}
                  >
                    {humanizeKey(layer.key)}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 17. MatrixChart — ECharts 6 `matrix-correlation-heatmap` / `confusion` / `pie`
 * ========================================================================== */
export interface MatrixChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly rowField?: string;
  readonly colField?: string;
  readonly valueField?: string;
  readonly cellMark?: "heatmap" | "bubble" | "bar" | "pie";
  readonly showValues?: boolean;
}

export function MatrixChart<TDatum = Record<string, unknown>>(
  props: MatrixChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 580, height: props.height ?? 420 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const colField = props.colField ?? props._specOverride?.x?.field ?? "col";
  const rowField = props.rowField ?? props._specOverride?.series[0]?.yField ?? "row";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");
  const cellMark = props.cellMark ?? props._specOverride?.matrixCellMark ?? "heatmap";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "matrix",
        ...(props.title ? { title: props.title } : {}),
        matrixCellMark: cellMark,
        data: rows,
        x: { field: colField },
        series: [{ id: valField, mark: "matrix", key: valField, yField: rowField }]
      },
    [props._specOverride, props.id, props.title, cellMark, rows, colField, rowField, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 34, right: 20, bottom: 18, left: 86 } }),
    [width, height]
  );

  const rowCats = useMemo(() => [...new Set(rows.map((r) => String(r[rowField] ?? "")))], [rows, rowField]);
  const colCats = useMemo(() => [...new Set(rows.map((r) => String(r[colField] ?? "")))], [rows, colField]);
  const vals = rows.map((r) => numAt(r, valField, 0));
  const minV = vals.length > 0 ? Math.min(...vals) : 0;
  const maxV = vals.length > 0 ? Math.max(...vals) : 1;
  const maxAbs = Math.max(1e-6, Math.abs(minV), Math.abs(maxV));

  const cellW = viewport.plotBox.width / Math.max(1, colCats.length);
  const cellH = viewport.plotBox.height / Math.max(1, rowCats.length);
  const posColor = themeTokens.palette[0] ?? "#2563eb";
  const negColor = themeTokens.palette[2] ?? "#ef4444";
  const neutralColor = themeTokens.background;

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="matrix"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Column headers */}
          {colCats.map((cLbl, cIdx) => (
            <text
              key={`mc-col-${cLbl}`}
              x={(cIdx + 0.5) * cellW}
              y={-10}
              textAnchor="middle"
              fontSize={11}
              fontWeight={600}
              fill={themeTokens.foreground}
            >
              {cLbl}
            </text>
          ))}
          {/* Row headers */}
          {rowCats.map((rLbl, rIdx) => (
            <text
              key={`mc-row-${rLbl}`}
              x={-10}
              y={(rIdx + 0.5) * cellH + 4}
              textAnchor="end"
              fontSize={11}
              fontWeight={600}
              fill={themeTokens.foreground}
            >
              {rLbl}
            </text>
          ))}
          {/* Structured grid cells */}
          {rows.map((r, idx) => {
            const rLbl = String(r[rowField] ?? "");
            const cLbl = String(r[colField] ?? "");
            const rIdx = Math.max(0, rowCats.indexOf(rLbl));
            const cIdx = Math.max(0, colCats.indexOf(cLbl));
            const v = numAt(r, valField, 0);
            const norm = minV < 0 ? Math.abs(v) / maxAbs : maxV === minV ? 0.5 : (v - minV) / (maxV - minV);
            const tone = v < 0 ? negColor : posColor;
            const fill = interpolateOklch(neutralColor, tone)(Math.max(0.12, Math.min(1, norm)));
            const x0 = cIdx * cellW;
            const y0 = rIdx * cellH;
            const cx = x0 + cellW / 2;
            const cy = y0 + cellH / 2;
            const maxR = Math.max(4, Math.min(cellW, cellH) * 0.36);

            return (
              <g
                key={`mc-cell-${idx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: `${rLbl} × ${cLbl}`,
                    pointerX: viewport.plotBox.x + cx,
                    pointerY: viewport.plotBox.y + cy,
                    items: [
                      {
                        seriesId: valField,
                        label: `${rLbl} × ${cLbl}`,
                        color: tone,
                        value: v,
                        formattedValue: formatValue(v, "number")
                      }
                    ]
                  })
                }
              >
                <rect
                  x={x0}
                  y={y0}
                  width={cellW}
                  height={cellH}
                  fill={cellMark === "heatmap" ? fill : themeTokens.background}
                  stroke={themeTokens.axisColor}
                />
                {cellMark === "bubble" && (
                  <circle cx={cx} cy={cy} r={Math.max(3, Math.sqrt(norm) * maxR)} fill={fill} />
                )}
                {cellMark === "bar" && (
                  <rect
                    x={x0 + 6}
                    y={y0 + cellH * 0.25}
                    width={Math.max(3, (cellW - 12) * norm)}
                    height={cellH * 0.5}
                    rx={3}
                    fill={tone}
                  />
                )}
                {cellMark === "pie" && (
                  <path
                    transform={`translate(${cx},${cy})`}
                    d={arcPath({
                      innerRadius: 0,
                      outerRadius: maxR,
                      startAngle: 0,
                      endAngle: Math.max(0.08, norm * Math.PI * 2)
                    })}
                    fill={tone}
                  />
                )}
                {(props.showValues ?? true) && (
                  <text
                    x={cx}
                    y={cellMark === "pie" || cellMark === "bubble" ? y0 + cellH - 5 : cy + 4}
                    textAnchor="middle"
                    fontSize={10.5}
                    fontWeight={600}
                    fill={cellMark === "heatmap" ? accessibleForeground(fill) : themeTokens.foreground}
                  >
                    {Math.abs(v) <= 1 ? v.toFixed(2) : formatValue(v, "compact")}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 18. CyclePlotChart — ECharts `cycle-plot: Cycle Plot`
 * ========================================================================== */
export interface CyclePlotChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly cycleField?: string;
  readonly subField?: string;
  readonly valueField?: string;
}

export function CyclePlotChart<TDatum = Record<string, unknown>>(
  props: CyclePlotChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const cycleField = props.cycleField ?? props._specOverride?.x?.field ?? "month";
  const subField = props.subField ?? props._specOverride?.series[0]?.categoryKey ?? "year";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "cyclePlot",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: cycleField },
        series: [{ id: valField, mark: "cyclePlot", key: valField, categoryKey: subField }]
      },
    [props._specOverride, props.id, props.title, rows, cycleField, subField, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 20, right: 20, bottom: 32, left: 48 } }),
    [width, height]
  );

  const cycles = useMemo(() => [...new Set(rows.map((r) => String(r[cycleField] ?? "")))], [rows, cycleField]);
  const vals = rows.map((r) => numAt(r, valField, 0));
  const minV = vals.length > 0 ? Math.min(...vals) : 0;
  const maxV = vals.length > 0 ? Math.max(...vals) : 1;

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const yScale = scaleLinear({ domain: [minV, maxV === minV ? minV + 1 : maxV], range: [ph, 0], nice: true });
  const laneW = pw / Math.max(1, cycles.length);
  const lineColor = themeTokens.palette[0] ?? "#2563eb";
  const meanColor = themeTokens.palette[2] ?? "#ef4444";

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="cyclePlot"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={cycles.length}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {yScale.ticks(5).map((t) => (
            <g key={`cpy-${t}`}>
              <line x1={0} y1={yScale(t)} x2={pw} y2={yScale(t)} stroke={themeTokens.gridColor} strokeDasharray="3 3" />
              <text x={-8} y={yScale(t) + 4} textAnchor="end" fontSize={10.5} fill={themeTokens.mutedForeground}>
                {formatValue(t, "compact")}
              </text>
            </g>
          ))}
          {cycles.map((cyc, cIdx) => {
            const laneRows = rows.filter((r) => String(r[cycleField] ?? "") === cyc);
            const x0 = cIdx * laneW;
            const innerPad = Math.min(10, laneW * 0.16);
            const mean =
              laneRows.length > 0
                ? laneRows.reduce((a, r) => a + numAt(r, valField, 0), 0) / laneRows.length
                : 0;
            const pts = laneRows.map((r, i) => ({
              px:
                laneRows.length <= 1
                  ? x0 + laneW / 2
                  : x0 + innerPad + (i / (laneRows.length - 1)) * Math.max(2, laneW - innerPad * 2),
              py: yScale(numAt(r, valField, 0)),
              val: numAt(r, valField, 0),
              sub: String(r[subField] ?? i + 1)
            }));
            const d = pts.map((p, i) => `${i === 0 ? "M" : "L"}${p.px.toFixed(1)},${p.py.toFixed(1)}`).join(" ");

            return (
              <g key={`cyc-${cyc}`}>
                {cIdx > 0 && (
                  <line x1={x0} y1={0} x2={x0} y2={ph} stroke={themeTokens.axisColor} strokeOpacity={0.6} />
                )}
                {/* Cycle mean reference bar */}
                <line
                  x1={x0 + innerPad * 0.5}
                  y1={yScale(mean)}
                  x2={x0 + laneW - innerPad * 0.5}
                  y2={yScale(mean)}
                  stroke={meanColor}
                  strokeWidth={2.2}
                />
                {d && <path d={d} fill="none" stroke={lineColor} strokeWidth={1.8} />}
                {pts.map((p, pIdx) => (
                  <circle
                    key={`cp-pt-${cIdx}-${pIdx}`}
                    data-glimmer-role="datum"
                    cx={p.px}
                    cy={p.py}
                    r={2.8}
                    fill={lineColor}
                    onPointerMove={() =>
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: cIdx * 100 + pIdx,
                        focusedSeriesIndex: cIdx,
                        activeXLabel: `${cyc} (${p.sub})`,
                        pointerX: viewport.plotBox.x + p.px,
                        pointerY: viewport.plotBox.y + p.py,
                        items: [
                          {
                            seriesId: valField,
                            label: `${cyc} ${p.sub}`,
                            color: lineColor,
                            value: p.val,
                            formattedValue: formatValue(p.val, "number")
                          },
                          {
                            seriesId: "mean",
                            label: `${cyc} Mean`,
                            color: meanColor,
                            value: mean,
                            formattedValue: formatValue(mean, "number")
                          }
                        ]
                      })
                    }
                  />
                ))}
                <text x={x0 + laneW / 2} y={ph + 20} textAnchor="middle" fontSize={11} fill={themeTokens.mutedForeground}>
                  {cyc}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}
