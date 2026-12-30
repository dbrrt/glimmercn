export type ValueFormatPreset =
  | "number"
  | "compact"
  | "integer"
  | "currency"
  | "currency-compact"
  | "percent"
  | "bytes"
  | "duration-ms"
  | "date-short"
  | "date-iso";

export type TrendDirection = "rising" | "falling" | "flat" | "volatile" | "insufficient-data";

export interface IndexedPoint {
  readonly index: number;
  readonly value: number;
}

export interface OutlierPoint extends IndexedPoint {
  readonly zScore: number;
}

export interface SeriesSummaryStats {
  readonly count: number;
  readonly validCount: number;
  readonly nullCount: number;
  readonly min: IndexedPoint | null;
  readonly max: IndexedPoint | null;
  readonly first: IndexedPoint | null;
  readonly last: IndexedPoint | null;
  readonly mean: number | null;
  readonly median: number | null;
  readonly q1: number | null;
  readonly q3: number | null;
  readonly iqr: number | null;
  readonly stdDev: number | null;
  readonly delta: number | null;
  readonly deltaPct: number | null;
  readonly slope: number | null;
  readonly r2: number | null;
  readonly trend: TrendDirection;
  readonly outliers: readonly OutlierPoint[];
}

export function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function extent<T, V extends number | Date>(
  data: readonly T[],
  accessor: (datum: T, index: number) => V | null | undefined
): [V, V] | null {
  let minVal: V | undefined;
  let maxVal: V | undefined;
  for (let i = 0; i < data.length; i++) {
    const item = data[i];
    if (item === undefined) continue;
    const raw = accessor(item, i);
    if (raw === null || raw === undefined) continue;
    const num = raw instanceof Date ? raw.getTime() : raw;
    if (!Number.isFinite(num)) continue;
    if (minVal === undefined || num < (minVal instanceof Date ? minVal.getTime() : minVal)) {
      minVal = raw;
    }
    if (maxVal === undefined || num > (maxVal instanceof Date ? maxVal.getTime() : maxVal)) {
      maxVal = raw;
    }
  }
  if (minVal === undefined || maxVal === undefined) return null;
  return [minVal, maxVal];
}

export function quantileSorted(sorted: readonly number[], p: number): number | null {
  const n = sorted.length;
  if (n === 0) return null;
  if (p <= 0 || n < 2) return sorted[0] ?? null;
  if (p >= 1) return sorted[n - 1] ?? null;
  const idx = (n - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  const vLo = sorted[lo] ?? 0;
  const vHi = sorted[hi] ?? vLo;
  return vLo + (vHi - vLo) * (idx - lo);
}

export function quantile(values: readonly number[], p: number): number | null {
  const clean = values.filter(isFiniteNumber).sort((a, b) => a - b);
  return quantileSorted(clean, p);
}

export function summarizeSeries(
  values: readonly (number | null | undefined)[],
  outlierMaxCount = 5
): SeriesSummaryStats {
  const valid: IndexedPoint[] = [];
  let nullCount = 0;

  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (isFiniteNumber(v)) {
      valid.push({ index: i, value: v });
    } else {
      nullCount++;
    }
  }

  const count = values.length;
  const validCount = valid.length;
  if (validCount === 0) {
    return {
      count,
      validCount: 0,
      nullCount,
      min: null,
      max: null,
      first: null,
      last: null,
      mean: null,
      median: null,
      q1: null,
      q3: null,
      iqr: null,
      stdDev: null,
      delta: null,
      deltaPct: null,
      slope: null,
      r2: null,
      trend: "insufficient-data",
      outliers: []
    };
  }

  const first = valid[0]!;
  const last = valid[validCount - 1]!;
  let minPt = first;
  let maxPt = first;
  let sum = 0;

  for (const pt of valid) {
    if (pt.value < minPt.value) minPt = pt;
    if (pt.value > maxPt.value) maxPt = pt;
    sum += pt.value;
  }

  const mean = sum / validCount;
  const sortedNums = valid.map((p) => p.value).sort((a, b) => a - b);
  const median = quantileSorted(sortedNums, 0.5);
  const q1 = quantileSorted(sortedNums, 0.25);
  const q3 = quantileSorted(sortedNums, 0.75);
  const iqr = q1 !== null && q3 !== null ? q3 - q1 : null;

  let varianceSum = 0;
  for (const pt of valid) {
    const diff = pt.value - mean;
    varianceSum += diff * diff;
  }
  const stdDev = Math.sqrt(varianceSum / validCount);

  const delta = last.value - first.value;
  const deltaPct = first.value !== 0 ? (delta / Math.abs(first.value)) * 100 : null;

  // Ordinary least squares slope & R^2 over normalized index [0..1]
  let slope: number | null = null;
  let r2: number | null = null;
  let trend: TrendDirection = "insufficient-data";

  if (validCount >= 2) {
    let sumX = 0;
    let sumXX = 0;
    let sumXY = 0;
    const span = Math.max(1, last.index - first.index);
    for (const pt of valid) {
      const nx = (pt.index - first.index) / span;
      sumX += nx;
      sumXX += nx * nx;
      sumXY += nx * pt.value;
    }
    const meanX = sumX / validCount;
    const denom = sumXX - validCount * meanX * meanX;
    if (Math.abs(denom) > 1e-12) {
      slope = (sumXY - validCount * meanX * mean) / denom;
      const intercept = mean - slope * meanX;
      let ssRes = 0;
      for (const pt of valid) {
        const nx = (pt.index - first.index) / span;
        const pred = intercept + slope * nx;
        const err = pt.value - pred;
        ssRes += err * err;
      }
      r2 = varianceSum > 1e-12 ? Math.max(0, Math.min(1, 1 - ssRes / varianceSum)) : 1;
    } else {
      slope = 0;
      r2 = 1;
    }

    const rangeSpan = maxPt.value - minPt.value;
    const relMove = rangeSpan > 1e-12 ? Math.abs(slope ?? 0) / rangeSpan : 0;
    if (rangeSpan <= 1e-9 || (relMove < 0.12 && (stdDev / (Math.abs(mean) || 1)) < 0.05)) {
      trend = "flat";
    } else if ((r2 ?? 0) < 0.22 && validCount >= 4) {
      trend = "volatile";
    } else if ((slope ?? 0) > 0) {
      trend = "rising";
    } else if ((slope ?? 0) < 0) {
      trend = "falling";
    } else {
      trend = "flat";
    }
  }

  const outliers: OutlierPoint[] = [];
  if (stdDev > 1e-12 && validCount >= 5) {
    for (const pt of valid) {
      const z = (pt.value - mean) / stdDev;
      if (Math.abs(z) >= 2.2) {
        outliers.push({ index: pt.index, value: pt.value, zScore: Number(z.toFixed(3)) });
      }
    }
    outliers.sort((a, b) => Math.abs(b.zScore) - Math.abs(a.zScore));
  }

  return {
    count,
    validCount,
    nullCount,
    min: minPt,
    max: maxPt,
    first,
    last,
    mean: roundSig(mean),
    median: median !== null ? roundSig(median) : null,
    q1: q1 !== null ? roundSig(q1) : null,
    q3: q3 !== null ? roundSig(q3) : null,
    iqr: iqr !== null ? roundSig(iqr) : null,
    stdDev: roundSig(stdDev),
    delta: roundSig(delta),
    deltaPct: deltaPct !== null ? Number(deltaPct.toFixed(2)) : null,
    slope: slope !== null ? roundSig(slope) : null,
    r2: r2 !== null ? Number(r2.toFixed(4)) : null,
    trend,
    outliers: outliers.slice(0, outlierMaxCount)
  };
}

function roundSig(n: number): number {
  if (!Number.isFinite(n)) return 0;
  if (Math.abs(n) < 1e-12) return 0;
  return Number(n.toPrecision(10));
}

const E10 = Math.sqrt(50);
const E5 = Math.sqrt(10);
const E2 = Math.sqrt(2);

export function tickStep(start: number, stop: number, count: number): number {
  const safeCount = Math.max(1, Math.floor(count));
  const step0 = Math.abs(stop - start) / safeCount;
  if (step0 === 0 || !Number.isFinite(step0)) return 1;
  let step1 = 10 ** Math.floor(Math.log10(step0));
  const error = step0 / step1;
  if (error >= E10) step1 *= 10;
  else if (error >= E5) step1 *= 5;
  else if (error >= E2) step1 *= 2;
  return stop < start ? -step1 : step1;
}

export function niceDomain(start: number, stop: number, count = 5): [number, number] {
  if (!Number.isFinite(start) || !Number.isFinite(stop)) return [0, 1];
  if (start === stop) {
    if (start === 0) return [0, 1];
    const pad = Math.abs(start) * 0.1 || 1;
    return [start - pad, stop + pad];
  }
  const reverse = stop < start;
  const lo = reverse ? stop : start;
  const hi = reverse ? start : stop;
  const step = tickStep(lo, hi, count);
  const absStep = Math.abs(step);
  const niceLo = roundSig(Math.floor(lo / absStep) * absStep);
  const niceHi = roundSig(Math.ceil(hi / absStep) * absStep);
  return reverse ? [niceHi, niceLo] : [niceLo, niceHi];
}

export function niceTicks(start: number, stop: number, count = 5): number[] {
  if (!Number.isFinite(start) || !Number.isFinite(stop) || count <= 0) return [];
  if (start === stop) return [start];
  const reverse = stop < start;
  const lo = reverse ? stop : start;
  const hi = reverse ? start : stop;
  const step = Math.abs(tickStep(lo, hi, count));
  if (step === 0 || !Number.isFinite(step)) return [start];

  const i0 = Math.ceil(lo / step - 1e-12);
  const i1 = Math.floor(hi / step + 1e-12);
  const n = Math.max(0, i1 - i0 + 1);
  const ticks: number[] = new Array<number>(n);
  for (let i = 0; i < n; i++) {
    ticks[i] = roundSig((i0 + i) * step);
  }
  return reverse ? ticks.reverse() : ticks;
}

export function bisectNearest<T>(
  data: readonly T[],
  target: number,
  accessor: (datum: T, index: number) => number
): number {
  const n = data.length;
  if (n === 0) return -1;
  if (n === 1) return 0;

  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const midVal = accessor(data[mid]!, mid);
    if (midVal < target) {
      lo = mid + 1;
    } else {
      hi = mid;
    }
  }
  if (lo <= 0) return 0;
  const prevVal = accessor(data[lo - 1]!, lo - 1);
  const currVal = accessor(data[lo]!, lo);
  return Math.abs(target - prevVal) <= Math.abs(currVal - target) ? lo - 1 : lo;
}

export interface BinOptions<T> {
  readonly data: readonly T[];
  readonly value: (datum: T, index: number) => number | null | undefined;
  readonly domain?: readonly [number, number];
  readonly thresholds?: number | readonly number[];
}

export interface BinBucket<T> {
  readonly x0: number;
  readonly x1: number;
  readonly items: readonly T[];
  readonly count: number;
}

export function bin<T>(opts: BinOptions<T>): readonly BinBucket<T>[] {
  const extracted: { item: T; v: number }[] = [];
  for (let i = 0; i < opts.data.length; i++) {
    const item = opts.data[i];
    if (item === undefined) continue;
    const v = opts.value(item, i);
    if (isFiniteNumber(v)) extracted.push({ item, v });
  }
  if (extracted.length === 0 && !opts.domain) return [];

  let d0: number;
  let d1: number;
  if (opts.domain) {
    [d0, d1] = opts.domain;
  } else {
    let minV = Infinity;
    let maxV = -Infinity;
    for (const e of extracted) {
      if (e.v < minV) minV = e.v;
      if (e.v > maxV) maxV = e.v;
    }
    [d0, d1] = niceDomain(minV, maxV, 8);
  }

  let edges: number[];
  if (Array.isArray(opts.thresholds)) {
    edges = [d0, ...(opts.thresholds as readonly number[]).filter((t) => t > d0 && t < d1), d1];
  } else {
    // Sturges' rule fallback when count not provided
    const targetCount =
      typeof opts.thresholds === "number"
        ? Math.max(1, Math.floor(opts.thresholds))
        : Math.max(4, Math.ceil(Math.log2(Math.max(2, extracted.length)) + 1));
    const ticks = niceTicks(d0, d1, targetCount);
    edges = [...ticks];
    if (edges.length === 0 || edges[0]! > d0) edges.unshift(d0);
    if (edges[edges.length - 1]! < d1) edges.push(d1);
    if (edges.length < 2) edges = [d0, d1 === d0 ? d0 + 1 : d1];
  }

  const bucketCount = edges.length - 1;
  const buckets: { x0: number; x1: number; items: T[] }[] = [];
  for (let b = 0; b < bucketCount; b++) {
    buckets.push({ x0: edges[b]!, x1: edges[b + 1]!, items: [] });
  }

  for (const e of extracted) {
    if (e.v < d0 || e.v > d1) continue;
    let placed = false;
    for (let b = 0; b < bucketCount; b++) {
      const bucket = buckets[b]!;
      const isLast = b === bucketCount - 1;
      if (e.v >= bucket.x0 && (isLast ? e.v <= bucket.x1 : e.v < bucket.x1)) {
        bucket.items.push(e.item);
        placed = true;
        break;
      }
    }
    if (!placed && buckets.length > 0) {
      buckets[buckets.length - 1]!.items.push(e.item);
    }
  }

  return buckets.map((b) => ({
    x0: b.x0,
    x1: b.x1,
    items: b.items,
    count: b.items.length
  }));
}

/**
 * Largest-Triangle-Three-Buckets (LTTB) downsampling preserving visual extrema
 * and endpoints while reducing SVG path & AI digest token cost.
 */
export function downsampleLttb<T>(
  data: readonly T[],
  threshold: number,
  xAccessor: (datum: T, index: number) => number,
  yAccessor: (datum: T, index: number) => number
): T[] {
  const n = data.length;
  if (threshold >= n || threshold < 3 || n <= 2) {
    return [...data];
  }

  const sampled: T[] = [data[0]!];
  const every = (n - 2) / (threshold - 2);
  let a = 0;

  for (let i = 0; i < threshold - 2; i++) {
    const avgRangeStart = Math.floor((i + 1) * every) + 1;
    const avgRangeEnd = Math.min(n, Math.floor((i + 2) * every) + 1);
    let avgX = 0;
    let avgY = 0;
    const avgRangeLength = Math.max(1, avgRangeEnd - avgRangeStart);

    for (let j = avgRangeStart; j < avgRangeEnd; j++) {
      const d = data[j]!;
      avgX += xAccessor(d, j);
      avgY += yAccessor(d, j);
    }
    avgX /= avgRangeLength;
    avgY /= avgRangeLength;

    const rangeOffs = Math.floor(i * every) + 1;
    const rangeTo = Math.min(n - 1, Math.floor((i + 1) * every) + 1);
    const pointAX = xAccessor(data[a]!, a);
    const pointAY = yAccessor(data[a]!, a);

    let maxArea = -1;
    let nextA = rangeOffs;

    for (let j = rangeOffs; j < rangeTo; j++) {
      const d = data[j]!;
      const px = xAccessor(d, j);
      const py = yAccessor(d, j);
      const area = Math.abs((pointAX - avgX) * (py - pointAY) - (pointAX - px) * (avgY - pointAY));
      if (area > maxArea) {
        maxArea = area;
        nextA = j;
      }
    }

    sampled.push(data[nextA]!);
    a = nextA;
  }

  sampled.push(data[n - 1]!);
  return sampled;
}

export function formatValue(
  value: number | Date | string | null | undefined,
  preset: ValueFormatPreset = "number",
  currency = "USD"
): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "string") return value;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "—";
    if (preset === "date-iso") return value.toISOString().slice(0, 10);
    return value.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }
  if (!Number.isFinite(value)) return "—";

  switch (preset) {
    case "integer":
      return Math.round(value).toLocaleString("en-US");
    case "compact":
      return formatCompactNumber(value);
    case "currency":
      return new Intl.NumberFormat("en-US", {
        style: "currency",
        currency,
        maximumFractionDigits: Math.abs(value) >= 100 ? 0 : 2
      }).format(value);
    case "currency-compact": {
      const sign = value < 0 ? "-" : "";
      const sym = currency === "USD" ? "$" : `${currency} `;
      return `${sign}${sym}${formatCompactNumber(Math.abs(value))}`;
    }
    case "percent":
      return `${(value * (Math.abs(value) <= 1.5 && Math.abs(value) > 0 ? 100 : 1)).toFixed(1)}%`;
    case "bytes": {
      const units = ["B", "KB", "MB", "GB", "TB"];
      let abs = Math.abs(value);
      let idx = 0;
      while (abs >= 1024 && idx < units.length - 1) {
        abs /= 1024;
        idx++;
      }
      return `${value < 0 ? "-" : ""}${abs.toFixed(abs >= 10 || idx === 0 ? 0 : 1)} ${units[idx]}`;
    }
    case "duration-ms":
      if (Math.abs(value) < 1000) return `${value.toFixed(value < 10 ? 1 : 0)}ms`;
      return `${(value / 1000).toFixed(2)}s`;
    case "date-iso":
    case "date-short": {
      const dt = new Date(value);
      return preset === "date-iso"
        ? dt.toISOString().slice(0, 10)
        : dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    }
    case "number":
    default:
      if (Math.abs(value) >= 10_000) return formatCompactNumber(value);
      return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value);
  }
}

function formatCompactNumber(value: number): string {
  const abs = Math.abs(value);
  const sign = value < 0 ? "-" : "";
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(abs >= 1e10 ? 1 : 2).replace(/\.0+$/, "")}B`;
  if (abs >= 1e6) return `${sign}${(abs / 1e6).toFixed(abs >= 1e7 ? 1 : 2).replace(/\.0+$/, "")}M`;
  if (abs >= 1e3) return `${sign}${(abs / 1e3).toFixed(abs >= 1e4 ? 1 : 2).replace(/\.0+$/, "")}K`;
  if (Number.isInteger(value)) return `${value}`;
  return Number(value.toFixed(2)).toString();
}

export interface KdeOptions {
  readonly samples?: number;
  readonly bandwidth?: number;
  readonly domain?: readonly [number, number];
}

export interface KdePoint {
  readonly x: number;
  readonly density: number;
}

/**
 * Computes a smooth Gaussian Kernel Density Estimate (KDE) using Silverman's
 * rule-of-thumb bandwidth (`0.9 * min(stdDev, IQR / 1.34) * n^(-1/5)`).
 */
export function kernelDensityEstimate(
  values: readonly (number | null | undefined)[],
  opts?: KdeOptions
): KdePoint[] {
  const clean: number[] = [];
  for (const v of values) {
    if (isFiniteNumber(v)) clean.push(v);
  }
  if (clean.length === 0) return [];
  clean.sort((a, b) => a - b);

  const n = clean.length;
  const minV = clean[0]!;
  const maxV = clean[n - 1]!;
  const mean = clean.reduce((s, v) => s + v, 0) / n;
  const variance = clean.reduce((s, v) => s + (v - mean) ** 2, 0) / Math.max(1, n - 1);
  const stdDev = Math.sqrt(variance);
  const q1 = quantileSorted(clean, 0.25) ?? minV;
  const q3 = quantileSorted(clean, 0.75) ?? maxV;
  const iqrSpread = (q3 - q1) / 1.34;

  const spread =
    stdDev > 0 && iqrSpread > 0
      ? Math.min(stdDev, iqrSpread)
      : stdDev > 0
        ? stdDev
        : Math.max(1e-3, (maxV - minV) * 0.25 || 1);

  const bw =
    opts?.bandwidth && opts.bandwidth > 0
      ? opts.bandwidth
      : Math.max(1e-3, 0.9 * spread * n ** -0.2);

  const lo = opts?.domain ? opts.domain[0] : minV - bw * 2.2;
  const hi = opts?.domain ? opts.domain[1] : maxV + bw * 2.2;
  const steps = Math.max(8, Math.min(256, opts?.samples ?? 48));
  const invSqrt2Pi = 1 / Math.sqrt(2 * Math.PI);
  const denom = n * bw;

  const out: KdePoint[] = [];
  for (let i = 0; i < steps; i++) {
    const x = steps === 1 ? (lo + hi) / 2 : lo + ((hi - lo) * i) / (steps - 1);
    let sum = 0;
    for (let j = 0; j < n; j++) {
      const z = (x - clean[j]!) / bw;
      sum += invSqrt2Pi * Math.exp(-0.5 * z * z);
    }
    out.push({ x: roundSig(x), density: sum / denom });
  }
  return out;
}
