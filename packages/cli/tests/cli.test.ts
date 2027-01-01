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
      "glimmer_recommend_chart"
    ]);
    expect((listResp?.result as { tools: unknown[] }).tools).toHaveLength(4);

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
  });
});
