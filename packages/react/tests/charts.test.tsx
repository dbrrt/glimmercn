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
  extractChartSpec,
  StreamgraphChart,
  RangeAreaChart,
  ColumnRangeChart,
  ParetoChart,
  VariwideChart,
  MarimekkoChart,
  WindbarbChart,
  VectorChart,
  ParallelCoordinatesChart,
  TilemapChart,
  TimelineChart,
  Bar3DChart,
  PyramidChart,
  VariablePieChart,
  Pie3DChart,
  VennChart,
  WordCloudChart,
  PictorialChart,
  PackedBubbleChart,
  NetworkGraph,
  OrganizationChart,
  ArcDiagramChart,
  DependencyWheelChart,
  DrilldownChart,
  StockChart,
  OhlcChart,
  HeikinAshiChart,
  KagiChart,
  RenkoChart,
  MapChart,
  GanttChart,
  FunnelChart,
  RadialBarChart,
  KpiCard,
  DataGrid,
  BeeswarmChart,
  RaincloudChart,
  IcicleChart,
  FlameChart,
  WaffleChart,
  UnitChart,
  PolarAreaChart,
  BarChart,
  BarSeries,
  Brush,
  ChartDashboardProvider,
  ChartExportToolbar,
  DashboardGrid,
  exportChartCsv,
  extractDigestFromElement,
  serializeChartSvg,
  QuadrantChart,
  RangeBarChart,
  HorizontalRangeBarChart,
  RadialColumnChart,
  ConeFunnelChart,
  LinearGaugeChart,
  RadarLineChart,
  RadarAreaChart,
  NightingaleChart,
  HorizontalBarChart,
  HorizontalBoxPlotChart,
  HorizontalWaterfallChart,
  HollowCandlestickChart,
  HlcChart,
  MapShapeChart,
  MapLineChart,
  MapMarkerChart,
  BumpChart,
  PolarLineChart,
  BarRaceChart,
  HalfDonutChart,
  NestedPieChart,
  EffectScatterChart,
  ScatterRegressionChart,
  SingleAxisScatterChart,
  ScatterMatrixChart,
  HexbinChart,
  PolarHeatmapChart,
  CircularGraphChart,
  RadialTreeChart,
  RingGaugeChart,
  PictorialBarChart,
  ThemeRiverChart,
  MatrixChart,
  CyclePlotChart,
  Scatter3DChart,
  Line3DChart,
  Surface3DChart,
  Bar3DGridChart,
  Globe3DChart,
  FlowFieldChart,
  LinesChart,
  ProfileChart,
  ErrorBarChart,
  ProfitChart,
  ContourChart,
  StageChart,
  SegmentedDonutChart,
  LiquidFillChart,
  CalendarPieChart,
  CartesianGraphChart,
  OrthogonalTreeChart,
  SpeedometerGaugeChart,
  GradeGaugeChart,
  Map3DChart,
  Polygons3DChart,
  Graph3DChart,
  ChoroplethMap,
  BubbleMap,
  DagChart,
  ExecutionGraph,
  RocPrChart,
  CalibrationChart,
  ConfusionMatrix,
  HorizonChart,
  EventStrip,
  StatusTimelineChart,
  QuantileHeatmap,
  SloBurnChart,
  DataStory,
  StoryStep
} from "@glimmercn/react";
import type { TopoJsonTopology } from "@glimmercn/primitives";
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

  it("streams a stacked chart without regressing or flashing errors between chunks", () => {
    const json = JSON.stringify(getPreviewFixture("area-stacked-cloud")!.spec, null, 2);
    const view = render(<StreamingChart partialJson="{" width={480} height={240} />);
    let drawnSeries = 0;
    let rows = 0;
    for (let end = 2; end <= json.length; end += 3) {
      view.rerender(<StreamingChart partialJson={json.slice(0, end)} width={480} height={240} />);
      const script = view.container.querySelector("script[data-glimmer-digest]")!;
      const digest = JSON.parse(script.textContent!) as ChartDigest;
      expect(digest.diagnostics.filter((d) => d.severity === "error"), `prefix ${end}`).toEqual([]);
      if (digest.status === "empty") {
        expect(drawnSeries, `prefix ${end}`).toBe(0);
        continue;
      }
      expect(digest.series.length).toBeGreaterThanOrEqual(drawnSeries);
      drawnSeries = digest.series.length;
      const count = digest.series[0]?.count ?? 0;
      expect(count).toBeGreaterThanOrEqual(rows);
      rows = count;
    }
    view.rerender(<StreamingChart partialJson={json} width={480} height={240} />);
    expect(view.container.querySelector("[data-glimmer-streaming='complete']")).not.toBeNull();
  });

  it("renders all Highcharts Core parity charts directly and via <Chart spec>", () => {
    const cartesianSamples = [
      <StreamgraphChart key="sg" data={[{ month: "Jan", a: 10, b: 20 }, { month: "Feb", a: 18, b: 14 }]} />,
      <RangeAreaChart key="ra" data={[{ x: "Jan", low: 10, high: 25 }, { x: "Feb", low: 14, high: 30 }]} />,
      <ColumnRangeChart key="cr" data={[{ x: "Jan", low: 5, high: 18 }, { x: "Feb", low: 8, high: 22 }]} />,
      <ParetoChart key="pa" data={[{ reason: "Bug", count: 50 }, { reason: "UX", count: 30 }, { reason: "Perf", count: 20 }]} />,
      <VariwideChart key="vw" data={[{ country: "US", value: 80, width: 40 }, { country: "EU", value: 65, width: 35 }]} />,
      <MarimekkoChart key="mk" data={[{ seg: "SMB", a: 40, b: 60 }, { seg: "Ent", a: 70, b: 30 }]} />,
      <WindbarbChart key="wb" data={[{ time: "09:00", speed: 15, direction: 90 }, { time: "12:00", speed: 25, direction: 180 }]} />,
      <VectorChart key="vc" data={[{ x: 1, y: 2, length: 5, direction: 45 }, { x: 3, y: 4, length: 8, direction: 135 }]} />,
      <ParallelCoordinatesChart key="pc" data={[{ hp: 120, mpg: 30, weight: 2800 }, { hp: 240, mpg: 20, weight: 3600 }]} />,
      <TilemapChart key="tm" data={[{ x: 0, y: 0, value: 12, label: "A1" }, { x: 1, y: 0, value: 42, label: "B1" }]} />,
      <TimelineChart key="tl" data={[{ date: "2026-01", label: "Alpha" }, { date: "2026-03", label: "Beta" }]} />,
      <Bar3DChart key="b3" data={[{ cat: "Q1", value: 40 }, { cat: "Q2", value: 65 }]} />,
      <PyramidChart key="py" data={[{ name: "Leads", value: 100 }, { name: "Sales", value: 30 }]} />,
      <VariablePieChart key="vp" data={[{ name: "North", value: 40, size: 80 }, { name: "South", value: 60, size: 30 }]} />,
      <Pie3DChart key="p3" data={[{ name: "A", value: 60 }, { name: "B", value: 40 }]} />,
      <VennChart key="vn" sets={[{ sets: ["A"], value: 12 }, { sets: ["B"], value: 9 }, { sets: ["A", "B"], value: 4 }]} />,
      <WordCloudChart key="wc" data={[{ text: "Glimmer", weight: 90 }, { text: "Charts", weight: 70 }]} />,
      <PictorialChart key="pi" data={[{ name: "Desktop", value: 72 }, { name: "Mobile", value: 48 }]} />,
      <PackedBubbleChart key="pb" data={[{ name: "Alpha", value: 50, group: "G1" }, { name: "Beta", value: 30, group: "G2" }]} />,
      <NetworkGraph key="ng" nodes={[{ id: "n1" }, { id: "n2" }]} links={[{ source: "n1", target: "n2" }]} />,
      <OrganizationChart key="og" root={{ id: "ceo", name: "CEO", children: [{ id: "eng", name: "VP Eng" }] }} />,
      <ArcDiagramChart key="ad" nodes={[{ id: "a" }, { id: "b" }]} links={[{ source: "a", target: "b", weight: 5 }]} />,
      <DependencyWheelChart key="dw" matrix={[[0, 10], [8, 0]]} names={["A", "B"]} />
    ];

    for (const el of cartesianSamples) {
      const view = render(el);
      expect(view.container.querySelector("[data-glimmer-chart]")).not.toBeNull();
      expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length).toBeGreaterThan(0);
      expect(
        view.container.querySelector("[data-glimmer-role='diagnostic-banner']")?.textContent ?? null,
        String(el.key)
      ).toBeNull();
      if (el.type === WordCloudChart) expect(view.container.textContent).toContain("Glimmer");
      cleanup();
    }

    const drill = render(
      <DrilldownChart
        spec={{
          kind: "cartesian",
          title: "Sales",
          data: [{ cat: "North", value: 100 }],
          x: { field: "cat" },
          series: [{ id: "value", mark: "bar", key: "value" }],
          drilldown: { North: { title: "North Cities", data: [{ cat: "NYC", value: 60 }] } }
        }}
      />
    );
    expect(drill.container.querySelector("[data-glimmer-role='drilldown-container']")).not.toBeNull();
    fireEvent.click(drill.getByRole("button", { name: "North" }));
    expect(drill.container.textContent).toContain("North Cities");
    cleanup();

    // Spec dispatch check for new Core kinds
    const streamViaSpec = render(
      <Chart
        spec={{
          kind: "streamgraph",
          data: [{ x: "Jan", a: 10, b: 15 }, { x: "Feb", a: 20, b: 25 }],
          x: { field: "x" },
          series: [{ id: "a", mark: "streamgraph", key: "a" }, { id: "b", mark: "streamgraph", key: "b" }]
        }}
      />
    );
    expect(streamViaSpec.container.querySelector("[data-glimmer-kind='streamgraph']")).not.toBeNull();
  });

  it("renders StockChart with indicators, flags, range presets, percent compare, and series modes", () => {
    const ohlc = Array.from({ length: 30 }, (_, i) => ({
      date: `2026-01-${String(i + 1).padStart(2, "0")}`,
      open: 100 + i,
      high: 104 + i,
      low: 98 + i,
      close: 102 + i,
      volume: 1000 + i * 25
    }));

    const view = render(
      <StockChart
        title="ACME"
        data={ohlc}
        indicators={["sma", "ema", "bollinger", "vwap", "rsi", "macd"]}
        stockFlags={[{ date: "2026-01-15", title: "E", text: "Earnings" }]}
      />
    );

    expect(view.container.querySelector("[data-glimmer-kind='stock']")).not.toBeNull();
    expect(view.container.querySelector("[data-glimmer-indicator='sma']")).not.toBeNull();
    expect(view.container.querySelector("[data-glimmer-indicator='rsi']")).not.toBeNull();
    expect(view.container.querySelector("[data-glimmer-indicator='macd']")).not.toBeNull();
    expect(view.container.querySelector("[data-glimmer-role='stock-flag']")).not.toBeNull();
    expect(view.container.querySelector("[data-glimmer-role='stock-navigator']")).not.toBeNull();

    // Switch range preset & % compare & modes
    fireEvent.click(view.container.querySelector("[data-glimmer-stock-range='1M']")!);
    fireEvent.click(view.container.querySelector("[data-glimmer-stock-compare='true']")!);
    expect(view.container.textContent).toContain("%");
    fireEvent.click(view.container.querySelector("[data-glimmer-stock-compare='true']")!);
    fireEvent.click(view.container.querySelector("[data-glimmer-stock-mode='heikinAshi']")!);
    fireEvent.click(view.container.querySelector("[data-glimmer-stock-mode='kagi']")!);
    fireEvent.click(view.container.querySelector("[data-glimmer-stock-mode='renko']")!);
    fireEvent.click(view.container.querySelector("[data-glimmer-stock-mode='pointAndFigure']")!);
    expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length).toBeGreaterThan(0);
  });

  it("changes period via presets, grouping, and navigator drag without x-axis/sub-pane overlap", () => {
    const longOhlc = Array.from({ length: 420 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 1, 5 - (419 - i))).toISOString().slice(0, 10),
      open: 100 + i * 0.1,
      high: 103 + i * 0.1,
      low: 98 + i * 0.1,
      close: 101 + i * 0.1,
      volume: 10_000 + i * 100
    }));

    const view = render(
      <StockChart
        title="Period Test"
        data={longOhlc}
        width={780}
        height={440}
        indicators={["rsi"]}
      />
    );

    expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(420);

    // X-axis tick text should sit above the RSI sub-pane box
    const xAxisTexts = view.container.querySelectorAll("[data-glimmer-role='x-axis'] text");
    const rsiRect = view.container.querySelector("[data-glimmer-indicator='rsi'] rect")!;
    const xTickY = Number(xAxisTexts[0]!.getAttribute("y"));
    const rsiTopY = Number(rsiRect.getAttribute("y"));
    expect(rsiTopY).toBeGreaterThan(xTickY);

    // Period presets slice to distinct bar counts
    fireEvent.click(view.container.querySelector("[data-glimmer-stock-range='1Y']")!);
    expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(366);

    fireEvent.click(view.container.querySelector("[data-glimmer-stock-range='6M']")!);
    expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(181);

    fireEvent.click(view.container.querySelector("[data-glimmer-stock-range='3M']")!);
    expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(91);

    fireEvent.click(view.container.querySelector("[data-glimmer-stock-range='YTD']")!);
    expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(36);

    fireEvent.click(view.container.querySelector("[data-glimmer-stock-range='1M']")!);
    expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(31);

    // Preserves active period when switching grouping
    fireEvent.click(view.container.querySelector("[data-glimmer-stock-grouping='week']")!);
    const weekly1MCount = view.container.querySelectorAll("[data-glimmer-role='datum']").length;
    expect(weekly1MCount).toBeLessThan(10);
    fireEvent.click(view.container.querySelector("[data-glimmer-stock-range='All']")!);
    expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length).toBeGreaterThan(50);

    // Switch back to Raw & test navigator dragging
    fireEvent.click(view.container.querySelector("[data-glimmer-stock-grouping='none']")!);
    expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(420);

    const firePointer = (
      target: Element | Window,
      type: "pointerdown" | "pointermove" | "pointerup",
      clientX: number
    ) => {
      fireEvent(target, new MouseEvent(type, { bubbles: true, clientX }));
    };

    const leftHandle = view.container.querySelector("[data-glimmer-stock-nav='left']")!;
    firePointer(leftHandle, "pointerdown", 0);
    firePointer(window, "pointermove", 350);
    firePointer(window, "pointerup", 350);
    const narrowedCount = view.container.querySelectorAll("[data-glimmer-role='datum']").length;
    expect(narrowedCount).toBeLessThan(420);
    expect(narrowedCount).toBeGreaterThan(10);

    // Drag right handle inward and selection window
    const rightHandle = view.container.querySelector("[data-glimmer-stock-nav='right']")!;
    firePointer(rightHandle, "pointerdown", 700);
    firePointer(window, "pointermove", 560);
    firePointer(window, "pointerup", 560);
    const bothTrimmedCount = view.container.querySelectorAll("[data-glimmer-role='datum']").length;
    expect(bothTrimmedCount).toBeLessThan(narrowedCount);

    // Double-click navigator resets to All
    const navGroup = view.container.querySelector("[data-glimmer-role='stock-navigator']")!;
    fireEvent.doubleClick(navGroup);
    expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(420);
  });

  it("renders MapChart (choropleth, mappoint, flowmap) and handles zoom controls", () => {
    const view = render(
      <MapChart
        title="Global Revenue"
        data={[
          { code: "NA", value: 420 },
          { code: "EU", value: 310 },
          { code: "AS", value: 510 }
        ]}
      />
    );

    expect(view.container.querySelector("[data-glimmer-kind='map']")).not.toBeNull();
    expect(view.container.querySelectorAll("[data-glimmer-region]").length).toBe(6);
    expect(view.container.querySelector("[data-glimmer-role='map-legend']")).not.toBeNull();

    fireEvent.click(view.container.querySelector("[data-glimmer-map-zoom='in']")!);
    expect(view.container.textContent).toContain("135%");
    fireEvent.click(view.container.querySelector("[data-glimmer-map-zoom='reset']")!);
    expect(view.container.textContent).toContain("100%");
    cleanup();

    const flowView = render(
      <Chart
        spec={{
          kind: "map",
          data: [
            { from: "NA", to: "EU", value: 80 },
            { lon: -74, lat: 40.7, name: "NYC", value: 90 }
          ],
          series: [{ id: "value", mark: "flowmap", key: "value" }]
        }}
      />
    );
    expect(flowView.container.querySelectorAll("[data-glimmer-role='datum']").length).toBeGreaterThan(6);
  });

  it("renders MapChart clusters, wheel/dblclick zoom, log & stepped color axes, IDW geoheatmap, and spiderMap", () => {
    // Marker clusters + click-to-zoom + wheel/dblclick zoom + stepped color axis
    const clusterView = render(
      <MapChart
        title="Clustered Map"
        mode="mappoint"
        clusterMarkers
        colorAxisScale="stepped"
        colorAxisSteps={4}
        data={[
          { lon: -74.0, lat: 40.7, name: "NYC", value: 100 },
          { lon: -73.8, lat: 40.8, name: "Queens", value: 80 },
          { lon: 139.69, lat: 35.68, name: "Tokyo", value: 200 }
        ]}
      />
    );
    const clusterEl = clusterView.container.querySelector("[data-glimmer-role='map-cluster']")!;
    expect(clusterEl).not.toBeNull();
    expect(clusterEl.getAttribute("data-glimmer-cluster-count")).toBe("2");
    expect(clusterView.container.querySelectorAll("[data-glimmer-role='map-legend-step']").length).toBe(4);
    expect(clusterView.container.querySelector("[data-glimmer-legend-scale='stepped']")).not.toBeNull();
    expect(clusterView.container.querySelector("[data-glimmer-chart]")?.getAttribute("data-glimmer-status")).toBe("ready");
    expect(clusterView.container.querySelector("[data-glimmer-role='diagnostic-banner']")).toBeNull();

    fireEvent.click(clusterEl);
    expect(clusterView.container.textContent).toContain("165%");

    const plotArea = clusterView.container.querySelector("[data-glimmer-role='plot-area']")!;
    fireEvent.wheel(plotArea, { deltaY: -100 });
    expect(Number(plotArea.getAttribute("data-glimmer-zoom"))).toBeGreaterThan(1.65);
    fireEvent.doubleClick(plotArea);
    expect(Number(plotArea.getAttribute("data-glimmer-zoom"))).toBeGreaterThan(2);
    cleanup();

    // Interpolated geoheatmap + log color axis
    const heatView = render(
      <MapChart
        title="IDW Geo Heatmap"
        mode="interpolatedHeatmap"
        colorAxisScale="log"
        data={[
          { lon: -74.0, lat: 40.7, name: "NYC", value: 10 },
          { lon: 2.35, lat: 48.85, name: "Paris", value: 100 },
          { lon: 139.69, lat: 35.68, name: "Tokyo", value: 1000 }
        ]}
      />
    );
    expect(heatView.container.querySelector("[data-glimmer-role='geoheatmap-grid']")).not.toBeNull();
    expect(heatView.container.querySelectorAll("[data-glimmer-role='geoheatmap-cell']").length).toBeGreaterThan(0);
    expect(heatView.container.querySelector("[data-glimmer-legend-scale='log']")).not.toBeNull();
    expect(heatView.container.querySelector("[data-glimmer-chart]")?.getAttribute("data-glimmer-status")).toBe("ready");
    expect(heatView.container.querySelector("[data-glimmer-role='diagnostic-banner']")).toBeNull();
    cleanup();

    // SpiderMap (hub-to-spoke + overlapping marker spiderfying)
    const spiderView = render(
      <MapChart
        title="Spider Map"
        mode="spiderMap"
        data={[
          { lon: 2.35, lat: 48.85, name: "Paris Hub", value: 300, hub: true },
          { lon: -74.0, lat: 40.7, name: "NYC", value: 150 },
          { lon: -74.02, lat: 40.72, name: "Jersey City", value: 90 }
        ]}
      />
    );
    expect(spiderView.container.querySelector("[data-glimmer-role='map-spider']")).not.toBeNull();
    expect(spiderView.container.querySelectorAll("[data-glimmer-role='map-spoke']").length).toBeGreaterThan(0);
    expect(spiderView.container.querySelectorAll("[data-glimmer-role='map-hub']").length).toBeGreaterThan(0);
    expect(spiderView.container.querySelector("[data-glimmer-chart]")?.getAttribute("data-glimmer-status")).toBe("ready");
    expect(spiderView.container.querySelector("[data-glimmer-role='diagnostic-banner']")).toBeNull();
    cleanup();

    // Coordinate-only points without string label field
    const coordOnlyView = render(
      <MapChart
        title="Coordinate-Only Heatmap"
        mode="interpolatedHeatmap"
        data={[
          { lon: -74.0, lat: 40.7, value: 12 },
          { lon: 2.35, lat: 48.85, value: 120 }
        ]}
      />
    );
    expect(coordOnlyView.container.querySelector("[data-glimmer-chart]")?.getAttribute("data-glimmer-status")).toBe("ready");
    expect(coordOnlyView.container.querySelector("[data-glimmer-role='diagnostic-banner']")).toBeNull();
    const heatSpec = extractChartSpec(
      <MapChart
        title="IDW Geo Heatmap"
        mode="interpolatedHeatmap"
        colorAxisScale="log"
        data={[{ lon: -74.0, lat: 40.7, name: "New York", value: 12 }]}
      />
    );
    expect(heatSpec?.x?.field).toBe("name");
  });

  it("renders GanttChart with TreeGrid collapse, milestones, dependencies, and today marker", () => {
    const view = render(
      <GanttChart
        title="Launch Plan"
        todayMarker="2026-01-06"
        tasks={[
          { id: "phase1", name: "Engineering", start: "2026-01-01", end: "2026-01-12", progress: 0.6 },
          { id: "t1", name: "API", start: "2026-01-01", end: "2026-01-05", progress: 1, parentId: "phase1" },
          { id: "t2", name: "UI", start: "2026-01-05", end: "2026-01-10", progress: 0.5, parentId: "phase1", dependency: "t1" },
          { id: "m1", name: "GA", start: "2026-01-12", end: "2026-01-12", milestone: true, dependency: "t2" }
        ]}
      />
    );

    expect(view.container.querySelector("[data-glimmer-kind='gantt']")).not.toBeNull();
    expect(view.container.querySelectorAll("[data-glimmer-role='gantt-row']").length).toBe(4);
    expect(view.container.querySelectorAll("[data-glimmer-role='gantt-dependency']").length).toBe(2);
    expect(view.container.querySelector("[data-glimmer-role='gantt-today']")).not.toBeNull();

    // Collapse parent row hides children
    fireEvent.click(view.container.querySelector("[data-glimmer-gantt-toggle='phase1']")!);
    expect(view.container.querySelectorAll("[data-glimmer-role='gantt-row']").length).toBe(2);
  });

  it("renders GanttChart drag move/resize with onTaskChange, navigator, multi-column axis, and resource view", () => {
    const changes: { id: string; start: string | number; end: string | number }[] = [];
    const view = render(
      <GanttChart
        title="Enhanced Gantt"
        showNavigator
        onTaskChange={(updated) => {
          changes.push({ id: updated.id, start: updated.start, end: updated.end });
        }}
        tasks={[
          { id: "a1", name: "API", start: "2026-01-01", end: "2026-01-06", progress: 1, resource: "Platform" },
          { id: "a2", name: "Auth", start: "2026-01-08", end: "2026-01-14", progress: 0.5, resource: "Platform" },
          { id: "u1", name: "UI", start: "2026-01-04", end: "2026-01-12", progress: 0.7, resource: "Frontend" }
        ]}
      />
    );

    // Multi-column grid axis & navigator present
    expect(view.container.querySelector("[data-glimmer-role='gantt-super-header']")).not.toBeNull();
    expect(view.container.querySelector("[data-glimmer-role='gantt-sub-header']")).not.toBeNull();
    expect(view.container.querySelector("[data-glimmer-role='gantt-navigator']")).not.toBeNull();

    const firePointer = (el: Element, type: "pointerdown" | "pointermove" | "pointerup", clientX: number) => {
      fireEvent(el, new MouseEvent(type, { bubbles: true, clientX }));
    };

    // Drag to move task bar and fire onTaskChange
    const plotArea = view.container.querySelector("[data-glimmer-role='plot-area']")!;
    const taskBar = view.container.querySelector("[data-glimmer-role='datum'][data-glimmer-task-id='a1']")!;
    firePointer(taskBar, "pointerdown", 250);
    firePointer(plotArea, "pointermove", 310);
    firePointer(plotArea, "pointerup", 310);
    expect(changes.length).toBe(1);
    expect(changes[0]!.id).toBe("a1");
    expect(changes[0]!.start).not.toBe("2026-01-01");

    // Drag resize-end handle
    const resizeEnd = view.container.querySelector("[data-glimmer-gantt-resize='end'][data-glimmer-task-id='u1']")!;
    firePointer(resizeEnd, "pointerdown", 350);
    firePointer(plotArea, "pointermove", 410);
    firePointer(plotArea, "pointerup", 410);
    expect(changes.length).toBe(2);
    expect(changes[1]!.id).toBe("u1");

    // Navigator left handle adjusts visible window
    const navLeft = view.container.querySelector("[data-glimmer-gantt-nav='left']")!;
    firePointer(navLeft, "pointerdown", 200);
    firePointer(plotArea, "pointermove", 260);
    firePointer(plotArea, "pointerup", 260);

    // Switch to Resource view (several tasks per row)
    expect(view.container.querySelectorAll("[data-glimmer-role='gantt-row']").length).toBe(3);
    fireEvent.click(view.container.querySelector("[data-glimmer-gantt-view='resource']")!);
    expect(view.container.querySelectorAll("[data-glimmer-role='gantt-row']").length).toBe(2);
    expect(view.container.querySelector("[data-glimmer-resource='Platform']")).not.toBeNull();
  });

  it("renders KpiCard and DataGrid with search, sort, pagination, and row selection", () => {
    const kpi = render(
      <KpiCard
        title="ARR"
        value={1_450_000}
        format="currency-compact"
        delta={14.2}
        target={2_000_000}
        sparklineData={[100, 120, 135, 145]}
      />
    );
    expect(kpi.container.querySelector("[data-glimmer-role='kpi-value']")?.textContent).toContain("1.45M");
    expect(kpi.container.querySelector("[data-glimmer-role='kpi-delta']")?.textContent).toContain("14.2%");
    expect(kpi.container.querySelector("[data-glimmer-role='kpi-target-bar']")).not.toBeNull();
    expect(kpi.container.querySelector("[data-glimmer-role='kpi-sparkline']")).not.toBeNull();
    cleanup();

    const clicked: string[] = [];
    const grid = render(
      <DataGrid
        title="Accounts"
        pageSize={2}
        data={[
          { account: "Beta Corp", arr: 50_000, trend: [10, 12, 15] },
          { account: "Alpha Inc", arr: 120_000, trend: [20, 25, 30] },
          { account: "Gamma LLC", arr: 80_000, trend: [15, 14, 18] }
        ]}
        columns={[
          { key: "account", header: "Account" },
          { key: "arr", header: "ARR", align: "right", cellType: "bar", format: "currency-compact" },
          { key: "trend", header: "Trend", cellType: "sparkline" }
        ]}
        onRowClick={(row) => clicked.push(row.account)}
      />
    );

    expect(grid.container.querySelectorAll("[data-glimmer-grid-row]").length).toBe(2);
    fireEvent.click(grid.container.querySelector("[data-glimmer-grid-sort='account']")!);
    const firstRowText = grid.container.querySelector("[data-glimmer-grid-row]")?.textContent ?? "";
    expect(firstRowText).toContain("Alpha Inc");

    fireEvent.click(grid.container.querySelector("[data-glimmer-grid-row]")!);
    expect(clicked).toEqual(["Alpha Inc"]);

    fireEvent.click(grid.container.querySelector("[data-glimmer-grid-page='next']")!);
    expect(grid.container.querySelectorAll("[data-glimmer-grid-row]").length).toBe(1);

    fireEvent.change(grid.container.querySelector("[data-glimmer-grid-search='true']")!, {
      target: { value: "Gamma" }
    });
    expect(grid.container.querySelectorAll("[data-glimmer-grid-row]").length).toBe(1);
    expect(grid.container.textContent).toContain("Gamma LLC");
  });

  it("extracts ChartSpec cleanly from Core, Stock, Maps, and Gantt TSX components", () => {
    const ohlc = [
      { date: "2026-01-01", open: 100, high: 106, low: 98, close: 104 },
      { date: "2026-01-02", open: 104, high: 110, low: 101, close: 108 }
    ];

    const stockSpec = extractChartSpec(
      <StockChart
        id="stock-extract"
        title="ACME Equity"
        data={ohlc}
        indicators={["sma", "rsi"]}
        stockFlags={[{ date: "2026-01-02", title: "E", text: "Earnings" }]}
      />
    );
    expect(stockSpec?.kind).toBe("stock");
    expect(stockSpec?.series[0]?.mark).toBe("candlestick");
    expect(stockSpec?.indicators).toEqual(["sma", "rsi"]);
    expect(stockSpec?.stockFlags?.length).toBe(1);

    expect(extractChartSpec(<OhlcChart data={ohlc} />)?.series[0]?.mark).toBe("ohlc");
    expect(extractChartSpec(<HeikinAshiChart data={ohlc} />)?.series[0]?.mark).toBe("heikinAshi");
    expect(extractChartSpec(<KagiChart data={ohlc} />)?.series[0]?.mark).toBe("kagi");
    expect(extractChartSpec(<RenkoChart data={ohlc} />)?.series[0]?.mark).toBe("renko");

    const mapSpec = extractChartSpec(
      <MapChart
        title="World Revenue"
        projection="mercator"
        mode="choropleth"
        joinBy="code"
        valueField="revenue"
        data={[{ code: "NA", revenue: 500 }]}
      />
    );
    expect(mapSpec?.kind).toBe("map");
    expect(mapSpec?.projection).toBe("mercator");
    expect(mapSpec?.x?.field).toBe("code");
    expect(mapSpec?.series[0]?.key).toBe("revenue");

    const ganttSpec = extractChartSpec(
      <GanttChart
        title="Roadmap"
        tasks={[{ id: "t1", name: "Build", start: "2026-01-01", end: "2026-01-05", progress: 0.5 }]}
      />
    );
    expect(ganttSpec?.kind).toBe("gantt");
    expect(ganttSpec?.ganttTasks?.length).toBe(1);

    expect(
      extractChartSpec(
        <VennChart sets={[{ sets: ["A"], value: 10 }, { sets: ["B"], value: 8 }, { sets: ["A", "B"], value: 3 }]} />
      )?.kind
    ).toBe("venn");
    expect(
      extractChartSpec(<NetworkGraph nodes={[{ id: "a" }, { id: "b" }]} links={[{ source: "a", target: "b" }]} />)
        ?.kind
    ).toBe("network");
    expect(
      extractChartSpec(<ArcDiagramChart nodes={[{ id: "a" }, { id: "b" }]} links={[{ source: "a", target: "b", weight: 4 }]} />)
        ?.kind
    ).toBe("arcDiagram");
    expect(
      extractChartSpec(<OrganizationChart root={{ id: "ceo", name: "CEO", children: [{ id: "vp", name: "VP" }] }} />)
        ?.kind
    ).toBe("organization");

    expect(extractChartSpec(<RadarChart data={[{ metric: "Speed", value: 90 }]} />)?.kind).toBe("radar");
    expect(extractChartSpec(<RadialBarChart data={[{ name: "SLA", value: 95 }]} />)?.kind).toBe("radialBar");
    expect(extractChartSpec(<FunnelChart data={[{ name: "Leads", value: 100 }]} />)?.kind).toBe("funnel");

    expect(
      extractChartSpec(
        <StreamgraphChart
          data={[{ x: "Jan", a: 10, b: 20 }]}
          xField="x"
          seriesFields={["a", "b"]}
        />
      )?.kind
    ).toBe("streamgraph");
    expect(
      extractChartSpec(<RangeAreaChart data={[{ x: "Jan", low: 5, high: 15 }]} xField="x" lowField="low" highField="high" />)
        ?.series[0]?.y0Key
    ).toBe("low");
    expect(extractChartSpec(<ColumnRangeChart data={[{ x: "Jan", low: 2, high: 8 }]} />)?.kind).toBe("columnRange");
    expect(extractChartSpec(<ParetoChart data={[{ reason: "Bug", count: 12 }]} />)?.kind).toBe("pareto");
    expect(extractChartSpec(<VariwideChart data={[{ c: "US", v: 10, w: 5 }]} />)?.kind).toBe("variwide");
    expect(extractChartSpec(<MarimekkoChart data={[{ seg: "SMB", a: 40, b: 60 }]} />)?.kind).toBe("marimekko");
    expect(extractChartSpec(<WindbarbChart data={[{ t: "12:00", speed: 12, direction: 90 }]} />)?.kind).toBe("windbarb");
    expect(extractChartSpec(<VectorChart data={[{ x: 1, y: 2, length: 4, direction: 45 }]} />)?.kind).toBe("vector");
    expect(extractChartSpec(<ParallelCoordinatesChart data={[{ a: 1, b: 2 }]} />)?.kind).toBe("parallelCoordinates");
    expect(extractChartSpec(<TilemapChart data={[{ x: 0, y: 0, value: 10 }]} />)?.kind).toBe("tilemap");
    expect(extractChartSpec(<TimelineChart data={[{ date: "2026-01", label: "Launch" }]} />)?.kind).toBe("timeline");
    expect(extractChartSpec(<Bar3DChart data={[{ cat: "Q1", value: 40 }]} />)?.kind).toBe("bar3d");
    expect(extractChartSpec(<PyramidChart data={[{ name: "Top", value: 20 }]} />)?.kind).toBe("pyramid");
    expect(extractChartSpec(<VariablePieChart data={[{ name: "A", value: 50, size: 20 }]} />)?.kind).toBe("variablePie");
    expect(extractChartSpec(<Pie3DChart data={[{ name: "A", value: 50 }]} />)?.kind).toBe("pie3d");
    expect(extractChartSpec(<WordCloudChart data={[{ text: "AI", weight: 80 }]} />)?.kind).toBe("wordCloud");
    expect(extractChartSpec(<PictorialChart data={[{ name: "Users", value: 75 }]} />)?.kind).toBe("pictorial");
    expect(extractChartSpec(<PackedBubbleChart data={[{ name: "Core", value: 40 }]} />)?.kind).toBe("packedBubble");

    const drillSpec = {
      kind: "cartesian" as const,
      title: "Sales",
      data: [{ cat: "North", value: 100 }],
      x: { field: "cat" },
      series: [{ id: "value", mark: "bar" as const, key: "value" }]
    };
    expect(extractChartSpec(<DrilldownChart spec={drillSpec} />)).toEqual(drillSpec);
  });

  it("renders Beeswarm, Raincloud, Icicle, Flame, Waffle, Unit (pictogram & parliament), and PolarArea charts via TSX, <Chart spec>, and extractChartSpec", () => {
    const swarmData = [
      { service: "Auth", samples: [12, 15, 16, 18, 22] },
      { service: "Search", samples: [25, 30, 34, 40, 48] }
    ];
    const hierarchyData = {
      name: "root",
      children: [
        { name: "layout", children: [{ name: "ticks", value: 18 }, { name: "margins", value: 12 }] },
        { name: "render", value: 30 }
      ]
    };
    const shareData = [
      { area: "Core", share: 55 },
      { area: "AI", share: 30 },
      { area: "Docs", share: 15 }
    ];

    const elements: React.ReactElement[] = [
      <BeeswarmChart key="beeswarm" title="Latency Swarm" data={swarmData} categoryField="service" valueField="samples" />,
      <RaincloudChart key="raincloud" title="Latency Raincloud" data={swarmData} categoryField="service" valueField="samples" />,
      <IcicleChart key="icicle" title="Icicle" root={hierarchyData} />,
      <FlameChart key="flame" title="Flame" root={hierarchyData} />,
      <WaffleChart key="waffle" title="Waffle" data={shareData} categoryField="area" valueField="share" />,
      <UnitChart key="unit-pic" title="Pictogram" variant="pictogram" data={shareData} categoryField="area" valueField="share" />,
      <UnitChart key="unit-parl" title="Parliament" variant="parliament" data={shareData} categoryField="area" valueField="share" />,
      <PolarAreaChart key="polar" title="Polar" data={shareData} categoryField="area" valueField="share" />
    ];

    for (const el of elements) {
      const view = render(el);
      const root = view.container.querySelector("[data-glimmer-chart]");
      expect(root, String(el.key)).not.toBeNull();
      expect(root?.getAttribute("data-glimmer-status"), String(el.key)).toBe("ready");
      expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length, String(el.key)).toBeGreaterThan(0);
      expect(
        view.container.querySelector("[data-glimmer-role='diagnostic-banner']")?.textContent ?? null,
        String(el.key)
      ).toBeNull();
      cleanup();

      const extracted = extractChartSpec(el);
      expect(extracted, `extract ${String(el.key)}`).not.toBeNull();
      const viaSpec = render(<Chart spec={extracted!} width={640} height={320} />);
      expect(viaSpec.container.querySelector("[data-glimmer-chart]")?.getAttribute("data-glimmer-status")).toBe("ready");
      expect(viaSpec.container.querySelectorAll("[data-glimmer-role='datum']").length).toBeGreaterThan(0);
      cleanup();
    }

    // Verify IcicleChart click-to-zoom subtree & back control
    const icicleView = render(<IcicleChart title="Zoomable Icicle" root={hierarchyData} width={600} height={320} />);
    const layoutDatum = icicleView.container.querySelector("[data-glimmer-x='layout']");
    expect(layoutDatum).not.toBeNull();
    fireEvent.click(layoutDatum!);
    expect(icicleView.container.textContent).toContain("← Back (layout)");
    cleanup();

    // Verify fixtures render via <Chart spec>
    for (const fxId of [
      "beeswarm-latency-swarm",
      "raincloud-eval-scores",
      "icicle-flame-profile",
      "waffle-budget-allocation",
      "unit-parliament-seats",
      "polar-area-coverage"
    ]) {
      const fx = getPreviewFixture(fxId)!;
      expect(fx, fxId).toBeDefined();
      const r = render(<Chart spec={fx.spec} width={640} height={340} />);
      expect(r.container.querySelector("[data-glimmer-chart]")?.getAttribute("data-glimmer-status")).toBe("ready");
      expect(r.container.querySelectorAll("[data-glimmer-role='datum']").length).toBeGreaterThan(0);
      cleanup();
    }
  });

  it("renders StockChart volume pane, data grouping, multi-symbol compare, and all 10 extended indicators", () => {
    const ohlc = Array.from({ length: 36 }, (_, i) => {
      const d = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
      const base = 120 + Math.sin(i / 4) * 8 + i * 0.5;
      return {
        date: d,
        open: Number((base - 1).toFixed(2)),
        high: Number((base + 2.5).toFixed(2)),
        low: Number((base - 2.1).toFixed(2)),
        close: Number((base + (i % 2 === 0 ? 1.2 : -0.7)).toFixed(2)),
        ndx: Number((base * 1.05 + Math.cos(i / 3) * 4).toFixed(2)),
        spx: Number((base * 0.94 + i * 0.4).toFixed(2)),
        volume: 100_000 + i * 5_000
      };
    });

    const view = render(
      <StockChart
        title="Extended Stock"
        data={ohlc}
        width={760}
        height={560}
        showVolume
        indicators={[
          "stochastic",
          "cci",
          "atr",
          "psar",
          "ichimoku",
          "pivotPoints",
          "awesomeOscillator",
          "accelerationBands",
          "obv",
          "cumulativeSum"
        ]}
      />
    );

    expect(view.container.querySelector("[data-glimmer-role='stock-volume-pane']")).not.toBeNull();
    for (const ind of [
      "stochastic",
      "cci",
      "atr",
      "psar",
      "ichimoku",
      "pivotPoints",
      "awesomeOscillator",
      "accelerationBands",
      "obv",
      "cumulativeSum"
    ]) {
      expect(view.container.querySelector(`[data-glimmer-indicator='${ind}']`), ind).not.toBeNull();
    }

    // Data grouping buttons reduce visible candles
    const rawCount = view.container.querySelectorAll("[data-glimmer-role='datum']").length;
    fireEvent.click(view.container.querySelector("[data-glimmer-stock-grouping='week']")!);
    const weekCount = view.container.querySelectorAll("[data-glimmer-role='datum']").length;
    expect(weekCount).toBeLessThan(rawCount);
    cleanup();

    // Multi-symbol compare + extractChartSpec roundtrip
    const cmpEl = (
      <StockChart
        title="Multi Compare"
        data={ohlc}
        comparePercent
        showVolume
        dataGrouping="week"
        compareSeries={[
          { field: "ndx", label: "NDX", color: "#f97316" },
          { field: "spx", label: "SPX", color: "#10b981" }
        ]}
      />
    );
    const cmpView = render(cmpEl);
    expect(cmpView.container.querySelector("[data-glimmer-stock-compare-series='ndx']")).not.toBeNull();
    expect(cmpView.container.querySelector("[data-glimmer-stock-compare-series='spx']")).not.toBeNull();
    expect(cmpView.container.querySelector("[data-glimmer-role='stock-compare-legend']")).not.toBeNull();
    cleanup();

    const extracted = extractChartSpec(cmpEl);
    expect(extracted?.series.length).toBe(3);
    expect(extracted?.showVolume).toBe(true);
    expect(extracted?.dataGrouping).toBe("week");
    expect(extracted?.comparePercent).toBe(true);
    const viaSpec = render(<Chart spec={extracted!} width={720} height={420} />);
    expect(viaSpec.container.querySelector("[data-glimmer-stock-compare-series='ndx']")).not.toBeNull();
    cleanup();

    const fx = getPreviewFixture("stock-technical-suite")!;
    expect(fx).toBeDefined();
    const fxView = render(<Chart spec={fx.spec} width={720} height={480} />);
    expect(fxView.container.querySelector("[data-glimmer-role='stock-volume-pane']")).not.toBeNull();
    cleanup();
  });

  it("cross-filters BarChart, MapChart, KpiCard, DataGrid, and DashboardGrid via ChartDashboardProvider", () => {
    const regions = [
      { region: "NA", value: 120 },
      { region: "EU", value: 85 },
      { region: "AS", value: 95 }
    ];
    const accounts = [
      { account: "Acme", region: "NA", arr: 120 },
      { account: "Nordic", region: "EU", arr: 85 },
      { account: "Pacific", region: "AS", arr: 95 }
    ];

    const view = render(
      <ChartDashboardProvider>
        <KpiCard id="kpi-na" title="North America" value={120} linkField="region" linkValue="NA" />
        <MapChart id="linked-map" data={regions} joinBy="region" valueField="value" linkField="region" width={400} height={240} />
        <BarChart id="linked-bar" data={regions} linkField="region" width={400} height={240}>
          <XAxis field="region" />
          <YAxis />
          <BarSeries field="value" label="Revenue" />
        </BarChart>
        <DataGrid
          id="linked-grid"
          data={accounts}
          linkField="region"
          filterByDashboard
          columns={[
            { key: "account", header: "Account" },
            { key: "region", header: "Region" }
          ]}
        />
      </ChartDashboardProvider>
    );

    // Initially all 3 accounts are shown in DataGrid
    expect(view.container.querySelectorAll("tbody tr").length).toBe(3);

    // Click NA bar in BarChart -> highlights NA bar, NA map region, NA KPI card, and filters DataGrid to Acme
    const naBar = view.container.querySelector("[data-glimmer-chart='linked-bar'] [data-glimmer-x='NA']")!;
    fireEvent.click(naBar);
    expect(naBar.getAttribute("data-glimmer-selected")).toBe("true");
    expect(view.container.querySelector("[data-glimmer-role='kpi-card']")?.getAttribute("data-glimmer-selected")).toBe("true");
    expect(
      view.container.querySelector("[data-glimmer-chart='linked-map'] [data-glimmer-region='NA']")?.getAttribute("data-glimmer-selected")
    ).toBe("true");
    expect(view.container.querySelectorAll("tbody tr").length).toBe(1);
    expect(view.container.querySelector("tbody")?.textContent).toContain("Acme");

    // Click NA KPI card again to toggle selection off -> restores all 3 accounts
    fireEvent.click(view.container.querySelector("[data-glimmer-role='kpi-card']")!);
    expect(view.container.querySelectorAll("tbody tr").length).toBe(3);

    // Click EU map region -> filters DataGrid to Nordic
    const euRegion = view.container.querySelector("[data-glimmer-chart='linked-map'] [data-glimmer-region='EU']")!;
    fireEvent.click(euRegion);
    expect(view.container.querySelectorAll("tbody tr").length).toBe(1);
    expect(view.container.querySelector("tbody")?.textContent).toContain("Nordic");
    cleanup();

    // DashboardGrid wraps panels in ChartDashboardProvider and applies in/between sharedFilters
    const gridView = render(
      <DashboardGrid
        spec={{
          id: "exec-grid",
          sharedFilters: [{ field: "region", operator: "in", value: ["NA", "EU"] }],
          panels: [
            {
              panelId: "p-bars",
              chart: {
                kind: "cartesian",
                data: regions,
                linkField: "region",
                x: { field: "region" },
                series: [{ id: "value", mark: "bar", key: "value" }]
              }
            }
          ]
        }}
      />
    );
    expect(gridView.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(2);
    expect(gridView.container.querySelector("[data-glimmer-x='AS']")).toBeNull();
    cleanup();
  });

  it("synchronizes Brush range across LineChart, StockChart, and GanttChart via syncId", () => {
    const series = Array.from({ length: 12 }, (_, i) => ({
      date: `2026-01-${String(i + 1).padStart(2, "0")}`,
      open: 100 + i,
      high: 105 + i,
      low: 98 + i,
      close: 102 + i,
      revenue: 1000 + i * 100
    }));
    const tasks = [
      { id: "t1", name: "Phase 1", start: "2026-01-01", end: "2026-01-06", progress: 0.8 },
      { id: "t2", name: "Phase 2", start: "2026-01-06", end: "2026-01-12", progress: 0.4 }
    ];

    const view = render(
      <ChartDashboardProvider>
        <LineChart id="brush-line" data={series} width={520} height={240}>
          <XAxis field="date" />
          <YAxis />
          <LineSeries field="revenue" label="Revenue" />
          <Brush syncId="sync-win" />
        </LineChart>
        <StockChart id="brush-stock" data={series} rangeSyncId="sync-win" width={520} height={260} />
        <GanttChart id="brush-gantt" tasks={tasks} rangeSyncId="sync-win" showNavigator width={520} height={240} />
      </ChartDashboardProvider>
    );

    expect(view.container.querySelectorAll("[data-glimmer-chart='brush-stock'] [data-glimmer-role='datum']").length).toBe(12);

    // Drag right handle of LineChart's Brush leftwards to narrow window
    const brushSvg = view.container.querySelector("[data-glimmer-chart='brush-line'] [data-glimmer-role='brush'] svg")!;
    const rightHandle = brushSvg.querySelector("[data-glimmer-brush-handle='right']")!;
    const firePointer = (el: Element, type: "pointerdown" | "pointermove" | "pointerup", clientX: number) => {
      fireEvent(el, new MouseEvent(type, { bubbles: true, clientX }));
    };
    firePointer(rightHandle, "pointerdown", 400);
    firePointer(brushSvg, "pointermove", 200);
    firePointer(brushSvg, "pointerup", 200);

    const slicedStockCount = view.container.querySelectorAll(
      "[data-glimmer-chart='brush-stock'] [data-glimmer-role='datum']"
    ).length;
    expect(slicedStockCount).toBeLessThan(12);

    // Double-click brush resets range back to full 12 rows
    fireEvent.doubleClick(brushSvg);
    expect(
      view.container.querySelectorAll("[data-glimmer-chart='brush-stock'] [data-glimmer-role='datum']").length
    ).toBe(12);

    // extractChartSpec preserves Brush, linkField, and rangeSyncId
    const extracted = extractChartSpec(
      <LineChart id="ex" data={series} linkField="date" rangeSyncId="sync-win">
        <XAxis field="date" />
        <LineSeries field="revenue" />
        <Brush syncId="sync-win" defaultRange={[0.2, 0.8]} />
      </LineChart>
    );
    expect(extracted?.linkField).toBe("date");
    expect(extracted?.rangeSyncId).toBe("sync-win");
    expect(extracted?.brush).toEqual({ syncId: "sync-win", defaultRange: [0.2, 0.8] });
    cleanup();
  });

  it("supports legend solo-series, Show all reset, and shared legend sync across charts", () => {
    const view = render(
      <ChartDashboardProvider syncLegend>
        <LineChart id="legend-a" data={SAMPLE_METRICS} width={500} height={240}>
          <XAxis field="month" />
          <YAxis />
          <LineSeries field="revenue" label="Revenue" />
          <LineSeries field="cost" label="Cost" />
          <Legend />
        </LineChart>
        <LineChart id="legend-b" data={SAMPLE_METRICS} width={500} height={240}>
          <XAxis field="month" />
          <YAxis />
          <LineSeries field="revenue" label="Revenue" />
          <LineSeries field="cost" label="Cost" />
          <Legend />
        </LineChart>
      </ChartDashboardProvider>
    );

    const revBtnA = view.container.querySelector("[data-glimmer-chart='legend-a'] [data-glimmer-legend-item='revenue']")!;
    // Alt+Click solos 'revenue' and hides 'cost' on BOTH charts
    fireEvent.click(revBtnA, { altKey: true });
    expect(view.container.querySelector("[data-glimmer-chart='legend-a'] [data-glimmer-series='cost']")).toBeNull();
    expect(view.container.querySelector("[data-glimmer-chart='legend-b'] [data-glimmer-series='cost']")).toBeNull();
    expect(view.container.querySelector("[data-glimmer-chart='legend-a'] [data-glimmer-series='revenue']")).not.toBeNull();

    // Clicking "Show all" restores all series across both charts
    const showAllBtn = view.container.querySelector("[data-glimmer-chart='legend-a'] [data-glimmer-legend-reset='true']")!;
    fireEvent.click(showAllBtn);
    expect(view.container.querySelector("[data-glimmer-chart='legend-a'] [data-glimmer-series='cost']")).not.toBeNull();
    expect(view.container.querySelector("[data-glimmer-chart='legend-b'] [data-glimmer-series='cost']")).not.toBeNull();
    cleanup();
  });

  it("exports SVG, CSV, ChartDigest, and TSX via export helpers and ChartExportToolbar", () => {
    const csv = exportChartCsv([
      { month: "Jan", revenue: 120000, note: 'Quote "A", B' },
      { month: "Feb", revenue: 145000, note: "Plain" }
    ]);
    expect(csv).toBe('month,revenue,note\nJan,120000,"Quote ""A"", B"\nFeb,145000,Plain\n');

    const chartEl = (
      <LineChart id="export-target" data={SAMPLE_METRICS} width={500} height={240}>
        <XAxis field="month" />
        <YAxis />
        <LineSeries field="revenue" label="Revenue" />
      </LineChart>
    );
    const extracted = extractChartSpec(chartEl)!;
    const exported: { kind: string; payload: string }[] = [];

    const view = render(
      <div>
        {chartEl}
        <ChartExportToolbar
          chartId="export-target"
          data={SAMPLE_METRICS}
          spec={extracted}
          onExport={(kind, payload) => exported.push({ kind, payload })}
        />
      </div>
    );

    const chartRoot = view.container.querySelector("[data-glimmer-chart='export-target']")!;
    const svgMarkup = serializeChartSvg(chartRoot);
    expect(svgMarkup).toContain("<svg");
    expect(svgMarkup).toContain('xmlns="http://www.w3.org/2000/svg"');

    const digest = extractDigestFromElement(chartRoot);
    expect(digest?.chartId).toBe("export-target");
    expect(digest?.series[0]?.max?.y).toBe(170_000);

    fireEvent.click(view.container.querySelector("[data-glimmer-export='csv']")!);
    fireEvent.click(view.container.querySelector("[data-glimmer-export='svg']")!);
    fireEvent.click(view.container.querySelector("[data-glimmer-export='digest']")!);
    fireEvent.click(view.container.querySelector("[data-glimmer-export='tsx']")!);

    expect(exported.map((e) => e.kind)).toEqual(["csv", "svg", "digest", "tsx"]);
    expect(exported[0]?.payload).toContain("Jan,120000,80000");
    expect(exported[1]?.payload).toContain("<svg");
    expect(exported[2]?.payload).toContain('"chartId": "export-target"');
    expect(exported[3]?.payload).toContain("<LineChart");
    cleanup();
  });

  it("clamps ChartRoot width to container bounds and stacks title above headerSlot controls", () => {
    const view = render(
      <StockChart
        id="grid-clamp-stock"
        title="Equity Price (Synced Brush Window)"
        data={[
          { date: "2026-01-01", open: 100, high: 105, low: 99, close: 104, volume: 1000 },
          { date: "2026-01-02", open: 104, high: 108, low: 102, close: 107, volume: 1200 }
        ]}
        width={520}
        height={300}
      />
    );

    const chartRoot = view.container.querySelector("[data-glimmer-chart='grid-clamp-stock']") as HTMLElement;
    expect(chartRoot.style.maxWidth).toBe("100%");
    expect(chartRoot.style.minWidth).toBe("0");

    const toolbar = view.container.querySelector("[data-glimmer-role='stock-toolbar']") as HTMLElement;
    expect(toolbar).not.toBeNull();
    // Title must live in its own sibling block above the toolbar rather than sharing a squeezed flex row
    expect(toolbar.parentElement).toBe(chartRoot);
    cleanup();
  });

  it("supports StockChart Phase 1-3: plot-wide crosshair, OHLCV HUD, flags, wheel/pan zoom, priceFormat/last-price/log scale, indicator chips, sub-pane readouts, non-time modes, and priceLines", () => {
    const ohlc = Array.from({ length: 40 }, (_, i) => ({
      date: `2026-01-${String(i + 1).padStart(2, "0")}`,
      open: 100 + i * 2,
      high: 106 + i * 2,
      low: 98 + i * 2,
      close: 104 + i * 2,
      volume: 10_000 + i * 500
    }));

    const clickedFlags: { title: string; index: number }[] = [];
    const view = render(
      <StockChart
        id="stock-enhanced"
        title="ACME Enhanced"
        data={ohlc}
        width={760}
        height={460}
        showVolume
        indicators={["sma", "ema", "bollinger", "rsi", "macd"]}
        indicatorOptions={{
          smaPeriod: 5,
          emaPeriod: 8,
          rsiPeriod: 7,
          macdFast: 5,
          macdSlow: 12,
          macdSignal: 4
        }}
        priceFormat="currency"
        priceLines={[{ value: 150, label: "Target $150", color: "#10b981" }]}
        stockFlags={[{ date: "2026-01-10", title: "E", text: "Earnings Beat" }]}
        onFlagClick={(flag, index) => clickedFlags.push({ title: flag.title, index })}
      />
    );

    // Phase 2: priceFormat & last-price line
    const lastPriceEl = view.container.querySelector("[data-glimmer-role='stock-last-price']")!;
    expect(lastPriceEl).not.toBeNull();
    expect(lastPriceEl.textContent).toContain("$");
    const yAxisText = view.container.querySelector("[data-glimmer-role='y-axis']")!.textContent ?? "";
    expect(yAxisText).toContain("$");

    // Phase 3: programmatic priceLines
    const priceLinesWrap = view.container.querySelector("[data-glimmer-role='stock-price-lines']")!;
    expect(priceLinesWrap).not.toBeNull();
    expect(priceLinesWrap.textContent).toContain("Target $150");

    // Phase 1: OHLCV HUD initially shows latest bar & Window return
    const hud = view.container.querySelector("[data-glimmer-role='stock-hud']")!;
    expect(hud.textContent).toContain("2026-01-40");
    expect(hud.textContent).toContain("Window");
    expect(hud.textContent).toContain("$182");

    // Phase 3: custom indicatorOptions reflected in chips & sub-panes + subpane-y-axis
    const chipsWrap = view.container.querySelector("[data-glimmer-role='stock-indicator-chips']")!;
    expect(chipsWrap.textContent).toContain("SMA(5)");
    expect(chipsWrap.textContent).toContain("EMA(8)");
    expect(view.container.querySelector("[data-glimmer-indicator='rsi']")!.textContent).toContain("RSI(7):");
    expect(view.container.querySelector("[data-glimmer-indicator='macd']")!.textContent).toContain("MACD(5,12,4):");
    expect(view.container.querySelectorAll("[data-glimmer-role='subpane-y-axis']").length).toBe(3);

    // Toggle SMA chip off and back on
    const smaChip = view.container.querySelector("[data-glimmer-indicator-chip='sma']")!;
    expect(smaChip.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(smaChip);
    expect(smaChip.getAttribute("aria-pressed")).toBe("false");
    expect(view.container.querySelector("[data-glimmer-indicator='sma']")).toBeNull();
    fireEvent.click(smaChip);
    expect(view.container.querySelector("[data-glimmer-indicator='sma']")).not.toBeNull();

    // Phase 1: plot-wide hover snaps to bar & renders synchronized crosshair + price pill + tooltip indicators
    const interactivePlot = view.container.querySelector("[data-glimmer-role='stock-plot-interactive']")!;
    fireEvent(interactivePlot, new MouseEvent("pointermove", { bubbles: true, clientX: 250, clientY: 120 }));
    expect(view.container.querySelector("[data-glimmer-role='stock-crosshair-x']")).not.toBeNull();
    expect(view.container.querySelector("[data-glimmer-role='stock-crosshair-y']")).not.toBeNull();
    const pill = view.container.querySelector("[data-glimmer-role='stock-crosshair-price-pill']")!;
    expect(pill.textContent).toContain("$");
    expect(hud.textContent).toContain("Δ");
    const tooltip = view.container.querySelector("[data-glimmer-role='tooltip']")!;
    expect(tooltip.textContent).toContain("SMA(5)");
    expect(tooltip.textContent).toContain("RSI(7)");

    // Pointer leave clears crosshair
    fireEvent.pointerLeave(interactivePlot);
    expect(view.container.querySelector("[data-glimmer-role='stock-crosshair-x']")).toBeNull();

    // Phase 1: Flag hover & click
    const flagEl = view.container.querySelector("[data-glimmer-role='stock-flag']")!;
    fireEvent.pointerEnter(flagEl);
    expect(view.container.querySelector("[data-glimmer-role='tooltip']")!.textContent).toContain("Earnings Beat");
    fireEvent.click(flagEl);
    expect(clickedFlags).toEqual([{ title: "E", index: 0 }]);

    // Phase 2: Log scale toggle
    const logBtn = view.container.querySelector("[data-glimmer-stock-scale='log']")!;
    expect(logBtn.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(logBtn);
    expect(logBtn.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(logBtn);
    expect(logBtn.getAttribute("aria-pressed")).toBe("false");

    // Phase 2: Wheel zoom narrows bar count, drag pan shifts window, dblclick resets
    expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(40);
    fireEvent.wheel(interactivePlot, { deltaY: -120, clientX: 300, clientY: 120 });
    const zoomedCount = view.container.querySelectorAll("[data-glimmer-role='datum']").length;
    expect(zoomedCount).toBeLessThan(40);
    expect(zoomedCount).toBeGreaterThanOrEqual(4);

    const firstDateZoomed = view.container.querySelector("[data-glimmer-role='x-axis'] text")!.textContent;
    fireEvent(interactivePlot, new MouseEvent("pointerdown", { bubbles: true, clientX: 300 }));
    fireEvent(window, new MouseEvent("pointermove", { bubbles: true, clientX: 120 }));
    fireEvent(window, new MouseEvent("pointerup", { bubbles: true, clientX: 120 }));
    const firstDatePanned = view.container.querySelector("[data-glimmer-role='x-axis'] text")!.textContent;
    expect(firstDatePanned).not.toBe(firstDateZoomed);

    fireEvent.doubleClick(interactivePlot);
    expect(view.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(40);

    // Phase 3: Non-time modes (Renko, P&F, Kagi) adapted X-axis & hover
    fireEvent.click(view.container.querySelector("[data-glimmer-stock-mode='renko']")!);
    expect(view.container.querySelector("[data-glimmer-role='x-axis']")!.textContent).toContain("#1");
    fireEvent(interactivePlot, new MouseEvent("pointermove", { bubbles: true, clientX: 250, clientY: 120 }));
    expect(view.container.querySelector("[data-glimmer-role='tooltip']")!.textContent).toContain("Brick #");

    fireEvent.click(view.container.querySelector("[data-glimmer-stock-mode='pointAndFigure']")!);
    expect(view.container.querySelector("[data-glimmer-role='x-axis']")!.textContent).toContain("Col 1");
    fireEvent(interactivePlot, new MouseEvent("pointermove", { bubbles: true, clientX: 250, clientY: 120 }));
    expect(view.container.querySelector("[data-glimmer-role='tooltip']")!.textContent).toContain("High Box");

    fireEvent.click(view.container.querySelector("[data-glimmer-stock-mode='kagi']")!);
    fireEvent(interactivePlot, new MouseEvent("pointermove", { bubbles: true, clientX: 250, clientY: 120 }));
    expect(view.container.querySelector("[data-glimmer-role='tooltip']")!.textContent).toContain("Kagi Price");
    cleanup();

    // extractChartSpec + <Chart spec> roundtrip preserves priceFormat, scaleType, and priceLines
    const roundtripSpec = extractChartSpec(
      <StockChart
        data={ohlc}
        priceFormat="currency"
        scaleType="log"
        priceLines={[{ value: 150, label: "Roundtrip $150", color: "#10b981" }]}
      />
    )!;
    const rtView = render(<Chart spec={roundtripSpec} width={640} height={360} />);
    expect(rtView.container.querySelector("[data-glimmer-stock-scale='log']")!.getAttribute("aria-pressed")).toBe("true");
    expect(rtView.container.querySelector("[data-glimmer-role='stock-price-lines']")!.textContent).toContain("Roundtrip $150");
    expect(rtView.container.querySelector("[data-glimmer-role='y-axis']")!.textContent).toContain("$");
    cleanup();
  });

  it("renders all AG Charts Gallery parity components and round-trips through extractChartSpec and <Chart spec>", () => {
    const quadrantEl = (
      <QuadrantChart
        id="ag-quadrant"
        title="Magic Quadrant"
        data={[
          { vendor: "Alpha", vision: 84, execution: 90, arr: 120, segment: "Core" },
          { vendor: "Beta", vision: 35, execution: 72, arr: 80, segment: "Cloud" },
          { vendor: "Gamma", vision: 76, execution: 40, arr: 55, segment: "Core" },
          { vendor: "Delta", vision: 28, execution: 31, arr: 30, segment: "Startup" }
        ]}
        xField="vision"
        yField="execution"
        sizeField="arr"
        categoryField="segment"
        labelField="vendor"
        xThreshold={50}
        yThreshold={55}
        showLabels
        width={640}
        height={360}
      />
    );
    const qSpec = extractChartSpec(quadrantEl)!;
    expect(qSpec.kind).toBe("quadrant");
    expect(qSpec.xThreshold).toBe(50);
    const qView = render(<Chart spec={qSpec} width={640} height={360} />);
    expect(qView.container.querySelector("[data-glimmer-kind='quadrant']")).not.toBeNull();
    expect(qView.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(4);
    cleanup();

    const rangeBarEl = (
      <HorizontalRangeBarChart
        id="ag-range-bar"
        title="Deployment Windows"
        data={[
          { service: "Auth", start: 2, end: 9 },
          { service: "Billing", start: 6, end: 15 },
          { service: "Search", start: 11, end: 22 }
        ]}
        xField="service"
        lowField="start"
        highField="end"
        showLabels
        width={640}
        height={280}
      />
    );
    const rbSpec = extractChartSpec(rangeBarEl)!;
    expect(rbSpec.kind).toBe("rangeBar");
    expect(rbSpec.layout).toBe("horizontal");
    const rbView = render(<Chart spec={rbSpec} width={640} height={280} />);
    expect(rbView.container.querySelector("[data-glimmer-kind='rangeBar']")).not.toBeNull();
    expect(rbView.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(3);
    cleanup();

    const groupedRangeView = render(
      <RangeBarChart
        data={[
          { month: "Jan", l1: 2, h1: 8, l2: 4, h2: 11 },
          { month: "Feb", l1: 5, h1: 12, l2: 6, h2: 14 }
        ]}
        xField="month"
        rangeSeries={[
          { id: "y24", lowField: "l1", highField: "h1" },
          { id: "y25", lowField: "l2", highField: "h2" }
        ]}
        width={600}
        height={260}
      />
    );
    expect(groupedRangeView.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(4);
    cleanup();

    const invRangeView = render(
      <RangeAreaChart
        data={[
          { month: "Jan", low: 10, high: 22 },
          { month: "Feb", low: 25, high: 14 },
          { month: "Mar", low: 12, high: 28 }
        ]}
        xField="month"
        lowField="low"
        highField="high"
        invertedDifference
        showLabels
        width={600}
        height={260}
      />
    );
    expect(invRangeView.container.querySelector("[data-glimmer-kind='rangeArea']")).not.toBeNull();
    cleanup();

    const radialColEl = (
      <RadialColumnChart
        id="ag-radial-col"
        title="Grouped Radial Column"
        data={[
          { q: "Q1", cloud: 70, ai: 55 },
          { q: "Q2", cloud: 85, ai: 72 },
          { q: "Q3", cloud: 92, ai: 88 }
        ]}
        categoryField="q"
        seriesFields={["cloud", "ai"]}
        stackMode="grouped"
        width={480}
        height={320}
      />
    );
    const rcSpec = extractChartSpec(radialColEl)!;
    expect(rcSpec.kind).toBe("radialColumn");
    expect(rcSpec.series.length).toBe(2);
    const rcView = render(<Chart spec={rcSpec} width={480} height={320} />);
    expect(rcView.container.querySelector("[data-glimmer-kind='radialColumn']")).not.toBeNull();
    expect(rcView.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(6);
    cleanup();

    const coneEl = (
      <ConeFunnelChart
        id="ag-cone"
        title="Cone Funnel"
        layout="horizontal"
        data={[
          { stage: "Visit", count: 1000 },
          { stage: "Signup", count: 480 },
          { stage: "Paid", count: 160 }
        ]}
        categoryField="stage"
        valueField="count"
        width={600}
        height={260}
      />
    );
    const cfSpec = extractChartSpec(coneEl)!;
    expect(cfSpec.kind).toBe("coneFunnel");
    expect(cfSpec.layout).toBe("horizontal");
    const cfView = render(<Chart spec={cfSpec} width={600} height={260} />);
    expect(cfView.container.querySelector("[data-glimmer-kind='coneFunnel']")).not.toBeNull();
    expect(cfView.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(3);
    cleanup();

    const linGaugeEl = (
      <LinearGaugeChart
        id="ag-lin-gauge"
        title="Capacity"
        value={74}
        min={0}
        max={100}
        target={85}
        ranges={[50, 80, 100]}
        width={500}
        height={120}
      />
    );
    const lgSpec = extractChartSpec(linGaugeEl)!;
    expect(lgSpec.kind).toBe("linearGauge");
    expect(lgSpec.target).toBe(85);
    const lgView = render(<Chart spec={lgSpec} width={500} height={120} />);
    expect(lgView.container.querySelector("[data-glimmer-kind='linearGauge']")).not.toBeNull();
    const lgDigest = extractDigestFromElement(
      lgView.container.querySelector("[data-glimmer-kind='linearGauge']")!
    ) as ChartDigest;
    expect(lgDigest.status).toBe("ready");
    cleanup();

    // Polar, Horizontal Cartesian, Stock HLC/Hollow, and Map wrappers
    const polarData = [
      { metric: "Speed", a: 80, b: 65 },
      { metric: "Safety", a: 90, b: 78 },
      { metric: "Scale", a: 85, b: 82 }
    ];
    expect(extractChartSpec(<RadarLineChart data={polarData} angleField="metric" valueField="a" />)?.radarVariant).toBe("line");
    expect(extractChartSpec(<RadarAreaChart data={polarData} angleField="metric" valueField="a" />)?.radarVariant).toBe("area");
    const nightSpec = extractChartSpec(
      <NightingaleChart data={polarData} categoryField="metric" seriesFields={["a", "b"]} stackMode="stacked" reversed />
    )!;
    expect(nightSpec.kind).toBe("polarArea");
    expect(nightSpec.reversed).toBe(true);

    const hBarEl = (
      <HorizontalBarChart
        data={[
          { region: "NA", cloud: 120, edge: 60 },
          { region: "EU", cloud: 95, edge: 48 }
        ]}
        width={560}
        height={240}
      >
        <XAxis field="region" />
        <BarSeries field="cloud" stackId="s" />
        <BarSeries field="edge" stackId="s" />
      </HorizontalBarChart>
    );
    expect(extractChartSpec(hBarEl)?.layout).toBe("horizontal");
    const hBarView = render(hBarEl);
    expect(hBarView.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(4);
    cleanup();

    const hWfView = render(
      <HorizontalWaterfallChart
        data={[
          { step: "Start", delta: 100 },
          { step: "Add", delta: 40 },
          { step: "Cost", delta: -25 }
        ]}
        width={560}
        height={240}
      >
        <XAxis field="step" />
        <BarSeries field="delta" />
      </HorizontalWaterfallChart>
    );
    expect(hWfView.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(3);
    cleanup();

    const hBpView = render(
      <HorizontalBoxPlotChart
        data={[
          { group: "G1", s1: [10, 15, 20, 25, 35], s2: [14, 18, 24, 30, 40] },
          { group: "G2", s1: [12, 17, 22, 28, 38], s2: [16, 21, 27, 33, 44] }
        ]}
        width={560}
        height={240}
      >
        <XAxis field="group" />
        <LineSeries field="s1" />
        <LineSeries field="s2" />
      </HorizontalBoxPlotChart>
    );
    expect(hBpView.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(4);
    cleanup();

    const ohlc = [
      { date: "2026-03-01", open: 100, high: 108, low: 97, close: 105 },
      { date: "2026-03-02", open: 105, high: 110, low: 101, close: 102 }
    ];
    expect(extractChartSpec(<HlcChart data={ohlc} />)?.series[0]?.mark).toBe("hlc");
    expect(extractChartSpec(<HollowCandlestickChart data={ohlc} />)?.series[0]?.mark).toBe("hollowCandlestick");
    const hlcView = render(<HlcChart data={ohlc} width={560} height={280} />);
    expect(hlcView.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(2);
    cleanup();

    const mapData = [{ code: "NA", value: 100 }, { code: "EU", value: 80 }];
    expect(extractChartSpec(<MapShapeChart data={mapData} />)?.series[0]?.mark).toBe("choropleth");
    expect(extractChartSpec(<MapLineChart data={mapData} />)?.series[0]?.mark).toBe("mapline");
    expect(extractChartSpec(<MapMarkerChart data={mapData} />)?.series[0]?.mark).toBe("mappoint");
  });

  it("renders all 40 ECharts 2D, Custom, v6, Extension, and ECharts-GL 3D components with JSX <-> ChartSpec roundtrip", () => {
    const cases: readonly {
      expectedKind: string;
      element: React.ReactElement;
    }[] = [
      {
        expectedKind: "bump",
        element: (
          <BumpChart
            title="Rankings"
            data={[
              { year: "2024", A: 2, B: 1 },
              { year: "2025", A: 1, B: 2 }
            ]}
            xField="year"
            width={520}
            height={280}
          />
        )
      },
      {
        expectedKind: "polarLine",
        element: (
          <PolarLineChart
            title="Rose Curve"
            data={[
              { angle: 0, radius: 10 },
              { angle: 90, radius: 24 },
              { angle: 180, radius: 16 }
            ]}
            angleField="angle"
            radiusField="radius"
            width={420}
            height={320}
          />
        )
      },
      {
        expectedKind: "barRace",
        element: (
          <BarRaceChart
            title="Race"
            data={[
              { year: "2024", name: "Alpha", value: 80 },
              { year: "2024", name: "Beta", value: 65 }
            ]}
            frameField="year"
            categoryField="name"
            valueField="value"
            width={520}
            height={280}
          />
        )
      },
      {
        expectedKind: "halfDonut",
        element: (
          <HalfDonutChart
            title="Half Share"
            data={[
              { name: "Direct", value: 60 },
              { name: "Search", value: 40 }
            ]}
            width={420}
            height={260}
          />
        )
      },
      {
        expectedKind: "nestedPie",
        element: (
          <NestedPieChart
            title="Nested"
            data={[
              { group: "Cloud", name: "Compute", value: 70 },
              { group: "Cloud", name: "Storage", value: 30 },
              { group: "Edge", name: "CDN", value: 45 }
            ]}
            groupField="group"
            categoryField="name"
            valueField="value"
            width={460}
            height={340}
          />
        )
      },
      {
        expectedKind: "effectScatter",
        element: (
          <EffectScatterChart
            title="Alerts"
            data={[
              { x: 10, y: 40, size: 15 },
              { x: 35, y: 75, size: 28 }
            ]}
            width={480}
            height={280}
          />
        )
      },
      {
        expectedKind: "scatterRegression",
        element: (
          <ScatterRegressionChart
            title="Polynomial Fit"
            model="polynomial"
            degree={2}
            data={[
              { x: 1, y: 2 },
              { x: 2, y: 5 },
              { x: 3, y: 10 },
              { x: 4, y: 17 }
            ]}
            width={500}
            height={300}
          />
        )
      },
      {
        expectedKind: "singleAxisScatter",
        element: (
          <SingleAxisScatterChart
            title="Hourly Commits"
            data={[
              { hour: "09:00", commits: 12 },
              { hour: "12:00", commits: 28 },
              { hour: "16:00", commits: 19 }
            ]}
            xField="hour"
            valueField="commits"
            width={520}
            height={200}
          />
        )
      },
      {
        expectedKind: "scatterMatrix",
        element: (
          <ScatterMatrixChart
            title="SPLOM"
            dimensions={["cpu", "mem"]}
            data={[
              { cpu: 20, mem: 35 },
              { cpu: 55, mem: 68 },
              { cpu: 82, mem: 90 }
            ]}
            width={480}
            height={420}
          />
        )
      },
      {
        expectedKind: "hexbin",
        element: (
          <HexbinChart
            title="Spatial Density"
            data={[
              { x: 10, y: 15 },
              { x: 12, y: 16 },
              { x: 45, y: 50 }
            ]}
            hexRadius={18}
            width={480}
            height={320}
          />
        )
      },
      {
        expectedKind: "polarHeatmap",
        element: (
          <PolarHeatmapChart
            title="Polar Punchcard"
            data={[
              { angle: "N", radius: "Inner", value: 12 },
              { angle: "E", radius: "Outer", value: 28 }
            ]}
            width={440}
            height={340}
          />
        )
      },
      {
        expectedKind: "circularGraph",
        element: (
          <CircularGraphChart
            title="Circular Mesh"
            nodes={[
              { id: "a", label: "Node A", group: "G1", value: 20 },
              { id: "b", label: "Node B", group: "G2", value: 15 },
              { id: "c", label: "Node C", group: "G1", value: 25 }
            ]}
            links={[
              { source: "a", target: "b", value: 10 },
              { source: "b", target: "c", value: 14 }
            ]}
            width={460}
            height={360}
          />
        )
      },
      {
        expectedKind: "radialTree",
        element: (
          <RadialTreeChart
            title="Radial Hierarchy"
            root={{
              name: "Core",
              children: [
                { name: "Branch A", children: [{ name: "Leaf 1", value: 10 }] },
                { name: "Branch B", value: 15 }
              ]
            }}
            width={480}
            height={380}
          />
        )
      },
      {
        expectedKind: "ringGauge",
        element: (
          <RingGaugeChart
            title="Activity Rings"
            data={[
              { name: "Move", value: 88 },
              { name: "Exercise", value: 72 }
            ]}
            width={420}
            height={320}
          />
        )
      },
      {
        expectedKind: "pictorialBar",
        element: (
          <PictorialBarChart
            title="Pictorial Peaks"
            variant="hill"
            data={[
              { name: "Peak A", value: 120 },
              { name: "Peak B", value: 95 }
            ]}
            width={480}
            height={280}
          />
        )
      },
      {
        expectedKind: "themeRiver",
        element: (
          <ThemeRiverChart
            title="Topic River"
            data={[
              { date: "Q1", AI: 40, Cloud: 55 },
              { date: "Q2", AI: 72, Cloud: 60 },
              { date: "Q3", AI: 95, Cloud: 64 }
            ]}
            xField="date"
            width={540}
            height={300}
          />
        )
      },
      {
        expectedKind: "matrix",
        element: (
          <MatrixChart
            title="Correlation Matrix"
            cellMark="bubble"
            data={[
              { row: "X", col: "X", value: 1 },
              { row: "X", col: "Y", value: 0.7 },
              { row: "Y", col: "X", value: 0.7 },
              { row: "Y", col: "Y", value: 1 }
            ]}
            width={440}
            height={340}
          />
        )
      },
      {
        expectedKind: "cyclePlot",
        element: (
          <CyclePlotChart
            title="Seasonal Cycle"
            data={[
              { month: "Jan", year: "2024", value: 40 },
              { month: "Jan", year: "2025", value: 52 },
              { month: "Feb", year: "2024", value: 45 },
              { month: "Feb", year: "2025", value: 58 }
            ]}
            width={520}
            height={280}
          />
        )
      },
      {
        expectedKind: "scatter3d",
        element: (
          <Scatter3DChart
            title="3D Cloud"
            data={[
              { x: 1, y: 2, z: 5 },
              { x: 4, y: 6, z: 9 }
            ]}
            width={480}
            height={340}
          />
        )
      },
      {
        expectedKind: "line3d",
        element: (
          <Line3DChart
            title="3D Spiral"
            data={[
              { x: 0, y: 1, z: 0 },
              { x: 1, y: 0, z: 1 },
              { x: 0, y: -1, z: 2 }
            ]}
            width={480}
            height={340}
          />
        )
      },
      {
        expectedKind: "surface3d",
        element: (
          <Surface3DChart
            title="3D Surface"
            data={[
              { x: 0, y: 0, z: 1 },
              { x: 1, y: 0, z: 2 },
              { x: 0, y: 1, z: 2 },
              { x: 1, y: 1, z: 4 }
            ]}
            width={480}
            height={340}
          />
        )
      },
      {
        expectedKind: "bar3dGrid",
        element: (
          <Bar3DGridChart
            title="3D Bars"
            data={[
              { x: "Mon", y: "AM", z: 15 },
              { x: "Tue", y: "PM", z: 28 }
            ]}
            width={480}
            height={340}
          />
        )
      },
      {
        expectedKind: "globe3d",
        element: (
          <Globe3DChart
            title="3D Globe"
            data={[
              { city: "NYC", lon: -74, lat: 40.7, traffic: 90 },
              { city: "LON", lon: -0.1, lat: 51.5, traffic: 85 }
            ]}
            flights={[{ from: [-74, 40.7], to: [-0.1, 51.5], value: 90 }]}
            width={480}
            height={360}
          />
        )
      },
      {
        expectedKind: "flowGL",
        element: (
          <FlowFieldChart
            title="Flow GL"
            data={[
              { x: 0, y: 0, vx: 1, vy: 0.4 },
              { x: 1, y: 1, vx: -0.4, vy: 1 }
            ]}
            width={500}
            height={320}
          />
        )
      },
      {
        expectedKind: "lines",
        element: (
          <LinesChart
            title="Geo Flight Lines"
            mode="geo"
            data={[
              { route: "NYC-LON", fromLon: -74, fromLat: 40.7, toLon: -0.1, toLat: 51.5, value: 88 },
              { route: "LON-TYO", fromLon: -0.1, fromLat: 51.5, toLon: 139.7, toLat: 35.7, value: 76 }
            ]}
            width={540}
            height={320}
          />
        )
      },
      {
        expectedKind: "profile",
        element: (
          <ProfileChart
            title="CPU Profile"
            data={[
              { category: "Main", start: 0, end: 12, group: "JS" },
              { category: "Worker", start: 6, end: 24, group: "WASM" }
            ]}
            unit="ms"
            width={540}
            height={260}
          />
        )
      },
      {
        expectedKind: "errorBar",
        element: (
          <ErrorBarChart
            title="Confidence Whiskers"
            primaryMark="bar"
            data={[
              { category: "A", value: 24, low: 19, high: 29 },
              { category: "B", value: 38, low: 31, high: 45 }
            ]}
            width={480}
            height={280}
          />
        )
      },
      {
        expectedKind: "profit",
        element: (
          <ProfitChart
            title="Profit Profile"
            data={[
              { name: "Cloud", profit: 45, volume: 220 },
              { name: "Legacy", profit: -14, volume: 110 }
            ]}
            width={500}
            height={280}
          />
        )
      },
      {
        expectedKind: "contour",
        element: (
          <ContourChart
            title="Marching Squares Contour"
            levels={5}
            showPoints
            data={[
              { x: 10, y: 15, z: 25 },
              { x: 30, y: 40, z: 80 },
              { x: 55, y: 25, z: 45 },
              { x: 70, y: 65, z: 95 }
            ]}
            zField="z"
            width={500}
            height={320}
          />
        )
      },
      {
        expectedKind: "stage",
        element: (
          <StageChart
            title="Sleep Stages"
            data={[
              { stage: "Awake", start: 0, end: 1 },
              { stage: "Core", start: 1, end: 3 },
              { stage: "REM", start: 3, end: 4.5 }
            ]}
            width={540}
            height={260}
          />
        )
      },
      {
        expectedKind: "segmentedDonut",
        element: (
          <SegmentedDonutChart
            title="Quota"
            value={75}
            max={100}
            segmentCount={20}
            centerLabel="Quota"
            width={380}
            height={300}
          />
        )
      },
      {
        expectedKind: "liquidFill",
        element: (
          <LiquidFillChart
            title="Reservoir"
            value={0.68}
            shape="circle"
            width={360}
            height={300}
          />
        )
      },
      {
        expectedKind: "calendarPie",
        element: (
          <CalendarPieChart
            title="Daily Split"
            data={[
              { date: "2026-03-01", Code: 5, Review: 2 },
              { date: "2026-03-02", Code: 4, Review: 3 }
            ]}
            width={520}
            height={260}
          />
        )
      },
      {
        expectedKind: "cartesianGraph",
        element: (
          <CartesianGraphChart
            title="Pipeline DAG"
            nodes={[
              { id: "n1", label: "Source", x: 0, y: 1, value: 20 },
              { id: "n2", label: "Sink", x: 2, y: 2, value: 30 }
            ]}
            links={[{ source: "n1", target: "n2", value: 15 }]}
            width={500}
            height={300}
          />
        )
      },
      {
        expectedKind: "orthogonalTree",
        element: (
          <OrthogonalTreeChart
            title="Org Modules"
            orientation="horizontal"
            root={{
              name: "Root",
              children: [
                { name: "Child 1", value: 10 },
                { name: "Child 2", children: [{ name: "Grandchild", value: 8 }] }
              ]
            }}
            width={520}
            height={300}
          />
        )
      },
      {
        expectedKind: "speedometerGauge",
        element: (
          <SpeedometerGaugeChart
            title="Speed"
            value={164}
            min={0}
            max={240}
            unit="km/h"
            width={400}
            height={320}
          />
        )
      },
      {
        expectedKind: "gradeGauge",
        element: (
          <GradeGaugeChart
            title="Grade"
            value={88}
            min={0}
            max={100}
            width={420}
            height={280}
          />
        )
      },
      {
        expectedKind: "map3d",
        element: (
          <Map3DChart
            title="3D Regions"
            data={[
              { code: "NA", value: 300 },
              { code: "EU", value: 240 }
            ]}
            width={540}
            height={360}
          />
        )
      },
      {
        expectedKind: "polygons3d",
        element: (
          <Polygons3DChart
            title="3D Buildings"
            polygons={[
              {
                id: "b1",
                label: "Block 1",
                vertices: [
                  [0, 0],
                  [20, 0],
                  [20, 20],
                  [0, 20]
                ],
                height: 120
              },
              {
                id: "b2",
                label: "Block 2",
                vertices: [
                  [30, 10],
                  [55, 10],
                  [55, 35],
                  [30, 35]
                ],
                height: 85
              }
            ]}
            data={[
              { label: "Block 1", height: 120 },
              { label: "Block 2", height: 85 }
            ]}
            width={520}
            height={360}
          />
        )
      },
      {
        expectedKind: "graph3d",
        element: (
          <Graph3DChart
            title="3D Network"
            nodes={[
              { id: "g1", label: "Gateway", group: "Edge", value: 30 },
              { id: "g2", label: "Worker", group: "Compute", value: 22 },
              { id: "g3", label: "Store", group: "Storage", value: 26 }
            ]}
            links={[
              { source: "g1", target: "g2", value: 18 },
              { source: "g2", target: "g3", value: 14 }
            ]}
            width={500}
            height={360}
          />
        )
      }
    ];

    expect(cases.length).toBe(40);

    for (const c of cases) {
      const directView = render(c.element);
      const rootEl = directView.container.querySelector(`[data-glimmer-kind='${c.expectedKind}']`);
      expect(rootEl, `${c.expectedKind} direct root`).not.toBeNull();
      expect(
        directView.container.querySelectorAll("[data-glimmer-role='datum']").length,
        `${c.expectedKind} datum count`
      ).toBeGreaterThan(0);

      const digest = extractDigestFromElement(rootEl!) as ChartDigest;
      expect(digest.kind, `${c.expectedKind} digest kind`).toBe(c.expectedKind);
      expect(digest.status, `${c.expectedKind} digest status`).toBe("ready");
      cleanup();

      const spec = extractChartSpec(c.element);
      expect(spec, `${c.expectedKind} extracted spec`).not.toBeNull();
      expect(spec?.kind).toBe(c.expectedKind);

      const specView = render(<Chart spec={spec!} width={500} height={320} />);
      expect(
        specView.container.querySelector(`[data-glimmer-kind='${c.expectedKind}']`),
        `${c.expectedKind} via <Chart spec>`
      ).not.toBeNull();
      cleanup();
    }
  });

  it("renders and round-trips TopoJSON ChoroplethMap/BubbleMap, DagChart, RocPrChart, CalibrationChart, and ConfusionMatrix", () => {
    const sampleTopology: TopoJsonTopology = {
      type: "Topology",
      transform: { scale: [1, 1], translate: [-120, 25] },
      arcs: [
        [
          [0, 20],
          [25, 0],
          [0, -15],
          [-25, 0],
          [0, 15]
        ],
        [
          [25, 20],
          [25, 0],
          [0, -15],
          [-25, 0],
          [0, 15]
        ]
      ],
      objects: {
        regions: {
          type: "GeometryCollection" as const,
          geometries: [
            { type: "Polygon" as const, id: "W", properties: { code: "W", name: "West" }, arcs: [[0]] },
            { type: "Polygon" as const, id: "E", properties: { code: "E", name: "East" }, arcs: [[1]] }
          ]
        }
      }
    };

    const classifierRows = [
      { label: 1, score: 0.94 },
      { label: 1, score: 0.86 },
      { label: 0, score: 0.71 },
      { label: 1, score: 0.64 },
      { label: 0, score: 0.38 },
      { label: 0, score: 0.19 },
      { label: 0, score: 0.07 }
    ];

    const cases: readonly {
      readonly expectedKind: string;
      readonly element: React.ReactElement;
      readonly checkDigest?: (digest: ChartDigest) => void;
    }[] = [
      {
        expectedKind: "map",
        element: (
          <ChoroplethMap
            title="TopoJSON Equal Earth Choropleth"
            topology={sampleTopology}
            topologyObject="regions"
            projection="equalEarth"
            joinBy="code"
            valueField="rps"
            data={[
              { code: "W", rps: 140 },
              { code: "E", rps: 260 }
            ]}
            width={560}
            height={320}
          />
        )
      },
      {
        expectedKind: "map",
        element: (
          <BubbleMap
            title="Albers USA Bubble Map"
            topology={sampleTopology}
            projection="albersUsa"
            valueField="nodes"
            data={[
              { name: "West Hub", lon: -112, lat: 37, nodes: 64 },
              { name: "East Hub", lon: -84, lat: 37, nodes: 96 }
            ]}
            width={560}
            height={320}
          />
        )
      },
      {
        expectedKind: "dag",
        element: (
          <DagChart
            title="ML Execution DAG"
            orientation="horizontal"
            nodes={[
              { id: "ingest", label: "Ingest", status: "ok", durationMs: 32 },
              { id: "embed", label: "Embed", status: "running", durationMs: 410 },
              { id: "rank", label: "Ranker", status: "ok", durationMs: 120 }
            ]}
            links={[
              { source: "ingest", target: "embed" },
              { source: "embed", target: "rank" }
            ]}
            width={620}
            height={320}
          />
        ),
        checkDigest: (d) => {
          expect(d.topology?.nodeCount).toBe(3);
          expect(d.topology?.edgeCount).toBe(2);
          expect(d.topology?.isDag).toBe(true);
        }
      },
      {
        expectedKind: "dag",
        element: (
          <ExecutionGraph
            title="Vertical Feedback Graph"
            orientation="vertical"
            nodes={[
              { id: "plan", label: "Plan" },
              { id: "verify", label: "Verify" }
            ]}
            links={[
              { source: "plan", target: "verify" },
              { source: "verify", target: "plan" }
            ]}
            width={480}
            height={320}
          />
        ),
        checkDigest: (d) => {
          expect(d.topology?.isDag).toBe(false);
        }
      },
      {
        expectedKind: "rocPr",
        element: (
          <RocPrChart
            title="Classifier ROC & PR"
            data={classifierRows}
            labelField="label"
            scoreField="score"
            mode="both"
            width={640}
            height={340}
          />
        ),
        checkDigest: (d) => {
          expect(d.mlMetrics?.rocAuc).toBeGreaterThan(0.8);
          expect(d.mlMetrics?.prAuc).toBeGreaterThan(0.75);
        }
      },
      {
        expectedKind: "calibration",
        element: (
          <CalibrationChart
            title="Reliability Diagram"
            data={classifierRows}
            labelField="label"
            scoreField="score"
            bins={5}
            width={560}
            height={340}
          />
        ),
        checkDigest: (d) => {
          expect(d.mlMetrics?.brierScore).toBeDefined();
          expect(d.mlMetrics?.ece).toBeDefined();
        }
      },
      {
        expectedKind: "confusionMatrix",
        element: (
          <ConfusionMatrix
            title="Multi-Class Confusion Matrix"
            data={[
              { actual: "Benign", predicted: "Benign", count: 82 },
              { actual: "Benign", predicted: "Fraud", count: 4 },
              { actual: "Fraud", predicted: "Benign", count: 3 },
              { actual: "Fraud", predicted: "Fraud", count: 41 }
            ]}
            classLabels={["Benign", "Fraud"]}
            normalize="row"
            width={520}
            height={360}
          />
        ),
        checkDigest: (d) => {
          expect(d.mlMetrics?.accuracy).toBeGreaterThan(0.9);
          expect(d.mlMetrics?.macroF1).toBeGreaterThan(0.9);
        }
      }
    ];

    for (const c of cases) {
      const directView = render(c.element);
      const rootEl = directView.container.querySelector(`[data-glimmer-kind='${c.expectedKind}']`);
      expect(rootEl, `${c.expectedKind} direct root`).not.toBeNull();
      expect(
        directView.container.querySelectorAll("[data-glimmer-role='datum']").length,
        `${c.expectedKind} datum count`
      ).toBeGreaterThan(0);

      const digest = extractDigestFromElement(rootEl!) as ChartDigest;
      expect(digest.kind).toBe(c.expectedKind);
      expect(digest.status).toBe("ready");
      c.checkDigest?.(digest);
      cleanup();

      const spec = extractChartSpec(c.element);
      expect(spec, `${c.expectedKind} extracted spec`).not.toBeNull();
      expect(spec?.kind).toBe(c.expectedKind);

      const specView = render(<Chart spec={spec!} width={540} height={320} />);
      expect(
        specView.container.querySelector(`[data-glimmer-kind='${c.expectedKind}']`),
        `${c.expectedKind} via <Chart spec>`
      ).not.toBeNull();
      cleanup();
    }
  });

  it("renders Waves 68–73 Observability & SRE charts and interactive <DataStory> with semantic step transitions", () => {
    const obsCases: readonly {
      expectedKind: string;
      element: React.ReactElement;
      checkDigest: (digest: ChartDigest) => void;
    }[] = [
      {
        expectedKind: "horizon",
        element: (
          <HorizonChart
            title="Fleet CPU Horizon"
            data={[
              { time: "10:00", api: 8, router: -12 },
              { time: "10:05", api: 24, router: -22 },
              { time: "10:10", api: -6, router: 18 }
            ]}
            xField="time"
            fields={["api", "router"]}
            bands={3}
            width={640}
            height={220}
          />
        ),
        checkDigest: (d) => {
          expect(d.observability?.horizonBands).toBe(3);
          expect(d.observability?.horizonMaxMagnitude).toBe(24);
        }
      },
      {
        expectedKind: "eventStrip",
        element: (
          <StatusTimelineChart
            title="Incident & Deploy Strip"
            data={[
              { start: 2, end: 6, lane: "api", severity: "info", label: "Deploy v2" },
              { start: 10, end: 22, lane: "llm", severity: "critical", label: "429 Outage" }
            ]}
            startField="start"
            endField="end"
            laneField="lane"
            severityField="severity"
            width={640}
            height={220}
          />
        ),
        checkDigest: (d) => {
          expect(d.observability?.eventCount).toBe(2);
          expect(d.observability?.laneCount).toBe(2);
          expect(d.observability?.severityCounts?.critical).toBe(1);
        }
      },
      {
        expectedKind: "quantileHeatmap",
        element: (
          <QuantileHeatmap
            title="Inference Tail Latency"
            data={[
              { time: "10:00", latency: 18, count: 120 },
              { time: "10:00", latency: 210, count: 10 },
              { time: "10:05", latency: 24, count: 110 },
              { time: "10:05", latency: 480, count: 14 }
            ]}
            xField="time"
            latencyField="latency"
            countField="count"
            buckets={8}
            scale="log"
            width={640}
            height={280}
          />
        ),
        checkDigest: (d) => {
          expect(d.observability?.p99).toBeGreaterThan(d.observability?.p50 ?? 0);
          expect(d.observability?.quantileScale).toBe("log");
        }
      },
      {
        expectedKind: "sloBurn",
        element: (
          <SloBurnChart
            title="Checkout 99.9% SLO Burn"
            data={[
              { time: "00:00", errorRate: 0.0003, total: 80_000 },
              { time: "06:00", errorRate: 0.018, total: 120_000 },
              { time: "12:00", errorRate: 0.001, total: 90_000 }
            ]}
            xField="time"
            errorRateField="errorRate"
            totalField="total"
            sloTarget={0.999}
            width={640}
            height={300}
          />
        ),
        checkDigest: (d) => {
          expect(d.observability?.sloTarget).toBeCloseTo(0.999, 4);
          expect(d.observability?.peakBurnRate).toBeGreaterThan(14.4);
          expect(d.observability?.sloStatus).toBe("exhausted");
        }
      }
    ];

    for (const c of obsCases) {
      const directView = render(c.element);
      const rootEl = directView.container.querySelector(`[data-glimmer-kind='${c.expectedKind}']`);
      expect(rootEl, `${c.expectedKind} direct root`).not.toBeNull();
      expect(
        directView.container.querySelectorAll("[data-glimmer-role='datum']").length,
        `${c.expectedKind} datum count`
      ).toBeGreaterThan(0);

      const digest = extractDigestFromElement(rootEl!) as ChartDigest;
      expect(digest.kind).toBe(c.expectedKind);
      expect(digest.status).toBe("ready");
      c.checkDigest(digest);
      cleanup();

      const extracted = extractChartSpec(c.element);
      expect(extracted, `${c.expectedKind} extracted spec`).not.toBeNull();
      expect(extracted?.kind).toBe(c.expectedKind);

      const specView = render(<Chart spec={extracted!} width={560} height={260} />);
      expect(
        specView.container.querySelector(`[data-glimmer-kind='${c.expectedKind}']`),
        `${c.expectedKind} via <Chart spec>`
      ).not.toBeNull();
      cleanup();
    }

    // Wave 72–73: <DataStory> + <StoryStep> interactive narrative & semantic diff transitions
    const storyView = render(
      <DataStory
        id="sre-story"
        title="SRE Incident Postmortem"
        subtitle="Baseline vs Saturation"
        height={260}
      >
        <StoryStep
          id="nominal"
          title="Nominal Baseline"
          callout="Healthy 0.3x burn before deploy."
          highlightValues={["0.3x"]}
        >
          <SloBurnChart
            title="Baseline SLO"
            data={[
              { time: "00:00", errorRate: 0.0002, total: 80_000 },
              { time: "04:00", errorRate: 0.0003, total: 80_000 }
            ]}
            xField="time"
            errorRateField="errorRate"
            totalField="total"
          />
        </StoryStep>
        <StoryStep
          id="breach"
          title="Fast Burn Breach"
          callout="18x fast burn exhausted error budget."
          highlightValues={["18x burn"]}
        >
          <EventStrip
            title="Incident Spans"
            data={[
              { start: 0, end: 15, lane: "checkout", severity: "critical", label: "DB Pool Exhausted" }
            ]}
          />
        </StoryStep>
      </DataStory>
    );

    const storyRoot = storyView.container.querySelector("[data-glimmer-story='true']");
    expect(storyRoot).not.toBeNull();
    expect(storyRoot?.getAttribute("data-glimmer-story-step")).toBe("nominal");
    expect(storyView.container.querySelector("[data-glimmer-kind='sloBurn']")).not.toBeNull();

    const storyScript = storyView.container.querySelector("script[data-glimmer-story-digest='true']");
    expect(storyScript).not.toBeNull();
    const parsedStoryDigest = JSON.parse(storyScript!.innerHTML) as { stepCount: number };
    expect(parsedStoryDigest.stepCount).toBe(2);

    // Advance to Step 2 via Next button and verify chart swap + transition diff banner
    fireEvent.click(storyView.container.querySelector("[data-glimmer-story-nav='next']")!);
    expect(storyRoot?.getAttribute("data-glimmer-story-step")).toBe("breach");
    expect(storyView.container.querySelector("[data-glimmer-kind='eventStrip']")).not.toBeNull();
    expect(
      storyView.container.querySelector("[data-glimmer-role='story-transition-diff']")?.textContent
    ).toContain("kind changed sloBurn → eventStrip");
  });
});
