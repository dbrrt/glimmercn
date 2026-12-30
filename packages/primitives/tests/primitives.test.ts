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
  treemapLayout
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
});
