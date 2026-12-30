import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  BubbleChart,
  BulletChart,
  CalendarChart,
  Chart,
  ChordChart,
  CirclePackingChart,
  DonutChart,
  DumbbellChart,
  GaugeChart,
  Grid,
  Legend,
  LineChart,
  LineSeries,
  LollipopChart,
  RadarChart,
  ReferenceLine,
  RidgelineChart,
  SankeyChart,
  SlopeChart,
  Sparkline,
  StreamingChart,
  Tooltip,
  TreeChart,
  TreemapChart,
  ViolinChart,
  XAxis,
  YAxis,
  createTypedChart,
  extractChartSpec
} from "@glimmercn/react";
import { getPreviewFixture, type ChartDigest } from "@glimmercn/digest";

afterEach(() => {
  cleanup();
});

const SAMPLE_METRICS = [
  { month: "Jan", revenue: 120_000, cost: 80_000 },
  { month: "Feb", revenue: 145_000, cost: 84_000 },
  { month: "Mar", revenue: 170_000, cost: 89_000 }
] as const;

describe("@glimmercn/react", () => {
  it("renders identical SVG geometry, data-glimmer-* selectors, and ChartDigest between TSX and <Chart spec>", () => {
    const tsxEl = (
      <LineChart id="parity-test" data={SAMPLE_METRICS} title="Revenue vs Cost" width={640} height={320}>
        <Grid />
        <XAxis field="month" />
        <YAxis unit="USD" format="currency-compact" />
        <LineSeries field="revenue" label="Revenue" curve="monotoneX" showDots />
        <LineSeries field="cost" label="Operating Cost" curve="monotoneX" strokeDasharray="4 4" />
        <ReferenceLine y={100_000} label="Break-even" />
        <Tooltip />
        <Legend />
      </LineChart>
    );

    const extractedSpec = extractChartSpec(tsxEl);
    expect(extractedSpec).not.toBeNull();
    expect(extractedSpec?.series.length).toBe(2);

    const tsxRender = render(tsxEl);
    const tsxRoot = tsxRender.container.querySelector("[data-glimmer-chart='parity-test']")!;
    expect(tsxRoot.getAttribute("data-glimmer-kind")).toBe("cartesian");
    expect(tsxRoot.getAttribute("data-glimmer-status")).toBe("ready");

    const tsxPaths = [...tsxRender.container.querySelectorAll("[data-glimmer-role='series'] path")].map((p) =>
      p.getAttribute("d")
    );
    const tsxDigestEl = tsxRender.container.querySelector("script[type='application/glimmer+json']")!;
    const tsxDigest = JSON.parse(tsxDigestEl.textContent ?? "{}") as ChartDigest;
    expect(tsxDigest.series[0]?.max?.y).toBe(170_000);
    cleanup();

    const specRender = render(<Chart spec={extractedSpec!} width={640} height={320} />);
    const specPaths = [...specRender.container.querySelectorAll("[data-glimmer-role='series'] path")].map((p) =>
      p.getAttribute("d")
    );
    const specDigestEl = specRender.container.querySelector("script[type='application/glimmer+json']")!;
    const specDigest = JSON.parse(specDigestEl.textContent ?? "{}") as ChartDigest;

    expect(specPaths).toEqual(tsxPaths);
    expect(specDigest.caption).toBe(tsxDigest.caption);
    expect(specDigest.series).toEqual(tsxDigest.series);
  });

  it("supports WCAG roving keyboard focus, ARIA live announcements, and interactive legend toggling", () => {
    const Typed = createTypedChart<(typeof SAMPLE_METRICS)[number]>();
    const { container } = render(
      <Typed.LineChart id="a11y-chart" data={SAMPLE_METRICS} title="Keyboard Chart" width={600} height={300}>
        <Typed.XAxis field="month" />
        <Typed.YAxis format="compact" />
        <Typed.LineSeries field="revenue" label="Revenue" />
        <Typed.LineSeries field="cost" label="Cost" />
        <Typed.Tooltip />
        <Typed.Legend />
      </Typed.LineChart>
    );

    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("role")).toBe("graphics-document");
    expect(svg.getAttribute("aria-roledescription")).toBe("chart");

    const chartRoot = container.querySelector("[data-glimmer-chart='a11y-chart']")!;
    fireEvent.keyDown(chartRoot, { key: "ArrowRight" });

    const liveStatus = container.querySelector("[role='status']")!;
    expect(liveStatus.textContent).toContain("Jan");
    expect(liveStatus.textContent).toContain("Revenue");

    fireEvent.keyDown(chartRoot, { key: "End" });
    expect(liveStatus.textContent).toContain("Mar");

    // Toggle 'cost' series off via interactive legend button
    const costLegendBtn = container.querySelector("[data-glimmer-legend-item='cost']")!;
    expect(costLegendBtn.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(costLegendBtn);
    expect(costLegendBtn.getAttribute("aria-pressed")).toBe("false");
    expect(container.querySelector("[data-glimmer-series='cost']")).toBeNull();

    fireEvent.keyDown(chartRoot, { key: "Escape" });
    expect(liveStatus.textContent).toBe("");
  });

  it("renders self-healing diagnostic callout above SVG without native <title> tooltips, bunched Y ticks, or foreignObject legend overlap", () => {
    const diagFixture = getPreviewFixture("diagnostic-self-healing")!;
    const { container } = render(<Chart spec={diagFixture.spec} width={600} height={280} />);

    const root = container.querySelector("[data-glimmer-chart]")!;
    expect(root.getAttribute("data-glimmer-status")).toBe("degraded");
    const alert = container.querySelector("[data-glimmer-role='diagnostic-banner']")!;
    expect(alert.textContent).toContain("GLIMMER_MISSING_FIELD_KEY");
    expect(alert.textContent).toContain("totalRevenue");

    // 1. Diagnostic banner must NOT be positioned inside the SVG wrapper overlapping the plot
    const svg = container.querySelector("svg")!;
    expect(svg.parentElement?.contains(alert)).toBe(false);

    // 2. Zero native <svg><title> elements (prevents OS browser tooltip popup over Glimmer <Tooltip>)
    expect(svg.querySelector("title")).toBeNull();
    expect(svg.getAttribute("aria-labelledby")).toBeTruthy();

    // 3. Y-axis tick <g transform="translate(0,y)"> elements must maintain >= 17px vertical pixel separation
    const yTickGroups = [...svg.querySelectorAll("[data-glimmer-role='y-axis'] g[transform]")];
    const yCoords = yTickGroups
      .map((el) => {
        const m = /translate\(0,([0-9.-]+)\)/.exec(el.getAttribute("transform") ?? "");
        return m ? Number(m[1]) : NaN;
      })
      .filter(Number.isFinite);
    expect(yCoords.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < yCoords.length; i++) {
      expect(Math.abs(yCoords[i]! - yCoords[i - 1]!)).toBeGreaterThanOrEqual(16.9);
    }

    // 4. Legends render in HTML footer outside <svg> (zero <foreignObject> legend overlays)
    cleanup();
    const multiSeries = render(
      <LineChart id="legend-flow-test" data={SAMPLE_METRICS} width={640} height={300}>
        <XAxis field="month" label="Reporting Month" />
        <YAxis />
        <LineSeries field="revenue" label="Revenue" />
        <LineSeries field="cost" label="Operating Cost" />
        <Legend />
      </LineChart>
    );
    const legendEl = multiSeries.container.querySelector("[data-glimmer-role='legend']")!;
    expect(legendEl).not.toBeNull();
    expect(multiSeries.container.querySelector("svg foreignObject")).toBeNull();
    expect(multiSeries.container.querySelector("svg")!.contains(legendEl)).toBe(false);
    cleanup();

    const empty = render(<LineChart id="empty-test" data={[]} width={500} height={240} />);
    expect(
      empty.container.querySelector("[data-glimmer-chart='empty-test']")?.getAttribute("data-glimmer-status")
    ).toBe("empty");
    expect(empty.container.querySelector("[data-glimmer-role='empty-state']")?.textContent).toContain(
      "No data"
    );
  });

  it("renders all 11 new chart types (Gauge, Pack, Tree, Chord, Bubble, Lollipop, Dumbbell, Slope, Violin, Ridgeline, Calendar) via TSX and <Chart spec>", () => {
    const newFixtureIds = [
      "gauge-slo-health",
      "bubble-saas-efficiency",
      "lollipop-framework-bench",
      "dumbbell-latency-migration",
      "slope-arr-shift",
      "violin-inference-latency",
      "ridgeline-hourly-traffic",
      "pack-module-footprint",
      "tree-agent-execution",
      "chord-service-mesh",
      "calendar-release-velocity"
    ] as const;

    for (const fxId of newFixtureIds) {
      const fx = getPreviewFixture(fxId)!;
      expect(fx).toBeDefined();
      const r = render(<Chart spec={fx.spec} width={660} height={330} />);
      const root = r.container.querySelector("[data-glimmer-chart]")!;
      expect(root.getAttribute("data-glimmer-status")).toBe("ready");
      expect(root.getAttribute("data-glimmer-kind")).toBe(fx.spec.kind);
      expect(r.container.querySelector("svg title")).toBeNull();
      expect(r.container.querySelectorAll("[data-glimmer-role='datum']").length).toBeGreaterThan(0);
      cleanup();
    }

    // Direct TSX component invocations + extractChartSpec roundtrip
    const directElements: React.ReactElement[] = [
      <GaugeChart key="gauge" title="Uptime" value={99.2} min={0} max={100} target={95} ranges={[70, 90, 100]} width={480} height={260} />,
      <CirclePackingChart
        key="pack"
        title="Modules"
        root={{ name: "root", children: [{ name: "core", value: 12 }, { name: "ui", value: 8 }] }}
        width={480}
        height={320}
      />,
      <TreeChart
        key="tree"
        title="Topology"
        root={{ name: "Agent", children: [{ name: "ToolA" }, { name: "ToolB" }] }}
        width={520}
        height={300}
      />,
      <ChordChart
        key="chord"
        title="RPC"
        names={["API", "Auth", "DB"]}
        matrix={[
          [0, 15, 25],
          [8, 0, 12],
          [4, 6, 0]
        ]}
        width={520}
        height={340}
      />,
      <BubbleChart
        key="bubble"
        title="Efficiency"
        data={[
          { name: "A", x: 20, y: 30, size: 120, group: "Core" },
          { name: "B", x: 45, y: 18, size: 80, group: "AI" }
        ]}
        categoryField="group"
        width={560}
        height={320}
      />,
      <LollipopChart
        key="lollipop"
        title="Ranking"
        layout="horizontal"
        data={[
          { engine: "glimmer", score: 98 },
          { engine: "legacy", score: 54 }
        ]}
        categoryField="engine"
        valueField="score"
        width={540}
        height={280}
      />,
      <DumbbellChart
        key="dumbbell"
        title="Before vs After"
        data={[
          { svc: "Auth", before: 120, after: 32 },
          { svc: "Search", before: 210, after: 68 }
        ]}
        categoryField="svc"
        startField="before"
        endField="after"
        width={560}
        height={280}
      />,
      <SlopeChart
        key="slope"
        title="FY24 to FY26"
        data={[
          { seg: "Cloud", y24: 180, y26: 340 },
          { seg: "Legacy", y24: 220, y26: 140 }
        ]}
        categoryField="seg"
        startField="y24"
        endField="y26"
        width={540}
        height={300}
      />,
      <ViolinChart
        key="violin"
        title="TTFT"
        data={[
          { tier: "GPU", samples: [14, 16, 18, 19, 21, 25] },
          { tier: "CPU", samples: [44, 52, 58, 63, 71, 84] }
        ]}
        categoryField="tier"
        valueField="samples"
        width={560}
        height={300}
      />,
      <RidgelineChart
        key="ridgeline"
        title="Regional Density"
        data={[
          { region: "US", samples: [11, 13, 15, 16, 18, 22] },
          { region: "EU", samples: [18, 21, 23, 25, 29, 34] }
        ]}
        categoryField="region"
        valueField="samples"
        width={560}
        height={300}
      />,
      <CalendarChart
        key="calendar"
        title="Commits"
        data={[
          { date: "2026-01-05", count: 8 },
          { date: "2026-01-06", count: 14 },
          { date: "2026-01-07", count: 5 }
        ]}
        dateField="date"
        valueField="count"
        width={640}
        height={180}
      />
    ];

    for (const el of directElements) {
      const r = render(el);
      const root = r.container.querySelector("[data-glimmer-chart]")!;
      expect(root.getAttribute("data-glimmer-status")).toBe("ready");
      expect(r.container.querySelectorAll("[data-glimmer-role='datum']").length).toBeGreaterThan(0);
      cleanup();
    }

    expect(extractChartSpec(<GaugeChart value={88} title="SLO" />)?.kind).toBe("gauge");
    expect(extractChartSpec(<BubbleChart data={[{ x: 1, y: 2, size: 3 }]} />)?.kind).toBe("bubble");
    expect(extractChartSpec(<CalendarChart data={[{ date: "2026-01-05", value: 4 }]} />)?.kind).toBe("calendar");
  });

  it("renders Donut, Radar, Treemap, Sankey, Sparkline, Bullet, and StreamingChart cleanly", () => {
    const donut = getPreviewFixture("donut-traffic-share")!;
    const radar = getPreviewFixture("radar-model-eval")!;
    const treemap = getPreviewFixture("treemap-bundle-budget")!;
    const sankey = getPreviewFixture("sankey-energy-flow")!;
    const bullet = getPreviewFixture("bullet-slo-attainment")!;

    for (const fx of [donut, radar, treemap, sankey, bullet]) {
      const r = render(<Chart spec={fx.spec} width={640} height={320} />);
      const root = r.container.querySelector("[data-glimmer-chart]")!;
      expect(root.getAttribute("data-glimmer-status")).toBe("ready");
      expect(r.container.querySelectorAll("[data-glimmer-role='datum']").length).toBeGreaterThan(0);
      cleanup();
    }

    const sp = render(
      <Sparkline data={[{ v: 10 }, { v: 25 }, { v: 19 }, { v: 34 }]} field="v" width={180} height={48} />
    );
    expect(sp.container.querySelector("[data-glimmer-kind='sparkline']")).not.toBeNull();
    cleanup();

    const stream = render(
      <StreamingChart
        partialJson={`{"kind":"cartesian","title":"Live Stream","data":[{"x":"A","y":10},{"x":"B","y":20}],"x":{"field":"x"},"series":[{"mark":"line","key":"y"`}
        width={480}
        height={240}
      />
    );
    expect(stream.container.querySelector("[data-glimmer-streaming='partial']")).not.toBeNull();
    expect(stream.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(2);

    // Unused direct imports check
    expect(typeof DonutChart).toBe("function");
    expect(typeof RadarChart).toBe("function");
    expect(typeof TreemapChart).toBe("function");
    expect(typeof SankeyChart).toBe("function");
    expect(typeof BulletChart).toBe("function");
  });
});
