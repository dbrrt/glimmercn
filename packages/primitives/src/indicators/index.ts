import { isFiniteNumber } from "../array/index.js";

export interface OhlcBar {
  readonly open: number;
  readonly high: number;
  readonly low: number;
  readonly close: number;
  readonly volume?: number;
}

export interface BollingerPoint {
  readonly middle: number | null;
  readonly upper: number | null;
  readonly lower: number | null;
}

export interface MacdPoint {
  readonly macd: number | null;
  readonly signal: number | null;
  readonly histogram: number | null;
}

export interface KagiPoint {
  readonly index: number;
  readonly price: number;
  readonly direction: "up" | "down";
  readonly thick: boolean;
}

export interface RenkoBrick {
  readonly index: number;
  readonly open: number;
  readonly close: number;
  readonly direction: "up" | "down";
}

export interface PointAndFigureColumn {
  readonly columnIndex: number;
  readonly kind: "X" | "O";
  readonly boxes: readonly number[];
}

export function computeSMA(
  values: readonly (number | null | undefined)[],
  period = 14
): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const out: (number | null)[] = new Array(values.length).fill(null);
  let sum = 0;
  let validInWindow = 0;

  for (let i = 0; i < values.length; i++) {
    const curr = values[i];
    if (isFiniteNumber(curr)) {
      sum += curr;
      validInWindow++;
    }
    if (i >= n) {
      const prev = values[i - n];
      if (isFiniteNumber(prev)) {
        sum -= prev;
        validInWindow--;
      }
    }
    if (i >= n - 1 && validInWindow === n) {
      out[i] = sum / n;
    }
  }
  return out;
}

export function computeEMA(
  values: readonly (number | null | undefined)[],
  period = 14
): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const k = 2 / (n + 1);
  const out: (number | null)[] = new Array(values.length).fill(null);

  let ema: number | null = null;
  let seedSum = 0;
  let seedCount = 0;

  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (!isFiniteNumber(v)) continue;

    if (ema === null) {
      seedSum += v;
      seedCount++;
      if (seedCount === n) {
        ema = seedSum / n;
        out[i] = ema;
      }
    } else {
      ema = v * k + ema * (1 - k);
      out[i] = ema;
    }
  }
  return out;
}

export function computeBollingerBands(
  values: readonly (number | null | undefined)[],
  period = 20,
  stdDevMultiplier = 2
): BollingerPoint[] {
  const n = Math.max(2, Math.floor(period));
  const sma = computeSMA(values, n);
  return values.map((_, i) => {
    const mid = sma[i] ?? null;
    if (mid === null || i < n - 1) {
      return { middle: null, upper: null, lower: null };
    }
    let sqSum = 0;
    let count = 0;
    for (let j = i - n + 1; j <= i; j++) {
      const v = values[j];
      if (isFiniteNumber(v)) {
        const diff = v - mid;
        sqSum += diff * diff;
        count++;
      }
    }
    if (count === 0) return { middle: null, upper: null, lower: null };
    const sd = Math.sqrt(sqSum / count);
    return {
      middle: mid,
      upper: mid + stdDevMultiplier * sd,
      lower: mid - stdDevMultiplier * sd
    };
  });
}

export function computeRSI(
  values: readonly (number | null | undefined)[],
  period = 14
): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const out: (number | null)[] = new Array(values.length).fill(null);
  if (values.length <= n) return out;

  let avgGain = 0;
  let avgLoss = 0;
  let changes = 0;

  for (let i = 1; i < values.length; i++) {
    const prev = values[i - 1];
    const curr = values[i];
    if (!isFiniteNumber(prev) || !isFiniteNumber(curr)) continue;
    const diff = curr - prev;
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? -diff : 0;

    if (changes < n) {
      avgGain += gain;
      avgLoss += loss;
      changes++;
      if (changes === n) {
        avgGain /= n;
        avgLoss /= n;
        const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
        out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + rs);
      }
    } else {
      avgGain = (avgGain * (n - 1) + gain) / n;
      avgLoss = (avgLoss * (n - 1) + loss) / n;
      const rs = avgLoss === 0 ? 100 : avgGain / avgLoss;
      out[i] = avgLoss === 0 ? 100 : 100 - 100 / (1 + rs);
    }
  }
  return out;
}

export function computeMACD(
  values: readonly (number | null | undefined)[],
  fastPeriod = 12,
  slowPeriod = 26,
  signalPeriod = 9
): MacdPoint[] {
  const fast = computeEMA(values, fastPeriod);
  const slow = computeEMA(values, slowPeriod);
  const macdLine = values.map((_, i) => {
    const f = fast[i];
    const s = slow[i];
    return f !== null && f !== undefined && s !== null && s !== undefined ? f - s : null;
  });
  const signalLine = computeEMA(macdLine, signalPeriod);

  return values.map((_, i) => {
    const m = macdLine[i] ?? null;
    const sig = signalLine[i] ?? null;
    return {
      macd: m,
      signal: sig,
      histogram: m !== null && sig !== null ? m - sig : null
    };
  });
}

export function computeVWAP(bars: readonly OhlcBar[]): (number | null)[] {
  let cumPV = 0;
  let cumV = 0;
  return bars.map((b) => {
    const typical = (b.high + b.low + b.close) / 3;
    const vol = isFiniteNumber(b.volume) && b.volume > 0 ? b.volume : 1;
    cumPV += typical * vol;
    cumV += vol;
    return cumV > 0 ? cumPV / cumV : null;
  });
}

export function computeHeikinAshi(bars: readonly OhlcBar[]): OhlcBar[] {
  const out: OhlcBar[] = [];
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i]!;
    const haClose = (b.open + b.high + b.low + b.close) / 4;
    const prev = out[i - 1];
    const haOpen = prev ? (prev.open + prev.close) / 2 : (b.open + b.close) / 2;
    const haHigh = Math.max(b.high, haOpen, haClose);
    const haLow = Math.min(b.low, haOpen, haClose);
    out.push({
      open: haOpen,
      high: haHigh,
      low: haLow,
      close: haClose,
      ...(b.volume !== undefined ? { volume: b.volume } : {})
    });
  }
  return out;
}

export function computeKagi(
  closes: readonly number[],
  reversalPct = 0.04
): KagiPoint[] {
  if (closes.length === 0) return [];
  const first = closes[0]!;
  const points: KagiPoint[] = [{ index: 0, price: first, direction: "up", thick: true }];
  let dir: "up" | "down" = "up";
  let extreme = first;
  let prevShoulder = first;
  let prevWaist = first;
  let thick = true;

  for (let i = 1; i < closes.length; i++) {
    const price = closes[i]!;
    if (dir === "up") {
      if (price >= extreme) {
        extreme = price;
        if (price > prevShoulder) thick = true;
        points[points.length - 1] = { index: i, price, direction: "up", thick };
      } else if ((extreme - price) / Math.max(1e-9, extreme) >= reversalPct) {
        prevShoulder = extreme;
        dir = "down";
        extreme = price;
        if (price < prevWaist) thick = false;
        points.push({ index: i, price, direction: "down", thick });
      }
    } else {
      if (price <= extreme) {
        extreme = price;
        if (price < prevWaist) thick = false;
        points[points.length - 1] = { index: i, price, direction: "down", thick };
      } else if ((price - extreme) / Math.max(1e-9, extreme) >= reversalPct) {
        prevWaist = extreme;
        dir = "up";
        extreme = price;
        if (price > prevShoulder) thick = true;
        points.push({ index: i, price, direction: "up", thick });
      }
    }
  }
  return points;
}

export function computeRenko(
  closes: readonly number[],
  brickSize?: number
): RenkoBrick[] {
  if (closes.length === 0) return [];
  let min = closes[0]!;
  let max = closes[0]!;
  for (const c of closes) {
    if (c < min) min = c;
    if (c > max) max = c;
  }
  const size = brickSize && brickSize > 0 ? brickSize : Math.max(1e-6, (max - min) / 14);
  const bricks: RenkoBrick[] = [];
  let anchor = closes[0]!;

  for (let i = 1; i < closes.length; i++) {
    const c = closes[i]!;
    while (c >= anchor + size) {
      bricks.push({ index: i, open: anchor, close: anchor + size, direction: "up" });
      anchor += size;
    }
    while (c <= anchor - size) {
      bricks.push({ index: i, open: anchor, close: anchor - size, direction: "down" });
      anchor -= size;
    }
  }
  return bricks;
}

export function computePointAndFigure(
  closes: readonly number[],
  boxSize?: number,
  reversalBoxes = 3
): PointAndFigureColumn[] {
  if (closes.length === 0) return [];
  let min = closes[0]!;
  let max = closes[0]!;
  for (const c of closes) {
    if (c < min) min = c;
    if (c > max) max = c;
  }
  const size = boxSize && boxSize > 0 ? boxSize : Math.max(1e-6, (max - min) / 18);
  const cols: PointAndFigureColumn[] = [];
  let kind: "X" | "O" = "X";
  let anchorBox = Math.floor(closes[0]! / size) * size;
  let currentBoxes: number[] = [anchorBox];

  for (let i = 1; i < closes.length; i++) {
    const c = closes[i]!;
    if (kind === "X") {
      while (c >= anchorBox + size) {
        anchorBox += size;
        currentBoxes.push(anchorBox);
      }
      if (c <= anchorBox - size * reversalBoxes) {
        cols.push({ columnIndex: cols.length, kind: "X", boxes: currentBoxes });
        kind = "O";
        currentBoxes = [];
        let b = anchorBox - size;
        while (b >= c) {
          currentBoxes.push(b);
          anchorBox = b;
          b -= size;
        }
      }
    } else {
      while (c <= anchorBox - size) {
        anchorBox -= size;
        currentBoxes.push(anchorBox);
      }
      if (c >= anchorBox + size * reversalBoxes) {
        cols.push({ columnIndex: cols.length, kind: "O", boxes: currentBoxes });
        kind = "X";
        currentBoxes = [];
        let b = anchorBox + size;
        while (b <= c) {
          currentBoxes.push(b);
          anchorBox = b;
          b += size;
        }
      }
    }
  }
  if (currentBoxes.length > 0) {
    cols.push({ columnIndex: cols.length, kind, boxes: currentBoxes });
  }
  return cols;
}

export function normalizePercentChange(
  values: readonly (number | null | undefined)[],
  baseIndex = 0
): (number | null)[] {
  let base: number | null = null;
  for (let i = Math.max(0, baseIndex); i < values.length; i++) {
    const v = values[i];
    if (isFiniteNumber(v) && v !== 0) {
      base = v;
      break;
    }
  }
  if (base === null) return values.map(() => null);
  return values.map((v) => (isFiniteNumber(v) ? ((v - base!) / Math.abs(base!)) * 100 : null));
}

export interface StochasticPoint {
  readonly k: number | null;
  readonly d: number | null;
}

export function computeStochastic(
  bars: readonly OhlcBar[],
  kPeriod = 14,
  dPeriod = 3
): StochasticPoint[] {
  const n = Math.max(1, Math.floor(kPeriod));
  const dN = Math.max(1, Math.floor(dPeriod));
  const kValues: (number | null)[] = new Array(bars.length).fill(null);

  for (let i = n - 1; i < bars.length; i++) {
    let highestHigh = -Infinity;
    let lowestLow = Infinity;
    for (let j = i - n + 1; j <= i; j++) {
      const b = bars[j]!;
      if (b.high > highestHigh) highestHigh = b.high;
      if (b.low < lowestLow) lowestLow = b.low;
    }
    const span = highestHigh - lowestLow;
    const close = bars[i]!.close;
    kValues[i] = span <= 0 ? 50 : ((close - lowestLow) / span) * 100;
  }

  const dValues = computeSMA(kValues, dN);
  return bars.map((_, i) => ({
    k: kValues[i] ?? null,
    d: dValues[i] ?? null
  }));
}

export function computeCCI(
  bars: readonly OhlcBar[],
  period = 20
): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const tp = bars.map((b) => (b.high + b.low + b.close) / 3);
  const smaTp = computeSMA(tp, n);

  return tp.map((val, i) => {
    const mean = smaTp[i];
    if (mean === null || mean === undefined || i < n - 1) return null;
    let devSum = 0;
    for (let j = i - n + 1; j <= i; j++) {
      devSum += Math.abs(tp[j]! - mean);
    }
    const meanDev = devSum / n;
    if (meanDev === 0) return 0;
    return (val - mean) / (0.015 * meanDev);
  });
}

export function computeATR(
  bars: readonly OhlcBar[],
  period = 14
): (number | null)[] {
  const n = Math.max(1, Math.floor(period));
  const out: (number | null)[] = new Array(bars.length).fill(null);
  if (bars.length === 0) return out;

  const tr: number[] = bars.map((b, i) => {
    if (i === 0) return b.high - b.low;
    const prevClose = bars[i - 1]!.close;
    return Math.max(
      b.high - b.low,
      Math.abs(b.high - prevClose),
      Math.abs(b.low - prevClose)
    );
  });

  if (bars.length < n) return out;

  let sum = 0;
  for (let i = 0; i < n; i++) sum += tr[i]!;
  let atr = sum / n;
  out[n - 1] = atr;

  for (let i = n; i < bars.length; i++) {
    atr = (atr * (n - 1) + tr[i]!) / n;
    out[i] = atr;
  }
  return out;
}

export interface PsarPoint {
  readonly value: number | null;
  readonly trend: "up" | "down";
}

export function computePSAR(
  bars: readonly OhlcBar[],
  step = 0.02,
  maxStep = 0.2
): PsarPoint[] {
  if (bars.length === 0) return [];
  if (bars.length === 1) {
    return [{ value: bars[0]!.low, trend: "up" }];
  }

  const out: PsarPoint[] = [];
  let bull = bars[1]!.close >= bars[0]!.close;
  let af = step;
  let ep = bull ? Math.max(bars[0]!.high, bars[1]!.high) : Math.min(bars[0]!.low, bars[1]!.low);
  let sar = bull ? bars[0]!.low : bars[0]!.high;
  out.push({ value: sar, trend: bull ? "up" : "down" });

  for (let i = 1; i < bars.length; i++) {
    const b = bars[i]!;
    const prev = bars[i - 1]!;
    sar = sar + af * (ep - sar);

    if (bull) {
      sar = Math.min(sar, prev.low, i >= 2 ? bars[i - 2]!.low : prev.low);
      if (b.low < sar) {
        bull = false;
        sar = ep;
        ep = b.low;
        af = step;
      } else {
        if (b.high > ep) {
          ep = b.high;
          af = Math.min(maxStep, af + step);
        }
      }
    } else {
      sar = Math.max(sar, prev.high, i >= 2 ? bars[i - 2]!.high : prev.high);
      if (b.high > sar) {
        bull = true;
        sar = ep;
        ep = b.high;
        af = step;
      } else {
        if (b.low < ep) {
          ep = b.low;
          af = Math.min(maxStep, af + step);
        }
      }
    }

    out.push({ value: sar, trend: bull ? "up" : "down" });
  }
  return out;
}

export interface IchimokuPoint {
  readonly tenkan: number | null;
  readonly kijun: number | null;
  readonly senkouA: number | null;
  readonly senkouB: number | null;
  readonly chikou: number | null;
}

function midpointRange(bars: readonly OhlcBar[], start: number, end: number): number {
  let hi = -Infinity;
  let lo = Infinity;
  for (let i = start; i <= end; i++) {
    const b = bars[i]!;
    if (b.high > hi) hi = b.high;
    if (b.low < lo) lo = b.low;
  }
  return (hi + lo) / 2;
}

export function computeIchimoku(
  bars: readonly OhlcBar[],
  tenkanPeriod = 9,
  kijunPeriod = 26,
  senkouBPeriod = 52,
  displacement = 0
): IchimokuPoint[] {
  const tP = Math.max(1, Math.floor(tenkanPeriod));
  const kP = Math.max(1, Math.floor(kijunPeriod));
  const bP = Math.max(1, Math.floor(senkouBPeriod));
  const shift = Math.max(0, Math.floor(displacement));

  const tenkanArr: (number | null)[] = new Array(bars.length).fill(null);
  const kijunArr: (number | null)[] = new Array(bars.length).fill(null);
  const rawSenkouA: (number | null)[] = new Array(bars.length).fill(null);
  const rawSenkouB: (number | null)[] = new Array(bars.length).fill(null);

  for (let i = 0; i < bars.length; i++) {
    if (i >= tP - 1) {
      tenkanArr[i] = midpointRange(bars, i - tP + 1, i);
    }
    if (i >= kP - 1) {
      kijunArr[i] = midpointRange(bars, i - kP + 1, i);
    }
    if (tenkanArr[i] !== null && kijunArr[i] !== null) {
      rawSenkouA[i] = (tenkanArr[i]! + kijunArr[i]!) / 2;
    }
    if (i >= bP - 1) {
      rawSenkouB[i] = midpointRange(bars, i - bP + 1, i);
    }
  }

  return bars.map((_, i) => {
    const srcIdx = i - shift;
    const chikouIdx = i + shift;
    return {
      tenkan: tenkanArr[i] ?? null,
      kijun: kijunArr[i] ?? null,
      senkouA: srcIdx >= 0 ? (rawSenkouA[srcIdx] ?? null) : null,
      senkouB: srcIdx >= 0 ? (rawSenkouB[srcIdx] ?? null) : null,
      chikou: chikouIdx < bars.length ? bars[chikouIdx]!.close : null
    };
  });
}

export interface PivotPoint {
  readonly pivot: number | null;
  readonly r1: number | null;
  readonly s1: number | null;
  readonly r2: number | null;
  readonly s2: number | null;
  readonly r3: number | null;
  readonly s3: number | null;
}

export function computePivotPoints(
  bars: readonly OhlcBar[],
  period = 1
): PivotPoint[] {
  const n = Math.max(1, Math.floor(period));
  const out: PivotPoint[] = [];

  for (let i = 0; i < bars.length; i++) {
    if (i < n) {
      out.push({ pivot: null, r1: null, s1: null, r2: null, s2: null, r3: null, s3: null });
      continue;
    }
    const blockIdx = Math.floor(i / n);
    const prevEnd = blockIdx * n - 1;
    const prevStart = Math.max(0, prevEnd - n + 1);
    let hi = -Infinity;
    let lo = Infinity;
    for (let j = prevStart; j <= prevEnd; j++) {
      const b = bars[j]!;
      if (b.high > hi) hi = b.high;
      if (b.low < lo) lo = b.low;
    }
    const close = bars[prevEnd]!.close;
    const pivot = (hi + lo + close) / 3;
    const span = hi - lo;
    out.push({
      pivot,
      r1: 2 * pivot - lo,
      s1: 2 * pivot - hi,
      r2: pivot + span,
      s2: pivot - span,
      r3: hi + 2 * (pivot - lo),
      s3: lo - 2 * (hi - pivot)
    });
  }
  return out;
}

export function computeAwesomeOscillator(
  bars: readonly OhlcBar[],
  fastPeriod = 5,
  slowPeriod = 34
): (number | null)[] {
  const midpoints = bars.map((b) => (b.high + b.low) / 2);
  const fast = computeSMA(midpoints, fastPeriod);
  const slow = computeSMA(midpoints, slowPeriod);
  return bars.map((_, i) => {
    const f = fast[i];
    const s = slow[i];
    return f !== null && f !== undefined && s !== null && s !== undefined ? f - s : null;
  });
}

export function computeAccelerationBands(
  bars: readonly OhlcBar[],
  period = 20,
  widthFactor = 4
): BollingerPoint[] {
  const n = Math.max(1, Math.floor(period));
  const rawUpper = bars.map((b) => {
    const denom = b.high + b.low;
    if (denom === 0) return b.high;
    return b.high * (1 + widthFactor * ((b.high - b.low) / denom));
  });
  const rawLower = bars.map((b) => {
    const denom = b.high + b.low;
    if (denom === 0) return b.low;
    return b.low * (1 - widthFactor * ((b.high - b.low) / denom));
  });
  const closes = bars.map((b) => b.close);

  const upper = computeSMA(rawUpper, n);
  const middle = computeSMA(closes, n);
  const lower = computeSMA(rawLower, n);

  return bars.map((_, i) => ({
    middle: middle[i] ?? null,
    upper: upper[i] ?? null,
    lower: lower[i] ?? null
  }));
}

export function computeOBV(bars: readonly OhlcBar[]): number[] {
  if (bars.length === 0) return [];
  const out: number[] = [isFiniteNumber(bars[0]!.volume) ? bars[0]!.volume : 0];
  for (let i = 1; i < bars.length; i++) {
    const prev = out[i - 1]!;
    const vol = isFiniteNumber(bars[i]!.volume) ? bars[i]!.volume! : 0;
    if (bars[i]!.close > bars[i - 1]!.close) {
      out.push(prev + vol);
    } else if (bars[i]!.close < bars[i - 1]!.close) {
      out.push(prev - vol);
    } else {
      out.push(prev);
    }
  }
  return out;
}

export function computeCumulativeSum(
  values: readonly (number | null | undefined)[]
): (number | null)[] {
  let acc = 0;
  return values.map((v) => {
    if (!isFiniteNumber(v)) return null;
    acc += v;
    return acc;
  });
}

export type StockDataGrouping = "none" | "day" | "week" | "month";

export interface GroupOhlcOptions {
  readonly xField?: string;
  readonly openField?: string;
  readonly highField?: string;
  readonly lowField?: string;
  readonly closeField?: string;
  readonly volumeField?: string;
  readonly unit: Exclude<StockDataGrouping, "none">;
}

function formatGroupingBucket(raw: unknown, index: number, unit: "day" | "week" | "month"): string {
  const ms =
    typeof raw === "number" && Number.isFinite(raw)
      ? raw
      : typeof raw === "string"
        ? Date.parse(raw)
        : NaN;
  if (!Number.isFinite(ms)) {
    const size = unit === "day" ? 1 : unit === "week" ? 5 : 20;
    return `P${Math.floor(index / size) + 1}`;
  }
  const d = new Date(ms);
  const year = d.getUTCFullYear();
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  if (unit === "day") return `${year}-${month}-${day}`;
  if (unit === "month") return `${year}-${month}`;
  // ISO week start (Monday)
  const dayOfWeek = (d.getUTCDay() + 6) % 7;
  const monday = new Date(Date.UTC(year, d.getUTCMonth(), d.getUTCDate() - dayOfWeek));
  return `${monday.getUTCFullYear()}-${String(monday.getUTCMonth() + 1).padStart(2, "0")}-${String(monday.getUTCDate()).padStart(2, "0")}`;
}

export function groupOhlcBars<T extends Record<string, unknown>>(
  rows: readonly T[],
  options: GroupOhlcOptions
): Record<string, unknown>[] {
  const xField = options.xField ?? "date";
  const openField = options.openField ?? "open";
  const highField = options.highField ?? "high";
  const lowField = options.lowField ?? "low";
  const closeField = options.closeField ?? "close";
  const volumeField = options.volumeField ?? "volume";

  const buckets = new Map<string, Record<string, unknown>[]>();
  rows.forEach((row, idx) => {
    const key = formatGroupingBucket(row[xField], idx, options.unit);
    const list = buckets.get(key);
    if (list) list.push(row);
    else buckets.set(key, [row]);
  });

  const out: Record<string, unknown>[] = [];
  for (const [bucketKey, group] of buckets.entries()) {
    const first = group[0]!;
    const last = group[group.length - 1]!;
    const merged: Record<string, unknown> = { ...last };
    const open = isFiniteNumber(first[openField])
      ? first[openField]
      : isFiniteNumber(first[closeField])
        ? first[closeField]
        : 0;
    const close = isFiniteNumber(last[closeField]) ? last[closeField] : open;
    let high = -Infinity;
    let low = Infinity;
    let volumeSum = 0;
    let hasVolume = false;

    for (const r of group) {
      const c = isFiniteNumber(r[closeField]) ? r[closeField] : close;
      const o = isFiniteNumber(r[openField]) ? r[openField] : c;
      const h = isFiniteNumber(r[highField]) ? r[highField] : Math.max(o, c);
      const l = isFiniteNumber(r[lowField]) ? r[lowField] : Math.min(o, c);
      if (h > high) high = h;
      if (l < low) low = l;
      if (isFiniteNumber(r[volumeField])) {
        volumeSum += r[volumeField];
        hasVolume = true;
      }
    }

    merged[xField] = bucketKey;
    merged[openField] = open;
    merged[highField] = Math.max(high, open, close);
    merged[lowField] = Math.min(low, open, close);
    merged[closeField] = close;
    if (hasVolume) merged[volumeField] = volumeSum;
    out.push(merged);
  }
  return out;
}
