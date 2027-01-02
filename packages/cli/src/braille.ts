import {
  WORLD_REGIONS_GEOJSON,
  chordLayout,
  computeCalibrationBins,
  computeConfusionMatrixSummary,
  computeContourIsolines,
  computeForceGraph3DLayout,
  computeForceGraphLayout,
  computeHexbinLayout,
  computeHorizonBands,
  computeOrgChartLayout,
  computePackedBubblesLayout,
  computeQuantileHeatmap,
  computeRegressionCurve,
  computeRocPrMetrics,
  computeSloBurnMetrics,
  computeStreamgraphStacks,
  computeStreamlineTrails,
  computeVennLayout,
  computeWordCloudLayout,
  create3DProjector,
  createGeoProjection,
  decodeTopoJson,
  flattenGanttTasks,
  formatValue,
  geoCentroid,
  globeGreatCircleArc,
  groupGanttTasksByResource,
  groupOhlcBars,
  hierarchy,
  isFiniteNumber,
  kernelDensityEstimate,
  normalizePercentChange,
  packLayout,
  partitionLayout,
  pieLayout,
  projectGlobePoint,
  sankeyLayout,
  stackLayout,
  sugiyamaDagLayout,
  treeLayout,
  treemapLayout,
  type BinaryClassificationSample,
  type ConfusionCellInput,
  type QuantileLatencySample,
  type SloBurnSampleInput
} from "@glimmercn/primitives";
import { humanizeKey, type AxisEncoding, type ChartSpec, type SeriesEncoding } from "@glimmercn/digest";

export interface BrailleRenderOptions {
  readonly cols?: number; // character columns for plot area (default 56)
  readonly rows?: number; // character rows for plot area (default 14)
}

const BRAILLE_BITS: readonly (readonly [number, number])[] = [
  [0x01, 0x08],
  [0x02, 0x10],
  [0x04, 0x20],
  [0x40, 0x80]
];

class BrailleCanvas {
  readonly charCols: number;
  readonly charRows: number;
  readonly pxWidth: number;
  readonly pxHeight: number;
  private readonly cells: Uint8Array;

  constructor(charCols: number, charRows: number) {
    this.charCols = Math.max(16, Math.min(160, Math.floor(charCols)));
    this.charRows = Math.max(6, Math.min(48, Math.floor(charRows)));
    this.pxWidth = this.charCols * 2;
    this.pxHeight = this.charRows * 4;
    this.cells = new Uint8Array(this.charCols * this.charRows);
  }

  setPixel(x: number, y: number): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.pxWidth || iy < 0 || iy >= this.pxHeight) return;
    const col = ix >> 1;
    const row = iy >> 2;
    const subX = (ix & 1) as 0 | 1;
    const subY = iy & 3;
    const mask = BRAILLE_BITS[subY]![subX];
    const idx = row * this.charCols + col;
    this.cells[idx] = (this.cells[idx] ?? 0) | mask;
  }

  drawLine(x0: number, y0: number, x1: number, y1: number): void {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);

    const dx = Math.abs(ix1 - ix0);
    const sx = ix0 < ix1 ? 1 : -1;
    const dy = -Math.abs(iy1 - iy0);
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx + dy;

    for (let guard = 0; guard < 2000; guard++) {
      this.setPixel(ix0, iy0);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        ix0 += sx;
      }
      if (e2 <= dx) {
        err += dx;
        iy0 += sy;
      }
    }
  }

  fillRect(x0: number, y0: number, x1: number, y1: number, stride = 1): void {
    const loX = Math.max(0, Math.round(Math.min(x0, x1)));
    const hiX = Math.min(this.pxWidth - 1, Math.round(Math.max(x0, x1)));
    const loY = Math.max(0, Math.round(Math.min(y0, y1)));
    const hiY = Math.min(this.pxHeight - 1, Math.round(Math.max(y0, y1)));
    for (let y = loY; y <= hiY; y += stride) {
      for (let x = loX; x <= hiX; x += stride) {
        this.setPixel(x, y);
      }
    }
  }

  strokeRect(x0: number, y0: number, x1: number, y1: number): void {
    this.drawLine(x0, y0, x1, y0);
    this.drawLine(x1, y0, x1, y1);
    this.drawLine(x1, y1, x0, y1);
    this.drawLine(x0, y1, x0, y0);
  }

  strokeCircle(cx: number, cy: number, r: number): void {
    const rad = Math.max(0.5, r);
    const steps = Math.max(12, Math.ceil(rad * 6));
    for (let i = 0; i < steps; i++) {
      const a0 = (i / steps) * Math.PI * 2;
      const a1 = ((i + 1) / steps) * Math.PI * 2;
      this.drawLine(
        cx + Math.cos(a0) * rad,
        cy + Math.sin(a0) * rad,
        cx + Math.cos(a1) * rad,
        cy + Math.sin(a1) * rad
      );
    }
  }

  toLines(): string[] {
    const lines: string[] = [];
    for (let r = 0; r < this.charRows; r++) {
      let rowStr = "";
      for (let c = 0; c < this.charCols; c++) {
        const bits = this.cells[r * this.charCols + c] ?? 0;
        rowStr += String.fromCharCode(0x2800 + bits);
      }
      lines.push(rowStr);
    }
    return lines;
  }
}

function readNum<T>(row: T, key: SeriesEncoding<T>["key"], idx: number): number | null {
  if (typeof key === "function") {
    const v = key(row, idx);
    return isFiniteNumber(v) ? v : null;
  }
  if (row && typeof row === "object") {
    const raw = (row as Record<string, unknown>)[key];
    return isFiniteNumber(raw) ? raw : null;
  }
  return null;
}

function readX<T>(row: T, field: string | undefined, idx: number): string {
  if (row && typeof row === "object" && field) {
    const raw = (row as Record<string, unknown>)[field];
    if (raw instanceof Date) return raw.toISOString().slice(0, 10);
    if (raw !== undefined && raw !== null) return String(raw);
  }
  return String(idx);
}

/**
 * Renders any Glimmer `ChartSpec` into a high-resolution 2x4 Unicode Braille terminal plot
 * with axis bounds, title header, and series legend.
 */
export function renderBrailleChart<T = Record<string, unknown>>(
  spec: ChartSpec<T>,
  opts?: BrailleRenderOptions
): string {
  const cols = opts?.cols ?? 52;
  const rows = opts?.rows ?? 12;
  const canvas = new BrailleCanvas(cols, rows);
  const w = canvas.pxWidth - 1;
  const h = canvas.pxHeight - 1;

  const header = spec.title ? `  ${spec.title} [${spec.kind}]` : `  Glimmer Chart [${spec.kind}]`;

  // Radial Pie / Donut / Sunburst / VariablePie / Pie3D
  if (
    spec.kind === "pie" ||
    spec.kind === "donut" ||
    spec.kind === "sunburst" ||
    spec.kind === "variablePie" ||
    spec.kind === "pie3d"
  ) {
    const cx = w / 2;
    const cy = h / 2;
    const rOuter = Math.min(w, h) * 0.45;
    const rInner = spec.kind === "donut" ? rOuter * 0.52 : spec.kind === "sunburst" ? rOuter * 0.25 : 0;

    const s0 = spec.series[0];
    const key = s0?.key ?? "value";
    const catField = s0?.categoryKey ?? spec.x?.field ?? "name";

    let items: { label: string; val: number }[] = [];
    if (spec.hierarchyRoot) {
      const root = hierarchy(spec.hierarchyRoot).sum((d) => d.value ?? 0);
      items = root.leaves().map((l) => ({ label: l.data.name, val: l.value }));
    } else {
      items = spec.data.map((d, i) => ({
        label: readX(d, catField, i),
        val: Math.max(0, readNum(d, key, i) ?? 0)
      }));
    }

    const arcs = pieLayout(items, { value: (d) => d.val });
    for (let aIdx = 0; aIdx < arcs.length; aIdx++) {
      const arc = arcs[aIdx]!;
      // Outline slice boundary & radial dividers + stipple fill
      const steps = Math.max(8, Math.ceil((arc.endAngle - arc.startAngle) * 24));
      const stride = (aIdx % 3) + 1;
      for (let r = rInner; r <= rOuter; r += stride) {
        for (let s = 0; s <= steps; s += stride) {
          const ang = arc.startAngle + ((arc.endAngle - arc.startAngle) * s) / steps - Math.PI / 2;
          canvas.setPixel(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
        }
      }
      const a0 = arc.startAngle - Math.PI / 2;
      canvas.drawLine(
        cx + Math.cos(a0) * rInner,
        cy + Math.sin(a0) * rInner,
        cx + Math.cos(a0) * rOuter,
        cy + Math.sin(a0) * rOuter
      );
    }

    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    const legend = arcs
      .slice(0, 6)
      .map((a) => `${a.data.label}: ${a.percentage}%`)
      .join("  ·  ");

    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    ${legend}`
    ].join("\n");
  }

  // Polar Area (Nightingale Rose)
  if (spec.kind === "polarArea") {
    const cx = w / 2;
    const cy = h / 2;
    const rOuter = Math.min(w, h) * 0.45;
    const s0 = spec.series[0];
    const key = s0?.key ?? "value";
    const catField = s0?.categoryKey ?? spec.x?.field ?? "name";
    const items = spec.data.map((d, i) => ({
      label: readX(d, catField, i),
      val: Math.max(0, readNum(d, key, i) ?? 0)
    }));
    const maxV = Math.max(1e-9, ...items.map((it) => it.val));
    const stepAng = items.length > 0 ? (Math.PI * 2) / items.length : Math.PI * 2;
    canvas.strokeCircle(cx, cy, rOuter);
    items.forEach((it, idx) => {
      const a0 = idx * stepAng - Math.PI / 2;
      const a1 = (idx + 1) * stepAng - Math.PI / 2;
      const rad = Math.max(2, (it.val / maxV) * rOuter);
      const steps = Math.max(6, Math.ceil(stepAng * 18));
      for (let r = 1; r <= rad; r += (idx % 2) + 1) {
        for (let s = 0; s <= steps; s++) {
          const ang = a0 + ((a1 - a0) * s) / steps;
          canvas.setPixel(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
        }
      }
      canvas.drawLine(cx, cy, cx + Math.cos(a0) * rad, cy + Math.sin(a0) * rad);
    });
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    ${items.slice(0, 6).map((it) => `${it.label}: ${formatValue(it.val, "compact")}`).join("  ·  ")}`
    ].join("\n");
  }

  // Radial Column
  if (spec.kind === "radialColumn") {
    const cx = w / 2;
    const cy = h / 2;
    const rOuter = Math.min(w, h) * 0.45;
    const rInner = rOuter * Math.max(0.15, Math.min(0.7, spec.innerRadiusRatio ?? 0.28));
    const catField = spec.series[0]?.categoryKey ?? spec.x?.field ?? "name";
    const nCats = Math.max(1, spec.data.length);
    const nSeries = Math.max(1, spec.series.length);
    const hasStack = spec.series.some((s) => Boolean(s.stackId));
    const isNorm = spec.series.some((s) => s.stackOffset === "expand");
    const isRev = Boolean(spec.reversed);

    let maxVal = 1e-9;
    if (isNorm) {
      maxVal = 1;
    } else if (hasStack) {
      for (let i = 0; i < nCats; i++) {
        let sum = 0;
        for (const s of spec.series) {
          sum += Math.max(0, readNum(spec.data[i]!, s.key, i) ?? 0);
        }
        if (sum > maxVal) maxVal = sum;
      }
    } else {
      for (let i = 0; i < nCats; i++) {
        for (const s of spec.series) {
          const v = Math.max(0, readNum(spec.data[i]!, s.key, i) ?? 0);
          if (v > maxVal) maxVal = v;
        }
      }
    }

    canvas.strokeCircle(cx, cy, rInner);
    const stepAng = (Math.PI * 2) / nCats;
    const colSpan = stepAng * 0.68;

    for (let i = 0; i < nCats; i++) {
      const baseStart = i * stepAng - Math.PI / 2 + (stepAng - colSpan) / 2;
      if (hasStack) {
        const catTotal = Math.max(
          1e-9,
          spec.series.reduce((acc, s) => acc + Math.max(0, readNum(spec.data[i]!, s.key, i) ?? 0), 0)
        );
        let runFrac = 0;
        for (let sIdx = 0; sIdx < nSeries; sIdx++) {
          const rawV = Math.max(0, readNum(spec.data[i]!, spec.series[sIdx]!.key, i) ?? 0);
          const frac = isNorm ? rawV / catTotal : rawV / maxVal;
          const f0 = runFrac;
          const f1 = Math.min(1, runFrac + frac);
          runFrac = f1;
          const rad0 = isRev ? rOuter - f1 * (rOuter - rInner) : rInner + f0 * (rOuter - rInner);
          const rad1 = isRev ? rOuter - f0 * (rOuter - rInner) : rInner + f1 * (rOuter - rInner);
          const steps = Math.max(4, Math.ceil(colSpan * 14));
          for (let r = rad0; r <= rad1; r += (sIdx % 2) + 1) {
            for (let st = 0; st <= steps; st++) {
              const ang = baseStart + (colSpan * st) / steps;
              canvas.setPixel(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
            }
          }
        }
      } else {
        const subSpan = colSpan / nSeries;
        for (let sIdx = 0; sIdx < nSeries; sIdx++) {
          const rawV = Math.max(0, readNum(spec.data[i]!, spec.series[sIdx]!.key, i) ?? 0);
          const frac = Math.min(1, rawV / maxVal);
          const rad0 = isRev ? rOuter - frac * (rOuter - rInner) : rInner;
          const rad1 = isRev ? rOuter : rInner + frac * (rOuter - rInner);
          const a0 = baseStart + sIdx * subSpan;
          const a1 = a0 + subSpan * 0.88;
          const steps = Math.max(3, Math.ceil((a1 - a0) * 14));
          for (let r = rad0; r <= rad1; r += (sIdx % 2) + 1) {
            for (let st = 0; st <= steps; st++) {
              const ang = a0 + ((a1 - a0) * st) / steps;
              canvas.setPixel(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
            }
          }
        }
      }
    }

    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    const labels = spec.data
      .slice(0, 6)
      .map((r, i) => readX(r, catField, i))
      .join(" · ");
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Spokes: ${labels}`
    ].join("\n");
  }

  // Icicle / Flame Graph
  if (spec.kind === "icicle" && spec.hierarchyRoot) {
    const root = hierarchy(spec.hierarchyRoot)
      .sum((d) => (d.children && d.children.length > 0 ? 0 : d.value ?? 0))
      .sort((a, b) => b.value - a.value);
    const part = partitionLayout(root, { size: [w, h], padding: 1 });
    const isFlame = spec.icicleMode === "flame";
    for (const node of part.descendants()) {
      const yTop = isFlame ? h - node.y1 : node.y0;
      const yBot = isFlame ? h - node.y0 : node.y1;
      canvas.strokeRect(node.x0, yTop, node.x1, yBot);
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    const topChildren = (part.children ?? [])
      .slice(0, 5)
      .map((c) => `${c.data.name} (${formatValue(c.value, "compact")})`)
      .join(" · ");
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    ${isFlame ? "Flame" : "Icicle"} branches: ${topChildren}`
    ].join("\n");
  }

  // Treemap
  if (spec.kind === "treemap" && spec.hierarchyRoot) {
    const root = hierarchy(spec.hierarchyRoot)
      .sum((d) => (d.children && d.children.length > 0 ? 0 : d.value ?? 0))
      .sort((a, b) => b.value - a.value);
    const tm = treemapLayout(root, { width: w, height: h, paddingInner: 2, paddingOuter: 1 });
    for (const leaf of tm.leaves()) {
      canvas.strokeRect(leaf.x0, leaf.y0, leaf.x1, leaf.y1);
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    const topLeaves = tm
      .leaves()
      .slice(0, 5)
      .map((l) => `${l.data.name} (${formatValue(l.value, "compact")})`)
      .join(" · ");
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Leaves: ${topLeaves}`
    ].join("\n");
  }

  // Sankey
  if (spec.kind === "sankey" && spec.sankey) {
    const sg = sankeyLayout(spec.sankey, { width: w, height: h, nodeWidth: 4, nodePadding: 4 });
    for (const node of sg.nodes) {
      canvas.fillRect(node.x0, node.y0, node.x1, node.y1, 1);
    }
    for (const link of sg.links) {
      canvas.drawLine(link.source.x1, link.y0, link.target.x0, link.y1);
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Nodes: ${sg.nodes.map((n) => n.label).join(" → ")}`
    ].join("\n");
  }

  // Radar
  if (spec.kind === "radar") {
    const cx = w / 2;
    const cy = h / 2;
    const rad = Math.min(w, h) * 0.44;
    const n = Math.max(1, spec.data.length);
    let maxV = 1;
    for (const s of spec.series) {
      for (let i = 0; i < n; i++) {
        const v = readNum(spec.data[i]!, s.key, i);
        if (v !== null && v > maxV) maxV = v;
      }
    }
    for (let i = 0; i < n; i++) {
      const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
      canvas.drawLine(cx, cy, cx + Math.cos(ang) * rad, cy + Math.sin(ang) * rad);
    }
    for (const s of spec.series) {
      const pts = spec.data.map((row, i) => {
        const v = Math.max(0, readNum(row, s.key, i) ?? 0);
        const ang = (i / n) * Math.PI * 2 - Math.PI / 2;
        return {
          x: cx + Math.cos(ang) * rad * (v / maxV),
          y: cy + Math.sin(ang) * rad * (v / maxV)
        };
      });
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i]!;
        const b = pts[(i + 1) % pts.length]!;
        canvas.drawLine(a.x, a.y, b.x, b.y);
      }
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Axes: ${spec.data.map((r, i) => readX(r, spec.x?.field, i)).join(" · ")}`
    ].join("\n");
  }

  // Semi-circular Gauge
  if (spec.kind === "gauge") {
    const cx = w / 2;
    const cy = h * 0.84;
    const rOuter = Math.min(w * 0.44, h * 0.75);
    const rInner = rOuter * 0.68;
    const minV = spec.min ?? 0;
    const maxV = spec.max ?? 100;
    const span = Math.max(1e-9, maxV - minV);
    const s0 = spec.series[0];
    const val =
      spec.data.length > 0 && s0 ? (readNum(spec.data[0]!, s0.key, 0) ?? minV) : minV;
    const norm = Math.max(0, Math.min(1, (val - minV) / span));

    const steps = 48;
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const ang = Math.PI + frac * Math.PI;
      canvas.setPixel(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
      canvas.setPixel(cx + Math.cos(ang) * rInner, cy + Math.sin(ang) * rInner);
      if (frac <= norm) {
        canvas.drawLine(
          cx + Math.cos(ang) * rInner,
          cy + Math.sin(ang) * rInner,
          cx + Math.cos(ang) * rOuter,
          cy + Math.sin(ang) * rOuter
        );
      }
    }
    if (spec.target !== undefined) {
      const tNorm = Math.max(0, Math.min(1, (spec.target - minV) / span));
      const tAng = Math.PI + tNorm * Math.PI;
      canvas.drawLine(
        cx + Math.cos(tAng) * (rInner - 2),
        cy + Math.sin(tAng) * (rInner - 2),
        cx + Math.cos(tAng) * (rOuter + 2),
        cy + Math.sin(tAng) * (rOuter + 2)
      );
    }
    const fmt = s0?.format ?? "compact";
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Value: ${formatValue(val, fmt)} (Range ${formatValue(minV, fmt)}..${formatValue(maxV, fmt)})`
    ].join("\n");
  }

  // Linear Gauge (horizontal or vertical)
  if (spec.kind === "linearGauge") {
    const minV = spec.min ?? 0;
    const maxV = spec.max ?? 100;
    const span = Math.max(1e-9, maxV - minV);
    const s0 = spec.series[0];
    const val =
      spec.data.length > 0 && s0 ? (readNum(spec.data[0]!, s0.key, 0) ?? minV) : minV;
    const norm = Math.max(0, Math.min(1, (val - minV) / span));
    const isVert = spec.layout === "vertical";

    if (isVert) {
      const trackX0 = Math.floor(w * 0.36);
      const trackX1 = Math.ceil(w * 0.64);
      const padY = 3;
      const trackH = Math.max(4, h - padY * 2);
      canvas.strokeRect(trackX0, padY, trackX1, padY + trackH);
      const fillTop = padY + trackH * (1 - norm);
      canvas.fillRect(trackX0 + 1, fillTop, trackX1 - 1, padY + trackH);
      if (spec.target !== undefined) {
        const tNorm = Math.max(0, Math.min(1, (spec.target - minV) / span));
        const ty = padY + trackH * (1 - tNorm);
        canvas.drawLine(trackX0 - 3, ty, trackX1 + 3, ty);
      }
    } else {
      const padX = 4;
      const trackW = Math.max(6, w - padX * 2);
      const trackY0 = Math.floor(h * 0.34);
      const trackY1 = Math.ceil(h * 0.66);
      canvas.strokeRect(padX, trackY0, padX + trackW, trackY1);
      canvas.fillRect(padX, trackY0 + 1, padX + trackW * norm, trackY1 - 1);
      if (spec.target !== undefined) {
        const tNorm = Math.max(0, Math.min(1, (spec.target - minV) / span));
        const tx = padX + trackW * tNorm;
        canvas.drawLine(tx, trackY0 - 3, tx, trackY1 + 3);
      }
    }

    const fmt = s0?.format ?? "compact";
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    const targetNote =
      spec.target !== undefined ? ` · Target: ${formatValue(spec.target, fmt)}` : "";
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Value: ${formatValue(val, fmt)} (Range ${formatValue(minV, fmt)}..${formatValue(maxV, fmt)})${targetNote}`
    ].join("\n");
  }

  // Circle Packing
  if (spec.kind === "pack" && spec.hierarchyRoot) {
    const root = hierarchy(spec.hierarchyRoot)
      .sum((d) => (d.children && d.children.length > 0 ? 0 : d.value ?? 1))
      .sort((a, b) => b.value - a.value);
    const packed = packLayout(root, { width: w, height: h, padding: 2 });
    for (const node of packed.descendants()) {
      if (node.depth > 0) {
        canvas.strokeCircle(node.x, node.y, node.r);
      }
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    const topLeaves = packed
      .leaves()
      .slice(0, 5)
      .map((l) => `${l.data.name} (${formatValue(l.value, "compact")})`)
      .join(" · ");
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Nodes: ${topLeaves}`
    ].join("\n");
  }

  // Node-Link Tree
  if (spec.kind === "tree" && spec.hierarchyRoot) {
    const orientation = spec.layout === "vertical" ? "vertical" : "horizontal";
    const root = hierarchy(spec.hierarchyRoot).sum((d) =>
      d.children && d.children.length > 0 ? 0 : d.value ?? 1
    );
    const tree = treeLayout(root, { width: w - 4, height: h - 4, orientation });
    for (const link of tree.links()) {
      canvas.drawLine(2 + link.source.x, 2 + link.source.y, 2 + link.target.x, 2 + link.target.y);
    }
    for (const node of tree.descendants()) {
      canvas.fillRect(1 + node.x, 1 + node.y, 3 + node.x, 3 + node.y);
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Root: ${root.data.name} → ${root.leaves().length} leaves`
    ].join("\n");
  }

  // Relational Chord Diagram
  if (spec.kind === "chord") {
    const matrix = spec.chord?.matrix ?? [];
    const names = spec.chord?.names ?? [];
    const cx = w / 2;
    const cy = h / 2;
    const rad = Math.min(w, h) * 0.44;
    if (matrix.length > 0) {
      const graph = chordLayout(matrix, { padAngle: 0.05 });
      for (const g of graph.groups) {
        const steps = Math.max(6, Math.ceil((g.endAngle - g.startAngle) * 18));
        for (let s = 0; s < steps; s++) {
          const a0 = g.startAngle + ((g.endAngle - g.startAngle) * s) / steps - Math.PI / 2;
          const a1 = g.startAngle + ((g.endAngle - g.startAngle) * (s + 1)) / steps - Math.PI / 2;
          canvas.drawLine(
            cx + Math.cos(a0) * rad,
            cy + Math.sin(a0) * rad,
            cx + Math.cos(a1) * rad,
            cy + Math.sin(a1) * rad
          );
        }
      }
      for (const ch of graph.chords) {
        const aSrc = (ch.source.startAngle + ch.source.endAngle) / 2 - Math.PI / 2;
        const aTgt = (ch.target.startAngle + ch.target.endAngle) / 2 - Math.PI / 2;
        canvas.drawLine(
          cx + Math.cos(aSrc) * (rad - 2),
          cy + Math.sin(aSrc) * (rad - 2),
          cx + Math.cos(aTgt) * (rad - 2),
          cy + Math.sin(aTgt) * (rad - 2)
        );
      }
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Entities: ${names.join(" ↔ ")}`
    ].join("\n");
  }

  // Violin, Ridgeline, Beeswarm, and Raincloud Distributions
  if (
    spec.kind === "violin" ||
    spec.kind === "ridgeline" ||
    spec.kind === "beeswarm" ||
    spec.kind === "raincloud"
  ) {
    const catField = spec.x?.field ?? "category";
    const valKey = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "values";
    const groups = new Map<string, number[]>();
    for (let i = 0; i < spec.data.length; i++) {
      const rec = spec.data[i] as Record<string, unknown>;
      const cat = String(rec?.[catField] ?? `G${i + 1}`);
      const bucket = groups.get(cat) ?? [];
      const raw = rec?.[valKey];
      if (Array.isArray(raw)) {
        for (const item of raw) {
          if (isFiniteNumber(item)) bucket.push(item);
        }
      } else if (isFiniteNumber(raw)) {
        bucket.push(raw);
      }
      if (!groups.has(cat)) groups.set(cat, bucket);
    }
    const entries = [...groups.entries()].filter(([, vals]) => vals.length > 0);
    let gMin = Infinity;
    let gMax = -Infinity;
    for (const [, vals] of entries) {
      for (const v of vals) {
        if (v < gMin) gMin = v;
        if (v > gMax) gMax = v;
      }
    }
    if (!Number.isFinite(gMin) || !Number.isFinite(gMax)) {
      gMin = 0;
      gMax = 1;
    } else if (gMin === gMax) {
      gMin -= 1;
      gMax += 1;
    }

    if (spec.kind === "violin" && entries.length > 0) {
      const bandW = w / entries.length;
      entries.forEach(([, vals], idx) => {
        const kde = kernelDensityEstimate(vals, { samples: 24, domain: [gMin, gMax] });
        const maxD = Math.max(1e-9, ...kde.map((p) => p.density));
        const cx = (idx + 0.5) * bandW;
        const halfW = bandW * 0.38;
        for (let k = 0; k < kde.length - 1; k++) {
          const p0 = kde[k]!;
          const p1 = kde[k + 1]!;
          const y0 = h - ((p0.x - gMin) / (gMax - gMin)) * h;
          const y1 = h - ((p1.x - gMin) / (gMax - gMin)) * h;
          const dx0 = (p0.density / maxD) * halfW;
          const dx1 = (p1.density / maxD) * halfW;
          canvas.drawLine(cx - dx0, y0, cx - dx1, y1);
          canvas.drawLine(cx + dx0, y0, cx + dx1, y1);
        }
      });
    } else if (spec.kind === "beeswarm" && entries.length > 0) {
      const bandW = w / entries.length;
      entries.forEach(([, vals], idx) => {
        const cx = (idx + 0.5) * bandW;
        const sorted = [...vals].sort((a, b) => a - b);
        sorted.forEach((v, pIdx) => {
          const py = h - ((v - gMin) / (gMax - gMin)) * h;
          const offset = ((pIdx % 5) - 2) * Math.min(2.5, bandW * 0.14);
          canvas.fillRect(cx + offset - 1, py - 1, cx + offset + 1, py + 1);
        });
      });
    } else if (spec.kind === "raincloud" && entries.length > 0) {
      const rowStep = h / Math.max(1, entries.length);
      entries.forEach(([, vals], idx) => {
        const kde = kernelDensityEstimate(vals, { samples: 28, domain: [gMin, gMax] });
        const maxD = Math.max(1e-9, ...kde.map((p) => p.density));
        const baseY = (idx + 0.55) * rowStep;
        const peakH = rowStep * 0.44;
        for (let k = 0; k < kde.length - 1; k++) {
          const p0 = kde[k]!;
          const p1 = kde[k + 1]!;
          const x0 = ((p0.x - gMin) / (gMax - gMin)) * w;
          const x1 = ((p1.x - gMin) / (gMax - gMin)) * w;
          const y0 = baseY - (p0.density / maxD) * peakH;
          const y1 = baseY - (p1.density / maxD) * peakH;
          canvas.drawLine(x0, y0, x1, y1);
        }
        vals.forEach((v, pIdx) => {
          const px = ((v - gMin) / (gMax - gMin)) * w;
          const py = baseY + 2 + (pIdx % 3);
          canvas.setPixel(px, py);
        });
      });
    } else if (entries.length > 0) {
      const rowStep = h / Math.max(1, entries.length);
      entries.forEach(([, vals], idx) => {
        const kde = kernelDensityEstimate(vals, { samples: 32, domain: [gMin, gMax] });
        const maxD = Math.max(1e-9, ...kde.map((p) => p.density));
        const baseY = Math.min(h, (idx + 1) * rowStep);
        const peakH = rowStep * 1.35;
        for (let k = 0; k < kde.length - 1; k++) {
          const p0 = kde[k]!;
          const p1 = kde[k + 1]!;
          const x0 = ((p0.x - gMin) / (gMax - gMin)) * w;
          const x1 = ((p1.x - gMin) / (gMax - gMin)) * w;
          const y0 = baseY - (p0.density / maxD) * peakH;
          const y1 = baseY - (p1.density / maxD) * peakH;
          canvas.drawLine(x0, y0, x1, y1);
        }
      });
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Cohorts: ${entries.map(([cat]) => cat).join(" · ")}`
    ].join("\n");
  }

  // Calendar Activity Matrix
  if (spec.kind === "calendar" && spec.data.length > 0) {
    const s0 = spec.series[0];
    const key = s0?.key ?? "value";
    let maxVal = 1;
    const vals = spec.data.map((row, idx) => {
      const v = Math.max(0, readNum(row, key, idx) ?? 0);
      if (v > maxVal) maxVal = v;
      return v;
    });
    const totalWeeks = Math.max(1, Math.ceil(vals.length / 7));
    const cellW = Math.max(2, w / totalWeeks);
    const cellH = Math.max(2, h / 7);
    vals.forEach((v, idx) => {
      if (v <= 0) return;
      const wk = Math.floor(idx / 7);
      const dow = idx % 7;
      const stride = v >= maxVal * 0.6 ? 1 : 2;
      canvas.fillRect(
        wk * cellW,
        dow * cellH,
        (wk + 1) * cellW - 1,
        (dow + 1) * cellH - 1,
        stride
      );
    });
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Days: ${vals.length} (${totalWeeks} weeks, peak ${formatValue(maxVal, s0?.format ?? "compact")})`
    ].join("\n");
  }

  // Slope / Dumbbell / Bubble specialized Cartesian views
  if ((spec.kind === "slope" || spec.kind === "dumbbell") && spec.data.length > 0 && spec.series[0]) {
    const s0 = spec.series[0];
    const startKey = (s0.y0Key ?? "start") as SeriesEncoding<T>["key"];
    const endKey = s0.key;
    let lo = Infinity;
    let hi = -Infinity;
    const pairs = spec.data.map((row, idx) => {
      const a = readNum(row, startKey, idx) ?? 0;
      const b = readNum(row, endKey, idx) ?? 0;
      if (a < lo) lo = a;
      if (b < lo) lo = b;
      if (a > hi) hi = a;
      if (b > hi) hi = b;
      return { label: readX(row, spec.x?.field, idx), a, b };
    });
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || lo === hi) {
      lo = (Number.isFinite(lo) ? lo : 0) - 1;
      hi = lo + 2;
    }
    if (spec.kind === "slope") {
      const x0 = w * 0.12;
      const x1 = w * 0.88;
      for (const p of pairs) {
        const y0 = h - ((p.a - lo) / (hi - lo)) * h;
        const y1 = h - ((p.b - lo) / (hi - lo)) * h;
        canvas.drawLine(x0, y0, x1, y1);
        canvas.fillRect(x0 - 1, y0 - 1, x0 + 1, y0 + 1);
        canvas.fillRect(x1 - 1, y1 - 1, x1 + 1, y1 + 1);
      }
    } else {
      const rowStep = h / Math.max(1, pairs.length);
      pairs.forEach((p, idx) => {
        const py = (idx + 0.5) * rowStep;
        const x0 = ((p.a - lo) / (hi - lo)) * w;
        const x1 = ((p.b - lo) / (hi - lo)) * w;
        canvas.drawLine(x0, py, x1, py);
        canvas.fillRect(x0 - 1, py - 1, x0 + 1, py + 1);
        canvas.fillRect(x1 - 1, py - 1, x1 + 1, py + 1);
      });
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Items: ${pairs.map((p) => p.label).join(" · ")}`
    ].join("\n");
  }

  if (spec.kind === "bubble" && spec.data.length > 0 && spec.series[0]) {
    const s0 = spec.series[0];
    const xKey = (spec.x?.field ?? "x") as SeriesEncoding<T>["key"];
    const sizeKey = (s0.sizeKey ?? "size") as SeriesEncoding<T>["key"];
    let minX = Infinity;
    let maxX = -Infinity;
    let minYV = Infinity;
    let maxYV = -Infinity;
    let maxS = 1;
    const pts = spec.data.map((row, idx) => {
      const xv = readNum(row, xKey, idx) ?? idx;
      const yv = readNum(row, s0.key, idx) ?? 0;
      const sv = Math.max(1, readNum(row, sizeKey, idx) ?? 1);
      if (xv < minX) minX = xv;
      if (xv > maxX) maxX = xv;
      if (yv < minYV) minYV = yv;
      if (yv > maxYV) maxYV = yv;
      if (sv > maxS) maxS = sv;
      return { xv, yv, sv };
    });
    if (minX === maxX) {
      minX -= 1;
      maxX += 1;
    }
    if (minYV === maxYV) {
      minYV -= 1;
      maxYV += 1;
    }
    for (const pt of pts) {
      const px = 4 + ((pt.xv - minX) / (maxX - minX)) * (w - 8);
      const py = 4 + (1 - (pt.yv - minYV) / (maxYV - minYV)) * (h - 8);
      const r = 1.5 + Math.sqrt(pt.sv / maxS) * 5.5;
      canvas.strokeCircle(px, py, r);
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Bubbles: ${pts.length} points`
    ].join("\n");
  }

  // Highcharts Maps (Geo polygons + TopoJSON + points/flows)
  if (spec.kind === "map") {
    const features =
      spec.geoFeatures && spec.geoFeatures.length > 0
        ? spec.geoFeatures
        : spec.topology
          ? decodeTopoJson(spec.topology, spec.topologyObject).features
          : WORLD_REGIONS_GEOJSON.features;
    const projection = createGeoProjection(features, w, h, {
      type: spec.projection ?? "naturalEarth",
      padding: 2
    });
    for (const f of features) {
      const rings =
        f.geometry.type === "Polygon"
          ? f.geometry.coordinates
          : f.geometry.type === "MultiPolygon"
            ? f.geometry.coordinates.flat()
            : [];
      for (const ring of rings) {
        for (let i = 0; i < ring.length - 1; i++) {
          const r0 = ring[i]!;
          const r1 = ring[i + 1]!;
          const p0 = projection.project(r0[0], r0[1]);
          const p1 = projection.project(r1[0], r1[1]);
          if (p0 && p1) canvas.drawLine(p0[0], p0[1], p1[0], p1[1]);
        }
      }
    }
    const centroidByCode = new Map<string, readonly [number, number]>();
    for (const f of features) {
      const c = geoCentroid(f.geometry);
      const proj = projection.project(c[0], c[1]);
      if (proj) {
        if (f.id !== undefined) centroidByCode.set(String(f.id), proj);
        if (typeof f.properties?.code === "string") centroidByCode.set(f.properties.code, proj);
      }
    }
    const mapMark = spec.series[0]?.mark;
    const isSpider = mapMark === "spiderMap" || mapMark === "spider";
    const ptCoords: (readonly [number, number])[] = [];
    for (const row of spec.data as readonly Record<string, unknown>[]) {
      if (typeof row.lon === "number" && typeof row.lat === "number") {
        const pt = projection.project(row.lon, row.lat);
        if (pt) {
          ptCoords.push(pt);
          canvas.strokeCircle(pt[0], pt[1], 2.2);
        }
      } else if (typeof row.from === "string" && typeof row.to === "string") {
        const a = centroidByCode.get(row.from);
        const b = centroidByCode.get(row.to);
        if (a && b) canvas.drawLine(a[0], a[1], b[0], b[1]);
      }
    }
    if (isSpider && ptCoords.length > 1) {
      const hub = ptCoords[0]!;
      for (let i = 1; i < ptCoords.length; i++) {
        canvas.drawLine(hub[0], hub[1], ptCoords[i]![0], ptCoords[i]![1]);
      }
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    const extras: string[] = [];
    if (mapMark && mapMark !== "choropleth") extras.push(`Mode: ${mapMark}`);
    if (spec.clusterMarkers) extras.push("Clusters: on");
    if (spec.colorAxisScale && spec.colorAxisScale !== "linear") {
      extras.push(`Scale: ${spec.colorAxisScale}`);
    }
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Regions: ${features.length} · Projection: ${spec.projection ?? "naturalEarth"}${extras.length ? ` · ${extras.join(" · ")}` : ""}`
    ].join("\n");
  }

  // Highcharts Gantt
  if (spec.kind === "gantt") {
    const tasks =
      spec.ganttTasks && spec.ganttTasks.length > 0
        ? spec.ganttTasks
        : (spec.data as readonly Record<string, unknown>[]).map((r, i) => ({
            id: String(r.id ?? `t-${i + 1}`),
            name: String(r.name ?? `Task ${i + 1}`),
            start: (r.start as string | number) ?? 0,
            end: (r.end as string | number) ?? 1,
            ...(typeof r.progress === "number" ? { progress: r.progress } : {}),
            ...(typeof r.milestone === "boolean" ? { milestone: r.milestone } : {}),
            ...(typeof r.parentId === "string" ? { parentId: r.parentId } : {}),
            ...(typeof r.resource === "string" ? { resource: r.resource } : {}),
            ...(typeof r.assignee === "string" ? { assignee: r.assignee } : {})
          }));
    if (spec.ganttViewMode === "resource") {
      const grouped = groupGanttTasksByResource(tasks);
      if (grouped.rows.length > 0) {
        const spanMs = Math.max(1, grouped.maxMs - grouped.minMs);
        const rowStep = h / Math.max(1, grouped.rows.length);
        for (let i = 0; i < grouped.rows.length; i++) {
          const rRow = grouped.rows[i]!;
          const yMid = (i + 0.5) * rowStep;
          const barH = Math.max(1.5, rowStep * 0.55);
          for (const item of rRow.items) {
            const x0 = ((item.startMs - grouped.minMs) / spanMs) * (w - 4) + 2;
            const x1 = Math.max(x0 + 2, ((item.endMs - grouped.minMs) / spanMs) * (w - 4) + 2);
            canvas.fillRect(x0, yMid - barH / 2, x1, yMid + barH / 2);
          }
        }
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Resources: ${grouped.rows.length} · Tasks: ${tasks.length}`
      ].join("\n");
    }
    const flat = flattenGanttTasks(tasks);
    if (flat.rows.length > 0) {
      const spanMs = Math.max(1, flat.maxMs - flat.minMs);
      const rowStep = h / Math.max(1, flat.rows.length);
      for (let i = 0; i < flat.rows.length; i++) {
        const r = flat.rows[i]!;
        const x0 = ((r.startMs - flat.minMs) / spanMs) * (w - 4) + 2;
        const x1 = Math.max(x0 + 2, ((r.endMs - flat.minMs) / spanMs) * (w - 4) + 2);
        const yMid = (i + 0.5) * rowStep;
        const barH = Math.max(1.5, rowStep * 0.55);
        if (r.task.milestone) {
          canvas.strokeCircle(x0, yMid, Math.max(1.5, barH * 0.5));
        } else {
          canvas.fillRect(x0, yMid - barH / 2, x1, yMid + barH / 2);
        }
      }
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Tasks: ${flat.rows.length}`
    ].join("\n");
  }

  // Network / ArcDiagram
  if ((spec.kind === "network" || spec.kind === "arcDiagram") && spec.graph) {
    const { nodes, links } = spec.graph;
    if (spec.kind === "arcDiagram") {
      const yBase = h * 0.78;
      const posMap = new Map<string, number>();
      nodes.forEach((n, idx) => {
        const xPos = 6 + (idx / Math.max(1, nodes.length - 1)) * (w - 12);
        posMap.set(n.id, xPos);
        canvas.strokeCircle(xPos, yBase, 2);
      });
      for (const l of links) {
        const x1 = posMap.get(l.source);
        const x2 = posMap.get(l.target);
        if (x1 === undefined || x2 === undefined) continue;
        const midX = (x1 + x2) / 2;
        const arcH = Math.min(yBase - 2, Math.abs(x2 - x1) * 0.45);
        canvas.drawLine(x1, yBase, midX, yBase - arcH);
        canvas.drawLine(midX, yBase - arcH, x2, yBase);
      }
    } else {
      const layout = computeForceGraphLayout(nodes, links, w, h, 80);
      for (const l of layout.links) {
        canvas.drawLine(l.x1, l.y1, l.x2, l.y2);
      }
      for (const n of layout.nodes) {
        canvas.strokeCircle(n.x, n.y, Math.max(2, Math.min(5, n.radius * 0.25)));
      }
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Nodes: ${nodes.length} · Links: ${links.length}`
    ].join("\n");
  }

  // Organization Chart
  if (spec.kind === "organization" && spec.orgRoot) {
    const orgNodes = computeOrgChartLayout(spec.orgRoot, w, h);
    const byId = new Map(orgNodes.map((n) => [n.id, n]));
    for (const n of orgNodes) {
      const cx = n.x + n.width / 2;
      const cy = n.y + n.height / 2;
      canvas.strokeRect(
        Math.max(0, cx - 5),
        Math.max(0, cy - 2),
        Math.min(w, cx + 5),
        Math.min(h, cy + 2)
      );
      if (n.parentId) {
        const p = byId.get(n.parentId);
        if (p) {
          canvas.drawLine(p.x + p.width / 2, p.y + p.height / 2 + 2, cx, cy - 2);
        }
      }
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Org nodes: ${orgNodes.length}`
    ].join("\n");
  }

  // Venn Diagram
  if (spec.kind === "venn" && spec.vennSets && spec.vennSets.length > 0) {
    const layout = computeVennLayout(spec.vennSets, w, h);
    for (const c of layout.circles) {
      canvas.strokeCircle(c.cx, c.cy, Math.max(3, c.r));
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Sets: ${layout.circles.map((c) => c.label).join(", ")}`
    ].join("\n");
  }

  // Packed Bubble & Word Cloud
  if (spec.kind === "packedBubble" && spec.data.length > 0) {
    const key = spec.series[0]?.key ?? "value";
    const items = spec.data.map((r, i) => ({
      id: String(i),
      label: readX(r, spec.x?.field, i),
      value: Math.max(1, readNum(r, key, i) ?? 1)
    }));
    const bubbles = computePackedBubblesLayout(items, w, h);
    for (const b of bubbles) {
      canvas.strokeCircle(b.x, b.y, Math.max(2, b.r * 0.65));
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Bubbles: ${bubbles.length}`
    ].join("\n");
  }

  if (spec.kind === "wordCloud" && spec.data.length > 0) {
    const key = spec.series[0]?.key ?? "weight";
    const words = spec.data.map((r, i) => ({
      text: readX(r, spec.x?.field ?? "text", i),
      weight: Math.max(1, readNum(r, key, i) ?? 1)
    }));
    const placed = computeWordCloudLayout(words, w, h);
    for (const pw of placed) {
      canvas.strokeRect(
        Math.max(0, pw.x - Math.min(10, pw.boxWidth * 0.15)),
        Math.max(0, pw.y - 2),
        Math.min(w, pw.x + Math.min(10, pw.boxWidth * 0.15)),
        Math.min(h, pw.y + 2)
      );
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Top terms: ${placed.slice(0, 5).map((p) => p.text).join(", ")}`
    ].join("\n");
  }

  // Waffle & Unit (Pictogram / Parliament)
  if ((spec.kind === "waffle" || spec.kind === "unit") && spec.data.length > 0) {
    const s0 = spec.series[0];
    const key = s0?.key ?? "value";
    const catField = s0?.categoryKey ?? spec.x?.field ?? "name";
    const items = spec.data.map((r, i) => ({
      label: readX(r, catField, i),
      val: Math.max(0, readNum(r, key, i) ?? 0)
    }));
    const sum = Math.max(1e-9, items.reduce((a, b) => a + b.val, 0));

    if (spec.kind === "unit" && spec.unitVariant === "parliament") {
      const cx = w / 2;
      const cy = h * 0.88;
      const outerR = Math.min(w * 0.45, h * 0.78);
      const innerR = outerR * 0.38;
      for (let row = 0; row < 4; row++) {
        const rad = innerR + ((outerR - innerR) * row) / 3;
        const nSeats = 10 + row * 4;
        for (let s = 0; s < nSeats; s++) {
          const ang = Math.PI * (1 - s / Math.max(1, nSeats - 1));
          canvas.fillRect(
            cx + Math.cos(ang) * rad - 1,
            cy - Math.sin(ang) * rad - 1,
            cx + Math.cos(ang) * rad + 1,
            cy - Math.sin(ang) * rad + 1
          );
        }
      }
    } else {
      const gridCols = 10;
      const gridRows = 10;
      const cellW = w / gridCols;
      const cellH = h / gridRows;
      let cellIdx = 0;
      items.forEach((it, catIdx) => {
        const count = Math.round((it.val / sum) * 100);
        for (let k = 0; k < count && cellIdx < 100; k++, cellIdx++) {
          const r = Math.floor(cellIdx / gridCols);
          const c = cellIdx % gridCols;
          const x0 = c * cellW + 1;
          const y0 = r * cellH + 1;
          const x1 = (c + 1) * cellW - 2;
          const y1 = (r + 1) * cellH - 2;
          if (catIdx % 2 === 0) {
            canvas.fillRect(x0, y0, x1, y1);
          } else {
            canvas.strokeRect(x0, y0, x1, y1);
          }
        }
      });
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    ${items.slice(0, 5).map((it) => `${it.label}: ${((it.val / sum) * 100).toFixed(0)}%`).join(" · ")}`
    ].join("\n");
  }

  // Pyramid
  if (spec.kind === "pyramid" && spec.data.length > 0) {
    const key = spec.series[0]?.key ?? "value";
    const vals = spec.data.map((r, i) => Math.max(0, readNum(r, key, i) ?? 0));
    const maxV = Math.max(1, ...vals);
    const rowH = h / Math.max(1, vals.length);
    for (let i = 0; i < vals.length; i++) {
      const halfW = ((vals[i] ?? 0) / maxV) * (w * 0.45);
      const y0 = i * rowH + 1;
      const y1 = Math.max(y0 + 1, (i + 1) * rowH - 1);
      canvas.fillRect(w / 2 - halfW, y0, w / 2 + halfW, y1);
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Stages: ${vals.length}`
    ].join("\n");
  }

  // Cone Funnel (smooth spline-tapered cone stages, vertical or horizontal)
  if (spec.kind === "coneFunnel" && spec.data.length > 0) {
    const s0 = spec.series[0];
    const key = s0?.key ?? "value";
    const catField = s0?.categoryKey ?? spec.x?.field ?? "stage";
    const vals = spec.data.map((r, i) => Math.max(0, readNum(r, key, i) ?? 0));
    const maxV = Math.max(1e-9, ...vals);
    const nStages = vals.length;
    const isHoriz = spec.layout === "horizontal";

    for (let i = 0; i < nStages; i++) {
      const v0 = vals[i] ?? 0;
      const v1 = i + 1 < nStages ? (vals[i + 1] ?? v0 * 0.35) : v0 * 0.35;
      const stride = (i % 2) + 1;
      if (isHoriz) {
        const x0 = Math.round((i / nStages) * w);
        const x1 = Math.round(((i + 1) / nStages) * w);
        const spanX = Math.max(1, x1 - x0);
        for (let px = x0; px <= x1; px += stride) {
          const t = (px - x0) / spanX;
          const ease = (1 - Math.cos(t * Math.PI)) / 2;
          const halfH = (((v0 + (v1 - v0) * ease) / maxV) * h) * 0.44;
          canvas.drawLine(px, h / 2 - halfH, px, h / 2 + halfH);
        }
      } else {
        const y0 = Math.round((i / nStages) * h);
        const y1 = Math.round(((i + 1) / nStages) * h);
        const spanY = Math.max(1, y1 - y0);
        for (let py = y0; py <= y1; py += stride) {
          const t = (py - y0) / spanY;
          const ease = (1 - Math.cos(t * Math.PI)) / 2;
          const halfW = (((v0 + (v1 - v0) * ease) / maxV) * w) * 0.45;
          canvas.drawLine(w / 2 - halfW, py, w / 2 + halfW, py);
        }
      }
    }
    const stageSummary = spec.data
      .slice(0, 5)
      .map((r, i) => `${readX(r, catField, i)}: ${formatValue(vals[i] ?? 0, "compact")}`)
      .join(" → ");
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    ${stageSummary}`
    ].join("\n");
  }

  // Quadrant Chart (4-zone matrix with X/Y threshold crosshairs & points/bubbles)
  if (spec.kind === "quadrant" && spec.data.length > 0) {
    const s0 = spec.series[0];
    const xKey = (spec.x?.field ?? "x") as SeriesEncoding<T>["key"];
    const yKey = s0?.key ?? "y";
    const sizeKey = s0?.sizeKey as SeriesEncoding<T>["key"] | undefined;

    const pts: { x: number; y: number; size: number }[] = [];
    for (let i = 0; i < spec.data.length; i++) {
      const row = spec.data[i]!;
      const xv = readNum(row, xKey, i);
      const yv = readNum(row, yKey, i);
      if (xv === null || yv === null) continue;
      const sv = sizeKey ? (readNum(row, sizeKey, i) ?? 1) : 1;
      pts.push({ x: xv, y: yv, size: Math.max(0, sv) });
    }

    const xs = pts.map((p) => p.x);
    const ys = pts.map((p) => p.y);
    let minX = xs.length > 0 ? Math.min(...xs) : 0;
    let maxX = xs.length > 0 ? Math.max(...xs) : 100;
    let minY = ys.length > 0 ? Math.min(...ys) : 0;
    let maxY = ys.length > 0 ? Math.max(...ys) : 100;
    if (spec.xThreshold !== undefined) {
      minX = Math.min(minX, spec.xThreshold);
      maxX = Math.max(maxX, spec.xThreshold);
    }
    if (spec.yThreshold !== undefined) {
      minY = Math.min(minY, spec.yThreshold);
      maxY = Math.max(maxY, spec.yThreshold);
    }
    const padX = (maxX - minX || 1) * 0.1;
    const padY = (maxY - minY || 1) * 0.1;
    minX -= padX;
    maxX += padX;
    minY -= padY;
    maxY += padY;

    const xThresh = spec.xThreshold ?? (minX + maxX) / 2;
    const yThresh = spec.yThreshold ?? (minY + maxY) / 2;
    const qMapX = (v: number) => ((v - minX) / Math.max(1e-9, maxX - minX)) * w;
    const qMapY = (v: number) => h - ((v - minY) / Math.max(1e-9, maxY - minY)) * h;

    // Dashed threshold crosshairs
    const tx = qMapX(xThresh);
    const ty = qMapY(yThresh);
    for (let py = 0; py <= h; py += 2) canvas.setPixel(tx, py);
    for (let px = 0; px <= w; px += 2) canvas.setPixel(px, ty);

    const maxSize = Math.max(1e-9, ...pts.map((p) => p.size));
    for (const pt of pts) {
      const cx = qMapX(pt.x);
      const cy = qMapY(pt.y);
      if (sizeKey) {
        const rad = 1.5 + Math.sqrt(pt.size / maxSize) * 3.5;
        canvas.strokeCircle(cx, cy, rad);
      } else {
        canvas.fillRect(cx - 1, cy - 1, cx + 1, cy + 1);
      }
    }

    const ql = spec.quadrantLabels;
    const tr = ql?.topRight ?? "Leaders";
    const tl = ql?.topLeft ?? "Challengers";
    const bl = ql?.bottomLeft ?? "Niche Players";
    const br = ql?.bottomRight ?? "Visionaries";
    const trCount = pts.filter((p) => p.x >= xThresh && p.y >= yThresh).length;
    const tlCount = pts.filter((p) => p.x < xThresh && p.y >= yThresh).length;
    const blCount = pts.filter((p) => p.x < xThresh && p.y < yThresh).length;
    const brCount = pts.filter((p) => p.x >= xThresh && p.y < yThresh).length;

    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    ${tr}: ${trCount} · ${tl}: ${tlCount} · ${br}: ${brCount} · ${bl}: ${blCount}`
    ].join("\n");
  }

  // Range Bar (vertical or horizontal min-max interval bars)
  if (spec.kind === "rangeBar" && spec.data.length > 0 && spec.series.length > 0) {
    const catField = spec.x?.field ?? "category";
    const isHoriz = spec.layout === "horizontal";
    let loMin = Infinity;
    let hiMax = -Infinity;
    for (const s of spec.series) {
      const lowK = (s.lowKey ?? s.y0Key ?? "low") as SeriesEncoding<T>["key"];
      const highK = (s.highKey ?? s.key) as SeriesEncoding<T>["key"];
      for (let i = 0; i < spec.data.length; i++) {
        const lo = readNum(spec.data[i]!, lowK, i);
        const hi = readNum(spec.data[i]!, highK, i);
        if (lo !== null) {
          if (lo < loMin) loMin = lo;
          if (lo > hiMax) hiMax = lo;
        }
        if (hi !== null) {
          if (hi < loMin) loMin = hi;
          if (hi > hiMax) hiMax = hi;
        }
      }
    }
    if (!Number.isFinite(loMin) || !Number.isFinite(hiMax)) {
      loMin = 0;
      hiMax = 1;
    } else if (loMin === hiMax) {
      loMin -= 1;
      hiMax += 1;
    }
    const span = Math.max(1e-9, hiMax - loMin);
    const nRows = spec.data.length;
    const nSer = spec.series.length;

    if (isHoriz) {
      const rowStep = h / Math.max(1, nRows);
      const groupH = rowStep * 0.72;
      const barH = Math.max(1, groupH / nSer);
      for (let i = 0; i < nRows; i++) {
        for (let sIdx = 0; sIdx < nSer; sIdx++) {
          const s = spec.series[sIdx]!;
          const lo = readNum(spec.data[i]!, (s.lowKey ?? s.y0Key ?? "low") as SeriesEncoding<T>["key"], i);
          const hi = readNum(spec.data[i]!, (s.highKey ?? s.key) as SeriesEncoding<T>["key"], i);
          if (lo === null || hi === null) continue;
          const x0 = ((Math.min(lo, hi) - loMin) / span) * (w - 4) + 2;
          const x1 = Math.max(x0 + 1, ((Math.max(lo, hi) - loMin) / span) * (w - 4) + 2);
          const y0 = i * rowStep + rowStep * 0.14 + sIdx * barH;
          canvas.fillRect(x0, y0, x1, y0 + Math.max(1, barH - 0.5));
        }
      }
    } else {
      const colStep = w / Math.max(1, nRows);
      const groupW = colStep * 0.74;
      const barW = Math.max(1, groupW / nSer);
      for (let i = 0; i < nRows; i++) {
        for (let sIdx = 0; sIdx < nSer; sIdx++) {
          const s = spec.series[sIdx]!;
          const lo = readNum(spec.data[i]!, (s.lowKey ?? s.y0Key ?? "low") as SeriesEncoding<T>["key"], i);
          const hi = readNum(spec.data[i]!, (s.highKey ?? s.key) as SeriesEncoding<T>["key"], i);
          if (lo === null || hi === null) continue;
          const yTop = h - ((Math.max(lo, hi) - loMin) / span) * h;
          const yBot = Math.max(yTop + 1, h - ((Math.min(lo, hi) - loMin) / span) * h);
          const x0 = i * colStep + colStep * 0.13 + sIdx * barW;
          canvas.fillRect(x0, yTop, x0 + Math.max(1, barW - 0.8), yBot);
        }
      }
    }

    const fmt = spec.series[0]?.format ?? "compact";
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    const cats = spec.data
      .slice(0, 5)
      .map((r, i) => readX(r, catField, i))
      .join(" · ");
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    ${cats}  (Range ${formatValue(loMin, fmt)}..${formatValue(hiMax, fmt)})`
    ].join("\n");
  }

  // Streamgraph
  if (spec.kind === "streamgraph" && spec.data.length > 0 && spec.series.length > 0) {
    const keys = spec.series.map((s, idx) =>
      typeof s.key === "string" ? s.key : (s.id ?? `s${idx}`)
    );
    const layers = computeStreamgraphStacks(
      spec.data as readonly Record<string, unknown>[],
      keys
    );
    let minS = Infinity;
    let maxS = -Infinity;
    for (const l of layers) {
      for (const p of l.points) {
        if (p.y0 < minS) minS = p.y0;
        if (p.y1 > maxS) maxS = p.y1;
      }
    }
    if (!Number.isFinite(minS) || !Number.isFinite(maxS) || minS === maxS) {
      minS = 0;
      maxS = 1;
    }
    const nPts = spec.data.length;
    for (const l of layers) {
      for (let i = 0; i < nPts - 1; i++) {
        const p0 = l.points[i]!;
        const p1 = l.points[i + 1]!;
        const x0 = (i / Math.max(1, nPts - 1)) * w;
        const x1 = ((i + 1) / Math.max(1, nPts - 1)) * w;
        canvas.drawLine(x0, h - ((p0.y1 - minS) / (maxS - minS)) * h, x1, h - ((p1.y1 - minS) / (maxS - minS)) * h);
        canvas.drawLine(x0, h - ((p0.y0 - minS) / (maxS - minS)) * h, x1, h - ((p1.y0 - minS) / (maxS - minS)) * h);
      }
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Stream layers: ${layers.map((l) => l.key).join(", ")}`
    ].join("\n");
  }

  if (spec.kind === "stock") {
    const rawRows = spec.data as readonly Record<string, unknown>[];
    const xKey = spec.x?.field ?? "date";
    const s0 = spec.series[0];
    const openKey = s0?.openKey ?? "open";
    const highKey = s0?.highKey ?? "high";
    const lowKey = s0?.lowKey ?? "low";
    const closeKey = s0?.closeKey ?? (typeof s0?.key === "string" ? s0.key : "close");
    const rows =
      spec.dataGrouping && spec.dataGrouping !== "none"
        ? groupOhlcBars(rawRows, {
            xField: xKey,
            openField: openKey,
            highField: highKey,
            lowField: lowKey,
            closeField: closeKey,
            unit: spec.dataGrouping
          })
        : rawRows;
    const nBars = rows.length;
    if (nBars === 0) {
      const emptyLines = canvas.toLines().map((l) => `       │${l}│`);
      return [header, `       ┌${"─".repeat(cols)}┐`, ...emptyLines, `       └${"─".repeat(cols)}┘`, "       (empty dataset)"].join("\n");
    }

    const hasVol = Boolean(spec.showVolume && rows.some((r) => isFiniteNumber(r.volume)));
    const priceH = hasVol ? Math.floor(h * 0.72) : h;
    const compareMode = Boolean(spec.comparePercent || spec.series.length > 1);

    if (compareMode) {
      const allSeries = [
        { key: closeKey, label: s0?.label ?? closeKey },
        ...spec.series.slice(1).map((s) => ({
          key: typeof s.key === "string" ? s.key : "close",
          label: s.label ?? (typeof s.key === "string" ? s.key : "compare")
        }))
      ];
      const pctLists = allSeries.map((s) =>
        normalizePercentChange(
          rows.map((r) => {
            const v = r[s.key];
            return isFiniteNumber(v) ? v : null;
          })
        )
      );
      let lo = Infinity;
      let hi = -Infinity;
      for (const list of pctLists) {
        for (const v of list) {
          if (v !== null) {
            if (v < lo) lo = v;
            if (v > hi) hi = v;
          }
        }
      }
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
        lo = -5;
        hi = 5;
      } else if (lo === hi) {
        lo -= 1;
        hi += 1;
      }
      const mapX = (i: number) => (nBars <= 1 ? w / 2 : (i / (nBars - 1)) * w);
      const mapY = (v: number) => priceH - ((v - lo) / (hi - lo)) * priceH;
      for (const list of pctLists) {
        for (let i = 0; i < list.length - 1; i++) {
          const a = list[i];
          const b = list[i + 1];
          if (a !== null && a !== undefined && b !== null && b !== undefined) {
            canvas.drawLine(mapX(i), mapY(a), mapX(i + 1), mapY(b));
          }
        }
      }
    } else {
      let lo = Infinity;
      let hi = -Infinity;
      for (const r of rows) {
        const c = isFiniteNumber(r[closeKey]) ? r[closeKey] : 0;
        const hVal = isFiniteNumber(r[highKey]) ? r[highKey] : c;
        const lVal = isFiniteNumber(r[lowKey]) ? r[lowKey] : c;
        if (lVal < lo) lo = lVal;
        if (hVal > hi) hi = hVal;
      }
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) {
        lo = 0;
        hi = 100;
      } else if (lo === hi) {
        lo -= 1;
        hi += 1;
      }
      const mapY = (v: number) => priceH - ((v - lo) / (hi - lo)) * priceH;
      const step = w / Math.max(1, nBars);
      const bw = Math.max(2, step * 0.5);
      for (let i = 0; i < nBars; i++) {
        const r = rows[i]!;
        const c = isFiniteNumber(r[closeKey]) ? r[closeKey] : 0;
        const o = isFiniteNumber(r[openKey]) ? r[openKey] : c;
        const hVal = isFiniteNumber(r[highKey]) ? r[highKey] : Math.max(o, c);
        const lVal = isFiniteNumber(r[lowKey]) ? r[lowKey] : Math.min(o, c);
        const cx = (i + 0.5) * step;
        canvas.drawLine(cx, mapY(hVal), cx, mapY(lVal));
        if (s0?.mark === "hlc") {
          canvas.drawLine(cx, mapY(c), cx + bw / 2, mapY(c));
        } else {
          canvas.fillRect(cx - bw / 2, mapY(o), cx + bw / 2, mapY(c));
        }
      }
    }

    if (hasVol) {
      const maxVol = Math.max(1, ...rows.map((r) => (isFiniteNumber(r.volume) ? r.volume : 0)));
      const volTop = priceH + 3;
      const volH = Math.max(4, h - volTop);
      const step = w / Math.max(1, nBars);
      const bw = Math.max(2, step * 0.5);
      for (let i = 0; i < nBars; i++) {
        const vol = isFiniteNumber(rows[i]!.volume) ? (rows[i]!.volume as number) : 0;
        const barH = (vol / maxVol) * volH;
        const cx = (i + 0.5) * step;
        canvas.fillRect(cx - bw / 2, h - barH, cx + bw / 2, h);
      }
    }

    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    const indNote =
      spec.indicators && spec.indicators.length > 0
        ? `Indicators: ${spec.indicators.join(", ")}`
        : "Price";
    const grpNote = spec.dataGrouping && spec.dataGrouping !== "none" ? ` | Group: ${spec.dataGrouping}` : "";
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    ${indNote}${hasVol ? " + Volume" : ""}${grpNote}`
    ].join("\n");
  }

  // ECharts Hierarchy: Radial Tree & Orthogonal Tree
  if ((spec.kind === "radialTree" || spec.kind === "orthogonalTree") && spec.hierarchyRoot) {
    const root = hierarchy(spec.hierarchyRoot);
    if (spec.kind === "radialTree") {
      const cx = w / 2;
      const cy = h / 2;
      const rOuter = Math.min(w, h) * 0.44;
      const tRoot = treeLayout(root, { width: Math.PI * 2, height: rOuter, orientation: "vertical" });
      for (const link of tRoot.links()) {
        const a0 = link.source.x - Math.PI / 2;
        const r0 = link.source.y;
        const a1 = link.target.x - Math.PI / 2;
        const r1 = link.target.y;
        const rMid = (r0 + r1) * 0.5;
        const x0 = cx + Math.cos(a0) * r0;
        const y0 = cy + Math.sin(a0) * r0;
        const xm = cx + Math.cos(a1) * rMid;
        const ym = cy + Math.sin(a1) * rMid;
        const x1 = cx + Math.cos(a1) * r1;
        const y1 = cy + Math.sin(a1) * r1;
        canvas.drawLine(x0, y0, xm, ym);
        canvas.drawLine(xm, ym, x1, y1);
      }
      for (const nd of tRoot.descendants()) {
        const ang = nd.x - Math.PI / 2;
        canvas.strokeCircle(cx + Math.cos(ang) * nd.y, cy + Math.sin(ang) * nd.y, 1.4);
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Root: ${root.data.name} · Nodes: ${tRoot.descendants().length} · Leaves: ${root.leaves().length}`
      ].join("\n");
    }

    const isVert = spec.layout === "vertical";
    const tRoot = treeLayout(root, {
      width: Math.max(8, w - 8),
      height: Math.max(8, h - 8),
      orientation: isVert ? "vertical" : "horizontal"
    });
    for (const link of tRoot.links()) {
      const sx = 4 + link.source.x;
      const sy = 4 + link.source.y;
      const tx = 4 + link.target.x;
      const ty = 4 + link.target.y;
      if (isVert) {
        const my = (sy + ty) * 0.5;
        canvas.drawLine(sx, sy, sx, my);
        canvas.drawLine(sx, my, tx, my);
        canvas.drawLine(tx, my, tx, ty);
      } else {
        const mx = (sx + tx) * 0.5;
        canvas.drawLine(sx, sy, mx, sy);
        canvas.drawLine(mx, sy, mx, ty);
        canvas.drawLine(mx, ty, tx, ty);
      }
    }
    for (const nd of tRoot.descendants()) {
      const px = 4 + nd.x;
      const py = 4 + nd.y;
      canvas.strokeCircle(px, py, 1.4);
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Root: ${root.data.name} · Nodes: ${tRoot.descendants().length} (${isVert ? "vertical" : "horizontal"})`
    ].join("\n");
  }

  // ECharts Graph: Circular Graph, Cartesian Graph, 3D Force Graph
  if (
    (spec.kind === "circularGraph" || spec.kind === "cartesianGraph" || spec.kind === "graph3d") &&
    spec.graph
  ) {
    const { nodes, links } = spec.graph;
    if (spec.kind === "circularGraph") {
      const cx = w / 2;
      const cy = h / 2;
      const rad = Math.min(w, h) * 0.42;
      const posMap = new Map<string, { x: number; y: number }>();
      nodes.forEach((nd, idx) => {
        const ang = (idx / Math.max(1, nodes.length)) * Math.PI * 2 - Math.PI / 2;
        const px = cx + Math.cos(ang) * rad;
        const py = cy + Math.sin(ang) * rad;
        posMap.set(nd.id, { x: px, y: py });
        canvas.strokeCircle(px, py, 1.8);
      });
      for (const lk of links) {
        const a = posMap.get(lk.source);
        const b = posMap.get(lk.target);
        if (!a || !b) continue;
        const mx = (a.x + b.x) * 0.35 + cx * 0.3;
        const my = (a.y + b.y) * 0.35 + cy * 0.3;
        canvas.drawLine(a.x, a.y, mx, my);
        canvas.drawLine(mx, my, b.x, b.y);
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Circular Graph: ${nodes.length} nodes · ${links.length} edges`
      ].join("\n");
    }

    if (spec.kind === "cartesianGraph") {
      const xCats: string[] = [];
      const yCats: string[] = [];
      let minNX = Infinity;
      let maxNX = -Infinity;
      let minNY = Infinity;
      let maxNY = -Infinity;
      let allNumX = nodes.length > 0;
      let allNumY = nodes.length > 0;
      nodes.forEach((nd, idx) => {
        const rx = nd.x ?? idx;
        const ry = nd.y ?? idx;
        if (typeof rx === "number" && Number.isFinite(rx)) {
          if (rx < minNX) minNX = rx;
          if (rx > maxNX) maxNX = rx;
        } else {
          allNumX = false;
          const sx = String(rx);
          if (!xCats.includes(sx)) xCats.push(sx);
        }
        if (typeof ry === "number" && Number.isFinite(ry)) {
          if (ry < minNY) minNY = ry;
          if (ry > maxNY) maxNY = ry;
        } else {
          allNumY = false;
          const sy = String(ry);
          if (!yCats.includes(sy)) yCats.push(sy);
        }
      });
      const posMap = new Map<string, { x: number; y: number }>();
      nodes.forEach((nd, idx) => {
        const rx = nd.x ?? idx;
        const ry = nd.y ?? idx;
        const nx =
          allNumX && typeof rx === "number"
            ? (rx - minNX) / Math.max(1e-9, maxNX - minNX || 1)
            : Math.max(0, xCats.indexOf(String(rx))) / Math.max(1, xCats.length - 1);
        const ny =
          allNumY && typeof ry === "number"
            ? (ry - minNY) / Math.max(1e-9, maxNY - minNY || 1)
            : Math.max(0, yCats.indexOf(String(ry))) / Math.max(1, yCats.length - 1);
        const px = 4 + nx * (w - 8);
        const py = h - 4 - ny * (h - 8);
        posMap.set(nd.id, { x: px, y: py });
      });
      for (const lk of links) {
        const a = posMap.get(lk.source);
        const b = posMap.get(lk.target);
        if (a && b) canvas.drawLine(a.x, a.y, b.x, b.y);
      }
      for (const pos of posMap.values()) {
        canvas.strokeCircle(pos.x, pos.y, 2);
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Cartesian Graph: ${nodes.length} nodes · ${links.length} links`
      ].join("\n");
    }

    // graph3d
    const layout3d = computeForceGraph3DLayout(nodes, links, 65);
    const projector = create3DProjector({
      centerX: w / 2,
      centerY: h * 0.52,
      scale: Math.min(w * 0.52, h * 0.86),
      yawDeg: spec.yawDeg ?? -36,
      pitchDeg: spec.pitchDeg ?? 24
    });
    for (const [a, b] of projector.backEdges) {
      canvas.drawLine(a.sx, a.sy, b.sx, b.sy);
    }
    const projNodes = layout3d.nodes.map((nd) => projector.project(nd.nx, nd.ny, nd.nz));
    for (const lk of layout3d.links) {
      const pa = projNodes[lk.sourceIndex];
      const pb = projNodes[lk.targetIndex];
      if (pa && pb) canvas.drawLine(pa.sx, pa.sy, pb.sx, pb.sy);
    }
    for (const pn of projNodes) {
      canvas.strokeCircle(pn.sx, pn.sy, 1.8);
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    3D Force Graph: ${nodes.length} nodes · ${links.length} links`
    ].join("\n");
  }

  // ECharts Radial: Half Donut, Nested Pie, Segmented Donut, Ring Gauge
  if (
    spec.kind === "halfDonut" ||
    spec.kind === "nestedPie" ||
    spec.kind === "segmentedDonut" ||
    spec.kind === "ringGauge"
  ) {
    const s0 = spec.series[0];
    const valKey = s0?.key ?? "value";
    const catField = s0?.categoryKey ?? spec.x?.field ?? "name";
    const items = spec.data.map((d, i) => ({
      label: readX(d, catField, i),
      val: Math.max(0, readNum(d, valKey, i) ?? 0)
    }));

    if (spec.kind === "halfDonut") {
      const cx = w / 2;
      const cy = h * 0.84;
      const rOuter = Math.min(w * 0.44, h * 0.74);
      const rInner = rOuter * 0.52;
      const total = Math.max(1e-9, items.reduce((acc, it) => acc + it.val, 0));
      let run = 0;
      items.forEach((it, idx) => {
        const f0 = run / total;
        run += it.val;
        const f1 = run / total;
        const a0 = Math.PI + f0 * Math.PI;
        const a1 = Math.PI + f1 * Math.PI;
        const steps = Math.max(6, Math.ceil((a1 - a0) * 20));
        const stride = (idx % 3) + 1;
        for (let r = rInner; r <= rOuter; r += stride) {
          for (let st = 0; st <= steps; st += stride) {
            const ang = a0 + ((a1 - a0) * st) / steps;
            canvas.setPixel(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
          }
        }
        canvas.drawLine(
          cx + Math.cos(a0) * rInner,
          cy + Math.sin(a0) * rInner,
          cx + Math.cos(a0) * rOuter,
          cy + Math.sin(a0) * rOuter
        );
      });
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    ${items.slice(0, 5).map((it) => `${it.label}: ${formatValue(it.val, "compact")}`).join(" · ")}`
      ].join("\n");
    }

    if (spec.kind === "nestedPie") {
      const cx = w / 2;
      const cy = h / 2;
      const rOuter = Math.min(w, h) * 0.45;
      const rMid = rOuter * 0.58;
      const rInner = rOuter * 0.22;
      const outerArcs = pieLayout(items, { value: (d) => d.val });
      outerArcs.forEach((arc, idx) => {
        const steps = Math.max(6, Math.ceil((arc.endAngle - arc.startAngle) * 18));
        const stride = (idx % 2) + 1;
        for (let r = rMid + 1.5; r <= rOuter; r += stride) {
          for (let st = 0; st <= steps; st += stride) {
            const ang = arc.startAngle + ((arc.endAngle - arc.startAngle) * st) / steps - Math.PI / 2;
            canvas.setPixel(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
          }
        }
      });
      canvas.strokeCircle(cx, cy, rMid);
      canvas.strokeCircle(cx, cy, rInner);
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Outer slices: ${items.length} · Total: ${formatValue(items.reduce((a, b) => a + b.val, 0), "compact")}`
      ].join("\n");
    }

    if (spec.kind === "segmentedDonut") {
      const cx = w / 2;
      const cy = h / 2;
      const rOuter = Math.min(w, h) * 0.44;
      const rInner = rOuter * 0.62;
      const segCount = Math.max(6, Math.min(60, Math.round(spec.segmentCount ?? 24)));
      const maxV = spec.max ?? 100;
      const activeSegs =
        items.length <= 1
          ? Math.round(Math.max(0, Math.min(1, (items[0]?.val ?? 0) / Math.max(1e-9, maxV))) * segCount)
          : segCount;
      const stepA = (Math.PI * 2) / segCount;
      const padA = stepA * 0.22;
      for (let i = 0; i < segCount; i++) {
        const a0 = i * stepA - Math.PI / 2 + padA * 0.5;
        const a1 = (i + 1) * stepA - Math.PI / 2 - padA * 0.5;
        if (i < activeSegs) {
          for (let r = rInner; r <= rOuter; r += 1) {
            for (let st = 0; st <= 3; st++) {
              const ang = a0 + ((a1 - a0) * st) / 3;
              canvas.setPixel(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
            }
          }
        } else {
          canvas.setPixel(cx + Math.cos((a0 + a1) / 2) * ((rInner + rOuter) / 2), cy + Math.sin((a0 + a1) / 2) * ((rInner + rOuter) / 2));
        }
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Segments: ${activeSegs}/${segCount}`
      ].join("\n");
    }

    // ringGauge
    const cx = w / 2;
    const cy = h / 2;
    const rMax = Math.min(w, h) * 0.45;
    const nRings = Math.max(1, items.length);
    const maxV = spec.max ?? 100;
    items.forEach((it, idx) => {
      const r = rMax * (1 - idx * (0.62 / Math.max(1, nRings)));
      const norm = Math.max(0, Math.min(1, it.val / Math.max(1e-9, maxV)));
      const steps = 48;
      for (let st = 0; st <= steps; st++) {
        const frac = st / steps;
        const ang = frac * Math.PI * 2 - Math.PI / 2;
        if (frac <= norm) {
          canvas.strokeCircle(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 0.7);
        } else if (st % 4 === 0) {
          canvas.setPixel(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
        }
      }
    });
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    ${items.slice(0, 4).map((it) => `${it.label}: ${formatValue(it.val, "compact")}%`).join(" · ")}`
    ].join("\n");
  }

  // ECharts Gauges & Liquid Fill: Speedometer Gauge, Grade Gauge, Liquid Fill
  if (
    spec.kind === "speedometerGauge" ||
    spec.kind === "gradeGauge" ||
    spec.kind === "liquidFill"
  ) {
    const s0 = spec.series[0];
    const valKey = s0?.key ?? "value";
    const rawVal = spec.data.length > 0 ? (readNum(spec.data[0]!, valKey, 0) ?? 0) : 0;

    if (spec.kind === "liquidFill") {
      const maxV = spec.max ?? (rawVal > 1.5 ? 100 : 1);
      const frac = Math.max(0, Math.min(1, rawVal / Math.max(1e-9, maxV)));
      const cx = w / 2;
      const cy = h / 2;
      const rad = Math.min(w, h) * 0.43;
      const shape = spec.liquidShape ?? "circle";
      if (shape === "rect") {
        canvas.strokeRect(cx - rad, cy - rad, cx + rad, cy + rad);
      } else if (shape === "diamond") {
        canvas.drawLine(cx, cy - rad, cx + rad, cy);
        canvas.drawLine(cx + rad, cy, cx, cy + rad);
        canvas.drawLine(cx, cy + rad, cx - rad, cy);
        canvas.drawLine(cx - rad, cy, cx, cy - rad);
      } else {
        canvas.strokeCircle(cx, cy, rad);
      }
      const insideVessel = (px: number, py: number): boolean => {
        const dx = Math.abs(px - cx);
        const dy = Math.abs(py - cy);
        if (shape === "rect") return dx <= rad - 1 && dy <= rad - 1;
        if (shape === "diamond") return dx + dy <= rad - 1;
        return dx * dx + dy * dy <= (rad - 1) * (rad - 1);
      };
      const baseWaveY = cy + rad - frac * (rad * 2);
      for (let px = Math.round(cx - rad); px <= Math.round(cx + rad); px++) {
        const waveY = baseWaveY + Math.sin((px / Math.max(1, rad)) * Math.PI * 2) * 2.2;
        if (insideVessel(px, waveY)) canvas.setPixel(px, waveY);
        for (let py = Math.round(waveY + 1); py <= Math.round(cy + rad); py += 2) {
          if (insideVessel(px, py)) canvas.setPixel(px, py);
        }
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Liquid Fill (${shape}): ${Math.round(frac * 100)}%`
      ].join("\n");
    }

    const minV = spec.min ?? 0;
    const maxV = spec.max ?? (spec.kind === "speedometerGauge" ? 200 : 100);
    const norm = Math.max(0, Math.min(1, (rawVal - minV) / Math.max(1e-9, maxV - minV)));

    if (spec.kind === "speedometerGauge") {
      const cx = w / 2;
      const cy = h * 0.6;
      const rOuter = Math.min(w * 0.42, h * 0.56);
      const startA = (5 * Math.PI) / 6;
      const sweepA = (4 * Math.PI) / 3;
      const steps = 60;
      for (let i = 0; i <= steps; i++) {
        const ang = startA + (i / steps) * sweepA;
        canvas.setPixel(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
        if (i % 6 === 0) {
          canvas.drawLine(
            cx + Math.cos(ang) * (rOuter * 0.82),
            cy + Math.sin(ang) * (rOuter * 0.82),
            cx + Math.cos(ang) * rOuter,
            cy + Math.sin(ang) * rOuter
          );
        }
      }
      const needleA = startA + norm * sweepA;
      canvas.drawLine(cx, cy, cx + Math.cos(needleA) * (rOuter * 0.78), cy + Math.sin(needleA) * (rOuter * 0.78));
      canvas.strokeCircle(cx, cy, 1.8);
      const unitStr = s0?.unit ? ` ${s0.unit}` : "";
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Speedometer: ${formatValue(rawVal, "number")}${unitStr} (${minV}..${maxV})`
      ].join("\n");
    }

    // gradeGauge
    const cx = w / 2;
    const cy = h * 0.82;
    const rOuter = Math.min(w * 0.44, h * 0.74);
    const rInner = rOuter * 0.72;
    const bands =
      spec.gradeBands && spec.gradeBands.length > 0
        ? spec.gradeBands
        : [
            { max: minV + (maxV - minV) * 0.25, label: "D" },
            { max: minV + (maxV - minV) * 0.5, label: "C" },
            { max: minV + (maxV - minV) * 0.75, label: "B" },
            { max: maxV, label: "A" }
          ];
    for (let i = 0; i <= 48; i++) {
      const ang = Math.PI + (i / 48) * Math.PI;
      canvas.setPixel(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
      canvas.setPixel(cx + Math.cos(ang) * rInner, cy + Math.sin(ang) * rInner);
    }
    for (const b of bands) {
      const bNorm = Math.max(0, Math.min(1, (b.max - minV) / Math.max(1e-9, maxV - minV)));
      const bAng = Math.PI + bNorm * Math.PI;
      canvas.drawLine(
        cx + Math.cos(bAng) * rInner,
        cy + Math.sin(bAng) * rInner,
        cx + Math.cos(bAng) * rOuter,
        cy + Math.sin(bAng) * rOuter
      );
    }
    const needleA = Math.PI + norm * Math.PI;
    canvas.drawLine(cx, cy, cx + Math.cos(needleA) * (rInner - 1.5), cy + Math.sin(needleA) * (rInner - 1.5));
    canvas.strokeCircle(cx, cy, 1.6);
    const activeBand = bands.find((b) => rawVal <= b.max) ?? bands[bands.length - 1];
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Grade: ${activeBand?.label ?? "A"} (${formatValue(rawVal, "number")} / ${maxV})`
    ].join("\n");
  }

  // ECharts Polar: Polar Line & Polar Heatmap
  if (spec.kind === "polarLine" || spec.kind === "polarHeatmap") {
    const cx = w / 2;
    const cy = h / 2;
    const rMax = Math.min(w, h) * 0.44;
    canvas.strokeCircle(cx, cy, rMax);
    if (spec.kind === "polarLine") {
      const xField = spec.x?.field ?? "angle";
      let maxR = 1e-9;
      for (const s of spec.series) {
        for (let i = 0; i < spec.data.length; i++) {
          const v = Math.abs(readNum(spec.data[i]!, s.key, i) ?? 0);
          if (v > maxR) maxR = v;
        }
      }
      for (const s of spec.series) {
        let prev: { x: number; y: number } | null = null;
        for (let i = 0; i < spec.data.length; i++) {
          const row = spec.data[i]!;
          const rawA = readNum(row, xField as SeriesEncoding<T>["key"], i);
          const ang =
            rawA !== null
              ? (rawA * Math.PI) / 180 - Math.PI / 2
              : (i / Math.max(1, spec.data.length)) * Math.PI * 2 - Math.PI / 2;
          const rv = Math.abs(readNum(row, s.key, i) ?? 0);
          const px = cx + Math.cos(ang) * ((rv / maxR) * rMax);
          const py = cy + Math.sin(ang) * ((rv / maxR) * rMax);
          if (prev) canvas.drawLine(prev.x, prev.y, px, py);
          prev = { x: px, y: py };
        }
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Polar Line: ${spec.data.length} samples`
      ].join("\n");
    }

    // polarHeatmap
    const angleField = spec.x?.field ?? "angle";
    const s0 = spec.series[0];
    const radiusField = s0?.yField ?? "radius";
    const valKey = s0?.key ?? "value";
    const angles: string[] = [];
    const radii: string[] = [];
    let maxVal = 1e-9;
    for (let i = 0; i < spec.data.length; i++) {
      const row = spec.data[i]!;
      const ak = readX(row, angleField, i);
      const rk = readX(row, radiusField, i);
      if (!angles.includes(ak)) angles.push(ak);
      if (!radii.includes(rk)) radii.push(rk);
      const v = Math.abs(readNum(row, valKey, i) ?? 0);
      if (v > maxVal) maxVal = v;
    }
    const nA = Math.max(1, angles.length);
    const nR = Math.max(1, radii.length);
    for (let i = 0; i < spec.data.length; i++) {
      const row = spec.data[i]!;
      const ai = Math.max(0, angles.indexOf(readX(row, angleField, i)));
      const ri = Math.max(0, radii.indexOf(readX(row, radiusField, i)));
      const v = Math.abs(readNum(row, valKey, i) ?? 0) / maxVal;
      if (v <= 0.05) continue;
      const a0 = (ai / nA) * Math.PI * 2 - Math.PI / 2;
      const a1 = ((ai + 1) / nA) * Math.PI * 2 - Math.PI / 2;
      const r0 = (ri / nR) * rMax;
      const r1 = ((ri + 1) / nR) * rMax;
      const stride = v > 0.66 ? 1 : v > 0.33 ? 2 : 3;
      for (let r = r0 + 1; r <= r1; r += stride) {
        for (let st = 0; st <= 4; st += stride) {
          const ang = a0 + ((a1 - a0) * st) / 4;
          canvas.setPixel(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r);
        }
      }
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Polar Heatmap: ${angles.length} sectors × ${radii.length} rings`
    ].join("\n");
  }

  // ECharts 2D / Custom / v6: Lines (Geo & Cartesian Curved Trajectories)
  if (spec.kind === "lines") {
    const rows = spec.data as readonly Record<string, unknown>[];
    const sample = rows[0] ?? {};
    const isGeo =
      spec.linesMode === "geo" ||
      (spec.linesMode !== "cartesian" &&
        ("fromLon" in sample || "toLon" in sample || "lon1" in sample || Boolean(spec.geoFeatures)));
    if (isGeo) {
      const features =
        spec.geoFeatures && spec.geoFeatures.length > 0
          ? spec.geoFeatures
          : WORLD_REGIONS_GEOJSON.features;
      const projection = createGeoProjection(features, w, h, { type: "naturalEarth", padding: 2 });
      for (const f of features) {
        const rings =
          f.geometry.type === "Polygon"
            ? f.geometry.coordinates
            : f.geometry.type === "MultiPolygon"
              ? f.geometry.coordinates.flat()
              : [];
        for (const ring of rings) {
          for (let i = 0; i < ring.length - 1; i++) {
            const p0 = projection.project(ring[i]![0], ring[i]![1]);
            const p1 = projection.project(ring[i + 1]![0], ring[i + 1]![1]);
            if (p0 && p1) canvas.drawLine(p0[0], p0[1], p1[0], p1[1]);
          }
        }
      }
      for (const r of rows) {
        const lon1 = Number(r.fromLon ?? r.lon1 ?? 0);
        const lat1 = Number(r.fromLat ?? r.lat1 ?? 0);
        const lon2 = Number(r.toLon ?? r.lon2 ?? 0);
        const lat2 = Number(r.toLat ?? r.lat2 ?? 0);
        const p0 = projection.project(lon1, lat1);
        const p1 = projection.project(lon2, lat2);
        if (!p0 || !p1) continue;
        const mx = (p0[0] + p1[0]) / 2;
        const my = (p0[1] + p1[1]) / 2 - Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) * 0.22;
        let prevX = p0[0];
        let prevY = p0[1];
        for (let st = 1; st <= 10; st++) {
          const t = st / 10;
          const u = 1 - t;
          const qx = u * u * p0[0] + 2 * u * t * mx + t * t * p1[0];
          const qy = u * u * p0[1] + 2 * u * t * my + t * t * p1[1];
          canvas.drawLine(prevX, prevY, qx, qy);
          prevX = qx;
          prevY = qy;
        }
        canvas.strokeCircle(p1[0], p1[1], 1.6);
      }
    } else {
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const r of rows) {
        const xs = [Number(r.x1 ?? r.fromX ?? 0), Number(r.x2 ?? r.toX ?? 1)];
        const ys = [Number(r.y1 ?? r.fromY ?? 0), Number(r.y2 ?? r.toY ?? 1)];
        for (const vx of xs) {
          if (Number.isFinite(vx)) {
            if (vx < minX) minX = vx;
            if (vx > maxX) maxX = vx;
          }
        }
        for (const vy of ys) {
          if (Number.isFinite(vy)) {
            if (vy < minY) minY = vy;
            if (vy > maxY) maxY = vy;
          }
        }
      }
      if (!Number.isFinite(minX)) {
        minX = 0;
        maxX = 1;
        minY = 0;
        maxY = 1;
      }
      const spanX = maxX - minX || 1;
      const spanY = maxY - minY || 1;
      for (const r of rows) {
        const x0 = 3 + ((Number(r.x1 ?? r.fromX ?? 0) - minX) / spanX) * (w - 6);
        const y0 = h - 3 - ((Number(r.y1 ?? r.fromY ?? 0) - minY) / spanY) * (h - 6);
        const x1 = 3 + ((Number(r.x2 ?? r.toX ?? 1) - minX) / spanX) * (w - 6);
        const y1 = h - 3 - ((Number(r.y2 ?? r.toY ?? 1) - minY) / spanY) * (h - 6);
        const mx = (x0 + x1) / 2;
        const my = Math.max(1, (y0 + y1) / 2 - Math.abs(x1 - x0) * 0.18);
        canvas.drawLine(x0, y0, mx, my);
        canvas.drawLine(mx, my, x1, y1);
        canvas.strokeCircle(x1, y1, 1.5);
      }
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Lines (${isGeo ? "geo" : "cartesian"}): ${rows.length} trajectories`
    ].join("\n");
  }

  // ECharts Custom / v6: Profile Swimlanes & Stage Timeline
  if (spec.kind === "profile" || spec.kind === "stage") {
    const laneField = spec.x?.field ?? (spec.kind === "profile" ? "category" : "stage");
    const s0 = spec.series[0];
    const startKey = (s0?.lowKey ?? "start") as SeriesEncoding<T>["key"];
    const endKey = (s0?.highKey ?? s0?.key ?? "end") as SeriesEncoding<T>["key"];
    const lanes: string[] = [];
    let minT = Infinity;
    let maxT = -Infinity;
    const intervals: { laneIdx: number; start: number; end: number }[] = [];
    for (let i = 0; i < spec.data.length; i++) {
      const row = spec.data[i]!;
      const lane = readX(row, laneField, i);
      if (!lanes.includes(lane)) lanes.push(lane);
      const t0 = readNum(row, startKey, i) ?? i;
      const t1 = readNum(row, endKey, i) ?? t0 + 1;
      const lo = Math.min(t0, t1);
      const hi = Math.max(t0, t1);
      if (lo < minT) minT = lo;
      if (hi > maxT) maxT = hi;
      intervals.push({ laneIdx: lanes.indexOf(lane), start: lo, end: hi });
    }
    if (!Number.isFinite(minT)) {
      minT = 0;
      maxT = 1;
    }
    const spanT = Math.max(1e-9, maxT - minT);
    const nLanes = Math.max(1, lanes.length);
    const laneStep = h / nLanes;
    const barH = Math.max(1.5, laneStep * 0.52);

    const sorted =
      spec.kind === "stage"
        ? [...intervals].sort((a, b) => a.start - b.start)
        : intervals;

    sorted.forEach((iv, idx) => {
      const x0 = 2 + ((iv.start - minT) / spanT) * (w - 4);
      const x1 = Math.max(x0 + 2, 2 + ((iv.end - minT) / spanT) * (w - 4));
      const ym = (iv.laneIdx + 0.5) * laneStep;
      canvas.fillRect(x0, ym - barH / 2, x1, ym + barH / 2);
      if (spec.kind === "stage" && idx > 0) {
        const prev = sorted[idx - 1]!;
        const px1 = 2 + ((prev.end - minT) / spanT) * (w - 4);
        const pym = (prev.laneIdx + 0.5) * laneStep;
        canvas.drawLine(px1, pym, x0, ym);
      }
    });

    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Lanes: ${lanes.slice(0, 5).join(" · ")} (${intervals.length} spans)`
    ].join("\n");
  }

  // ECharts Custom: Error Bar & Profit Variable-Width Baseline Chart
  if (spec.kind === "errorBar" || spec.kind === "profit") {
    const s0 = spec.series[0];
    if (spec.kind === "errorBar" && spec.data.length > 0 && s0) {
      const lowKey = (s0.lowKey ?? "low") as SeriesEncoding<T>["key"];
      const highKey = (s0.highKey ?? "high") as SeriesEncoding<T>["key"];
      const isScatter = spec.errorPrimaryMark === "scatter";
      let loV = isScatter ? Infinity : 0;
      let hiV = -Infinity;
      for (let i = 0; i < spec.data.length; i++) {
        const r = spec.data[i]!;
        const v = readNum(r, s0.key, i);
        const lo = readNum(r, lowKey, i) ?? v;
        const hi = readNum(r, highKey, i) ?? v;
        for (const cand of [v, lo, hi]) {
          if (cand !== null) {
            if (cand < loV) loV = cand;
            if (cand > hiV) hiV = cand;
          }
        }
      }
      if (!Number.isFinite(loV) || !Number.isFinite(hiV) || loV === hiV) {
        loV = 0;
        hiV = 100;
      }
      const span = hiV - loV;
      const mapY = (v: number) => h - 2 - ((v - loV) / span) * (h - 4);
      const step = w / spec.data.length;
      const yZero = mapY(Math.max(loV, Math.min(hiV, 0)));
      for (let i = 0; i < spec.data.length; i++) {
        const r = spec.data[i]!;
        const v = readNum(r, s0.key, i);
        if (v === null) continue;
        const lo = readNum(r, lowKey, i) ?? v;
        const hi = readNum(r, highKey, i) ?? v;
        const cx = (i + 0.5) * step;
        if (isScatter) {
          canvas.strokeCircle(cx, mapY(v), 1.8);
        } else {
          const bw = Math.max(2, step * 0.42);
          canvas.fillRect(cx - bw / 2, mapY(v), cx + bw / 2, yZero, 2);
        }
        const yLo = mapY(lo);
        const yHi = mapY(hi);
        const cap = Math.max(1.5, step * 0.2);
        canvas.drawLine(cx, yHi, cx, yLo);
        canvas.drawLine(cx - cap, yHi, cx + cap, yHi);
        canvas.drawLine(cx - cap, yLo, cx + cap, yLo);
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Error Bar (${isScatter ? "scatter" : "bar"}): ${spec.data.length} items`
      ].join("\n");
    }

    if (spec.kind === "profit" && spec.data.length > 0 && s0) {
      const widthKey = (s0.sizeKey ?? "volume") as SeriesEncoding<T>["key"];
      let minP = 0;
      let maxP = 0;
      let totalW = 0;
      const items = spec.data.map((r, i) => {
        const p = readNum(r, s0.key, i) ?? 0;
        const wt = Math.max(1, readNum(r, widthKey, i) ?? 1);
        if (p < minP) minP = p;
        if (p > maxP) maxP = p;
        totalW += wt;
        return { p, wt };
      });
      const spanP = Math.max(1e-9, maxP - minP || 1);
      const mapY = (v: number) => h - 2 - ((v - minP) / spanP) * (h - 4);
      const yZero = mapY(0);
      canvas.drawLine(0, yZero, w, yZero);
      let curX = 2;
      const availW = Math.max(4, w - 4);
      for (const it of items) {
        const bw = Math.max(1.5, (it.wt / Math.max(1e-9, totalW)) * availW);
        const yVal = mapY(it.p);
        canvas.fillRect(curX, Math.min(yZero, yVal), curX + bw - 0.8, Math.max(yZero, yVal), it.p >= 0 ? 1 : 2);
        curX += bw;
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Profit/Loss Segments: ${items.length} · Range ${formatValue(minP, "compact")}..${formatValue(maxP, "compact")}`
      ].join("\n");
    }
  }

  // ECharts v6 / Extension / Statistical 2D: Contour, Hexbin, ScatterRegression, CalendarPie, Matrix, ScatterMatrix
  if (
    spec.kind === "contour" ||
    spec.kind === "hexbin" ||
    spec.kind === "scatterRegression" ||
    spec.kind === "calendarPie" ||
    spec.kind === "matrix" ||
    spec.kind === "scatterMatrix"
  ) {
    if (spec.kind === "contour") {
      const xField = spec.x?.field ?? "x";
      const s0 = spec.series[0];
      const yField = s0?.yField ?? "y";
      const zField = spec.zField;
      const rawPts: { x: number; y: number; z?: number }[] = [];
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < spec.data.length; i++) {
        const r = spec.data[i]!;
        const vx = readNum(r, xField as SeriesEncoding<T>["key"], i);
        const vy = readNum(r, yField as SeriesEncoding<T>["key"], i);
        if (vx === null || vy === null) continue;
        const vz = zField ? readNum(r, zField as SeriesEncoding<T>["key"], i) : null;
        if (vx < minX) minX = vx;
        if (vx > maxX) maxX = vx;
        if (vy < minY) minY = vy;
        if (vy > maxY) maxY = vy;
        rawPts.push({ x: vx, y: vy, ...(vz !== null ? { z: vz } : {}) });
      }
      if (rawPts.length > 0) {
        const spanX = maxX - minX || 1;
        const spanY = maxY - minY || 1;
        const normPts = rawPts.map((p) => ({
          x: ((p.x - minX) / spanX) * w,
          y: h - ((p.y - minY) / spanY) * h,
          ...(p.z !== undefined ? { z: p.z } : {})
        }));
        const iso = computeContourIsolines({
          points: normPts,
          width: w,
          height: h,
          cols: 24,
          rows: 16,
          levelCount: spec.contourLevels ?? 5
        });
        for (const lv of iso.levels) {
          for (const seg of lv.segments) {
            canvas.drawLine(seg.x1, seg.y1, seg.x2, seg.y2);
          }
        }
        if (spec.contourShowPoints !== false) {
          for (const p of normPts) canvas.setPixel(p.x, p.y);
        }
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Contour Isolines: ${spec.contourLevels ?? 5} levels · ${rawPts.length} samples`
      ].join("\n");
    }

    if (spec.kind === "hexbin") {
      const xField = spec.x?.field ?? "x";
      const yKey = spec.series[0]?.key ?? "y";
      const pts: { x: number; y: number }[] = [];
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < spec.data.length; i++) {
        const vx = readNum(spec.data[i]!, xField as SeriesEncoding<T>["key"], i);
        const vy = readNum(spec.data[i]!, yKey, i);
        if (vx === null || vy === null) continue;
        if (vx < minX) minX = vx;
        if (vx > maxX) maxX = vx;
        if (vy < minY) minY = vy;
        if (vy > maxY) maxY = vy;
        pts.push({ x: vx, y: vy });
      }
      const spanX = maxX - minX || 1;
      const spanY = maxY - minY || 1;
      const hex = computeHexbinLayout(pts, {
        getX: (p) => 4 + ((p.x - minX) / spanX) * (w - 8),
        getY: (p) => h - 4 - ((p.y - minY) / spanY) * (h - 8),
        radius: 5
      });
      for (const cell of hex.cells) {
        canvas.strokeCircle(cell.cx, cell.cy, 3.8);
        if (cell.count / Math.max(1, hex.maxCount) > 0.5) {
          canvas.setPixel(cell.cx, cell.cy);
        }
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Hexbins: ${hex.cells.length} cells (${pts.length} points)`
      ].join("\n");
    }

    if (spec.kind === "scatterRegression") {
      const xField = spec.x?.field ?? "x";
      const yKey = spec.series[0]?.key ?? "y";
      const pts: { x: number; y: number }[] = [];
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < spec.data.length; i++) {
        const vx = readNum(spec.data[i]!, xField as SeriesEncoding<T>["key"], i);
        const vy = readNum(spec.data[i]!, yKey, i);
        if (vx === null || vy === null) continue;
        if (vx < minX) minX = vx;
        if (vx > maxX) maxX = vx;
        if (vy < minY) minY = vy;
        if (vy > maxY) maxY = vy;
        pts.push({ x: vx, y: vy });
      }
      const reg = computeRegressionCurve(pts, {
        model: spec.regressionModel ?? "linear",
        ...(spec.regressionDegree !== undefined ? { degree: spec.regressionDegree } : {}),
        sampleCount: 32
      });
      for (const cp of reg.curvePoints) {
        if (cp.y < minY) minY = cp.y;
        if (cp.y > maxY) maxY = cp.y;
      }
      const spanX = maxX - minX || 1;
      const spanY = maxY - minY || 1;
      const mapX = (v: number) => 3 + ((v - minX) / spanX) * (w - 6);
      const mapY = (v: number) => h - 3 - ((v - minY) / spanY) * (h - 6);
      for (const p of pts) canvas.strokeCircle(mapX(p.x), mapY(p.y), 1.3);
      for (let i = 0; i < reg.curvePoints.length - 1; i++) {
        const a = reg.curvePoints[i]!;
        const b = reg.curvePoints[i + 1]!;
        canvas.drawLine(mapX(a.x), mapY(a.y), mapX(b.x), mapY(b.y));
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    ${reg.equation}  (R² = ${reg.rSquared.toFixed(3)})`
      ].join("\n");
    }

    if (spec.kind === "calendarPie") {
      const nDays = Math.max(1, spec.data.length);
      const gridCols = Math.min(7, nDays);
      const gridRows = Math.max(1, Math.ceil(nDays / gridCols));
      const cellW = w / gridCols;
      const cellH = h / gridRows;
      const rPie = Math.max(1.8, Math.min(cellW, cellH) * 0.36);
      for (let i = 0; i < nDays; i++) {
        const c = i % gridCols;
        const r = Math.floor(i / gridCols);
        const cx = (c + 0.5) * cellW;
        const cy = (r + 0.5) * cellH;
        canvas.strokeCircle(cx, cy, rPie);
        const vals = spec.series.map((s) => Math.max(0, readNum(spec.data[i]!, s.key, i) ?? 0));
        const sum = Math.max(1e-9, vals.reduce((a, b) => a + b, 0));
        let run = 0;
        for (const v of vals) {
          const ang = (run / sum) * Math.PI * 2 - Math.PI / 2;
          canvas.drawLine(cx, cy, cx + Math.cos(ang) * rPie, cy + Math.sin(ang) * rPie);
          run += v;
        }
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Calendar Pie: ${nDays} days × ${spec.series.length} slices`
      ].join("\n");
    }

    if (spec.kind === "matrix") {
      const colField = spec.x?.field ?? "col";
      const s0 = spec.series[0];
      const rowField = s0?.yField ?? "row";
      const valKey = s0?.key ?? "value";
      const colNames: string[] = [];
      const rowNames: string[] = [];
      let maxAbs = 1e-9;
      for (let i = 0; i < spec.data.length; i++) {
        const r = spec.data[i]!;
        const cn = readX(r, colField, i);
        const rn = readX(r, rowField, i);
        if (!colNames.includes(cn)) colNames.push(cn);
        if (!rowNames.includes(rn)) rowNames.push(rn);
        const v = Math.abs(readNum(r, valKey, i) ?? 0);
        if (v > maxAbs) maxAbs = v;
      }
      const nC = Math.max(1, colNames.length);
      const nR = Math.max(1, rowNames.length);
      const cellW = w / nC;
      const cellH = h / nR;
      for (let i = 0; i < spec.data.length; i++) {
        const r = spec.data[i]!;
        const ci = Math.max(0, colNames.indexOf(readX(r, colField, i)));
        const ri = Math.max(0, rowNames.indexOf(readX(r, rowField, i)));
        const norm = Math.abs(readNum(r, valKey, i) ?? 0) / maxAbs;
        const x0 = ci * cellW;
        const y0 = ri * cellH;
        canvas.strokeRect(x0, y0, x0 + cellW, y0 + cellH);
        const rad = Math.max(1, norm * Math.min(cellW, cellH) * 0.36);
        canvas.strokeCircle(x0 + cellW / 2, y0 + cellH / 2, rad);
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Matrix: ${rowNames.length} × ${colNames.length} (${spec.matrixCellMark ?? "heatmap"})`
      ].join("\n");
    }

    // scatterMatrix
    const dims =
      spec.matrixDimensions && spec.matrixDimensions.length > 0
        ? spec.matrixDimensions
        : spec.series.map((s) => (typeof s.key === "string" ? s.key : (s.id ?? "x")));
    const k = Math.max(1, dims.length);
    const cellW = w / k;
    const cellH = h / k;
    for (let r = 0; r < k; r++) {
      for (let c = 0; c < k; c++) {
        const x0 = c * cellW;
        const y0 = r * cellH;
        canvas.strokeRect(x0, y0, x0 + cellW - 1, y0 + cellH - 1);
        const kx = dims[c]!;
        const ky = dims[r]!;
        let minX = Infinity;
        let maxX = -Infinity;
        let minY = Infinity;
        let maxY = -Infinity;
        for (let i = 0; i < spec.data.length; i++) {
          const vx = readNum(spec.data[i]!, kx as SeriesEncoding<T>["key"], i);
          const vy = readNum(spec.data[i]!, ky as SeriesEncoding<T>["key"], i);
          if (vx !== null) {
            if (vx < minX) minX = vx;
            if (vx > maxX) maxX = vx;
          }
          if (vy !== null) {
            if (vy < minY) minY = vy;
            if (vy > maxY) maxY = vy;
          }
        }
        const sx = maxX - minX || 1;
        const sy = maxY - minY || 1;
        for (let i = 0; i < spec.data.length; i++) {
          const vx = readNum(spec.data[i]!, kx as SeriesEncoding<T>["key"], i);
          const vy = readNum(spec.data[i]!, ky as SeriesEncoding<T>["key"], i);
          if (vx === null || vy === null) continue;
          const px = x0 + 1.5 + ((vx - minX) / sx) * Math.max(1, cellW - 4);
          const py = y0 + cellH - 2.5 - ((vy - minY) / sy) * Math.max(1, cellH - 4);
          canvas.setPixel(px, py);
        }
      }
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    SPLOM Dimensions: ${dims.join(" × ")}`
    ].join("\n");
  }

  // ECharts-GL 3D Spatial: Scatter3D, Line3D, Surface3D, Bar3DGrid, Globe3D, FlowGL, Map3D, Polygons3D
  if (
    spec.kind === "scatter3d" ||
    spec.kind === "line3d" ||
    spec.kind === "surface3d" ||
    spec.kind === "bar3dGrid" ||
    spec.kind === "globe3d" ||
    spec.kind === "flowGL" ||
    spec.kind === "map3d" ||
    spec.kind === "polygons3d"
  ) {
    if (spec.kind === "globe3d") {
      const cx = w / 2;
      const cy = h / 2;
      const rad = Math.min(w, h) * 0.45;
      const centerLonDeg = spec.centerLonDeg ?? 15;
      const centerLatDeg = spec.centerLatDeg ?? 20;
      canvas.strokeCircle(cx, cy, rad);
      const features =
        spec.geoFeatures && spec.geoFeatures.length > 0
          ? spec.geoFeatures
          : WORLD_REGIONS_GEOJSON.features;
      for (const f of features) {
        const rings =
          f.geometry.type === "Polygon"
            ? f.geometry.coordinates
            : f.geometry.type === "MultiPolygon"
              ? f.geometry.coordinates.flat()
              : [];
        for (const ring of rings) {
          for (let i = 0; i < ring.length - 1; i++) {
            const p0 = projectGlobePoint(ring[i]![0], ring[i]![1], { cx, cy, radius: rad, centerLonDeg, centerLatDeg });
            const p1 = projectGlobePoint(ring[i + 1]![0], ring[i + 1]![1], { cx, cy, radius: rad, centerLonDeg, centerLatDeg });
            if (p0.visible && p1.visible) canvas.drawLine(p0.sx, p0.sy, p1.sx, p1.sy);
          }
        }
      }
      for (const fl of spec.globeFlights ?? []) {
        const arcPts = globeGreatCircleArc(fl.from, fl.to, {
          cx,
          cy,
          radius: rad,
          centerLonDeg,
          centerLatDeg,
          steps: 18
        });
        for (let i = 0; i < arcPts.length - 1; i++) {
          const a = arcPts[i]!;
          const b = arcPts[i + 1]!;
          if (a.visible && b.visible) canvas.drawLine(a.sx, a.sy, b.sx, b.sy);
        }
      }
      for (const row of spec.data as readonly Record<string, unknown>[]) {
        if (typeof row.lon === "number" && typeof row.lat === "number") {
          const p = projectGlobePoint(row.lon, row.lat, { cx, cy, radius: rad, centerLonDeg, centerLatDeg });
          if (p.visible) canvas.strokeCircle(p.sx, p.sy, 1.6);
        }
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    3D Globe: ${spec.data.length} hubs · ${(spec.globeFlights ?? []).length} flights`
      ].join("\n");
    }

    if (spec.kind === "flowGL") {
      const rows = spec.data as readonly Record<string, unknown>[];
      const xField = spec.x?.field ?? "x";
      const s0 = spec.series[0];
      const yField = s0?.yField ?? "y";
      const vxKey = typeof s0?.key === "string" ? s0.key : "vx";
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      const samples: { nx: number; ny: number; vx: number; vy: number }[] = [];
      for (const r of rows) {
        const x = Number(r[xField] ?? 0);
        const y = Number(r[yField] ?? 0);
        if (Number.isFinite(x) && Number.isFinite(y)) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
      const sx = maxX - minX || 1;
      const sy = maxY - minY || 1;
      for (const r of rows) {
        const x = Number(r[xField] ?? 0);
        const y = Number(r[yField] ?? 0);
        const vx = Number(r[vxKey] ?? r.vx ?? r.u ?? 0);
        const vy = Number(r.vy ?? r.v ?? 0);
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(vx) && Number.isFinite(vy)) {
          samples.push({ nx: (x - minX) / sx, ny: (y - minY) / sy, vx, vy });
        }
      }
      const flow = computeStreamlineTrails({
        width: w,
        height: h,
        cols: 8,
        rows: 5,
        steps: 10,
        sampleVelocity: (nx, ny) => {
          if (samples.length === 0) {
            return [Math.sin(ny * Math.PI * 2), Math.cos(nx * Math.PI * 2)];
          }
          let wx = 0;
          let wy = 0;
          let wSum = 0;
          for (const sp of samples) {
            const d2 = (sp.nx - nx) ** 2 + (sp.ny - ny) ** 2 + 0.005;
            const wt = 1 / d2;
            wx += sp.vx * wt;
            wy += sp.vy * wt;
            wSum += wt;
          }
          return wSum > 0 ? [wx / wSum, -wy / wSum] : [1, 0];
        }
      });
      for (const tr of flow.trails) {
        for (let i = 0; i < tr.points.length - 1; i++) {
          const a = tr.points[i]!;
          const b = tr.points[i + 1]!;
          canvas.drawLine(a.x, a.y, b.x, b.y);
        }
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Flow Field: ${flow.trails.length} streamlines`
      ].join("\n");
    }

    const projector = create3DProjector({
      centerX: w / 2,
      centerY: h * 0.54,
      scale: Math.min(w * 0.52, h * 0.86),
      yawDeg: spec.yawDeg ?? -38,
      pitchDeg: spec.pitchDeg ?? 26
    });
    for (const [a, b] of projector.backEdges) {
      canvas.drawLine(a.sx, a.sy, b.sx, b.sy);
    }

    if (spec.kind === "map3d") {
      const features =
        spec.geoFeatures && spec.geoFeatures.length > 0
          ? spec.geoFeatures
          : WORLD_REGIONS_GEOJSON.features;
      const regField = spec.x?.field ?? "code";
      const valKey = spec.series[0]?.key ?? "value";
      const valMap = new Map<string, number>();
      let maxV = 1e-9;
      for (let i = 0; i < spec.data.length; i++) {
        const k = readX(spec.data[i]!, regField, i).toUpperCase();
        const v = Math.max(0, readNum(spec.data[i]!, valKey, i) ?? 0);
        valMap.set(k, v);
        if (v > maxV) maxV = v;
      }
      for (const f of features) {
        const code = String(f.properties?.code ?? f.id ?? "").toUpperCase();
        const name = String(f.properties?.name ?? "").toUpperCase();
        const val = valMap.get(code) ?? valMap.get(name) ?? 0;
        const topZ = 0.08 + (val / maxV) * 0.65;
        const rings =
          f.geometry.type === "Polygon"
            ? f.geometry.coordinates
            : f.geometry.type === "MultiPolygon"
              ? f.geometry.coordinates.flat()
              : [];
        for (const ring of rings) {
          for (let i = 0; i < ring.length - 1; i++) {
            const nx0 = (ring[i]![0] + 180) / 360;
            const ny0 = 1 - (ring[i]![1] + 90) / 180;
            const nx1 = (ring[i + 1]![0] + 180) / 360;
            const ny1 = 1 - (ring[i + 1]![1] + 90) / 180;
            const t0 = projector.project(nx0, ny0, topZ);
            const t1 = projector.project(nx1, ny1, topZ);
            canvas.drawLine(t0.sx, t0.sy, t1.sx, t1.sy);
            if (i % 3 === 0) {
              const b0 = projector.project(nx0, ny0, 0);
              canvas.drawLine(b0.sx, b0.sy, t0.sx, t0.sy);
            }
          }
        }
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    3D Extruded Map: ${features.length} regions`
      ].join("\n");
    }

    if (spec.kind === "polygons3d") {
      const polys =
        spec.polygons3d && spec.polygons3d.length > 0
          ? spec.polygons3d
          : (spec.data as readonly Record<string, unknown>[]).map((r, idx) => {
              const cx = Number(r.x ?? (idx % 4) * 25 + 15);
              const cy = Number(r.y ?? Math.floor(idx / 4) * 25 + 15);
              const s = Number(r.size ?? 8);
              const hVal = Number(r[spec.zField ?? "height"] ?? r.height ?? r.value ?? 20);
              return {
                vertices: [
                  [cx - s, cy - s],
                  [cx + s, cy - s],
                  [cx + s, cy + s],
                  [cx - s, cy + s]
                ] as const,
                height: hVal
              };
            });
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      let maxH = 1e-9;
      for (const pl of polys) {
        if (pl.height > maxH) maxH = pl.height;
        for (const v of pl.vertices) {
          if (v[0] < minX) minX = v[0];
          if (v[0] > maxX) maxX = v[0];
          if (v[1] < minY) minY = v[1];
          if (v[1] > maxY) maxY = v[1];
        }
      }
      const sx = maxX - minX || 1;
      const sy = maxY - minY || 1;
      for (const pl of polys) {
        const topZ = Math.max(0.05, (pl.height / maxH) * 0.85);
        const nVerts = pl.vertices.length;
        for (let i = 0; i < nVerts; i++) {
          const v0 = pl.vertices[i]!;
          const v1 = pl.vertices[(i + 1) % nVerts]!;
          const nx0 = (v0[0] - minX) / sx;
          const ny0 = (v0[1] - minY) / sy;
          const nx1 = (v1[0] - minX) / sx;
          const ny1 = (v1[1] - minY) / sy;
          const b0 = projector.project(nx0, ny0, 0);
          const t0 = projector.project(nx0, ny0, topZ);
          const t1 = projector.project(nx1, ny1, topZ);
          canvas.drawLine(b0.sx, b0.sy, t0.sx, t0.sy);
          canvas.drawLine(t0.sx, t0.sy, t1.sx, t1.sy);
        }
      }
      for (const [a, b] of projector.frontEdges) canvas.drawLine(a.sx, a.sy, b.sx, b.sy);
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    3D Extruded Polygons: ${polys.length} prisms`
      ].join("\n");
    }

    // scatter3d / line3d / surface3d / bar3dGrid
    const xField = spec.x?.field ?? "x";
    const s0 = spec.series[0];
    const yField = s0?.yField ?? "y";
    const zKey = (spec.zField ?? s0?.key ?? "z") as SeriesEncoding<T>["key"];
    const xCats: string[] = [];
    const yCats: string[] = [];
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = spec.kind === "bar3dGrid" ? 0 : Infinity;
    let maxZ = -Infinity;
    let numX = true;
    let numY = true;
    for (let i = 0; i < spec.data.length; i++) {
      const r = spec.data[i]!;
      const vx = readNum(r, xField as SeriesEncoding<T>["key"], i);
      const vy = readNum(r, yField as SeriesEncoding<T>["key"], i);
      const vz = readNum(r, zKey, i) ?? 0;
      if (vx !== null) {
        if (vx < minX) minX = vx;
        if (vx > maxX) maxX = vx;
      } else {
        numX = false;
        const sx = readX(r, xField, i);
        if (!xCats.includes(sx)) xCats.push(sx);
      }
      if (vy !== null) {
        if (vy < minY) minY = vy;
        if (vy > maxY) maxY = vy;
      } else {
        numY = false;
        const sy = readX(r, yField, i);
        if (!yCats.includes(sy)) yCats.push(sy);
      }
      if (vz < minZ) minZ = vz;
      if (vz > maxZ) maxZ = vz;
    }
    if (!Number.isFinite(minZ)) {
      minZ = 0;
      maxZ = 1;
    }
    const spanZ = maxZ - minZ || 1;
    const pts3d = spec.data.map((r, i) => {
      const vx = readNum(r, xField as SeriesEncoding<T>["key"], i);
      const vy = readNum(r, yField as SeriesEncoding<T>["key"], i);
      const vz = readNum(r, zKey, i) ?? 0;
      const nx =
        numX && vx !== null
          ? (vx - minX) / (maxX - minX || 1)
          : (Math.max(0, xCats.indexOf(readX(r, xField, i))) + 0.5) / Math.max(1, xCats.length);
      const ny =
        numY && vy !== null
          ? (vy - minY) / (maxY - minY || 1)
          : (Math.max(0, yCats.indexOf(readX(r, yField, i))) + 0.5) / Math.max(1, yCats.length);
      const nz = (vz - minZ) / spanZ;
      return { nx, ny, nz, p: projector.project(nx, ny, nz) };
    });

    if (spec.kind === "scatter3d") {
      for (const pt of pts3d) canvas.strokeCircle(pt.p.sx, pt.p.sy, 1.5);
    } else if (spec.kind === "line3d") {
      for (let i = 0; i < pts3d.length - 1; i++) {
        canvas.drawLine(pts3d[i]!.p.sx, pts3d[i]!.p.sy, pts3d[i + 1]!.p.sx, pts3d[i + 1]!.p.sy);
      }
    } else if (spec.kind === "bar3dGrid") {
      for (const pt of pts3d) {
        const b = projector.project(pt.nx, pt.ny, 0);
        canvas.drawLine(b.sx, b.sy, pt.p.sx, pt.p.sy);
        canvas.strokeCircle(pt.p.sx, pt.p.sy, 1);
      }
    } else {
      // surface3d mesh lines
      const gridSide = Math.max(2, Math.round(Math.sqrt(pts3d.length)));
      for (let i = 0; i < pts3d.length; i++) {
        const cur = pts3d[i]!;
        if ((i + 1) % gridSide !== 0 && i + 1 < pts3d.length) {
          const right = pts3d[i + 1]!;
          canvas.drawLine(cur.p.sx, cur.p.sy, right.p.sx, right.p.sy);
        }
        if (i + gridSide < pts3d.length) {
          const down = pts3d[i + gridSide]!;
          canvas.drawLine(cur.p.sx, cur.p.sy, down.p.sx, down.p.sy);
        }
      }
    }

    for (const [a, b] of projector.frontEdges) canvas.drawLine(a.sx, a.sy, b.sx, b.sy);
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    3D ${spec.kind}: ${pts3d.length} samples (Z ${formatValue(minZ, "compact")}..${formatValue(maxZ, "compact")})`
    ].join("\n");
  }

  // ECharts 2D Specialized Cartesian: Bump, BarRace, PictorialBar, EffectScatter, SingleAxisScatter, ThemeRiver, CyclePlot
  if (
    (spec.kind === "bump" ||
      spec.kind === "barRace" ||
      spec.kind === "pictorialBar" ||
      spec.kind === "effectScatter" ||
      spec.kind === "singleAxisScatter" ||
      spec.kind === "themeRiver" ||
      spec.kind === "cyclePlot") &&
    spec.data.length > 0
  ) {
    if (spec.kind === "bump") {
      let minRank = Infinity;
      let maxRank = -Infinity;
      for (const s of spec.series) {
        for (let i = 0; i < spec.data.length; i++) {
          const v = readNum(spec.data[i]!, s.key, i);
          if (v !== null) {
            if (v < minRank) minRank = v;
            if (v > maxRank) maxRank = v;
          }
        }
      }
      if (!Number.isFinite(minRank)) {
        minRank = 1;
        maxRank = 4;
      }
      const spanR = maxRank - minRank || 1;
      for (const s of spec.series) {
        let prev: { x: number; y: number } | null = null;
        for (let i = 0; i < spec.data.length; i++) {
          const v = readNum(spec.data[i]!, s.key, i);
          if (v === null) continue;
          const px = 3 + (i / Math.max(1, spec.data.length - 1)) * (w - 6);
          // Rank 1 at top
          const py = 3 + ((v - minRank) / spanR) * (h - 6);
          if (prev) canvas.drawLine(prev.x, prev.y, px, py);
          canvas.strokeCircle(px, py, 1.3);
          prev = { x: px, y: py };
        }
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Ranks #${minRank}..#${maxRank} · Series: ${spec.series.map((s) => s.label ?? s.id ?? "s").join(", ")}`
      ].join("\n");
    }

    if (spec.kind === "barRace") {
      const s0 = spec.series[0];
      const valKey = s0?.key ?? "value";
      const catField = spec.x?.field ?? "name";
      const frameField = spec.frameField;
      let activeRows = spec.data;
      let frameName = "";
      if (frameField) {
        const frames = [...new Set(spec.data.map((r, i) => readX(r, frameField, i)))];
        frameName = spec.activeFrame !== undefined ? String(spec.activeFrame) : (frames[frames.length - 1] ?? "");
        const filtered = spec.data.filter((r, i) => readX(r, frameField, i) === frameName);
        if (filtered.length > 0) activeRows = filtered;
      }
      const ranked = activeRows
        .map((r, i) => ({ label: readX(r, catField, i), val: Math.max(0, readNum(r, valKey, i) ?? 0) }))
        .sort((a, b) => b.val - a.val)
        .slice(0, 10);
      const maxV = Math.max(1e-9, ...ranked.map((r) => r.val));
      const rowStep = h / Math.max(1, ranked.length);
      const barH = Math.max(1.5, rowStep * 0.62);
      ranked.forEach((it, idx) => {
        const ym = (idx + 0.5) * rowStep;
        const bw = Math.max(2, (it.val / maxV) * (w - 4));
        canvas.fillRect(1, ym - barH / 2, 1 + bw, ym + barH / 2);
      });
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Leader: ${ranked[0]?.label ?? "-"} (${formatValue(ranked[0]?.val ?? 0, "compact")})${frameName ? ` · Frame: ${frameName}` : ""}`
      ].join("\n");
    }

    if (spec.kind === "pictorialBar") {
      const s0 = spec.series[0];
      const valKey = s0?.key ?? "value";
      const vals = spec.data.map((r, i) => Math.max(0, readNum(r, valKey, i) ?? 0));
      const maxV = Math.max(1e-9, ...vals);
      const step = w / vals.length;
      const variant = spec.pictorialVariant ?? "hill";
      vals.forEach((v, idx) => {
        const cx = (idx + 0.5) * step;
        const topY = h - 1 - (v / maxV) * (h - 3);
        const halfW = Math.max(2, step * 0.48);
        if (variant === "hill") {
          canvas.drawLine(cx - halfW, h - 1, cx, topY);
          canvas.drawLine(cx, topY, cx + halfW, h - 1);
        } else {
          for (let py = h - 1; py >= topY; py -= 3) {
            canvas.fillRect(cx - halfW * 0.55, py - 1, cx + halfW * 0.55, py);
          }
        }
      });
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Pictorial (${variant}): ${vals.length} categories`
      ].join("\n");
    }

    if (spec.kind === "effectScatter") {
      const xField = spec.x?.field ?? "x";
      const s0 = spec.series[0];
      const yKey = s0?.key ?? "y";
      const pts: { x: number; y: number }[] = [];
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (let i = 0; i < spec.data.length; i++) {
        const vx = readNum(spec.data[i]!, xField as SeriesEncoding<T>["key"], i) ?? i;
        const vy = readNum(spec.data[i]!, yKey, i);
        if (vy === null) continue;
        if (vx < minX) minX = vx;
        if (vx > maxX) maxX = vx;
        if (vy < minY) minY = vy;
        if (vy > maxY) maxY = vy;
        pts.push({ x: vx, y: vy });
      }
      const sx = maxX - minX || 1;
      const sy = maxY - minY || 1;
      for (const p of pts) {
        const px = 4 + ((p.x - minX) / sx) * (w - 8);
        const py = h - 4 - ((p.y - minY) / sy) * (h - 8);
        canvas.strokeCircle(px, py, 1.5);
        canvas.strokeCircle(px, py, 3.8);
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Effect Scatter: ${pts.length} pulsing beacons`
      ].join("\n");
    }

    if (spec.kind === "singleAxisScatter") {
      const s0 = spec.series[0];
      const valKey = s0?.key ?? "value";
      const catKey = s0?.categoryKey;
      const lanes: string[] = [];
      if (catKey) {
        for (let i = 0; i < spec.data.length; i++) {
          const c = readX(spec.data[i]!, catKey, i);
          if (!lanes.includes(c)) lanes.push(c);
        }
      }
      if (lanes.length === 0) lanes.push("Axis");
      const vals = spec.data.map((r, i) => Math.max(0, readNum(r, valKey, i) ?? 0));
      const maxV = Math.max(1e-9, ...vals);
      const laneStep = h / lanes.length;
      lanes.forEach((_, li) => {
        const ly = (li + 0.5) * laneStep;
        canvas.drawLine(2, ly, w - 2, ly);
      });
      spec.data.forEach((r, i) => {
        const li = catKey ? Math.max(0, lanes.indexOf(readX(r, catKey, i))) : 0;
        const ly = (li + 0.5) * laneStep;
        const px = 4 + (i / Math.max(1, spec.data.length - 1)) * (w - 8);
        const rad = 1 + Math.sqrt(vals[i]! / maxV) * 4;
        canvas.strokeCircle(px, ly, rad);
      });
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    Single Axis Scatter: ${spec.data.length} samples`
      ].join("\n");
    }

    if (spec.kind === "themeRiver") {
      const rows = spec.data as readonly Record<string, unknown>[];
      const xField = spec.x?.field ?? "date";
      const sample = rows[0] ?? {};
      let wideRows = rows;
      let keys = spec.series.map((s, idx) => (typeof s.key === "string" ? s.key : (s.id ?? `s${idx}`)));
      if ("theme" in sample && "value" in sample && keys.length <= 1) {
        const themes: string[] = [];
        const byX = new Map<string, Record<string, unknown>>();
        for (const r of rows) {
          const xk = String(r[xField] ?? "");
          const tk = String(r.theme ?? "Theme");
          if (!themes.includes(tk)) themes.push(tk);
          const entry = byX.get(xk) ?? { [xField]: xk };
          entry[tk] = Number(r.value ?? 0);
          byX.set(xk, entry);
        }
        wideRows = [...byX.values()];
        keys = themes;
      }
      const layers = computeStreamgraphStacks(wideRows, keys);
      let minS = Infinity;
      let maxS = -Infinity;
      for (const l of layers) {
        for (const p of l.points) {
          if (p.y0 < minS) minS = p.y0;
          if (p.y1 > maxS) maxS = p.y1;
        }
      }
      const spanS = maxS - minS || 1;
      const nPts = wideRows.length;
      for (const l of layers) {
        for (let i = 0; i < nPts - 1; i++) {
          const p0 = l.points[i]!;
          const p1 = l.points[i + 1]!;
          const x0 = (i / Math.max(1, nPts - 1)) * w;
          const x1 = ((i + 1) / Math.max(1, nPts - 1)) * w;
          canvas.drawLine(x0, h - ((p0.y1 - minS) / spanS) * h, x1, h - ((p1.y1 - minS) / spanS) * h);
          canvas.drawLine(x0, h - ((p0.y0 - minS) / spanS) * h, x1, h - ((p1.y0 - minS) / spanS) * h);
        }
      }
      const plotLines = canvas.toLines().map((l) => `    │${l}│`);
      return [
        header,
        `    ┌${"─".repeat(cols)}┐`,
        ...plotLines,
        `    └${"─".repeat(cols)}┘`,
        `    ThemeRiver: ${keys.join(", ")}`
      ].join("\n");
    }

    // cyclePlot
    const cycleField = spec.x?.field ?? "month";
    const s0 = spec.series[0];
    const valKey = s0?.key ?? "value";
    const cycles: string[] = [];
    const byCycle = new Map<string, number[]>();
    let minV = Infinity;
    let maxV = -Infinity;
    for (let i = 0; i < spec.data.length; i++) {
      const ck = readX(spec.data[i]!, cycleField, i);
      const v = readNum(spec.data[i]!, valKey, i);
      if (v === null) continue;
      if (!cycles.includes(ck)) cycles.push(ck);
      const arr = byCycle.get(ck) ?? [];
      arr.push(v);
      byCycle.set(ck, arr);
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
    }
    const spanV = maxV - minV || 1;
    const paneW = w / Math.max(1, cycles.length);
    cycles.forEach((ck, ci) => {
      const vals = byCycle.get(ck) ?? [];
      if (vals.length === 0) return;
      const x0 = ci * paneW + 1;
      const x1 = (ci + 1) * paneW - 1;
      const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
      const yMean = h - 2 - ((mean - minV) / spanV) * (h - 4);
      canvas.drawLine(x0, yMean, x1, yMean);
      for (let j = 0; j < vals.length - 1; j++) {
        const px0 = x0 + (j / Math.max(1, vals.length - 1)) * Math.max(1, x1 - x0);
        const px1 = x0 + ((j + 1) / Math.max(1, vals.length - 1)) * Math.max(1, x1 - x0);
        const py0 = h - 2 - ((vals[j]! - minV) / spanV) * (h - 4);
        const py1 = h - 2 - ((vals[j + 1]! - minV) / spanV) * (h - 4);
        canvas.drawLine(px0, py0, px1, py1);
      }
    });
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Cycle Plot: ${cycles.length} cycles (${cycles.slice(0, 6).join(" · ")})`
    ].join("\n");
  }

  // Wave 58: Sugiyama Layered DAG / Execution Graph
  if (spec.kind === "dag") {
    const nodes = spec.graph?.nodes ?? [];
    const links = spec.graph?.links ?? [];
    const orientation = spec.dagOrientation ?? "horizontal";
    const layout = sugiyamaDagLayout(nodes, links, w, h, {
      orientation,
      nodeWidth: Math.max(4, Math.min(12, Math.floor(w / Math.max(3, nodes.length)))),
      nodeHeight: Math.max(3, Math.min(6, Math.floor(h / 5)))
    });
    for (const edge of layout.edges) {
      const mx = (edge.x1 + edge.x2) / 2;
      const my = (edge.y1 + edge.y2) / 2;
      if (orientation === "horizontal") {
        canvas.drawLine(edge.x1, edge.y1, mx, edge.y1);
        canvas.drawLine(mx, edge.y1, mx, edge.y2);
        canvas.drawLine(mx, edge.y2, edge.x2, edge.y2);
      } else {
        canvas.drawLine(edge.x1, edge.y1, edge.x1, my);
        canvas.drawLine(edge.x1, my, edge.x2, my);
        canvas.drawLine(edge.x2, my, edge.x2, edge.y2);
      }
    }
    for (const nd of layout.nodes) {
      const hw = Math.max(1.5, nd.width / 2);
      const hh = Math.max(1.5, nd.height / 2);
      canvas.strokeRect(nd.x - hw, nd.y - hh, nd.x + hw, nd.y + hh);
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    DAG: ${layout.topology.nodeCount} nodes · ${layout.topology.edgeCount} edges · ${layout.layerCount} stages · ${layout.topology.isDag ? "Acyclic" : "Cycle-broken"}`
    ].join("\n");
  }

  // Wave 65: ML Classifier Evaluation — ROC & Precision-Recall Curves
  if (spec.kind === "rocPr") {
    const s0 = spec.series[0];
    const labelKey = s0?.categoryKey ?? spec.x?.field ?? "label";
    const scoreKey = s0?.key ?? "score";
    const samples: BinaryClassificationSample[] = [];
    for (let i = 0; i < spec.data.length; i++) {
      const row = spec.data[i] as Record<string, unknown>;
      const score = readNum(spec.data[i]!, scoreKey, i);
      if (score === null) continue;
      const rawLbl = row[labelKey];
      const lbl = rawLbl === true || rawLbl === 1 || rawLbl === "1" || Number(rawLbl) > 0 ? 1 : 0;
      samples.push({ label: lbl, score });
    }
    const metrics = computeRocPrMetrics(samples);
    const mode = spec.rocMode ?? "both";

    const drawPane = (
      x0: number,
      x1: number,
      pts: readonly { readonly x: number; readonly y: number }[],
      diag: boolean
    ) => {
      const pw = Math.max(2, x1 - x0);
      const ph = Math.max(2, h - 4);
      if (diag) {
        canvas.drawLine(x0, h - 2, x1, 2);
      } else {
        const baseRate =
          samples.length > 0 ? metrics.positiveCount / Math.max(1, samples.length) : 0.5;
        const baseY = h - 2 - baseRate * ph;
        canvas.drawLine(x0, baseY, x1, baseY);
      }
      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i]!;
        const b = pts[i + 1]!;
        canvas.drawLine(
          x0 + a.x * pw,
          h - 2 - a.y * ph,
          x0 + b.x * pw,
          h - 2 - b.y * ph
        );
      }
    };

    if (mode === "both") {
      const mid = Math.floor(w / 2);
      drawPane(
        2,
        mid - 2,
        metrics.rocCurve.map((p) => ({ x: p.fpr, y: p.tpr })),
        true
      );
      canvas.drawLine(mid, 1, mid, h - 1);
      drawPane(
        mid + 2,
        w - 2,
        metrics.prCurve.map((p) => ({ x: p.recall, y: p.precision })),
        false
      );
    } else if (mode === "roc") {
      drawPane(
        2,
        w - 2,
        metrics.rocCurve.map((p) => ({ x: p.fpr, y: p.tpr })),
        true
      );
    } else {
      drawPane(
        2,
        w - 2,
        metrics.prCurve.map((p) => ({ x: p.recall, y: p.precision })),
        false
      );
    }

    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    ROC AUC: ${metrics.rocAuc.toFixed(3)} · PR AUC: ${metrics.prAuc.toFixed(3)} · Best F1: ${metrics.bestF1.toFixed(3)} @ t=${metrics.bestThreshold.toFixed(2)}`
    ].join("\n");
  }

  // Wave 65: ML Probability Calibration / Reliability Diagram
  if (spec.kind === "calibration") {
    const s0 = spec.series[0];
    const labelKey = s0?.categoryKey ?? spec.x?.field ?? "label";
    const scoreKey = s0?.key ?? "score";
    const samples: BinaryClassificationSample[] = [];
    for (let i = 0; i < spec.data.length; i++) {
      const row = spec.data[i] as Record<string, unknown>;
      const score = readNum(spec.data[i]!, scoreKey, i);
      if (score === null) continue;
      const rawLbl = row[labelKey];
      const lbl = rawLbl === true || rawLbl === 1 || rawLbl === "1" || Number(rawLbl) > 0 ? 1 : 0;
      samples.push({ label: lbl, score });
    }
    const cal = computeCalibrationBins(samples, spec.calibrationBins ?? 10);
    const pw = Math.max(2, w - 4);
    const ph = Math.max(2, h - 4);
    // Ideal diagonal y = x
    canvas.drawLine(2, h - 2, w - 2, 2);
    const pts = cal.nonEmptyBins.map((b) => ({
      px: 2 + b.meanPredicted * pw,
      py: h - 2 - b.empiricalRate * ph
    }));
    for (let i = 0; i < pts.length - 1; i++) {
      canvas.drawLine(pts[i]!.px, pts[i]!.py, pts[i + 1]!.px, pts[i + 1]!.py);
    }
    for (const p of pts) {
      canvas.fillRect(p.px - 1, p.py - 1, p.px + 1, p.py + 1);
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Calibration: ECE=${cal.ece.toFixed(3)} · Brier=${cal.brierScore.toFixed(3)} · Bins=${cal.bins.length} (N=${cal.sampleCount})`
    ].join("\n");
  }

  // Wave 65: Multi-Class Confusion Matrix
  if (spec.kind === "confusionMatrix") {
    const s0 = spec.series[0];
    const actualKey = spec.x?.field ?? "actual";
    const predictedKey = s0?.yField ?? s0?.categoryKey ?? "predicted";
    const countKey = s0?.key ?? "count";
    const cellInputs: ConfusionCellInput[] = [];
    for (let i = 0; i < spec.data.length; i++) {
      const row = spec.data[i] as Record<string, unknown>;
      const cnt = readNum(spec.data[i]!, countKey, i);
      if (cnt === null) continue;
      cellInputs.push({
        actual: String(row[actualKey] ?? ""),
        predicted: String(row[predictedKey] ?? ""),
        count: cnt
      });
    }
    const summary = computeConfusionMatrixSummary(cellInputs, spec.classLabels);
    const k = Math.max(1, summary.labels.length);
    const cellW = (w - 4) / k;
    const cellH = (h - 4) / k;
    const maxCount = Math.max(1, ...summary.cells.map((c) => c.count));
    const norm = spec.confusionNormalize ?? "row";
    for (const cell of summary.cells) {
      const rIdx = summary.labels.indexOf(cell.actual);
      const cIdx = summary.labels.indexOf(cell.predicted);
      if (rIdx < 0 || cIdx < 0) continue;
      const x0 = 2 + cIdx * cellW;
      const y0 = 2 + rIdx * cellH;
      const x1 = x0 + cellW - 1;
      const y1 = y0 + cellH - 1;
      canvas.strokeRect(x0, y0, x1, y1);
      const intensity =
        norm === "row"
          ? cell.rowShare
          : norm === "total"
            ? cell.totalShare
            : cell.count / maxCount;
      if (intensity >= 0.65) {
        canvas.fillRect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, 1);
      } else if (intensity >= 0.25) {
        canvas.fillRect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, 2);
      } else if (intensity > 0.03) {
        canvas.fillRect(x0 + 1, y0 + 1, x1 - 1, y1 - 1, 3);
      }
    }
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Confusion Matrix (${summary.labels.length}×${summary.labels.length}): Accuracy=${(summary.accuracy * 100).toFixed(1)}% · Macro-F1=${summary.macroF1.toFixed(3)} · N=${summary.total}`
    ].join("\n");
  }

  // Waves 68–69: Multi-Strip Folded Horizon Telemetry
  if (spec.kind === "horizon") {
    const stripCount = Math.max(1, spec.series.length);
    const stripH = Math.max(4, (h - 2) / stripCount);
    const bands = spec.horizonBands ?? 3;
    const baseline = spec.horizonBaseline ?? 0;

    spec.series.forEach((s, sIdx) => {
      const vals = spec.data.map((row, i) => readNum(row, s.key, i) ?? NaN);
      const hb = computeHorizonBands(vals, { bands, baseline });
      const yTop = 1 + sIdx * stripH;
      const yBot = yTop + stripH - 1;
      const nPts = Math.max(1, vals.length);

      for (let i = 0; i < nPts; i++) {
        const px = 1 + (i / Math.max(1, nPts - 1)) * (w - 3);
        for (let b = 0; b < hb.bands; b++) {
          const posFill = hb.positiveBands[b]?.[i] ?? 0;
          if (posFill > 0.02) {
            const fillH = posFill * (stripH - 1);
            canvas.drawLine(px, yBot, px, yBot - fillH);
          }
          const negFill = hb.negativeBands[b]?.[i] ?? 0;
          if (negFill > 0.02) {
            const fillH = negFill * (stripH - 1);
            canvas.drawLine(px, yTop, px, yTop + fillH);
          }
        }
      }
    });

    const stripNames = spec.series
      .map((s, idx) => s.label ?? (typeof s.key === "string" ? s.key : `strip-${idx + 1}`))
      .join(" · ");
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Horizon (${bands}x bands): ${stripNames}`
    ].join("\n");
  }

  // Wave 69: Incident & Deployment Event Strip Timeline
  if (spec.kind === "eventStrip") {
    const startKey = spec.x?.field ?? "start";
    const endKey = spec.eventEndField ?? "end";
    const laneKey = spec.series[0]?.yField ?? spec.series[0]?.categoryKey ?? "lane";
    const sevKey = spec.eventSeverityField ?? "severity";

    const lanes: string[] = [];
    const parsed: { lane: string; s: number; e: number; sev: string }[] = [];
    let minT = Infinity;
    let maxT = -Infinity;

    for (let i = 0; i < spec.data.length; i++) {
      const r = spec.data[i] as Record<string, unknown>;
      const lane = String(r[laneKey] ?? "default");
      if (!lanes.includes(lane)) lanes.push(lane);
      const rawS = r[startKey];
      const rawE = r[endKey];
      const sVal = isFiniteNumber(rawS) ? rawS : i;
      const eVal = isFiniteNumber(rawE) ? Math.max(sVal, rawE) : sVal;
      if (sVal < minT) minT = sVal;
      if (eVal > maxT) maxT = eVal;
      parsed.push({ lane, s: sVal, e: eVal, sev: String(r[sevKey] ?? "info") });
    }
    if (!Number.isFinite(minT) || !Number.isFinite(maxT)) {
      minT = 0;
      maxT = 1;
    } else if (maxT <= minT) {
      maxT = minT + 1;
    }

    const laneCount = Math.max(1, lanes.length);
    const laneH = (h - 2) / laneCount;
    for (const ev of parsed) {
      const lIdx = Math.max(0, lanes.indexOf(ev.lane));
      const yMid = 1 + (lIdx + 0.5) * laneH;
      const x0 = 2 + ((ev.s - minT) / (maxT - minT)) * (w - 5);
      const x1 = 2 + ((ev.e - minT) / (maxT - minT)) * (w - 5);
      const halfH = Math.max(1, laneH * 0.28);
      canvas.fillRect(x0, yMid - halfH, Math.max(x0 + 2, x1), yMid + halfH);
    }

    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Event Strip: ${parsed.length} events across ${lanes.length} lane(s) [${lanes.join(", ")}]`
    ].join("\n");
  }

  // Wave 70: Tail-Latency Quantile Heatmap
  if (spec.kind === "quantileHeatmap") {
    const timeKey = spec.x?.field ?? "time";
    const latKey = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "latency";
    const cntKey = spec.series[0]?.sizeKey ?? "count";
    const samples: QuantileLatencySample[] = [];
    for (let i = 0; i < spec.data.length; i++) {
      const r = spec.data[i] as Record<string, unknown>;
      const lat = r[latKey];
      if (isFiniteNumber(lat)) {
        const cnt = r[cntKey];
        samples.push({
          time: String(r[timeKey] ?? i),
          latency: lat,
          ...(isFiniteNumber(cnt) ? { count: cnt } : {})
        });
      }
    }
    const qh = computeQuantileHeatmap(samples, {
      buckets: spec.quantileBuckets ?? 12,
      scale: spec.quantileScale ?? "log"
    });
    const tCount = Math.max(1, qh.times.length);
    const bCount = Math.max(1, qh.bucketEdges.length - 1);
    const cellW = (w - 4) / tCount;
    const cellH = (h - 4) / bCount;

    for (const c of qh.cells) {
      if (c.normalizedDensity <= 0.05) continue;
      const x0 = 2 + c.timeIndex * cellW;
      const y0 = h - 2 - (c.bucketIndex + 1) * cellH;
      const step = c.normalizedDensity >= 0.6 ? 2 : 3;
      canvas.fillRect(x0, y0, x0 + cellW - 1, y0 + cellH - 1, step);
    }

    // Draw p50 and p99 trajectories crisp over density field
    for (let i = 0; i < qh.slices.length - 1; i++) {
      const s0 = qh.slices[i]!;
      const s1 = qh.slices[i + 1]!;
      const x0 = 2 + (i + 0.5) * cellW;
      const x1 = 2 + (i + 1.5) * cellW;
      canvas.drawLine(
        x0,
        h - 2 - qh.normalizeLatency(s0.p50) * (h - 4),
        x1,
        h - 2 - qh.normalizeLatency(s1.p50) * (h - 4)
      );
      canvas.drawLine(
        x0,
        h - 2 - qh.normalizeLatency(s0.p99) * (h - 4),
        x1,
        h - 2 - qh.normalizeLatency(s1.p99) * (h - 4)
      );
    }

    const unit = spec.series[0]?.unit ?? "ms";
    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    Quantiles (${qh.scale}): p50=${qh.overallP50}${unit} · p95=${qh.overallP95}${unit} · p99=${qh.overallP99}${unit}`
    ].join("\n");
  }

  // Wave 70: SLO Error-Budget Burn Chart
  if (spec.kind === "sloBurn") {
    const timeKey = spec.x?.field ?? "time";
    const primaryKey = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "errorRate";
    const totalKey = spec.series[0]?.sizeKey ?? "total";
    const samples: SloBurnSampleInput[] = spec.data.map((row, i) => {
      const r = row as Record<string, unknown>;
      const rawPrimary = r[primaryKey];
      const rawTotal = r[totalKey];
      const rawErrors = r["errors"];
      const rawRate = r["errorRate"];
      const isErr = primaryKey === "errors";
      return {
        time: String(r[timeKey] ?? i),
        ...(isFiniteNumber(rawTotal) ? { total: rawTotal } : {}),
        ...(isErr && isFiniteNumber(rawPrimary)
          ? { errors: rawPrimary }
          : isFiniteNumber(rawErrors)
            ? { errors: rawErrors }
            : {}),
        ...(!isErr && isFiniteNumber(rawPrimary)
          ? { errorRate: rawPrimary }
          : isFiniteNumber(rawRate)
            ? { errorRate: rawRate }
            : {})
      };
    });
    const slo = computeSloBurnMetrics(samples, {
      ...(spec.sloTarget !== undefined ? { sloTarget: spec.sloTarget } : {}),
      ...(spec.fastBurnThreshold !== undefined ? { fastBurnThreshold: spec.fastBurnThreshold } : {}),
      ...(spec.slowBurnThreshold !== undefined ? { slowBurnThreshold: spec.slowBurnThreshold } : {})
    });

    const pts = slo.points;
    const topH = (h - 4) * 0.55;
    const botTop = 2 + topH + 2;
    const botH = h - 2 - botTop;
    const maxBurn = Math.max(slo.fastBurnThreshold * 1.15, slo.peakBurnRate * 1.05, 2);

    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i]!;
      const p1 = pts[i + 1]!;
      const x0 = 2 + (i / Math.max(1, pts.length - 1)) * (w - 5);
      const x1 = 2 + ((i + 1) / Math.max(1, pts.length - 1)) * (w - 5);
      const by0 = 2 + (1 - p0.remainingBudgetPct / 100) * topH;
      const by1 = 2 + (1 - p1.remainingBudgetPct / 100) * topH;
      canvas.drawLine(x0, by0, x1, by1);

      const ry0 = botTop + (1 - Math.min(1, p0.burnRate / maxBurn)) * botH;
      const ry1 = botTop + (1 - Math.min(1, p1.burnRate / maxBurn)) * botH;
      canvas.drawLine(x0, ry0, x1, ry1);
    }

    const plotLines = canvas.toLines().map((l) => `    │${l}│`);
    return [
      header,
      `    ┌${"─".repeat(cols)}┐`,
      ...plotLines,
      `    └${"─".repeat(cols)}┘`,
      `    SLO ${Number((slo.sloTarget * 100).toFixed(3))}% [${slo.status.toUpperCase()}]: ${slo.finalRemainingBudgetPct.toFixed(1)}% left · Burn=${slo.currentBurnRate.toFixed(2)}x (peak ${slo.peakBurnRate.toFixed(2)}x)`
    ].join("\n");
  }

  // Cartesian / Funnel / Heatmap / Bullet / Sparkline / Stock / Core Cartesian
  const n = spec.data.length;
  if (n === 0) {
    const emptyLines = canvas.toLines().map((l) => `       │${l}│`);
    return [header, `       ┌${"─".repeat(cols)}┐`, ...emptyLines, `       └${"─".repeat(cols)}┘`, "       (empty dataset)"].join("\n");
  }

  // Compute Y min/max across series (accounting for stacking & waterfall)
  let minY = Infinity;
  let maxY = -Infinity;
  const pushY = (v: number | null) => {
    if (v !== null && Number.isFinite(v)) {
      if (v < minY) minY = v;
      if (v > maxY) maxY = v;
    }
  };

  const hasStacked = spec.series.some((s) => Boolean(s.stackId));
  const stackedLayers = hasStacked
    ? stackLayout(spec.data, {
        keys: spec.series.map((s, idx) => s.id ?? (typeof s.key === "string" ? s.key : `s${idx}`)),
        value: (d, k, idx) => {
          const ser = spec.series.find(
            (s, sIdx) => (s.id ?? (typeof s.key === "string" ? s.key : `s${sIdx}`)) === k
          );
          return ser ? readNum(d, ser.key, idx) ?? 0 : 0;
        }
      })
    : null;

  if (spec.kind === "waterfall" && spec.series[0]) {
    let run = 0;
    pushY(0);
    for (let i = 0; i < n; i++) {
      run += readNum(spec.data[i]!, spec.series[0].key, i) ?? 0;
      pushY(run);
    }
  } else if (stackedLayers) {
    pushY(0);
    for (const layer of stackedLayers) {
      for (const pt of layer.points) {
        pushY(pt.y0);
        pushY(pt.y1);
      }
    }
  } else {
    for (const s of spec.series) {
      if (
        s.mark === "bar" ||
        s.mark === "area" ||
        s.mark === "bullet" ||
        s.mark === "lollipop" ||
        spec.kind === "bar3d" ||
        spec.kind === "pareto" ||
        spec.kind === "variwide" ||
        spec.kind === "marimekko"
      ) {
        pushY(0);
      }
      for (let i = 0; i < n; i++) {
        const row = spec.data[i]!;
        if (
          s.mark === "candlestick" ||
          s.mark === "ohlc" ||
          s.mark === "hlc" ||
          s.mark === "hollowCandlestick" ||
          s.mark === "heikinAshi" ||
          spec.kind === "candlestick"
        ) {
          pushY(readNum(row, (s.highKey ?? "high") as SeriesEncoding<T>["key"], i));
          pushY(readNum(row, (s.lowKey ?? "low") as SeriesEncoding<T>["key"], i));
          pushY(readNum(row, s.key, i));
        } else if (spec.kind === "rangeArea" || spec.kind === "columnRange") {
          pushY(readNum(row, (s.y0Key ?? s.lowKey ?? "low") as SeriesEncoding<T>["key"], i));
          pushY(readNum(row, (s.highKey ?? s.key) as SeriesEncoding<T>["key"], i));
        } else {
          pushY(readNum(row, s.key, i));
        }
      }
    }
  }
  if (spec.target !== undefined) pushY(spec.target);

  if (!Number.isFinite(minY) || !Number.isFinite(maxY)) {
    minY = 0;
    maxY = 1;
  } else if (minY === maxY) {
    minY -= 1;
    maxY += 1;
  }

  const mapX = (idx: number) => (n <= 1 ? w / 2 : (idx / (n - 1)) * w);
  const mapY = (val: number) => h - ((val - minY) / (maxY - minY)) * h;
  const zeroY = mapY(Math.max(minY, Math.min(maxY, 0)));

  if (spec.kind === "waterfall" && spec.series[0]) {
    let run = 0;
    const bandStep = w / Math.max(1, n);
    const barW = Math.max(2, bandStep * 0.65);
    for (let i = 0; i < n; i++) {
      const delta = readNum(spec.data[i]!, spec.series[0].key, i) ?? 0;
      const cx = (i + 0.5) * bandStep;
      canvas.fillRect(cx - barW / 2, mapY(run), cx + barW / 2, mapY(run + delta));
      run += delta;
    }
  } else {
    const barSeries = spec.series.filter((s) => s.mark === "bar" || s.mark === "funnel" || s.mark === "bullet");
    const totalBars = Math.max(1, barSeries.length);

    spec.series.forEach((s, sIdx) => {
      const seriesKeyId = s.id ?? (typeof s.key === "string" ? s.key : `s${sIdx}`);

      if (
        s.mark === "candlestick" ||
        s.mark === "ohlc" ||
        s.mark === "hlc" ||
        s.mark === "hollowCandlestick" ||
        s.mark === "heikinAshi" ||
        spec.kind === "candlestick"
      ) {
        const step = w / Math.max(1, n);
        const bw = Math.max(2, step * 0.5);
        let drewAnyCandle = false;
        for (let i = 0; i < n; i++) {
          const row = spec.data[i]!;
          const high = readNum(row, (s.highKey ?? "high") as SeriesEncoding<T>["key"], i);
          const low = readNum(row, (s.lowKey ?? "low") as SeriesEncoding<T>["key"], i);
          const close = readNum(row, (s.closeKey ?? s.key) as SeriesEncoding<T>["key"], i);
          const open =
            s.mark === "hlc"
              ? close
              : readNum(row, (s.openKey ?? "open") as SeriesEncoding<T>["key"], i);
          if (open === null || high === null || low === null || close === null) continue;
          drewAnyCandle = true;
          const cx = (i + 0.5) * step;
          canvas.drawLine(cx, mapY(high), cx, mapY(low));
          if (s.mark === "hlc") {
            canvas.drawLine(cx, mapY(close), cx + bw / 2, mapY(close));
          } else {
            canvas.fillRect(cx - bw / 2, mapY(open), cx + bw / 2, mapY(close));
          }
        }
        if (drewAnyCandle) return;
      }

      if (spec.kind === "columnRange" || spec.kind === "rangeArea") {
        const step = w / Math.max(1, n);
        const bw = Math.max(2, step * 0.6);
        for (let i = 0; i < n; i++) {
          const row = spec.data[i]!;
          const lo = readNum(row, (s.y0Key ?? s.lowKey ?? "low") as SeriesEncoding<T>["key"], i);
          const hi = readNum(row, (s.highKey ?? s.key) as SeriesEncoding<T>["key"], i);
          if (lo === null || hi === null) continue;
          if (spec.kind === "columnRange") {
            const cx = (i + 0.5) * step;
            canvas.fillRect(cx - bw / 2, mapY(lo), cx + bw / 2, mapY(hi));
          } else {
            const px = mapX(i);
            canvas.drawLine(px, mapY(lo), px, mapY(hi));
            if (i < n - 1) {
              const next = spec.data[i + 1]!;
              const nLo = readNum(next, (s.y0Key ?? s.lowKey ?? "low") as SeriesEncoding<T>["key"], i + 1);
              const nHi = readNum(next, (s.highKey ?? s.key) as SeriesEncoding<T>["key"], i + 1);
              if (nLo !== null) canvas.drawLine(px, mapY(lo), mapX(i + 1), mapY(nLo));
              if (nHi !== null) canvas.drawLine(px, mapY(hi), mapX(i + 1), mapY(nHi));
            }
          }
        }
        return;
      }

      if (s.mark === "bar" || s.mark === "funnel" || s.mark === "bullet" || spec.kind === "bar3d" || spec.kind === "variwide" || spec.kind === "pareto") {
        const bIdx = barSeries.indexOf(s);
        const bandStep = w / Math.max(1, n);
        const groupW = bandStep * 0.76;
        const singleW = Math.max(1, groupW / totalBars);
        for (let i = 0; i < n; i++) {
          const val = readNum(spec.data[i]!, s.key, i);
          if (val === null) continue;
          const xStart = i * bandStep + bandStep * 0.12 + bIdx * singleW;
          canvas.fillRect(xStart, zeroY, xStart + Math.max(1, singleW - 1), mapY(val));
        }
        return;
      }

      if (s.mark === "lollipop" || spec.kind === "lollipop") {
        const bandStep = w / Math.max(1, n);
        for (let i = 0; i < n; i++) {
          const val = readNum(spec.data[i]!, s.key, i);
          if (val === null) continue;
          const cx = (i + 0.5) * bandStep;
          const py = mapY(val);
          canvas.drawLine(cx, zeroY, cx, py);
          canvas.fillRect(cx - 1, py - 1, cx + 1, py + 1);
        }
        return;
      }

      if (s.mark === "scatter" || s.mark === "heatmap") {
        for (let i = 0; i < n; i++) {
          const val = readNum(spec.data[i]!, s.key, i);
          if (val === null) continue;
          const px = mapX(i);
          const py = mapY(val);
          canvas.fillRect(px - 1, py - 1, px + 1, py + 1);
        }
        return;
      }

      if (s.mark === "area" && stackedLayers) {
        const layer = stackedLayers.find((l) => l.key === seriesKeyId);
        if (layer) {
          for (let i = 0; i < n - 1; i++) {
            const p0 = layer.points[i]!;
            const p1 = layer.points[i + 1]!;
            canvas.drawLine(mapX(i), mapY(p0.y1), mapX(i + 1), mapY(p1.y1));
          }
          for (let i = 0; i < n; i++) {
            const pt = layer.points[i]!;
            canvas.drawLine(mapX(i), mapY(pt.y0), mapX(i), mapY(pt.y1));
          }
          return;
        }
      }

      // Default line / unstacked area / sparkline
      let prev: { x: number; y: number } | null = null;
      for (let i = 0; i < n; i++) {
        const val = readNum(spec.data[i]!, s.key, i);
        if (val === null) {
          if (!s.connectNulls) prev = null;
          continue;
        }
        const curr = { x: mapX(i), y: mapY(val) };
        if (prev) {
          canvas.drawLine(prev.x, prev.y, curr.x, curr.y);
        } else {
          canvas.setPixel(curr.x, curr.y);
        }
        if (s.mark === "area") {
          canvas.drawLine(curr.x, zeroY, curr.x, curr.y);
        }
        prev = curr;
      }
    });
  }

  const yAxisEnc = spec.y
    ? Array.isArray(spec.y)
      ? (spec.y as readonly AxisEncoding<T>[])[0]
      : (spec.y as AxisEncoding<T>)
    : undefined;
  const yAxisFmt = yAxisEnc?.format ?? "compact";
  const topLbl = formatValue(maxY, yAxisFmt).padStart(8);
  const midLbl = formatValue((minY + maxY) / 2, yAxisFmt).padStart(8);
  const botLbl = formatValue(minY, yAxisFmt).padStart(8);

  const rawRows = canvas.toLines();
  const midRowIdx = Math.floor(rawRows.length / 2);

  const framedRows = rawRows.map((line, idx) => {
    const prefix =
      idx === 0
        ? `${topLbl} ┤`
        : idx === midRowIdx
          ? `${midLbl} ┤`
          : idx === rawRows.length - 1
            ? `${botLbl} ┤`
            : `${" ".repeat(8)} │`;
    return `${prefix}${line}│`;
  });

  const firstX = readX(spec.data[0]!, spec.x?.field, 0);
  const lastX = readX(spec.data[n - 1]!, spec.x?.field, n - 1);
  const spacerCount = Math.max(2, cols - firstX.length - lastX.length);
  const xFooter = `${" ".repeat(10)}${firstX}${" ".repeat(spacerCount)}${lastX}`;

  const legendStr = spec.series
    .map((s, idx) => {
      const id = s.id ?? (typeof s.key === "string" ? s.key : `series-${idx + 1}`);
      return `● ${s.label ?? humanizeKey(id)} (${s.mark})`;
    })
    .join("   ");

  return [
    header,
    `${" ".repeat(9)}┌${"─".repeat(cols)}┐`,
    ...framedRows,
    `${" ".repeat(9)}└${"─".repeat(cols)}┘`,
    xFooter,
    `${" ".repeat(10)}${legendStr}`
  ].join("\n");
}
