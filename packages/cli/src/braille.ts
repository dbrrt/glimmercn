import {
  formatValue,
  hierarchy,
  isFiniteNumber,
  pieLayout,
  sankeyLayout,
  stackLayout,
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
      if (s.mark === "bar" || s.mark === "area" || s.mark === "bullet") pushY(0);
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
