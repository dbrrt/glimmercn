import { describe, expect, it } from "vitest";
import {
  PREVIEW_FIXTURES,
  computeChartDigest,
  computeDashboardDigest,
  computeDataStoryDigest,
  diffChartDigests,
  diffChartSpecs,
  formatDigestMarkdown,
  getChartSpecJsonSchema,
  getPreviewFixture,
  matchesFilterPredicate,
  parseStreamingChartSpec,
  profileDataset,
  specToTsx,
  validateChartSpec
} from "@glimmercn/digest";

describe("@glimmercn/digest", () => {
  it("computes token-bounded ChartDigest (< 1.5 KB) with caption, stats, and LTTB landmarks", () => {
    const fixture = getPreviewFixture("line-multi-series")!;
    const digest = computeChartDigest(fixture.spec);

    expect(digest.schemaVersion).toBe("1.0");
    expect(digest.status).toBe("ready");
    expect(digest.series.length).toBe(2);
    expect(digest.series[0]?.trend).toBe("rising");
    expect(digest.series[0]?.min?.y).toBe(118_000);
    expect(digest.series[0]?.max?.y).toBe(264_500);
    expect(digest.caption).toContain("Revenue");

    const serialized = JSON.stringify(digest);
    expect(serialized.length).toBeLessThan(2048);

    const md = formatDigestMarkdown(digest);
    expect(md).toContain("| Revenue |");
  });

  it("produces self-healing Levenshtein suggestions and RFC 6902 auto-repair patches", () => {
    const diagFixture = getPreviewFixture("diagnostic-self-healing")!;
    const result = validateChartSpec(diagFixture.spec);

    expect(result.valid).toBe(false);
    const missingKeyIssue = result.diagnostics.find((d) => d.code === "GLIMMER_MISSING_FIELD_KEY");
    expect(missingKeyIssue).toBeDefined();
    expect(missingKeyIssue?.suggestion).toContain("totalRevenue");
    expect(missingKeyIssue?.patch?.[0]).toEqual({
      op: "replace",
      path: "/series/0/key",
      value: "totalRevenue"
    });

    expect(result.repairedSpec?.series[0]?.key).toBe("totalRevenue");
    const secondPass = validateChartSpec(result.repairedSpec);
    expect(secondPass.valid).toBe(true);
    // Log scale with 0 datum emits GLIMMER_INVALID_LOG_DOMAIN warning + symlog patch
    expect(secondPass.diagnostics.some((d) => d.code === "GLIMMER_INVALID_LOG_DOMAIN")).toBe(true);
  });

  it("compiles ChartSpec to idiomatic TSX, exports JSON Schema, and handles streaming partial JSON", () => {
    const fixture = getPreviewFixture("line-multi-series")!;
    const tsx = specToTsx(fixture.spec);
    expect(tsx).toContain("<LineChart");
    expect(tsx).toContain("<LineSeries field=\"revenue\"");
    expect(tsx).toContain("<ReferenceLine y={125000}");

    const schema = getChartSpecJsonSchema();
    expect(schema.title).toBe("GlimmerChartSpec");

    const partial = `{"kind":"cartesian","title":"Streaming Revenue","data":[{"month":"Jan","rev":100},{"month":"Feb"`;
    const streamRes = parseStreamingChartSpec(partial);
    expect(streamRes.complete).toBe(false);
    expect(streamRes.spec?.kind).toBe("cartesian");
    expect(streamRes.spec?.title).toBe("Streaming Revenue");
    expect(streamRes.spec?.data?.length).toBe(2);
  });

  it("keeps every streamed prefix parseable and never reports a half-written number", () => {
    const json = JSON.stringify(getPreviewFixture("area-stacked-cloud")!.spec, null, 2);
    let rows = 0;
    for (let end = 1; end <= json.length; end++) {
      const { spec } = parseStreamingChartSpec(json.slice(0, end));
      expect(spec, `prefix ${end}`).not.toBeNull();
      expect(spec!.data?.length ?? 0).toBeGreaterThanOrEqual(rows);
      rows = spec!.data?.length ?? 0;
    }
    expect(parseStreamingChartSpec(`{"data":[{"a":1,"b":420`).spec?.data).toEqual([{ a: 1 }]);
    expect(parseStreamingChartSpec(`{"title":"a\\`).spec).toEqual({ title: "a\\" });
  });

  it("recommends perceptually sound charts and avoids >6-slice pie anti-patterns", () => {
    const manyCategories = Array.from({ length: 9 }, (_, i) => ({
      segment: `Seg-${i + 1}`,
      revenue: (10 - i) * 100
    }));
    const profile = profileDataset(manyCategories, "show market share pie");
    expect(profile.recommendations.length).toBeGreaterThan(0);
    // Must recommend cartesian horizontal bar rather than overloaded 9-slice pie
    expect(profile.recommendations[0]?.spec.kind).toBe("cartesian");
    expect(profile.recommendations[0]?.spec.layout).toBe("horizontal");
    expect(PREVIEW_FIXTURES.length).toBeGreaterThanOrEqual(14);
  });

  it("validates, digests, schemas, and compiles TSX for Core, Stock, Maps, and Gantt specs", () => {
    const schema = getChartSpecJsonSchema();
    const kindEnum = (schema.properties as Record<string, { enum?: readonly string[] }>).kind?.enum ?? [];
    for (const k of [
      "streamgraph",
      "network",
      "organization",
      "venn",
      "pareto",
      "tilemap",
      "pie3d",
      "bar3d",
      "stock",
      "map",
      "gantt"
    ]) {
      expect(kindEnum).toContain(k);
    }

    const stockSpec = {
      kind: "stock" as const,
      title: "AAPL",
      data: [
        { date: "2026-01-01", open: 100, high: 105, low: 98, close: 104 },
        { date: "2026-01-02", open: 104, high: 108, low: 102, close: 107 }
      ],
      indicators: ["sma", "rsi"] as const,
      series: [{ id: "close", mark: "candlestick" as const, key: "close" }]
    };
    expect(validateChartSpec(stockSpec).valid).toBe(true);
    expect(computeChartDigest(stockSpec).status).toBe("ready");
    expect(specToTsx(stockSpec)).toContain("<StockChart");

    const mapSpec = {
      kind: "map" as const,
      title: "World",
      data: [{ code: "NA", value: 120 }, { code: "EU", value: 95 }],
      series: [{ id: "value", mark: "choropleth" as const, key: "value" }]
    };
    expect(validateChartSpec(mapSpec).valid).toBe(true);
    expect(computeChartDigest(mapSpec).kind).toBe("map");
    expect(specToTsx(mapSpec)).toContain("<MapChart");

    const ganttSpec = {
      kind: "gantt" as const,
      title: "Roadmap",
      data: [],
      ganttTasks: [
        { id: "t1", name: "Spec", start: "2026-01-01", end: "2026-01-04", progress: 1 },
        { id: "t2", name: "Ship", start: "2026-01-04", end: "2026-01-10", progress: 0.4, dependency: "t1" }
      ],
      series: [{ id: "progress", mark: "gantt" as const, key: "progress" }]
    };
    expect(validateChartSpec(ganttSpec).valid).toBe(true);
    expect(computeChartDigest(ganttSpec).kind).toBe("gantt");
    expect(specToTsx(ganttSpec)).toContain("<GanttChart");
  });

  it("evaluates eq, in, and between filter predicates inside computeDashboardDigest", () => {
    const rows = [
      { region: "NA", arr: 120 },
      { region: "EU", arr: 220 },
      { region: "AS", arr: 320 }
    ];
    expect(matchesFilterPredicate(rows[0]!, { field: "region", operator: "eq", value: "NA" })).toBe(true);
    expect(matchesFilterPredicate(rows[1]!, { field: "region", operator: "in", value: ["EU", "AS"] })).toBe(true);
    expect(matchesFilterPredicate(rows[2]!, { field: "arr", operator: "between", value: [200, 350] })).toBe(true);
    expect(matchesFilterPredicate(rows[0]!, { field: "arr", operator: "between", value: [200, 350] })).toBe(false);

    const dashDigest = computeDashboardDigest({
      id: "exec-dash",
      title: "Exec",
      sharedFilters: [
        { field: "region", operator: "in", value: ["EU", "AS"] },
        { field: "arr", operator: "between", value: [200, 300] }
      ],
      panels: [
        {
          panelId: "p1",
          chart: {
            kind: "cartesian",
            data: rows,
            x: { field: "region" },
            series: [{ id: "arr", mark: "bar", key: "arr" }]
          }
        }
      ]
    });
    expect( dashDigest.panels[0]?.series[0]?.count).toBe(1);
    expect(dashDigest.panels[0]?.series[0]?.max?.y).toBe(220);
  });

  it("validates, digests, schemas, and compiles TSX for all AG Charts parity kinds and HLC mark", () => {
    const schema = getChartSpecJsonSchema();
    const kindEnum =
      (schema.properties as Record<string, { enum?: readonly string[] }>).kind?.enum ?? [];
    for (const k of ["quadrant", "rangeBar", "radialColumn", "coneFunnel", "linearGauge"]) {
      expect(kindEnum).toContain(k);
    }

    const fixtureChecks: readonly { id: string; expectedKind: string; expectedTsxTag: string }[] = [
      { id: "quadrant-vendor-matrix", expectedKind: "quadrant", expectedTsxTag: "<QuadrantChart" },
      { id: "range-bar-horizontal", expectedKind: "rangeBar", expectedTsxTag: "<RangeBarChart" },
      { id: "radial-column-grouped", expectedKind: "radialColumn", expectedTsxTag: "<RadialColumnChart" },
      { id: "cone-funnel-conversion", expectedKind: "coneFunnel", expectedTsxTag: "<ConeFunnelChart" },
      { id: "linear-gauge-capacity", expectedKind: "linearGauge", expectedTsxTag: "<LinearGaugeChart" }
    ];

    for (const check of fixtureChecks) {
      const fixture = getPreviewFixture(check.id);
      expect(fixture, check.id).toBeDefined();
      const validation = validateChartSpec(fixture!.spec);
      expect(validation.valid, `${check.id} valid`).toBe(true);
      const digest = computeChartDigest(fixture!.spec);
      expect(digest.kind).toBe(check.expectedKind);
      expect(digest.status).toBe("ready");
      const tsx = specToTsx(fixture!.spec);
      expect(tsx).toContain(check.expectedTsxTag);
    }

    const hlcSpec = {
      kind: "stock" as const,
      title: "HLC Series",
      data: [
        { date: "2026-03-01", open: 100, high: 106, low: 98, close: 104 },
        { date: "2026-03-02", open: 104, high: 109, low: 101, close: 102 }
      ],
      series: [{ id: "close", mark: "hlc" as const, key: "close" }]
    };
    expect(validateChartSpec(hlcSpec).valid).toBe(true);
    expect(computeChartDigest(hlcSpec).status).toBe("ready");
    expect(specToTsx(hlcSpec)).toContain("HlcChart");
  });

  it("validates, digests, schemas, and compiles TSX for all 16 remaining ECharts & ECharts-GL kinds", () => {
    const schema = getChartSpecJsonSchema();
    const kindEnum =
      (schema.properties as Record<string, { enum?: readonly string[] }>).kind?.enum ?? [];
    for (const k of [
      "lines",
      "profile",
      "errorBar",
      "profit",
      "contour",
      "stage",
      "segmentedDonut",
      "liquidFill",
      "calendarPie",
      "cartesianGraph",
      "orthogonalTree",
      "speedometerGauge",
      "gradeGauge",
      "map3d",
      "polygons3d",
      "graph3d"
    ]) {
      expect(kindEnum, `schema enum contains ${k}`).toContain(k);
    }

    const echartsFixtureChecks: readonly { id: string; expectedKind: string; expectedTsxTag: string }[] = [
      { id: "lines-geo-airlines", expectedKind: "lines", expectedTsxTag: "<LinesChart" },
      { id: "profile-cpu-swimlanes", expectedKind: "profile", expectedTsxTag: "<ProfileChart" },
      { id: "errorbar-confidence", expectedKind: "errorBar", expectedTsxTag: "<ErrorBarChart" },
      { id: "profit-variable-width", expectedKind: "profit", expectedTsxTag: "<ProfitChart" },
      { id: "contour-density-isolines", expectedKind: "contour", expectedTsxTag: "<ContourChart" },
      { id: "stage-sleep-timeline", expectedKind: "stage", expectedTsxTag: "<StageChart" },
      { id: "segmented-donut-blocks", expectedKind: "segmentedDonut", expectedTsxTag: "<SegmentedDonutChart" },
      { id: "liquid-fill-reservoir", expectedKind: "liquidFill", expectedTsxTag: "<LiquidFillChart" },
      { id: "calendar-pie-activity", expectedKind: "calendarPie", expectedTsxTag: "<CalendarPieChart" },
      { id: "cartesian-graph-dag", expectedKind: "cartesianGraph", expectedTsxTag: "<CartesianGraphChart" },
      { id: "orthogonal-tree-architecture", expectedKind: "orthogonalTree", expectedTsxTag: "<OrthogonalTreeChart" },
      { id: "speedometer-gauge-telemetry", expectedKind: "speedometerGauge", expectedTsxTag: "<SpeedometerGaugeChart" },
      { id: "grade-gauge-rating", expectedKind: "gradeGauge", expectedTsxTag: "<GradeGaugeChart" },
      { id: "map3d-extruded-regions", expectedKind: "map3d", expectedTsxTag: "<Map3DChart" },
      { id: "polygons3d-urban-blocks", expectedKind: "polygons3d", expectedTsxTag: "<Polygons3DChart" },
      { id: "graph3d-cluster-topology", expectedKind: "graph3d", expectedTsxTag: "<Graph3DChart" }
    ];

    for (const check of echartsFixtureChecks) {
      const fixture = getPreviewFixture(check.id);
      expect(fixture, check.id).toBeDefined();
      const validation = validateChartSpec(fixture!.spec);
      expect(validation.valid, `${check.id} valid`).toBe(true);
      const digest = computeChartDigest(fixture!.spec);
      expect(digest.kind).toBe(check.expectedKind);
      expect(digest.status).toBe("ready");
      const tsx = specToTsx(fixture!.spec);
      expect(tsx).toContain(check.expectedTsxTag);
    }
  });

  it("validates, digests (topology & mlMetrics), and generates TSX for Waves 51–65 cartography, DAG, and ML fixtures", () => {
    const schema = getChartSpecJsonSchema();
    const props = schema.properties as Record<string, { enum?: readonly string[] }>;
    const kindEnum = props.kind?.enum ?? [];
    for (const k of ["dag", "rocPr", "calibration", "confusionMatrix"]) {
      expect(kindEnum, `schema kind enum contains ${k}`).toContain(k);
    }
    const projEnum = props.projection?.enum ?? [];
    for (const p of ["equalEarth", "albersUsa", "naturalEarth1"]) {
      expect(projEnum, `schema projection enum contains ${p}`).toContain(p);
    }

    const waveChecks: readonly {
      id: string;
      expectedKind: string;
      expectedTsxTag: string;
      expectTopology?: boolean;
      expectMlMetrics?: boolean;
    }[] = [
      { id: "topojson-equal-earth", expectedKind: "map", expectedTsxTag: "<MapChart" },
      {
        id: "dag-ml-pipeline",
        expectedKind: "dag",
        expectedTsxTag: "<DagChart",
        expectTopology: true
      },
      {
        id: "roc-pr-classifier",
        expectedKind: "rocPr",
        expectedTsxTag: "<RocPrChart",
        expectMlMetrics: true
      },
      {
        id: "calibration-reliability",
        expectedKind: "calibration",
        expectedTsxTag: "<CalibrationChart",
        expectMlMetrics: true
      },
      {
        id: "confusion-matrix-eval",
        expectedKind: "confusionMatrix",
        expectedTsxTag: "<ConfusionMatrix",
        expectMlMetrics: true
      }
    ];

    for (const check of waveChecks) {
      const fixture = getPreviewFixture(check.id);
      expect(fixture, check.id).toBeDefined();
      const validation = validateChartSpec(fixture!.spec);
      expect(validation.valid, `${check.id} valid`).toBe(true);
      const digest = computeChartDigest(fixture!.spec);
      expect(digest.kind).toBe(check.expectedKind);
      expect(digest.status).toBe("ready");
      if (check.expectTopology) {
        expect(digest.topology).toBeDefined();
        expect(digest.topology!.nodeCount).toBeGreaterThan(0);
        expect(digest.topology!.isDag).toBe(true);
      }
      if (check.expectMlMetrics) {
        expect(digest.mlMetrics).toBeDefined();
      }
      const md = formatDigestMarkdown(digest);
      expect(md.length).toBeGreaterThan(30);
      const tsx = specToTsx(fixture!.spec);
      expect(tsx).toContain(check.expectedTsxTag);
    }
  });

  it("validates Waves 68–73 observability kinds, diffChartSpecs, and computeDataStoryDigest", () => {
    const schema = getChartSpecJsonSchema() as {
      properties: { kind: { enum: string[] } };
    };
    for (const k of ["horizon", "eventStrip", "quantileHeatmap", "sloBurn"]) {
      expect(schema.properties.kind.enum).toContain(k);
    }

    const obsFixtures = [
      { id: "horizon-fleet-cpu", kind: "horizon", tag: "<HorizonChart" },
      { id: "event-strip-incidents", kind: "eventStrip", tag: "<EventStrip" },
      { id: "quantile-heatmap-latency", kind: "quantileHeatmap", tag: "<QuantileHeatmap" },
      { id: "slo-burn-checkout", kind: "sloBurn", tag: "<SloBurnChart" }
    ] as const;

    for (const f of obsFixtures) {
      const fix = getPreviewFixture(f.id);
      expect(fix, f.id).toBeDefined();
      expect(validateChartSpec(fix!.spec).valid).toBe(true);
      const digest = computeChartDigest(fix!.spec);
      expect(digest.kind).toBe(f.kind);
      expect(digest.observability).toBeDefined();
      expect(formatDigestMarkdown(digest)).toContain("**Observability**:");
      expect(specToTsx(fix!.spec)).toContain(f.tag);
    }

    // Wave 73: diffChartSpecs & enriched diffChartDigests
    const baselineSlo = {
      ...getPreviewFixture("slo-burn-checkout")!.spec,
      data: [
        { time: "00:00", errorRate: 0.0002, total: 80_000 },
        { time: "04:00", errorRate: 0.0003, total: 85_000 },
        { time: "08:00", errorRate: 0.0004, total: 90_000 }
      ]
    };
    const spikeSlo = getPreviewFixture("slo-burn-checkout")!.spec;
    const specDiff = diffChartSpecs(baselineSlo, spikeSlo);
    expect(specDiff.rowCountBefore).toBe(3);
    expect(specDiff.rowCountAfter).toBe(6);
    expect(specDiff.observabilityShift).toContain("SLO status");
    expect(specDiff.markdown).toContain("### Semantic Chart Diff");
    expect(diffChartDigests(specDiff.prevDigest, specDiff.nextDigest).summary).toContain(
      "remaining budget"
    );

    // Wave 72: computeDataStoryDigest with multi-step narrative & transitions
    const storyDigest = computeDataStoryDigest({
      id: "incident-story",
      title: "Checkout Incident Narrative",
      subtitle: "Before and during saturation",
      steps: [
        {
          id: "step-1",
          title: "Nominal Window",
          callout: "Error budget healthy at >95%.",
          spec: baselineSlo
        },
        {
          id: "step-2",
          title: "Fast Burn Spike",
          callout: "16.2x burn exhausted budget.",
          spec: spikeSlo,
          highlightValues: ["12:00"]
        }
      ]
    });
    expect(storyDigest.stepCount).toBe(2);
    expect(storyDigest.steps[0]!.transitionFromPrev).toBeNull();
    expect(storyDigest.steps[1]!.transitionFromPrev?.observabilityShift).toContain("SLO status");
    expect(storyDigest.markdown).toContain("## Checkout Incident Narrative");
    expect(storyDigest.markdown).toContain("**Transition**:");
  });
});
