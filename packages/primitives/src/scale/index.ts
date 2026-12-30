import { formatValue, niceDomain, niceTicks, quantileSorted, type ValueFormatPreset } from "../array/index.js";

export interface ContinuousScaleOptions<TDomain extends number | Date = number> {
  readonly domain: readonly [TDomain, TDomain];
  readonly range: readonly [number, number];
  readonly clamp?: boolean;
  readonly nice?: boolean | number;
  readonly format?: ValueFormatPreset;
}

export interface ContinuousScale<TDomain extends number | Date = number> {
  (value: TDomain): number;
  invert(pixel: number): TDomain;
  domain(): readonly [TDomain, TDomain];
  range(): readonly [number, number];
  ticks(count?: number): TDomain[];
  tickFormat(count?: number, preset?: ValueFormatPreset): (value: TDomain) => string;
  clamp(): boolean;
  readonly invalidLogDomain?: boolean;
  copy(overrides?: Partial<ContinuousScaleOptions<TDomain>>): ContinuousScale<TDomain>;
}

function clampUnit(t: number, shouldClamp: boolean): number {
  if (!Number.isFinite(t)) return 0;
  if (!shouldClamp) return t;
  return Math.max(0, Math.min(1, t));
}

function buildNumericScale(
  opts: ContinuousScaleOptions<number>,
  forwardTransform: (x: number) => number,
  inverseTransform: (u: number) => number,
  customTicks?: (d0: number, d1: number, count: number) => number[],
  invalidLogDomain = false
): ContinuousScale<number> {
  const shouldClamp = opts.clamp ?? false;
  const rawD0 = Number.isFinite(opts.domain[0]) ? opts.domain[0] : 0;
  const rawD1 = Number.isFinite(opts.domain[1]) ? opts.domain[1] : 1;

  const [d0, d1] =
    opts.nice
      ? niceDomain(rawD0, rawD1, typeof opts.nice === "number" ? opts.nice : 5)
      : rawD0 === rawD1
        ? [rawD0 - (Math.abs(rawD0) * 0.1 || 1), rawD1 + (Math.abs(rawD1) * 0.1 || 1)]
        : [rawD0, rawD1];

  const [r0, r1] = opts.range;
  const t0 = forwardTransform(d0);
  const t1 = forwardTransform(d1);
  const spanT = t1 - t0;
  const spanR = r1 - r0;

  const fn = ((value: number): number => {
    if (!Number.isFinite(value)) return r0;
    if (Math.abs(spanT) < 1e-15) return r0 + spanR * 0.5;
    const u = clampUnit((forwardTransform(value) - t0) / spanT, shouldClamp);
    return r0 + u * spanR;
  }) as ContinuousScale<number>;

  fn.invert = (pixel: number): number => {
    if (!Number.isFinite(pixel) || Math.abs(spanR) < 1e-15) return d0;
    const u = clampUnit((pixel - r0) / spanR, shouldClamp);
    return inverseTransform(t0 + u * spanT);
  };

  fn.domain = () => [d0, d1] as const;
  fn.range = () => [r0, r1] as const;
  fn.clamp = () => shouldClamp;
  if (invalidLogDomain) {
    (fn as { invalidLogDomain?: boolean }).invalidLogDomain = true;
  }

  fn.ticks = (count = 5): number[] => {
    if (customTicks) return customTicks(d0, d1, count);
    return niceTicks(d0, d1, count);
  };

  fn.tickFormat = (_count = 5, preset?: ValueFormatPreset) => {
    const activePreset = preset ?? opts.format ?? "number";
    return (v: number) => formatValue(v, activePreset);
  };

  fn.copy = (overrides?: Partial<ContinuousScaleOptions<number>>) =>
    buildNumericScale(
      { ...opts, domain: [d0, d1], ...overrides },
      forwardTransform,
      inverseTransform,
      customTicks,
      invalidLogDomain
    );

  return fn;
}

export function scaleLinear(opts: ContinuousScaleOptions<number>): ContinuousScale<number> {
  return buildNumericScale(
    opts,
    (x) => x,
    (u) => u
  );
}

export function scalePow(
  opts: ContinuousScaleOptions<number> & { readonly exponent?: number }
): ContinuousScale<number> {
  const exp = opts.exponent ?? 1;
  const forward = (x: number) => (x < 0 ? -((-x) ** exp) : x ** exp);
  const inverse = (u: number) => (u < 0 ? -((-u) ** (1 / exp)) : u ** (1 / exp));
  return buildNumericScale(opts, forward, inverse);
}

export function scaleSqrt(opts: ContinuousScaleOptions<number>): ContinuousScale<number> {
  return scalePow({ ...opts, exponent: 0.5 });
}

function symlogForward(constant: number) {
  return (x: number) => Math.sign(x) * Math.log1p(Math.abs(x / constant));
}

function symlogInverse(constant: number) {
  return (u: number) => Math.sign(u) * Math.expm1(Math.abs(u)) * constant;
}

function buildSymlogTicks(constant: number) {
  const fwd = symlogForward(constant);
  return (d0: number, d1: number, count: number): number[] => {
    const lo = Math.min(d0, d1);
    const hi = Math.max(d0, d1);
    const safeCount = Math.max(2, Math.floor(count));
    if (Math.max(Math.abs(lo), Math.abs(hi)) <= constant * 4) {
      return niceTicks(d0, d1, safeCount);
    }

    const candidates = new Set<number>();
    if (lo <= 0 && hi >= 0) candidates.add(0);

    const addSignedDecades = (maxMag: number, sign: 1 | -1) => {
      if (maxMag <= 0) return;
      const minExp = Math.floor(Math.log10(Math.max(1e-9, constant)));
      const maxExp = Math.ceil(Math.log10(maxMag));
      for (let p = minExp; p <= maxExp; p++) {
        const basePow = 10 ** p;
        for (const mult of [1, 2, 5]) {
          const val = Number((sign * mult * basePow).toPrecision(10));
          if (val >= lo - 1e-9 && val <= hi + 1e-9) {
            candidates.add(val);
          }
        }
      }
    };

    if (hi > 0) addSignedDecades(hi, 1);
    if (lo < 0) addSignedDecades(Math.abs(lo), -1);
    candidates.add(Number(lo.toPrecision(10)));
    candidates.add(Number(hi.toPrecision(10)));

    const sorted = [...candidates].sort((a, b) => a - b);
    if (sorted.length <= safeCount + 1) {
      return d0 > d1 ? sorted.reverse() : sorted;
    }

    const uLo = fwd(lo);
    const uHi = fwd(hi);
    const spanU = uHi - uLo;
    if (Math.abs(spanU) < 1e-12) return [lo];

    // Pick candidates closest to evenly spaced targets in symlog space
    const chosen: number[] = [];
    const minGapU = spanU / (safeCount + 1.4);
    for (let i = 0; i <= safeCount; i++) {
      const targetU = uLo + (spanU * i) / safeCount;
      let best = sorted[0]!;
      let bestDist = Infinity;
      for (const cand of sorted) {
        const dist = Math.abs(fwd(cand) - targetU);
        if (dist < bestDist) {
          bestDist = dist;
          best = cand;
        }
      }
      if (chosen.length === 0) {
        chosen.push(best);
      } else {
        const prev = chosen[chosen.length - 1]!;
        if (best !== prev) {
          if (Math.abs(fwd(best) - fwd(prev)) >= minGapU) {
            chosen.push(best);
          } else if (i === safeCount) {
            // Ensure upper domain anchor replaces cramped penultimate tick
            chosen[chosen.length - 1] = best;
          }
        }
      }
    }

    return d0 > d1 ? chosen.reverse() : chosen;
  };
}

export function scaleSymlog(
  opts: ContinuousScaleOptions<number> & { readonly constant?: number }
): ContinuousScale<number> {
  const c = opts.constant && opts.constant > 0 ? opts.constant : 1;
  return buildNumericScale(opts, symlogForward(c), symlogInverse(c), buildSymlogTicks(c));
}

export function scaleLog(
  opts: ContinuousScaleOptions<number> & { readonly base?: number }
): ContinuousScale<number> {
  const base = opts.base && opts.base > 1 ? opts.base : 10;
  const [d0, d1] = opts.domain;
  // Guard invalid zero-crossing or zero-bound log domains by falling back safely to symlog
  if (d0 === 0 || d1 === 0 || (d0 < 0 && d1 > 0) || (d0 > 0 && d1 < 0)) {
    return buildNumericScale(
      { ...opts, nice: false },
      symlogForward(1),
      symlogInverse(1),
      buildSymlogTicks(1),
      true
    );
  }
  const sign = d0 < 0 ? -1 : 1;
  const logBase = Math.log(base);
  const forward = (x: number) => sign * (Math.log(Math.max(1e-15, sign * x)) / logBase);
  const inverse = (u: number) => sign * base ** (sign * u);

  const logTicks = (lo: number, hi: number, count: number): number[] => {
    const a = Math.min(Math.abs(lo), Math.abs(hi));
    const b = Math.max(Math.abs(lo), Math.abs(hi));
    const p0 = Math.floor(Math.log(a) / logBase);
    const p1 = Math.ceil(Math.log(b) / logBase);
    const powers: number[] = [];
    for (let p = p0; p <= p1; p++) {
      const val = sign * base ** p;
      const minBound = Math.min(lo, hi);
      const maxBound = Math.max(lo, hi);
      if (val >= minBound * 0.999999 && val <= maxBound * 1.000001) {
        powers.push(Number(val.toPrecision(10)));
      }
      if (base === 10 && p1 - p0 <= Math.max(2, Math.floor(count / 2))) {
        for (const mult of [2, 5]) {
          const sub = sign * mult * base ** p;
          if (sub >= minBound && sub <= maxBound) {
            powers.push(Number(sub.toPrecision(10)));
          }
        }
      }
    }
    if (powers.length < 2) {
      return niceTicks(lo, hi, count);
    }
    powers.sort((x, y) => x - y);
    return lo > hi ? powers.reverse() : powers;
  };

  return buildNumericScale({ ...opts, nice: false }, forward, inverse, logTicks);
}

const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const MONTH = 30 * DAY;
const YEAR = 365 * DAY;

const TIME_INTERVALS: readonly number[] = [
  SECOND,
  5 * SECOND,
  15 * SECOND,
  30 * SECOND,
  MINUTE,
  5 * MINUTE,
  15 * MINUTE,
  30 * MINUTE,
  HOUR,
  3 * HOUR,
  6 * HOUR,
  12 * HOUR,
  DAY,
  2 * DAY,
  7 * DAY,
  14 * DAY,
  MONTH,
  3 * MONTH,
  6 * MONTH,
  YEAR,
  2 * YEAR,
  5 * YEAR,
  10 * YEAR
];

function buildTemporalScale(
  opts: ContinuousScaleOptions<Date>,
  utc: boolean
): ContinuousScale<Date> {
  const shouldClamp = opts.clamp ?? false;
  const raw0 = opts.domain[0] instanceof Date ? opts.domain[0].getTime() : Number(opts.domain[0]);
  const raw1 = opts.domain[1] instanceof Date ? opts.domain[1].getTime() : Number(opts.domain[1]);
  const t0 = Number.isFinite(raw0) ? raw0 : Date.UTC(2026, 0, 1);
  const t1 = Number.isFinite(raw1) ? (raw1 === t0 ? t0 + DAY : raw1) : t0 + DAY;
  const [r0, r1] = opts.range;
  const spanT = t1 - t0;
  const spanR = r1 - r0;

  const fn = ((value: Date): number => {
    const ms = value instanceof Date ? value.getTime() : Number(value);
    if (!Number.isFinite(ms) || Math.abs(spanT) < 1e-9) return r0;
    const u = clampUnit((ms - t0) / spanT, shouldClamp);
    return r0 + u * spanR;
  }) as ContinuousScale<Date>;

  fn.invert = (pixel: number): Date => {
    if (!Number.isFinite(pixel) || Math.abs(spanR) < 1e-9) return new Date(t0);
    const u = clampUnit((pixel - r0) / spanR, shouldClamp);
    return new Date(t0 + u * spanT);
  };

  fn.domain = () => [new Date(t0), new Date(t1)] as const;
  fn.range = () => [r0, r1] as const;
  fn.clamp = () => shouldClamp;

  fn.ticks = (count = 6): Date[] => {
    const safeCount = Math.max(2, count);
    const lo = Math.min(t0, t1);
    const hi = Math.max(t0, t1);
    const targetStep = (hi - lo) / safeCount;

    let chosenStep = TIME_INTERVALS[TIME_INTERVALS.length - 1]!;
    for (const candidate of TIME_INTERVALS) {
      if (candidate >= targetStep * 0.75) {
        chosenStep = candidate;
        break;
      }
    }

    const result: Date[] = [];
    if (chosenStep >= MONTH && chosenStep < YEAR) {
      const monthStep = Math.max(1, Math.round(chosenStep / MONTH));
      const start = new Date(lo);
      let y = utc ? start.getUTCFullYear() : start.getFullYear();
      let m = utc ? start.getUTCMonth() : start.getMonth();
      m = Math.floor(m / monthStep) * monthStep;
      for (let guard = 0; guard < 500; guard++) {
        const dt = utc ? new Date(Date.UTC(y, m, 1)) : new Date(y, m, 1);
        const ms = dt.getTime();
        if (ms > hi) break;
        if (ms >= lo) result.push(dt);
        m += monthStep;
        if (m >= 12) {
          y += Math.floor(m / 12);
          m %= 12;
        }
      }
    } else if (chosenStep >= YEAR) {
      const yearStep = Math.max(1, Math.round(chosenStep / YEAR));
      const start = new Date(lo);
      let y = utc ? start.getUTCFullYear() : start.getFullYear();
      y = Math.floor(y / yearStep) * yearStep;
      for (let guard = 0; guard < 500; guard++) {
        const dt = utc ? new Date(Date.UTC(y, 0, 1)) : new Date(y, 0, 1);
        const ms = dt.getTime();
        if (ms > hi) break;
        if (ms >= lo) result.push(dt);
        y += yearStep;
      }
    } else {
      const firstTick = Math.ceil(lo / chosenStep) * chosenStep;
      for (let ms = firstTick; ms <= hi && result.length < 500; ms += chosenStep) {
        result.push(new Date(ms));
      }
    }

    if (result.length === 0) result.push(new Date(lo));
    return t0 > t1 ? result.reverse() : result;
  };

  fn.tickFormat = (_count = 6, preset?: ValueFormatPreset) => {
    const span = Math.abs(t1 - t0);
    return (dt: Date) => {
      if (preset) return formatValue(dt, preset);
      const tz = utc ? "UTC" : undefined;
      if (span < 2 * MINUTE) {
        return dt.toLocaleTimeString("en-US", { minute: "2-digit", second: "2-digit", timeZone: tz });
      }
      if (span < 2 * DAY) {
        return dt.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: tz });
      }
      if (span < 180 * DAY) {
        return dt.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: tz });
      }
      if (span < 4 * YEAR) {
        return dt.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: tz });
      }
      return dt.toLocaleDateString("en-US", { year: "numeric", timeZone: tz });
    };
  };

  fn.copy = (overrides?: Partial<ContinuousScaleOptions<Date>>) =>
    buildTemporalScale({ ...opts, domain: [new Date(t0), new Date(t1)], ...overrides }, utc);

  return fn;
}

export function scaleTime(opts: ContinuousScaleOptions<Date>): ContinuousScale<Date> {
  return buildTemporalScale(opts, false);
}

export function scaleUtc(opts: ContinuousScaleOptions<Date>): ContinuousScale<Date> {
  return buildTemporalScale(opts, true);
}

export interface BandScaleOptions<T extends string | number> {
  readonly domain: readonly T[];
  readonly range: readonly [number, number];
  readonly paddingInner?: number;
  readonly paddingOuter?: number;
  readonly align?: number;
  readonly round?: boolean;
}

export interface BandScale<T extends string | number> {
  (value: T): number | undefined;
  center(value: T): number | undefined;
  domain(): readonly T[];
  range(): readonly [number, number];
  bandwidth(): number;
  step(): number;
  invertIndex(pixel: number): number;
}

export function scaleBand<T extends string | number>(opts: BandScaleOptions<T>): BandScale<T> {
  const uniqueDomain: T[] = [];
  const indexMap = new Map<T, number>();
  for (const item of opts.domain) {
    if (!indexMap.has(item)) {
      indexMap.set(item, uniqueDomain.length);
      uniqueDomain.push(item);
    }
  }

  const n = uniqueDomain.length;
  const [r0, r1] = opts.range;
  const reverse = r1 < r0;
  let start = reverse ? r1 : r0;
  const stop = reverse ? r0 : r1;

  const paddingInner = Math.max(0, Math.min(0.95, opts.paddingInner ?? 0.2));
  const paddingOuter = Math.max(0, Math.min(0.95, opts.paddingOuter ?? 0.1));
  const align = Math.max(0, Math.min(1, opts.align ?? 0.5));
  const round = opts.round ?? false;

  let step = n > 0 ? (stop - start) / Math.max(1, n - paddingInner + paddingOuter * 2) : 0;
  if (round) step = Math.floor(step);
  start += (stop - start - step * (n - paddingInner)) * align;
  let bandwidth = step * (1 - paddingInner);
  if (round) {
    start = Math.round(start);
    bandwidth = Math.round(bandwidth);
  }

  const positions = uniqueDomain.map((_, i) => start + step * i);
  if (reverse) positions.reverse();

  const fn = ((value: T): number | undefined => {
    const idx = indexMap.get(value);
    return idx !== undefined ? positions[idx] : undefined;
  }) as BandScale<T>;

  fn.center = (value: T): number | undefined => {
    const pos = fn(value);
    return pos !== undefined ? pos + bandwidth / 2 : undefined;
  };
  fn.domain = () => uniqueDomain;
  fn.range = () => [r0, r1] as const;
  fn.bandwidth = () => Math.max(0, bandwidth);
  fn.step = () => step;
  fn.invertIndex = (pixel: number): number => {
    if (n === 0) return -1;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < n; i++) {
      const center = (positions[i] ?? 0) + bandwidth / 2;
      const dist = Math.abs(pixel - center);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  return fn;
}

export interface PointScaleOptions<T extends string | number> {
  readonly domain: readonly T[];
  readonly range: readonly [number, number];
  readonly padding?: number;
  readonly align?: number;
  readonly round?: boolean;
}

export type PointScale<T extends string | number> = BandScale<T>;

export function scalePoint<T extends string | number>(opts: PointScaleOptions<T>): PointScale<T> {
  return scaleBand({
    domain: opts.domain,
    range: opts.range,
    paddingInner: 1,
    paddingOuter: opts.padding ?? 0.5,
    align: opts.align ?? 0.5,
    round: opts.round ?? false
  });
}

export interface OrdinalScaleOptions<T extends string | number, R> {
  readonly domain: readonly T[];
  readonly range: readonly R[];
  readonly unknown?: R;
}

export interface OrdinalScale<T extends string | number, R> {
  (value: T): R;
  domain(): readonly T[];
  range(): readonly R[];
}

export function scaleOrdinal<T extends string | number, R>(opts: OrdinalScaleOptions<T, R>): OrdinalScale<T, R> {
  const map = new Map<T, number>();
  const dom: T[] = [];
  for (const d of opts.domain) {
    if (!map.has(d)) {
      map.set(d, dom.length);
      dom.push(d);
    }
  }
  const rng = opts.range;

  const fn = ((value: T): R => {
    let idx = map.get(value);
    if (idx === undefined) {
      if (opts.unknown !== undefined) return opts.unknown;
      idx = dom.length;
      map.set(value, idx);
      dom.push(value);
    }
    return rng[idx % rng.length]!;
  }) as OrdinalScale<T, R>;

  fn.domain = () => dom;
  fn.range = () => rng;
  return fn;
}

export interface QuantizeScaleOptions<R> {
  readonly domain: readonly [number, number];
  readonly range: readonly R[];
}

export interface QuantizeScale<R> {
  (value: number): R;
  thresholds(): readonly number[];
  invertExtent(bucketValue: R): [number, number] | undefined;
}

export function scaleQuantize<R>(opts: QuantizeScaleOptions<R>): QuantizeScale<R> {
  const [d0, d1] = opts.domain;
  const n = Math.max(1, opts.range.length);
  const step = (d1 - d0) / n;
  const thresholds: number[] = [];
  for (let i = 1; i < n; i++) {
    thresholds.push(d0 + step * i);
  }

  const fn = ((value: number): R => {
    let idx = 0;
    while (idx < thresholds.length && value >= thresholds[idx]!) {
      idx++;
    }
    return opts.range[Math.min(opts.range.length - 1, idx)]!;
  }) as QuantizeScale<R>;

  fn.thresholds = () => thresholds;
  fn.invertExtent = (bucketValue: R) => {
    const idx = opts.range.indexOf(bucketValue);
    if (idx < 0) return undefined;
    const lo = idx === 0 ? d0 : thresholds[idx - 1]!;
    const hi = idx >= thresholds.length ? d1 : thresholds[idx]!;
    return [lo, hi];
  };
  return fn;
}

export interface QuantileScaleOptions<R> {
  readonly domain: readonly number[];
  readonly range: readonly R[];
}

export function scaleQuantile<R>(opts: QuantileScaleOptions<R>): QuantizeScale<R> {
  const sorted = opts.domain.filter(Number.isFinite).sort((a, b) => a - b);
  const n = Math.max(1, opts.range.length);
  const thresholds: number[] = [];
  for (let i = 1; i < n; i++) {
    thresholds.push(quantileSorted(sorted, i / n) ?? 0);
  }

  const fn = ((value: number): R => {
    let idx = 0;
    while (idx < thresholds.length && value >= thresholds[idx]!) {
      idx++;
    }
    return opts.range[Math.min(opts.range.length - 1, idx)]!;
  }) as QuantizeScale<R>;

  fn.thresholds = () => thresholds;
  fn.invertExtent = (bucketValue: R) => {
    const idx = opts.range.indexOf(bucketValue);
    if (idx < 0 || sorted.length === 0) return undefined;
    const lo = idx === 0 ? sorted[0]! : thresholds[idx - 1]!;
    const hi = idx >= thresholds.length ? sorted[sorted.length - 1]! : thresholds[idx]!;
    return [lo, hi];
  };
  return fn;
}

export interface ThresholdScaleOptions<D extends number | Date, R> {
  readonly domain: readonly D[];
  readonly range: readonly R[];
}

export function scaleThreshold<D extends number | Date, R>(
  opts: ThresholdScaleOptions<D, R>
): (value: D) => R {
  const numericThresholds = opts.domain.map((d) => (d instanceof Date ? d.getTime() : d));
  return (value: D): R => {
    const v = value instanceof Date ? value.getTime() : value;
    let idx = 0;
    while (idx < numericThresholds.length && v >= numericThresholds[idx]!) {
      idx++;
    }
    return opts.range[Math.min(opts.range.length - 1, idx)]!;
  };
}
