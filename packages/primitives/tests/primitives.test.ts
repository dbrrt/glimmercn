import { describe, expect, it } from "vitest";
import {
  accessibleForeground,
  arcPath,
  areaPath,
  bin,
  bisectNearest,
  chordLayout,
  contrastRatio,
  createSpatialIndex,
  downsampleLttb,
  extent,
  formatOklch,
  hierarchy,
  interpolateOklch,
  kernelDensityEstimate,
  linePath,
  niceTicks,
  packLayout,
  parseOklch,
  partitionLayout,
  pieLayout,
  sankeyLayout,
  sankeyLinkPath,
  scaleBand,
  scaleLinear,
  scaleLog,
  scaleUtc,
  simulateCvd,
  stackLayout,
  summarizeSeries,
  symbolPath,
  treeLayout,
  treemapLayout,
  WORLD_REGIONS_GEOJSON,
  createGeoProjection,
  geoPath,
  geoCentroid,
  normalizeColorAxisValue,
  clusterGeoMarkers,
  computeIdwGrid,
  spiderfyGeoMarkers,
  computeSMA,
  computeEMA,
  computeBollingerBands,
  computeRSI,
  computeMACD,
  computeVWAP,
  computeHeikinAshi,
  computeKagi,
  computeRenko,
  computePointAndFigure,
  normalizePercentChange,
  computeForceGraphLayout,
  computePackedBubblesLayout,
  computeOrgChartLayout,
  computeVennLayout,
  computeWordCloudLayout,
  computeStreamgraphStacks,
  computeTilemapCellPath,
  flattenGanttTasks,
  groupGanttTasksByResource,
  buildGanttTimeColumns,
  computeStochastic,
  computeCCI,
  computeATR,
  computePSAR,
  computeIchimoku,
  computePivotPoints,
  computeAwesomeOscillator,
  computeAccelerationBands,
  computeOBV,
  computeCumulativeSum,
  groupOhlcBars,
  decodeTopoJson,
  computeGraphTopologyDigest,
  sugiyamaDagLayout,
  computeRocPrMetrics,
  computeCalibrationBins,
  computeConfusionMatrixSummary,
  computeHorizonBands,
  computeQuantileHeatmap,
  computeSloBurnMetrics,
  type TopoJsonTopology
} from "@glimmercn/primitives";

describe("@glimmercn/primitives", () => {
  it("computes bidirectional linear, band, UTC, and safe zero-crossing log scales", () => {
    const x = scaleLinear({ domain: [0, 100], range: [0, 500] });
    expect(x(50)).toBe(250);
    expect(x.invert(125)).toBe(25);
    expect(x.ticks(5)).toEqual([0, 20, 40, 60, 80, 100]);

    const logValid = scaleLog({ domain: [1, 1000], range: [0, 300] });
    expect(logValid(10)).toBeCloseTo(100, 4);
    expect(logValid.invert(200)).toBeCloseTo(100, 4);
    expect(logValid.invalidLogDomain).toBeUndefined();

    // Zero-crossing log scale safely falls back to symlog without NaN and produces non-bunched ticks
    const logZero = scaleLog({ domain: [0, 100], range: [200, 0] });
    expect(logZero.invalidLogDomain).toBe(true);
    expect(Number.isFinite(logZero(0))).toBe(true);
    expect(Number.isFinite(logZero(50))).toBe(true);
    const symlogTicks = logZero.ticks(5);
    expect(symlogTicks.length).toBeGreaterThanOrEqual(3);
    // Ticks must be separated in transformed pixel space (not linear 0,20,40,60,80,100 bunched at top)
    for (let i = 1; i < symlogTicks.length; i++) {
      const gapPx = Math.abs(logZero(symlogTicks[i]!) - logZero(symlogTicks[i - 1]!));
      expect(gapPx).toBeGreaterThan(10);
    }

    const band = scaleBand({ domain: ["A", "B", "C"], range: [0, 300], paddingInner: 0.2, paddingOuter: 0.1 });
    expect(band("A")).toBeDefined();
    expect(band.bandwidth()).toBeGreaterThan(50);
    expect(band.invertIndex(150)).toBe(1);

    const utc = scaleUtc({
      domain: [new Date(Date.UTC(2026, 0, 1)), new Date(Date.UTC(2026, 6, 1))],
      range: [0, 600]
    });
    expect(utc.ticks(4).length).toBeGreaterThanOrEqual(2);
  });

  it("summarizes series trends, outliers, bins, bisection, and LTTB downsampling", () => {
    const series = [10, 12, 11, null, 14, 15, 16, 18, 95, 20];
    const stats = summarizeSeries(series);
    expect(stats.count).toBe(10);
    expect(stats.validCount).toBe(9);
    expect(stats.nullCount).toBe(1);
    expect(stats.min?.value).toBe(10);
    expect(stats.max?.value).toBe(95);
    expect(stats.outliers.length).toBeGreaterThanOrEqual(1);
    expect(stats.outliers[0]?.value).toBe(95);

    expect(extent(series, (d) => d)).toEqual([10, 95]);
    expect(niceTicks(0, 97, 5)).toEqual([0, 20, 40, 60, 80]);

    const sorted = [{ x: 10 }, { x: 20 }, { x: 40 }, { x: 80 }];
    expect(bisectNearest(sorted, 36, (d) => d.x)).toBe(2);

    const buckets = bin({ data: [1, 2, 5, 6, 9, 12, 15, 19], value: (d) => d, thresholds: 4 });
    expect(buckets.reduce((s, b) => s + b.count, 0)).toBe(8);

    const dense = Array.from({ length: 500 }, (_, i) => ({ x: i, y: Math.sin(i / 10) * 50 }));
    const sampled = downsampleLttb(dense, 24, (d) => d.x, (d) => d.y);
    expect(sampled.length).toBe(24);
    expect(sampled[0]).toEqual(dense[0]);
    expect(sampled[23]).toEqual(dense[499]);

    const kde = kernelDensityEstimate([18, 21, 22, 24, 25, 26, 28, 30, 32], { samples: 32 });
    expect(kde.length).toBe(32);
    expect(kde.every((pt) => pt.density >= 0 && Number.isFinite(pt.x))).toBe(true);
    expect(Math.max(...kde.map((pt) => pt.density))).toBeGreaterThan(0);
  });

  it("handles perceptual OKLCH parsing, interpolation, WCAG contrast, and CVD simulation", () => {
    const parsed = parseOklch("#2563eb");
    expect(parsed.l).toBeGreaterThan(0.4);
    expect(formatOklch(parsed)).toMatch(/^oklch\(/);

    const interp = interpolateOklch("#2563eb", "#e11d48");
    expect(interp(0)).toMatch(/^#[0-9a-f]{6}$/);
    expect(interp(0.5)).toMatch(/^#[0-9a-f]{6}$/);
    expect(interp(1)).toMatch(/^#[0-9a-f]{6}$/);

    const fgDarkBg = accessibleForeground("#09090b");
    expect(fgDarkBg).toBe("#fafafa");
    expect(contrastRatio("#09090b", fgDarkBg)).toBeGreaterThan(15);

    const fgLightBg = accessibleForeground("#f4f4f5");
    expect(fgLightBg).toBe("#09090b");

    expect(simulateCvd("#e11d48", "deuteranopia")).toMatch(/^#[0-9a-f]{6}$/);
  });

  it("generates gap-safe line, area, pie/arc, symbol, and stack geometries", () => {
    const pts = [
      { x: 0, y: 10 },
      { x: 50, y: 30 },
      { x: 100, y: null },
      { x: 150, y: 40 },
      { x: 200, y: 20 }
    ];
    const brokenPath = linePath(pts, { x: (d) => d.x, y: (d) => d.y, curve: "monotoneX" });
    // Two separate 'M' subpaths due to null gap
    expect((brokenPath.match(/M/g) ?? []).length).toBe(2);

    const connected = linePath(pts, {
      x: (d) => d.x,
      y: (d) => d.y,
      curve: "monotoneX",
      connectNulls: true
    });
    expect((connected.match(/M/g) ?? []).length).toBe(1);

    const area = areaPath(pts, { x: (d) => d.x, y0: 100, y1: (d) => d.y });
    expect(area).toContain("Z");

    const arcs = pieLayout([{ v: 30 }, { v: 70 }], { value: (d) => d.v });
    expect(arcs[0]?.percentage).toBe(30);
    expect(arcs[1]?.percentage).toBe(70);
    expect(arcPath({ innerRadius: 30, outerRadius: 80, startAngle: arcs[0]!.startAngle, endAngle: arcs[0]!.endAngle })).toContain("A");

    expect(symbolPath("diamond", 64)).toContain("Z");

    const stacked = stackLayout(
      [
        { a: 10, b: 20 },
        { a: 15, b: 25 }
      ],
      { keys: ["a", "b"], value: (d, k) => d[k as "a" | "b"] }
    );
    expect(stacked[1]?.points[0]?.y0).toBe(10);
    expect(stacked[1]?.points[0]?.y1).toBe(30);
  });

  it("performs fast 2D spatial hit-testing and hierarchical/flow layouts", () => {
    const pts = Array.from({ length: 5_000 }, (_, i) => ({
      id: i,
      x: (i * 37) % 797 + (i % 7) * 0.01,
      y: (i * 53) % 401 + (i % 11) * 0.01
    }));
    const index = createSpatialIndex(pts, (d) => d.x, (d) => d.y);
    expect(index.size).toBe(5_000);
    const target = pts[1234]!;
    const hit = index.nearest(target.x + 0.002, target.y - 0.001);
    expect(hit?.datum.id).toBe(1234);

    const root = hierarchy({
      name: "root",
      children: [
        { name: "a", value: 60 },
        { name: "b", children: [{ name: "b1", value: 25 }, { name: "b2", value: 15 }] }
      ]
    }).sum((d) => (d as { value?: number }).value ?? 0);

    expect(root.value).toBe(100);
    const tm = treemapLayout(root, { width: 400, height: 200 });
    expect(tm.leaves().length).toBe(3);
    for (const leaf of tm.leaves()) {
      expect(leaf.x1).toBeGreaterThan(leaf.x0);
      expect(leaf.y1).toBeGreaterThan(leaf.y0);
    }

    const part = partitionLayout(root, { size: [Math.PI * 2, 150] });
    expect(part.descendants().length).toBe(5);

    const tree = treeLayout(root, { width: 400, height: 200 });
    expect(tree.links().length).toBe(4);

    const pack = packLayout(root, { width: 300, height: 300 });
    expect(pack.leaves().every((l) => l.r > 0)).toBe(true);

    // Sankey with an intentional feedback cycle completes deterministically
    const sankey = sankeyLayout(
      {
        nodes: [{ id: "A" }, { id: "B" }, { id: "C" }],
        links: [
          { source: "A", target: "B", value: 50 },
          { source: "B", target: "C", value: 40 },
          { source: "B", target: "A", value: 10 }
        ]
      },
      { width: 500, height: 300 }
    );
    expect(sankey.nodes.length).toBe(3);
    expect(sankey.links.some((l) => l.circular)).toBe(true);
    expect(sankeyLinkPath(sankey.links[0]!)).toContain("C");

    const chord = chordLayout([
      [0, 20, 10],
      [15, 0, 25],
      [5, 10, 0]
    ]);
    expect(chord.groups.length).toBe(3);
    expect(chord.chords.length).toBeGreaterThan(0);
  });

  it("computes geo projections, SVG paths, centroids, and built-in world regions", () => {
    expect(WORLD_REGIONS_GEOJSON.features.length).toBe(6);
    for (const type of ["equirectangular", "mercator", "naturalEarth", "orthographic"] as const) {
      const proj = createGeoProjection(WORLD_REGIONS_GEOJSON.features, 600, 320, { type });
      const pt = proj.project(0, 0);
      if (type !== "orthographic") {
        expect(pt).not.toBeNull();
      }
      const d = geoPath(WORLD_REGIONS_GEOJSON.features[0]!.geometry, proj);
      expect(d.length).toBeGreaterThan(0);
    }
    const [lon, lat] = geoCentroid(WORLD_REGIONS_GEOJSON.features[2]!.geometry);
    expect(Number.isFinite(lon)).toBe(true);
    expect(Number.isFinite(lat)).toBe(true);

    // Log and stepped color axis normalization
    const logMid = normalizeColorAxisValue(10, 1, 100, { scale: "log" });
    expect(logMid).toBeCloseTo(0.5, 4);
    const stepped = normalizeColorAxisValue(49, 0, 100, { scale: "stepped", steps: 5 });
    expect(stepped).toBeCloseTo(0.5, 4);

    // Marker clustering
    const clusters = clusterGeoMarkers(
      [
        { x: 100, y: 100, value: 10, label: "A", index: 0 },
        { x: 108, y: 105, value: 20, label: "B", index: 1 },
        { x: 250, y: 200, value: 30, label: "C", index: 2 }
      ],
      28
    );
    expect(clusters.length).toBe(2);
    expect(clusters[0]!.count).toBe(2);
    expect(clusters[0]!.totalValue).toBe(30);

    // IDW interpolated geo heatmap grid
    const grid = computeIdwGrid(
      [
        { x: 20, y: 20, value: 10 },
        { x: 180, y: 80, value: 90 }
      ],
      200,
      100,
      { cols: 10, rows: 5 }
    );
    expect(grid.length).toBe(50);
    expect(grid[0]!.value).toBeLessThan(grid[49]!.value);

    // Spiderfy overlapping markers
    const spiderfied = spiderfyGeoMarkers(
      [
        { x: 50, y: 50, value: 1, label: "S1", index: 0 },
        { x: 52, y: 51, value: 2, label: "S2", index: 1 },
        { x: 200, y: 200, value: 3, label: "Far", index: 2 }
      ],
      { clusterRadius: 12, spiderRadius: 20 }
    );
    expect(spiderfied.filter((m) => m.spiderfied).length).toBe(2);
    expect(spiderfied.find((m) => m.point.index === 2)?.spiderfied).toBe(false);
  });

  it("computes financial indicators, Heikin-Ashi, Kagi, Renko, P&F, and percent normalization", () => {
    const closes = [100, 102, 101, 105, 108, 104, 110, 115, 112, 118, 122, 120, 126, 130, 128];
    const bars = closes.map((c, i) => ({
      open: i === 0 ? c - 1 : closes[i - 1]!,
      high: c + 2,
      low: c - 2,
      close: c,
      volume: 1000 + i * 50
    }));

    const sma = computeSMA(closes, 5);
    expect(sma[0]).toBeNull();
    expect(sma[4]).toBeCloseTo((100 + 102 + 101 + 105 + 108) / 5, 4);

    const ema = computeEMA(closes, 5);
    expect(ema[4]).not.toBeNull();
    expect(ema[14]).toBeGreaterThan(100);

    const bb = computeBollingerBands(closes, 5, 2);
    expect(bb[4]?.upper).toBeGreaterThan(bb[4]?.middle ?? 0);
    expect(bb[4]?.lower).toBeLessThan(bb[4]?.middle ?? 0);

    const rsi = computeRSI(closes, 6);
    expect(rsi[6]).toBeGreaterThanOrEqual(0);
    expect(rsi[6]).toBeLessThanOrEqual(100);

    const macd = computeMACD(closes, 3, 6, 3);
    expect(macd.some((m) => m.macd !== null && m.signal !== null)).toBe(true);

    const vwap = computeVWAP(bars);
    expect(vwap[0]).toBeCloseTo((bars[0]!.high + bars[0]!.low + bars[0]!.close) / 3, 4);

    const ha = computeHeikinAshi(bars);
    expect(ha.length).toBe(bars.length);
    expect(ha[0]!.close).toBeCloseTo((bars[0]!.open + bars[0]!.high + bars[0]!.low + bars[0]!.close) / 4, 4);

    const kagi = computeKagi(closes, 0.02);
    expect(kagi.length).toBeGreaterThanOrEqual(2);

    const renko = computeRenko(closes, 4);
    expect(renko.length).toBeGreaterThan(0);

    const pnf = computePointAndFigure(closes, 4, 2);
    expect(pnf.length).toBeGreaterThan(0);

    const pct = normalizePercentChange([100, 125, 80]);
    expect(pct).toEqual([0, 25, -20]);
  });

  it("computes force graph, packed bubbles, org chart, venn, word cloud, streamgraph, tilemap, and gantt layouts", () => {
    const graph = computeForceGraphLayout(
      [{ id: "a" }, { id: "b" }, { id: "c" }],
      [{ source: "a", target: "b" }, { source: "b", target: "c" }],
      400,
      300
    );
    expect(graph.nodes.length).toBe(3);
    expect(graph.links.length).toBe(2);

    const bubbles = computePackedBubblesLayout(
      [
        { id: "x", label: "X", value: 40, group: "G1" },
        { id: "y", label: "Y", value: 20, group: "G1" },
        { id: "z", label: "Z", value: 30, group: "G2" }
      ],
      300,
      300
    );
    expect(bubbles.every((b) => b.r > 0)).toBe(true);

    const org = computeOrgChartLayout(
      { id: "ceo", name: "CEO", children: [{ id: "cto", name: "CTO" }, { id: "cfo", name: "CFO" }] },
      500,
      300
    );
    expect(org.length).toBe(3);
    expect(org[0]!.y).toBeLessThan(org[1]!.y);

    const venn = computeVennLayout(
      [
        { sets: ["A"], value: 10 },
        { sets: ["B"], value: 8 },
        { sets: ["A", "B"], value: 3 }
      ],
      400,
      300
    );
    expect(venn.circles.length).toBe(2);

    const words = computeWordCloudLayout(
      [{ text: "React", weight: 90 }, { text: "SVG", weight: 60 }, { text: "Chart", weight: 40 }],
      400,
      260
    );
    expect(words.length).toBe(3);

    const stacks = computeStreamgraphStacks(
      [{ a: 10, b: 20 }, { a: 15, b: 25 }],
      ["a", "b"]
    );
    expect(stacks.length).toBe(2);
    expect(stacks[0]!.points[0]!.y0).toBeCloseTo(-15, 4);

    expect(computeTilemapCellPath(50, 50, 20, 20, "hexagon")).toContain("M");
    expect(computeTilemapCellPath(50, 50, 20, 20, "diamond")).toContain("L");

    const tasks = [
      { id: "p1", name: "Phase 1", start: "2026-01-01", end: "2026-01-10", resource: "Platform" },
      { id: "t1", name: "Design", start: "2026-01-01", end: "2026-01-05", parentId: "p1", resource: "Platform" },
      { id: "t2", name: "Build", start: "2026-01-05", end: "2026-01-10", parentId: "p1", dependency: "t1", resource: "UI" }
    ];
    expect(flattenGanttTasks(tasks).rows.length).toBe(3);
    expect(flattenGanttTasks(tasks, new Set(["p1"])).rows.length).toBe(1);

    const resGrouped = groupGanttTasksByResource(tasks);
    expect(resGrouped.rows.length).toBe(2);
    expect(resGrouped.rows[0]!.items.length).toBe(2);
    expect(resGrouped.rows[0]!.laneCount).toBe(2);

    const cols = buildGanttTimeColumns(resGrouped.minMs, resGrouped.maxMs, 6);
    expect(cols.superColumns.length).toBeGreaterThan(0);
    expect(cols.subColumns.length).toBe(6);
  });

  it("computes the 10 extended stock indicators and OHLC data grouping", () => {
    const bars = Array.from({ length: 40 }, (_, i) => {
      const base = 100 + Math.sin(i / 4) * 8 + i * 0.5;
      return {
        date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`,
        open: base - 1,
        high: base + 2.5,
        low: base - 2.2,
        close: base + (i % 2 === 0 ? 1.2 : -0.8),
        volume: 1000 + i * 100
      };
    });

    const stoch = computeStochastic(bars, 14, 3);
    expect(stoch.length).toBe(40);
    expect(stoch[13]!.k).not.toBeNull();
    expect(stoch[15]!.d).not.toBeNull();

    const cci = computeCCI(bars, 14);
    expect(cci[13]).not.toBeNull();

    const atr = computeATR(bars, 14);
    expect(atr[13]).toBeGreaterThan(0);

    const psar = computePSAR(bars);
    expect(psar.length).toBe(40);
    expect(psar[10]!.value).not.toBeNull();

    const ichi = computeIchimoku(bars, 9, 18, 28, 0);
    expect(ichi[27]!.tenkan).not.toBeNull();
    expect(ichi[27]!.kijun).not.toBeNull();
    expect(ichi[27]!.senkouA).not.toBeNull();
    expect(ichi[27]!.senkouB).not.toBeNull();

    const pivots = computePivotPoints(bars, 5);
    expect(pivots[5]!.pivot).not.toBeNull();
    expect(pivots[5]!.r1).toBeGreaterThan(pivots[5]!.pivot!);
    expect(pivots[5]!.s1).toBeLessThan(pivots[5]!.pivot!);

    const ao = computeAwesomeOscillator(bars, 5, 20);
    expect(ao[19]).not.toBeNull();

    const accel = computeAccelerationBands(bars, 14, 4);
    expect(accel[13]!.upper).toBeGreaterThan(accel[13]!.middle!);
    expect(accel[13]!.lower).toBeLessThan(accel[13]!.middle!);

    const obv = computeOBV(bars);
    expect(obv.length).toBe(40);
    expect(obv[0]).toBe(1000);

    const cum = computeCumulativeSum([1, 2, null, 3]);
    expect(cum).toEqual([1, 3, null, 6]);

    const datedBars = Array.from({ length: 14 }, (_, i) => ({
      date: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      open: 100 + i,
      high: 105 + i,
      low: 98 + i,
      close: 102 + i,
      volume: 500
    }));
    const weekly = groupOhlcBars(datedBars, { unit: "week" });
    expect(weekly.length).toBeLessThan(datedBars.length);
    expect(weekly.reduce((s, r) => s + Number(r.volume ?? 0), 0)).toBe(7000);
  });

  it("decodes quantized TopoJSON topologies with ~idx reversed arc stitching and projects Equal Earth & Albers USA", () => {
    const topology: TopoJsonTopology = {
      type: "Topology",
      transform: { scale: [0.5, 0.5], translate: [-120, 30] },
      arcs: [
        // Shared border arc 0: (20, 0) -> (20, 20) => (-110, 30) -> (-110, 40)
        [
          [20, 0],
          [0, 20]
        ],
        // West outer arc 1: (-110, 40) -> (-120, 40) -> (-120, 30) -> (-110, 30)
        [
          [20, 20],
          [-20, 0],
          [0, -20],
          [20, 0]
        ],
        // East outer arc 2: (-110, 30) -> (-100, 30) -> (-100, 40) -> (-110, 40)
        [
          [20, 0],
          [20, 0],
          [0, 20],
          [-20, 0]
        ]
      ],
      objects: {
        zones: {
          type: "GeometryCollection",
          geometries: [
            { type: "Polygon", id: "W", properties: { code: "W" }, arcs: [[0, 1]] },
            { type: "Polygon", id: "E", properties: { code: "E" }, arcs: [[2, ~0]] }
          ]
        }
      }
    };

    const fc = decodeTopoJson(topology, "zones");
    expect(fc.type).toBe("FeatureCollection");
    expect(fc.features.length).toBe(2);
    const westRing = (fc.features[0]!.geometry as { type: "Polygon"; coordinates: readonly (readonly (readonly [number, number])[])[] }).coordinates[0]!;
    const eastRing = (fc.features[1]!.geometry as { type: "Polygon"; coordinates: readonly (readonly (readonly [number, number])[])[] }).coordinates[0]!;
    // Endpoint deduplication stitches 2+4-1 = 5 vertices per closed ring
    expect(westRing.length).toBe(5);
    expect(eastRing.length).toBe(5);
    expect(westRing[0]).toEqual([-110, 30]);
    expect(eastRing[eastRing.length - 1]).toEqual([-110, 30]);

    for (const projType of ["equalEarth", "albersUsa", "naturalEarth1"] as const) {
      const proj = createGeoProjection(fc.features, 600, 360, { type: projType });
      const pt = proj.project(-110, 35);
      expect(pt).not.toBeNull();
      expect(Number.isFinite(pt![0])).toBe(true);
      expect(Number.isFinite(pt![1])).toBe(true);
      const path = geoPath(fc.features[0]!.geometry, proj);
      expect(path).toContain("M");
      expect(path).toContain("Z");
    }
  });

  it("computes GraphTopologyDigest, Sugiyama layered DAG layout with cycle-breaking, and ML evaluation metrics", () => {
    const dagNodes = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }, { id: "isolated" }];
    const dagLinks = [
      { source: "a", target: "b" },
      { source: "a", target: "c" },
      { source: "b", target: "d" },
      { source: "c", target: "d" }
    ];
    const topo = computeGraphTopologyDigest(dagNodes, dagLinks);
    expect(topo.nodeCount).toBe(5);
    expect(topo.edgeCount).toBe(4);
    expect(topo.componentCount).toBe(2);
    expect(topo.isDag).toBe(true);
    expect(topo.topHubs[0]!.inDegree + topo.topHubs[0]!.outDegree).toBe(2);

    const dag = sugiyamaDagLayout(dagNodes, dagLinks, 640, 320, { orientation: "horizontal" });
    expect(dag.layerCount).toBe(3);
    const nodeA = dag.nodes.find((n) => n.id === "a")!;
    const nodeD = dag.nodes.find((n) => n.id === "d")!;
    expect(nodeA.x).toBeLessThan(nodeD.x);

    // Cyclic graph breaks back-edges deterministically
    const cyclic = sugiyamaDagLayout(
      [{ id: "n1" }, { id: "n2" }, { id: "n3" }],
      [
        { source: "n1", target: "n2" },
        { source: "n2", target: "n3" },
        { source: "n3", target: "n1" }
      ],
      480,
      300,
      { orientation: "vertical" }
    );
    expect(cyclic.topology.isDag).toBe(false);
    expect(cyclic.edges.some((e) => e.reversed)).toBe(true);

    // ROC/PR metrics
    const samples = [
      { label: 1, score: 0.96 },
      { label: 1, score: 0.88 },
      { label: 1, score: 0.74 },
      { label: 0, score: 0.62 },
      { label: 1, score: 0.55 },
      { label: 0, score: 0.31 },
      { label: 0, score: 0.18 },
      { label: 0, score: 0.05 }
    ];
    const rocPr = computeRocPrMetrics(samples);
    expect(rocPr.rocAuc).toBeGreaterThan(0.9);
    expect(rocPr.prAuc).toBeGreaterThan(0.85);
    expect(rocPr.bestF1).toBeGreaterThan(0.8);
    expect(rocPr.positiveCount).toBe(4);
    expect(rocPr.negativeCount).toBe(4);

    // Calibration reliability metrics
    const cal = computeCalibrationBins(samples, 4);
    expect(cal.bins.length).toBe(4);
    expect(cal.nonEmptyBins.length).toBeGreaterThan(0);
    expect(cal.brierScore).toBeGreaterThanOrEqual(0);
    expect(cal.brierScore).toBeLessThan(0.25);
    expect(cal.ece).toBeGreaterThanOrEqual(0);
    expect(cal.ece).toBeLessThan(0.4);

    // Multi-class confusion matrix summary
    const cm = computeConfusionMatrixSummary(
      [
        { actual: "Cat", predicted: "Cat", count: 45 },
        { actual: "Cat", predicted: "Dog", count: 5 },
        { actual: "Dog", predicted: "Cat", count: 3 },
        { actual: "Dog", predicted: "Dog", count: 47 }
      ],
      ["Cat", "Dog"]
    );
    expect(cm.total).toBe(100);
    expect(cm.correct).toBe(92);
    expect(cm.accuracy).toBeCloseTo(0.92, 4);
    expect(cm.macroF1).toBeGreaterThan(0.91);
    expect(cm.topErrors[0]).toEqual({ actual: "Cat", predicted: "Dog", count: 5 });
  });

  it("computes folded horizon bands, tail-latency quantile heatmaps, and SLO error-budget burn metrics (Waves 68–70)", () => {
    const hb = computeHorizonBands([-30, -10, 0, 10, 25, 30], { bands: 3, baseline: 0 });
    expect(hb.bands).toBe(3);
    expect(hb.baselineValue).toBe(0);
    expect(hb.maxMagnitude).toBe(30);
    expect(hb.bandStep).toBe(10);
    // -30 saturates all 3 negative bands; +25 saturates 2 positive bands and fills 0.5 of band 3
    expect(hb.negativeBands[0]![0]).toBeCloseTo(1, 5);
    expect(hb.negativeBands[2]![0]).toBeCloseTo(1, 5);
    expect(hb.positiveBands[0]![4]).toBeCloseTo(1, 5);
    expect(hb.positiveBands[1]![4]).toBeCloseTo(1, 5);
    expect(hb.positiveBands[2]![4]).toBeCloseTo(0.5, 5);

    const qh = computeQuantileHeatmap(
      [
        { time: "10:00", latency: 15, count: 90 },
        { time: "10:00", latency: 80, count: 9 },
        { time: "10:00", latency: 420, count: 1 },
        { time: "10:05", latency: 20, count: 80 },
        { time: "10:05", latency: 150, count: 15 },
        { time: "10:05", latency: 600, count: 5 }
      ],
      { buckets: 8, scale: "log" }
    );
    expect(qh.scale).toBe("log");
    expect(qh.times).toEqual(["10:00", "10:05"]);
    expect(qh.bucketEdges).toHaveLength(9);
    expect(qh.overallP50).toBeLessThan(qh.overallP95);
    expect(qh.overallP95).toBeLessThan(qh.overallP99);
    expect(qh.slices[1]!.p99).toBe(600);

    const sloHealthy = computeSloBurnMetrics(
      [
        { time: "t0", errorRate: 0.0002, total: 100_000 },
        { time: "t1", errorRate: 0.0003, total: 100_000 }
      ],
      { sloTarget: 0.999 }
    );
    expect(sloHealthy.status).toBe("healthy");
    expect(sloHealthy.breached).toBe(false);
    expect(sloHealthy.finalRemainingBudgetPct).toBeGreaterThan(70);

    const sloBreached = computeSloBurnMetrics(
      [
        { time: "t0", errorRate: 0.0005, total: 100_000 },
        { time: "t1", errorRate: 0.02, total: 100_000 }
      ],
      { sloTarget: 0.999 }
    );
    expect(sloBreached.status).toBe("exhausted");
    expect(sloBreached.breached).toBe(true);
    expect(sloBreached.breachTime).toBe("t1");
    expect(sloBreached.peakBurnRate).toBeCloseTo(20, 2);
  });
});
