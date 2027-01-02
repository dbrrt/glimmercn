import { describe, expect, it } from "vitest";
import { PREVIEW_FIXTURES } from "@glimmercn/digest/fixtures";
import {
  MCP_TOOLS,
  extractDigestFromHtml,
  handleMcpRequest,
  previewFixture,
  renderBrailleChart
} from "@glimmercn/cli";

describe("@glimmercn/cli headless SSR SVG, 2x4 Braille & MCP server", () => {
  it("renders all 15 multi-wave preview fixtures into deterministic SVG, Braille, and ChartDigest", () => {
    expect(PREVIEW_FIXTURES.length).toBeGreaterThanOrEqual(15);

    for (const fixture of PREVIEW_FIXTURES) {
      const snapA = previewFixture(fixture.id, { width: 680, height: 340 });
      const snapB = previewFixture(fixture.id, { width: 680, height: 340 });

      expect(snapA.svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
      expect(snapA.svg).toContain("</svg>");
      expect(snapA.svg).toBe(snapB.svg);

      // Must contain Unicode Braille block characters U+2800..U+28FF
      expect(/[\u2800-\u28ff]/.test(snapA.braille)).toBe(true);
      expect(snapA.braille).toBe(snapB.braille);

      expect(snapA.digest.schemaVersion).toBe("1.0");
      expect(snapA.metrics.svgBytes).toBeGreaterThan(200);
      expect(snapA.metrics.digestTokensEst).toBeGreaterThan(10);

      // Digest extracted from SSR HTML must match snapshot digest 1:1
      const extracted = extractDigestFromHtml(snapA.html);
      expect(extracted).not.toBeNull();
      expect(extracted?.caption).toBe(snapA.digest.caption);
      expect(extracted?.series.length).toBe(snapA.digest.series.length);
    }
  });

  it("handles empty datasets gracefully in renderBrailleChart", () => {
    const plot = renderBrailleChart({
      kind: "cartesian",
      title: "Empty Telemetry",
      data: [],
      series: [{ mark: "line", key: "value" }]
    });
    expect(plot).toContain("Empty Telemetry");
    expect(plot).toContain("(empty dataset)");
  });

  it("renders Braille terminal plots for AG Charts parity kinds (quadrant, rangeBar, radialColumn, coneFunnel, linearGauge, hlc)", () => {
    const quadBraille = renderBrailleChart({
      kind: "quadrant",
      title: "Vendor Quadrant",
      xThreshold: 50,
      yThreshold: 50,
      data: [
        { vendor: "A", x: 80, y: 85, size: 100 },
        { vendor: "B", x: 30, y: 70, size: 60 },
        { vendor: "C", x: 25, y: 20, size: 40 }
      ],
      x: { field: "x" },
      series: [{ mark: "quadrant", key: "y", sizeKey: "size" }]
    });
    expect(quadBraille).toContain("Vendor Quadrant [quadrant]");
    expect(quadBraille).toContain("Leaders: 1");
    expect(/[\u2800-\u28ff]/.test(quadBraille)).toBe(true);

    const rangeVertBraille = renderBrailleChart({
      kind: "rangeBar",
      title: "Vertical Range",
      data: [
        { m: "Jan", lo: 2, hi: 10 },
        { m: "Feb", lo: 5, hi: 16 }
      ],
      x: { field: "m" },
      series: [{ mark: "rangeBar", key: "hi", lowKey: "lo", highKey: "hi" }]
    });
    expect(rangeVertBraille).toContain("Vertical Range [rangeBar]");
    expect(/[\u2800-\u28ff]/.test(rangeVertBraille)).toBe(true);

    const radialColBraille = renderBrailleChart({
      kind: "radialColumn",
      title: "Stacked Radial Column",
      reversed: true,
      data: [
        { q: "Q1", a: 40, b: 30 },
        { q: "Q2", a: 60, b: 45 }
      ],
      x: { field: "q" },
      series: [
        { mark: "radialColumn", key: "a", stackId: "rc" },
        { mark: "radialColumn", key: "b", stackId: "rc" }
      ]
    });
    expect(radialColBraille).toContain("Stacked Radial Column [radialColumn]");
    expect(radialColBraille).toContain("Spokes: Q1 · Q2");

    const coneHorizBraille = renderBrailleChart({
      kind: "coneFunnel",
      title: "Pipeline Cone",
      layout: "horizontal",
      data: [
        { stage: "Lead", v: 100 },
        { stage: "Won", v: 35 }
      ],
      x: { field: "stage" },
      series: [{ mark: "coneFunnel", key: "v" }]
    });
    expect(coneHorizBraille).toContain("Pipeline Cone [coneFunnel]");
    expect(coneHorizBraille).toContain("Lead:");

    const vertGaugeBraille = renderBrailleChart({
      kind: "linearGauge",
      title: "Thermal Gauge",
      layout: "vertical",
      min: 0,
      max: 100,
      target: 80,
      data: [{ value: 65 }],
      series: [{ mark: "linearGauge", key: "value" }]
    });
    expect(vertGaugeBraille).toContain("Thermal Gauge [linearGauge]");
    expect(vertGaugeBraille).toContain("Target: 80");

    const hlcBraille = renderBrailleChart({
      kind: "stock",
      title: "HLC Ticker",
      data: [
        { date: "2026-03-01", high: 110, low: 95, close: 105 },
        { date: "2026-03-02", high: 114, low: 101, close: 109 }
      ],
      x: { field: "date" },
      series: [{ mark: "hlc", key: "close", highKey: "high", lowKey: "low", closeKey: "close" }]
    });
    expect(hlcBraille).toContain("HLC Ticker [stock]");
    expect(/[\u2800-\u28ff]/.test(hlcBraille)).toBe(true);
  });

  it("exposes all 4 MCP tools over JSON-RPC 2.0 and executes validate, preview, inspect, and recommend", async () => {
    const initResp = await handleMcpRequest({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize"
    });
    expect(initResp?.error).toBeUndefined();
    expect((initResp?.result as { protocolVersion: string }).protocolVersion).toBe("2024-11-05");

    const listResp = await handleMcpRequest({
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list"
    });
    expect(MCP_TOOLS.map((t) => t.name)).toEqual([
      "glimmer_validate_spec",
      "glimmer_preview_chart",
      "glimmer_inspect_dom",
      "glimmer_recommend_chart",
      "glimmer_diff_charts"
    ]);
    expect((listResp?.result as { tools: unknown[] }).tools).toHaveLength(5);

    // 1. glimmer_validate_spec (self-healing typo 'revnue' -> 'revenue')
    const validateResp = await handleMcpRequest({
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: {
        name: "glimmer_validate_spec",
        arguments: {
          spec: {
            kind: "cartesian",
            data: [
              { month: "Jan", revenue: 120 },
              { month: "Feb", revenue: 145 }
            ],
            x: { field: "month" },
            series: [{ mark: "line", key: "revnue" }]
          }
        }
      }
    });
    const validateOut = (validateResp?.result as { structuredContent: Record<string, unknown> })
      .structuredContent;
    expect(validateOut.valid).toBe(false);
    expect(Array.isArray(validateOut.diagnostics)).toBe(true);
    expect((validateOut.repairedSpec as { series: { key: string }[] }).series[0]?.key).toBe("revenue");
    expect(String(validateOut.tsx)).toContain("LineChart");

    // 2. glimmer_preview_chart with svgPath callback
    let writtenPath = "";
    let writtenSvg = "";
    const previewResp = await handleMcpRequest(
      {
        jsonrpc: "2.0",
        id: 4,
        method: "tools/call",
        params: {
          name: "glimmer_preview_chart",
          arguments: {
            fixtureId: "line-multi-series",
            svgPath: "/tmp/glimmer-test.svg"
          }
        }
      },
      {
        writeSvgFile: (p, content) => {
          writtenPath = p;
          writtenSvg = content;
        }
      }
    );
    const previewOut = (previewResp?.result as { structuredContent: Record<string, unknown> })
      .structuredContent;
    expect(writtenPath).toBe("/tmp/glimmer-test.svg");
    expect(writtenSvg).toContain("<svg");
    expect(String(previewOut.braille)).toContain("Monthly Revenue vs Operating Cost");

    // 3. glimmer_inspect_dom on rendered HTML
    const snap = previewFixture("donut-traffic-share");
    const inspectResp = await handleMcpRequest({
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: {
        name: "glimmer_inspect_dom",
        arguments: {
          html: snap.html
        }
      }
    });
    const inspectOut = (inspectResp?.result as { structuredContent: Record<string, unknown> })
      .structuredContent;
    expect(inspectOut.count).toBe(1);
    expect((inspectOut.selectors as { statuses: string[] }).statuses).toContain("ready");

    // 4. glimmer_recommend_chart avoiding >6-slice pie anti-pattern
    const eightCategories = [
      { segment: "A", spend: 90 },
      { segment: "B", spend: 80 },
      { segment: "C", spend: 70 },
      { segment: "D", spend: 60 },
      { segment: "E", spend: 50 },
      { segment: "F", spend: 40 },
      { segment: "G", spend: 30 },
      { segment: "H", spend: 20 }
    ];
    const recResp = await handleMcpRequest({
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: {
        name: "glimmer_recommend_chart",
        arguments: {
          data: eightCategories,
          intent: "part-to-whole share by segment"
        }
      }
    });
    const recOut = (recResp?.result as { structuredContent: Record<string, unknown> })
      .structuredContent;
    const recSpec = recOut.recommendedSpec as { kind: string; series: { mark: string }[] };
    expect(recSpec.kind).toBe("cartesian");
    expect(recSpec.series[0]?.mark).toBe("bar");
    expect((recOut.antiPatternsAvoided as string[]).length).toBeGreaterThan(0);

    // 5. glimmer_diff_charts across baseline and updated specs
    const diffResp = await handleMcpRequest({
      jsonrpc: "2.0",
      id: 7,
      method: "tools/call",
      params: {
        name: "glimmer_diff_charts",
        arguments: {
          prevSpec: {
            kind: "cartesian",
            title: "Q3 Revenue",
            data: [
              { month: "Jul", revenue: 100 },
              { month: "Aug", revenue: 110 },
              { month: "Sep", revenue: 120 }
            ],
            x: { field: "month" },
            series: [{ id: "revenue", mark: "line", key: "revenue" }]
          },
          nextSpec: {
            kind: "cartesian",
            title: "Q4 Revenue",
            data: [
              { month: "Oct", revenue: 150 },
              { month: "Nov", revenue: 240 },
              { month: "Dec", revenue: 260 }
            ],
            x: { field: "month" },
            series: [{ id: "revenue", mark: "area", key: "revenue" }]
          }
        }
      }
    });
    const diffOut = (diffResp?.result as { structuredContent: Record<string, unknown> })
      .structuredContent;
    expect(diffOut.titleChanged).toBe(true);
    expect(diffOut.domainChanged).toBe(true);
    expect(String(diffOut.summary)).toContain("revenue");
    expect(String(diffOut.markdown)).toContain("### Semantic Chart Diff");
  });

  it("renders dedicated 2x4 Braille terminal plots across ECharts 2D, Custom, v6, Extension, and ECharts-GL 3D kinds", () => {
    const cartesianLines = renderBrailleChart({
      kind: "lines",
      linesMode: "cartesian",
      title: "Bus Trajectories",
      data: [
        { route: "R1", x1: 0, y1: 10, x2: 40, y2: 80, value: 12 },
        { route: "R2", x1: 15, y1: 65, x2: 85, y2: 20, value: 19 }
      ],
      x: { field: "route" },
      series: [{ mark: "lines", key: "value" }]
    });
    expect(cartesianLines).toContain("Bus Trajectories [lines]");
    expect(cartesianLines).toContain("Lines (cartesian): 2 trajectories");
    expect(/[\u2801-\u28ff]/.test(cartesianLines)).toBe(true);

    const diamondLiquid = renderBrailleChart({
      kind: "liquidFill",
      liquidShape: "diamond",
      title: "Diamond Tank",
      data: [{ value: 0.55 }],
      series: [{ mark: "liquidFill", key: "value" }]
    });
    expect(diamondLiquid).toContain("Liquid Fill (diamond): 55%");
    expect(/[\u2801-\u28ff]/.test(diamondLiquid)).toBe(true);

    const radialTreeBraille = renderBrailleChart({
      kind: "radialTree",
      title: "Radial Taxonomy",
      data: [],
      hierarchyRoot: {
        name: "Root",
        children: [{ name: "A", value: 10 }, { name: "B", value: 20 }]
      },
      series: [{ mark: "radialTree", key: "value" }]
    });
    expect(radialTreeBraille).toContain("Root: Root · Nodes: 3");
    expect(/[\u2801-\u28ff]/.test(radialTreeBraille)).toBe(true);

    const circularGraphBraille = renderBrailleChart({
      kind: "circularGraph",
      title: "Ring Mesh",
      data: [],
      graph: {
        nodes: [{ id: "n1", label: "N1" }, { id: "n2", label: "N2" }, { id: "n3", label: "N3" }],
        links: [{ source: "n1", target: "n2" }, { source: "n2", target: "n3" }]
      },
      series: [{ mark: "circularGraph", key: "value" }]
    });
    expect(circularGraphBraille).toContain("Circular Graph: 3 nodes · 2 edges");
    expect(/[\u2801-\u28ff]/.test(circularGraphBraille)).toBe(true);

    const regBraille = renderBrailleChart({
      kind: "scatterRegression",
      regressionModel: "linear",
      title: "Latency Fit",
      data: [
        { x: 1, y: 3 },
        { x: 2, y: 5 },
        { x: 3, y: 7 },
        { x: 4, y: 9 }
      ],
      x: { field: "x" },
      series: [{ mark: "scatterRegression", key: "y" }]
    });
    expect(regBraille).toContain("R² = 1.000");

    const flowBraille = renderBrailleChart({
      kind: "flowGL",
      title: "Ocean Gyre",
      data: [
        { x: 0, y: 0, vx: 1, vy: 0.5 },
        { x: 1, y: 1, vx: -0.5, vy: 1 }
      ],
      x: { field: "x" },
      series: [{ mark: "flowGL", key: "vx", yField: "y" }]
    });
    expect(flowBraille).toContain("Flow Field:");
    expect(/[\u2801-\u28ff]/.test(flowBraille)).toBe(true);

    const bar3dBraille = renderBrailleChart({
      kind: "bar3dGrid",
      title: "3D Punch Card",
      zField: "commits",
      data: [
        { day: "Mon", hour: "09:00", commits: 12 },
        { day: "Tue", hour: "14:00", commits: 28 }
      ],
      x: { field: "day" },
      series: [{ mark: "bar3dGrid", key: "commits", yField: "hour" }]
    });
    expect(bar3dBraille).toContain("3D bar3dGrid: 2 samples");
    expect(/[\u2801-\u28ff]/.test(bar3dBraille)).toBe(true);
  });

  it("renders Braille terminal plots for TopoJSON Equal Earth map, Sugiyama DAG, ROC/PR, Calibration, and ConfusionMatrix", () => {
    const topoMapBraille = renderBrailleChart({
      kind: "map",
      title: "TopoJSON Equal Earth",
      projection: "equalEarth",
      topology: {
        type: "Topology",
        transform: { scale: [1, 1], translate: [-120, -40] },
        arcs: [
          [
            [0, 60],
            [60, 0],
            [0, -40],
            [-60, 0],
            [0, 40]
          ],
          [
            [110, 80],
            [50, 0],
            [0, -50],
            [-50, 0],
            [0, 50]
          ]
        ],
        objects: {
          world: {
            type: "GeometryCollection",
            geometries: [
              { type: "Polygon", id: "WEST", properties: { code: "WEST" }, arcs: [[0]] },
              { type: "Polygon", id: "EAST", properties: { code: "EAST" }, arcs: [[1]] }
            ]
          }
        }
      },
      data: [
        { code: "WEST", value: 120 },
        { code: "EAST", value: 210 }
      ],
      x: { field: "code" },
      series: [{ mark: "choropleth", key: "value" }]
    });
    expect(topoMapBraille).toContain("Regions: 2 · Projection: equalEarth");
    expect(/[\u2801-\u28ff]/.test(topoMapBraille)).toBe(true);

    const dagBraille = renderBrailleChart({
      kind: "dag",
      title: "Inference Pipeline",
      data: [],
      graph: {
        nodes: [
          { id: "ingest", label: "Ingest" },
          { id: "embed", label: "Embed" },
          { id: "serve", label: "Serve" }
        ],
        links: [
          { source: "ingest", target: "embed" },
          { source: "embed", target: "serve" }
        ]
      },
      series: [{ mark: "dag", key: "value" }]
    });
    expect(dagBraille).toContain("DAG: 3 nodes · 2 edges · 3 stages · Acyclic");
    expect(/[\u2801-\u28ff]/.test(dagBraille)).toBe(true);

    const samples = [
      { label: 1, score: 0.95 },
      { label: 1, score: 0.82 },
      { label: 0, score: 0.45 },
      { label: 0, score: 0.12 }
    ];
    const rocBraille = renderBrailleChart({
      kind: "rocPr",
      title: "Classifier Curves",
      data: samples,
      x: { field: "label" },
      series: [{ mark: "rocPr", key: "score", categoryKey: "label" }]
    });
    expect(rocBraille).toContain("ROC AUC: 1.000");
    expect(/[\u2801-\u28ff]/.test(rocBraille)).toBe(true);

    const calBraille = renderBrailleChart({
      kind: "calibration",
      title: "Reliability Curve",
      calibrationBins: 5,
      data: samples,
      x: { field: "label" },
      series: [{ mark: "calibration", key: "score", categoryKey: "label" }]
    });
    expect(calBraille).toContain("Calibration: ECE=");
    expect(/[\u2801-\u28ff]/.test(calBraille)).toBe(true);

    const cmBraille = renderBrailleChart({
      kind: "confusionMatrix",
      title: "Triage Matrix",
      classLabels: ["Ok", "Alert"],
      data: [
        { actual: "Ok", predicted: "Ok", count: 42 },
        { actual: "Ok", predicted: "Alert", count: 3 },
        { actual: "Alert", predicted: "Ok", count: 2 },
        { actual: "Alert", predicted: "Alert", count: 33 }
      ],
      x: { field: "actual" },
      series: [{ mark: "confusionMatrix", key: "count", yField: "predicted" }]
    });
    expect(cmBraille).toContain("Confusion Matrix (2×2):");
    expect(/[\u2801-\u28ff]/.test(cmBraille)).toBe(true);

    // Waves 68–70: Observability & SRE Braille renders
    for (const fixId of [
      "horizon-fleet-cpu",
      "event-strip-incidents",
      "quantile-heatmap-latency",
      "slo-burn-checkout"
    ]) {
      const obsSnap = previewFixture(fixId);
      expect(obsSnap.digest.status, fixId).toBe("ready");
      expect(/[\u2801-\u28ff]/.test(obsSnap.braille), `${fixId} braille`).toBe(true);
    }
  });
});
