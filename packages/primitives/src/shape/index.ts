import { isFiniteNumber } from "../array/index.js";

export type CurveType =
  | "linear"
  | "monotoneX"
  | "monotoneY"
  | "step"
  | "stepBefore"
  | "stepAfter"
  | "basis"
  | "cardinal"
  | "catmullRom";

export interface Point2D {
  readonly x: number;
  readonly y: number;
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

function sign(x: number): number {
  return x < 0 ? -1 : 1;
}

function slope3(p0: Point2D, p1: Point2D, p2: Point2D): number {
  const h0 = p1.x - p0.x;
  const h1 = p2.x - p1.x;
  const s0 = (p1.y - p0.y) / (h0 || (h1 < 0 ? -1e-9 : 1e-9));
  const s1 = (p2.y - p1.y) / (h1 || (h0 < 0 ? -1e-9 : 1e-9));
  const p = (s0 * h1 + s1 * h0) / ((h0 + h1) || 1e-9);
  return (sign(s0) + sign(s1)) * Math.min(Math.abs(s0), Math.abs(s1), 0.5 * Math.abs(p)) || 0;
}

function slope2(p0: Point2D, p1: Point2D, t: number): number {
  const h = p1.x - p0.x;
  return h ? ((3 * (p1.y - p0.y)) / h - t) / 2 : t;
}

/**
 * Renders a sequence of defined 2D points into an SVG path segment (either starting with `M` or `L`).
 */
export function renderCurveCommands(
  points: readonly Point2D[],
  curve: CurveType = "linear",
  moveToFirst = true
): string {
  const n = points.length;
  if (n === 0) return "";
  const p0 = points[0]!;
  const head = `${moveToFirst ? "M" : "L"}${fmt(p0.x)},${fmt(p0.y)}`;
  if (n === 1) return head;

  if (curve === "linear") {
    let out = head;
    for (let i = 1; i < n; i++) {
      const p = points[i]!;
      out += `L${fmt(p.x)},${fmt(p.y)}`;
    }
    return out;
  }

  if (curve === "step" || curve === "stepBefore" || curve === "stepAfter") {
    let out = head;
    for (let i = 1; i < n; i++) {
      const prev = points[i - 1]!;
      const curr = points[i]!;
      if (curve === "stepBefore") {
        out += `V${fmt(curr.y)}H${fmt(curr.x)}`;
      } else if (curve === "stepAfter") {
        out += `H${fmt(curr.x)}V${fmt(curr.y)}`;
      } else {
        const midX = (prev.x + curr.x) / 2;
        out += `H${fmt(midX)}V${fmt(curr.y)}H${fmt(curr.x)}`;
      }
    }
    return out;
  }

  if (curve === "monotoneY") {
    const transposed = points.map((p) => ({ x: p.y, y: p.x }));
    const tangents: number[] = new Array<number>(n).fill(0);
    if (n === 2) {
      const a = points[0]!;
      const b = points[1]!;
      return `${head}L${fmt(b.x)},${fmt(b.y)}`;
    }
    for (let i = 1; i < n - 1; i++) {
      tangents[i] = slope3(transposed[i - 1]!, transposed[i]!, transposed[i + 1]!);
    }
    tangents[0] = slope2(transposed[0]!, transposed[1]!, tangents[1]!);
    tangents[n - 1] = slope2(transposed[n - 1]!, transposed[n - 2]!, tangents[n - 2]!);

    let out = head;
    for (let i = 0; i < n - 1; i++) {
      const a = points[i]!;
      const b = points[i + 1]!;
      const dy = (b.y - a.y) / 3;
      out += `C${fmt(a.x + tangents[i]! * dy)},${fmt(a.y + dy)} ${fmt(b.x - tangents[i + 1]! * dy)},${fmt(b.y - dy)} ${fmt(b.x)},${fmt(b.y)}`;
    }
    return out;
  }

  if (curve === "monotoneX") {
    if (n === 2) {
      const b = points[1]!;
      return `${head}L${fmt(b.x)},${fmt(b.y)}`;
    }
    const tangents: number[] = new Array<number>(n).fill(0);
    for (let i = 1; i < n - 1; i++) {
      tangents[i] = slope3(points[i - 1]!, points[i]!, points[i + 1]!);
    }
    tangents[0] = slope2(points[0]!, points[1]!, tangents[1]!);
    tangents[n - 1] = slope2(points[n - 1]!, points[n - 2]!, tangents[n - 2]!);

    let out = head;
    for (let i = 0; i < n - 1; i++) {
      const a = points[i]!;
      const b = points[i + 1]!;
      const dx = (b.x - a.x) / 3;
      out += `C${fmt(a.x + dx)},${fmt(a.y + tangents[i]! * dx)} ${fmt(b.x - dx)},${fmt(b.y - tangents[i + 1]! * dx)} ${fmt(b.x)},${fmt(b.y)}`;
    }
    return out;
  }

  if (curve === "basis") {
    if (n === 2) {
      const b = points[1]!;
      return `${head}L${fmt(b.x)},${fmt(b.y)}`;
    }
    let out = head;
    for (let i = 0; i < n - 1; i++) {
      const pPrev = points[Math.max(0, i - 1)]!;
      const pCurr = points[i]!;
      const pNext = points[i + 1]!;
      const pNext2 = points[Math.min(n - 1, i + 2)]!;
      const c1x = (2 * pCurr.x + pNext.x) / 3;
      const c1y = (2 * pCurr.y + pNext.y) / 3;
      const c2x = (pCurr.x + 2 * pNext.x) / 3;
      const c2y = (pCurr.y + 2 * pNext.y) / 3;
      const endX = i === n - 2 ? pNext.x : (pCurr.x + 4 * pNext.x + pNext2.x) / 6;
      const endY = i === n - 2 ? pNext.y : (pCurr.y + 4 * pNext.y + pNext2.y) / 6;
      if (i === 0) {
        const startMidX = (pPrev.x + 4 * pCurr.x + pNext.x) / 6;
        const startMidY = (pPrev.y + 4 * pCurr.y + pNext.y) / 6;
        out += `L${fmt(startMidX)},${fmt(startMidY)}`;
      }
      out += `C${fmt(c1x)},${fmt(c1y)} ${fmt(c2x)},${fmt(c2y)} ${fmt(endX)},${fmt(endY)}`;
    }
    return out;
  }

  // cardinal & catmullRom (centripetal/uniform tension spline)
  const tension = curve === "cardinal" ? 0.15 : 0;
  const k = (1 - tension) / 6;
  let out = head;
  for (let i = 0; i < n - 1; i++) {
    const p0Pt = points[Math.max(0, i - 1)]!;
    const p1Pt = points[i]!;
    const p2Pt = points[i + 1]!;
    const p3Pt = points[Math.min(n - 1, i + 2)]!;

    const c1x = p1Pt.x + (p2Pt.x - p0Pt.x) * k;
    const c1y = p1Pt.y + (p2Pt.y - p0Pt.y) * k;
    const c2x = p2Pt.x - (p3Pt.x - p1Pt.x) * k;
    const c2y = p2Pt.y - (p3Pt.y - p1Pt.y) * k;
    out += `C${fmt(c1x)},${fmt(c1y)} ${fmt(c2x)},${fmt(c2y)} ${fmt(p2Pt.x)},${fmt(p2Pt.y)}`;
  }
  return out;
}

export interface LineOptions<T> {
  readonly x: (datum: T, index: number) => number;
  readonly y: (datum: T, index: number) => number | null | undefined;
  readonly defined?: (datum: T, index: number) => boolean;
  readonly curve?: CurveType;
  readonly connectNulls?: boolean;
}

export function linePath<T>(data: readonly T[], opts: LineOptions<T>): string {
  const curve = opts.curve ?? "linear";
  const segments: Point2D[][] = [];
  let current: Point2D[] = [];

  for (let i = 0; i < data.length; i++) {
    const d = data[i]!;
    const userDefined = opts.defined ? opts.defined(d, i) : true;
    const xVal = opts.x(d, i);
    const yVal = opts.y(d, i);
    const valid = userDefined && isFiniteNumber(xVal) && isFiniteNumber(yVal);

    if (valid) {
      current.push({ x: xVal, y: yVal });
    } else if (!opts.connectNulls && current.length > 0) {
      segments.push(current);
      current = [];
    }
  }
  if (current.length > 0) segments.push(current);

  return segments.map((seg) => renderCurveCommands(seg, curve, true)).join("");
}

export interface AreaOptions<T> {
  readonly x: (datum: T, index: number) => number;
  readonly y0: number | ((datum: T, index: number) => number);
  readonly y1: (datum: T, index: number) => number | null | undefined;
  readonly defined?: (datum: T, index: number) => boolean;
  readonly curve?: CurveType;
  readonly connectNulls?: boolean;
}

export function areaPath<T>(data: readonly T[], opts: AreaOptions<T>): string {
  const curve = opts.curve ?? "linear";
  const reverseCurve: CurveType =
    curve === "stepBefore" ? "stepAfter" : curve === "stepAfter" ? "stepBefore" : curve;

  const segments: { top: Point2D[]; bottom: Point2D[] }[] = [];
  let top: Point2D[] = [];
  let bottom: Point2D[] = [];

  for (let i = 0; i < data.length; i++) {
    const d = data[i]!;
    const userDefined = opts.defined ? opts.defined(d, i) : true;
    const xVal = opts.x(d, i);
    const y1Val = opts.y1(d, i);
    const y0Val = typeof opts.y0 === "function" ? opts.y0(d, i) : opts.y0;
    const valid = userDefined && isFiniteNumber(xVal) && isFiniteNumber(y1Val) && isFiniteNumber(y0Val);

    if (valid) {
      top.push({ x: xVal, y: y1Val });
      bottom.push({ x: xVal, y: y0Val });
    } else if (!opts.connectNulls && top.length > 0) {
      segments.push({ top, bottom });
      top = [];
      bottom = [];
    }
  }
  if (top.length > 0) segments.push({ top, bottom });

  return segments
    .map((seg) => {
      const topCmds = renderCurveCommands(seg.top, curve, true);
      const revBottom = [...seg.bottom].reverse();
      const botCmds = renderCurveCommands(revBottom, reverseCurve, false);
      return `${topCmds}${botCmds}Z`;
    })
    .join("");
}

export interface ArcGeometry {
  readonly innerRadius: number;
  readonly outerRadius: number;
  readonly startAngle: number; // radians, 0 at 12 o'clock, clockwise
  readonly endAngle: number;   // radians
  readonly padAngle?: number;
}

export interface ArcStyleOptions {
  readonly cornerRadius?: number;
}

function polarToCartesian(radius: number, angleFromNorth: number): Point2D {
  const theta = angleFromNorth - Math.PI / 2;
  return {
    x: radius * Math.cos(theta),
    y: radius * Math.sin(theta)
  };
}

export function arcCentroid(arc: ArcGeometry): Point2D {
  const r = (arc.innerRadius + arc.outerRadius) / 2;
  const midAngle = (arc.startAngle + arc.endAngle) / 2;
  return polarToCartesian(r, midAngle);
}

export function arcPath(arc: ArcGeometry, _opts?: ArcStyleOptions): string {
  const r0 = Math.max(0, Math.min(arc.innerRadius, arc.outerRadius));
  const r1 = Math.max(arc.innerRadius, arc.outerRadius);
  if (r1 <= 1e-6) return "";

  const pad = Math.max(0, arc.padAngle ?? 0) / 2;
  const rawDelta = Math.abs(arc.endAngle - arc.startAngle);
  if (rawDelta <= 1e-6) return "";

  const fullCircle = rawDelta >= Math.PI * 2 - 1e-4;
  if (fullCircle) {
    const topOuter = polarToCartesian(r1, 0);
    const botOuter = polarToCartesian(r1, Math.PI);
    let d = `M${fmt(topOuter.x)},${fmt(topOuter.y)}A${fmt(r1)},${fmt(r1)} 0 1,1 ${fmt(botOuter.x)},${fmt(botOuter.y)}A${fmt(r1)},${fmt(r1)} 0 1,1 ${fmt(topOuter.x)},${fmt(topOuter.y)}Z`;
    if (r0 > 1e-6) {
      const topInner = polarToCartesian(r0, 0);
      const botInner = polarToCartesian(r0, Math.PI);
      d += `M${fmt(topInner.x)},${fmt(topInner.y)}A${fmt(r0)},${fmt(r0)} 0 1,0 ${fmt(botInner.x)},${fmt(botInner.y)}A${fmt(r0)},${fmt(r0)} 0 1,0 ${fmt(topInner.x)},${fmt(topInner.y)}Z`;
    }
    return d;
  }

  const cw = arc.endAngle >= arc.startAngle;
  const a0 = cw ? arc.startAngle + Math.min(pad, rawDelta / 2.2) : arc.endAngle + Math.min(pad, rawDelta / 2.2);
  const a1 = cw ? arc.endAngle - Math.min(pad, rawDelta / 2.2) : arc.startAngle - Math.min(pad, rawDelta / 2.2);
  const delta = Math.max(0, a1 - a0);
  const largeArc = delta > Math.PI ? 1 : 0;

  const p0Outer = polarToCartesian(r1, a0);
  const p1Outer = polarToCartesian(r1, a1);

  if (r0 <= 1e-6) {
    return `M${fmt(p0Outer.x)},${fmt(p0Outer.y)}A${fmt(r1)},${fmt(r1)} 0 ${largeArc},1 ${fmt(p1Outer.x)},${fmt(p1Outer.y)}L0,0Z`;
  }

  const p1Inner = polarToCartesian(r0, a1);
  const p0Inner = polarToCartesian(r0, a0);
  return (
    `M${fmt(p0Outer.x)},${fmt(p0Outer.y)}` +
    `A${fmt(r1)},${fmt(r1)} 0 ${largeArc},1 ${fmt(p1Outer.x)},${fmt(p1Outer.y)}` +
    `L${fmt(p1Inner.x)},${fmt(p1Inner.y)}` +
    `A${fmt(r0)},${fmt(r0)} 0 ${largeArc},0 ${fmt(p0Inner.x)},${fmt(p0Inner.y)}Z`
  );
}

export interface PieOptions<T> {
  readonly value: (datum: T, index: number) => number;
  readonly startAngle?: number;
  readonly endAngle?: number;
  readonly padAngle?: number;
  readonly sortValues?: "desc" | "asc" | "none";
}

export interface PieArcDatum<T> {
  readonly data: T;
  readonly index: number;
  readonly value: number;
  readonly percentage: number;
  readonly startAngle: number;
  readonly endAngle: number;
  readonly padAngle: number;
}

export function pieLayout<T>(data: readonly T[], opts: PieOptions<T>): readonly PieArcDatum<T>[] {
  const startAngle = opts.startAngle ?? 0;
  const endAngle = opts.endAngle ?? Math.PI * 2;
  const padAngle = opts.padAngle ?? 0.015;
  const sortMode = opts.sortValues ?? "none";

  const entries = data.map((d, index) => ({
    data: d,
    index,
    value: Math.max(0, Number.isFinite(opts.value(d, index)) ? opts.value(d, index) : 0)
  }));

  const order = entries.map((_, i) => i);
  if (sortMode === "desc") {
    order.sort((a, b) => entries[b]!.value - entries[a]!.value);
  } else if (sortMode === "asc") {
    order.sort((a, b) => entries[a]!.value - entries[b]!.value);
  }

  const total = entries.reduce((acc, e) => acc + e.value, 0);
  const totalAngle = endAngle - startAngle;
  const results: PieArcDatum<T>[] = new Array<PieArcDatum<T>>(entries.length);

  let cursor = startAngle;
  for (const idx of order) {
    const entry = entries[idx]!;
    const frac = total > 0 ? entry.value / total : 0;
    const sweep = frac * totalAngle;
    results[idx] = {
      data: entry.data,
      index: entry.index,
      value: entry.value,
      percentage: Number((frac * 100).toFixed(2)),
      startAngle: cursor,
      endAngle: cursor + sweep,
      padAngle: entries.filter((e) => e.value > 0).length > 1 ? padAngle : 0
    };
    cursor += sweep;
  }

  return results;
}

export type SymbolType = "circle" | "cross" | "diamond" | "square" | "star" | "triangle" | "wye";

export const SYMBOL_TYPES: readonly SymbolType[] = [
  "circle",
  "square",
  "triangle",
  "diamond",
  "cross",
  "star",
  "wye"
];

export function symbolPath(type: SymbolType = "circle", size = 64): string {
  const safeSize = Math.max(4, size);
  switch (type) {
    case "square": {
      const w = Math.sqrt(safeSize);
      const r = w / 2;
      return `M${fmt(-r)},${fmt(-r)}H${fmt(r)}V${fmt(r)}H${fmt(-r)}Z`;
    }
    case "diamond": {
      const tan30 = Math.sqrt(1 / 3);
      const y = Math.sqrt(safeSize / (2 * tan30));
      const x = y * tan30;
      return `M0,${fmt(-y)}L${fmt(x)},0L0,${fmt(y)}L${fmt(-x)},0Z`;
    }
    case "triangle": {
      const sqrt3 = Math.sqrt(3);
      const y = -Math.sqrt(safeSize / (sqrt3 * 3));
      return `M0,${fmt(y * 2)}L${fmt(-sqrt3 * y)},${fmt(-y)}L${fmt(sqrt3 * y)},${fmt(-y)}Z`;
    }
    case "cross": {
      const r = Math.sqrt(safeSize / 5) / 2;
      const r3 = 3 * r;
      return `M${fmt(-r3)},${fmt(-r)}H${fmt(-r)}V${fmt(-r3)}H${fmt(r)}V${fmt(-r)}H${fmt(r3)}V${fmt(r)}H${fmt(r)}V${fmt(r3)}H${fmt(-r)}V${fmt(r)}H${fmt(-r3)}Z`;
    }
    case "star":
    case "wye": {
      const points = type === "star" ? 5 : 3;
      const outer = Math.sqrt(safeSize / Math.PI) * 1.45;
      const inner = outer * 0.45;
      let d = "";
      for (let i = 0; i < points * 2; i++) {
        const rad = i % 2 === 0 ? outer : inner;
        const ang = (i * Math.PI) / points - Math.PI / 2;
        d += `${i === 0 ? "M" : "L"}${fmt(Math.cos(ang) * rad)},${fmt(Math.sin(ang) * rad)}`;
      }
      return `${d}Z`;
    }
    case "circle":
    default: {
      const r = Math.sqrt(safeSize / Math.PI);
      return `M0,${fmt(-r)}A${fmt(r)},${fmt(r)} 0 1,1 0,${fmt(r)}A${fmt(r)},${fmt(r)} 0 1,1 0,${fmt(-r)}Z`;
    }
  }
}

export type StackOffsetMode = "none" | "expand" | "diverging" | "silhouette";

export interface StackOptions<T> {
  readonly keys: readonly string[];
  readonly value: (datum: T, key: string, index: number) => number;
  readonly offset?: StackOffsetMode;
}

export interface StackPoint<T> {
  readonly y0: number;
  readonly y1: number;
  readonly data: T;
  readonly index: number;
}

export interface StackedSeries<T> {
  readonly key: string;
  readonly seriesIndex: number;
  readonly points: readonly StackPoint<T>[];
}

export function stackLayout<T>(data: readonly T[], opts: StackOptions<T>): readonly StackedSeries<T>[] {
  const offset = opts.offset ?? "none";
  const m = opts.keys.length;
  const n = data.length;

  const rawPoints: { y0: number; y1: number; data: T; index: number }[][] = opts.keys.map(() => []);

  for (let i = 0; i < n; i++) {
    const datum = data[i]!;
    if (offset === "diverging") {
      let posAcc = 0;
      let negAcc = 0;
      for (let k = 0; k < m; k++) {
        const raw = opts.value(datum, opts.keys[k]!, i);
        const v = Number.isFinite(raw) ? raw : 0;
        if (v >= 0) {
          rawPoints[k]!.push({ y0: posAcc, y1: posAcc + v, data: datum, index: i });
          posAcc += v;
        } else {
          rawPoints[k]!.push({ y0: negAcc + v, y1: negAcc, data: datum, index: i });
          negAcc += v;
        }
      }
    } else {
      let acc = 0;
      for (let k = 0; k < m; k++) {
        const raw = opts.value(datum, opts.keys[k]!, i);
        const v = Number.isFinite(raw) ? Math.max(0, raw) : 0;
        rawPoints[k]!.push({ y0: acc, y1: acc + v, data: datum, index: i });
        acc += v;
      }
      if (offset === "expand" && acc > 0) {
        for (let k = 0; k < m; k++) {
          const pt = rawPoints[k]![i]!;
          rawPoints[k]![i] = { ...pt, y0: pt.y0 / acc, y1: pt.y1 / acc };
        }
      } else if (offset === "silhouette") {
        const shift = -acc / 2;
        for (let k = 0; k < m; k++) {
          const pt = rawPoints[k]![i]!;
          rawPoints[k]![i] = { ...pt, y0: pt.y0 + shift, y1: pt.y1 + shift };
        }
      }
    }
  }

  return opts.keys.map((key, seriesIndex) => ({
    key,
    seriesIndex,
    points: rawPoints[seriesIndex]!
  }));
}
