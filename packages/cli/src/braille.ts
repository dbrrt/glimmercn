import {
  WORLD_REGIONS_GEOJSON,
  chordLayout,
  computeForceGraphLayout,
  computeOrgChartLayout,
  computePackedBubblesLayout,
  computeStreamgraphStacks,
  computeVennLayout,
  computeWordCloudLayout,
  createGeoProjection,
  flattenGanttTasks,
  formatValue,
  geoCentroid,
  groupGanttTasksByResource,
  groupOhlcBars,
  hierarchy,
  isFiniteNumber,
  kernelDensityEstimate,
  normalizePercentChange,
  packLayout,
  partitionLayout,
  pieLayout,
  sankeyLayout,
  stackLayout,
  treeLayout,
  treemapLayout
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

  // Highcharts Maps (Geo polygons + points/flows)
  if (spec.kind === "map") {
    const features =
      spec.geoFeatures && spec.geoFeatures.length > 0
        ? spec.geoFeatures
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
