import {
  chordLayout,
  formatValue,
  hierarchy,
  isFiniteNumber,
  kernelDensityEstimate,
  packLayout,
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

  // Radial Pie / Donut / Sunburst
  if (spec.kind === "pie" || spec.kind === "donut" || spec.kind === "sunburst") {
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

  // Violin & Ridgeline KDE Distributions
  if (spec.kind === "violin" || spec.kind === "ridgeline") {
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

  // Cartesian / Funnel / Heatmap / Bullet / Sparkline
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
      if (s.mark === "bar" || s.mark === "area" || s.mark === "bullet" || s.mark === "lollipop") pushY(0);
      for (let i = 0; i < n; i++) {
        const row = spec.data[i]!;
        if (s.mark === "candlestick" || spec.kind === "candlestick") {
          pushY(readNum(row, (s.highKey ?? "high") as SeriesEncoding<T>["key"], i));
          pushY(readNum(row, (s.lowKey ?? "low") as SeriesEncoding<T>["key"], i));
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

      if (s.mark === "candlestick" || spec.kind === "candlestick") {
        const step = w / Math.max(1, n);
        const bw = Math.max(2, step * 0.5);
        for (let i = 0; i < n; i++) {
          const row = spec.data[i]!;
          const open = readNum(row, (s.openKey ?? "open") as SeriesEncoding<T>["key"], i);
          const high = readNum(row, (s.highKey ?? "high") as SeriesEncoding<T>["key"], i);
          const low = readNum(row, (s.lowKey ?? "low") as SeriesEncoding<T>["key"], i);
          const close = readNum(row, (s.closeKey ?? s.key) as SeriesEncoding<T>["key"], i);
          if (open === null || high === null || low === null || close === null) continue;
          const cx = (i + 0.5) * step;
          canvas.drawLine(cx, mapY(high), cx, mapY(low));
          canvas.fillRect(cx - bw / 2, mapY(open), cx + bw / 2, mapY(close));
        }
        return;
      }

      if (s.mark === "bar" || s.mark === "funnel" || s.mark === "bullet") {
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
