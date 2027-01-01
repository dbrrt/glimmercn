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
