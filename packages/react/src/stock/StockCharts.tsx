import React, { useEffect, useMemo, useState } from "react";
import {
  areaPath,
  computeAccelerationBands,
  computeATR,
  computeAwesomeOscillator,
  computeBollingerBands,
  computeCCI,
  computeCumulativeSum,
  computeEMA,
  computeHeikinAshi,
  computeIchimoku,
  computeKagi,
  computeMACD,
  computeOBV,
  computePivotPoints,
  computePointAndFigure,
  computePSAR,
  computeRenko,
  computeRSI,
  computeSMA,
  computeStochastic,
  computeVWAP,
  formatValue,
  groupOhlcBars,
  isFiniteNumber,
  linePath,
  niceTicks,
  normalizePercentChange,
  scaleLinear,
  type OhlcBar,
  type StockDataGrouping
} from "@glimmercn/primitives";
import {
  computeChartDigest,
  type ChartSpec,
  type DigestOptions,
  type StockFlagSpec,
  type StockIndicatorType
} from "@glimmercn/digest";
import {
  ChartRoot,
  IDLE_INTERACTION,
  resolveThemeTokens,
  solveAutoMargins
} from "../context/ChartContext.js";
import { RenderTooltipOverlay } from "../interaction/Overlays.js";
import { clampNormalizedRange, useChartDashboard } from "../dashboard/DashboardProvider.js";

export type StockSeriesMode =
  | "candlestick"
  | "ohlc"
  | "hollowCandlestick"
  | "heikinAshi"
  | "line"
  | "area"
  | "kagi"
  | "renko"
  | "pointAndFigure";

export type StockRangePreset = "1M" | "3M" | "6M" | "YTD" | "1Y" | "All";

export interface StockCompareSeries {
  readonly id?: string;
  readonly field: string;
  readonly label?: string;
  readonly color?: string;
  readonly data?: readonly Record<string, unknown>[];
}

export interface StockChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly xField?: string;
  readonly openField?: string;
  readonly highField?: string;
  readonly lowField?: string;
  readonly closeField?: string;
  readonly volumeField?: string;
  readonly defaultSeriesMode?: StockSeriesMode;
  readonly indicators?: readonly StockIndicatorType[];
  readonly stockFlags?: readonly StockFlagSpec[];
  readonly compareSeries?: readonly StockCompareSeries[];
  readonly comparePercent?: boolean;
  readonly showVolume?: boolean;
  readonly dataGrouping?: StockDataGrouping;
  readonly showGroupingSelector?: boolean;
  readonly showRangeSelector?: boolean;
  readonly showNavigator?: boolean;
  readonly rangeSyncId?: string;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}

function num(row: Record<string, unknown> | undefined, field: string, fallback = 0): number {
  if (!row) return fallback;
  const v = row[field];
  return isFiniteNumber(v) ? v : fallback;
}

function parseDateMs(raw: unknown): number | null {
  if (typeof raw === "number" && Number.isFinite(raw)) return raw;
  if (typeof raw === "string") {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function inferModeFromSpec(spec?: ChartSpec<Record<string, unknown>>): StockSeriesMode {
  const m = spec?.series[0]?.mark;
  if (
    m === "ohlc" ||
    m === "hollowCandlestick" ||
    m === "heikinAshi" ||
    m === "kagi" ||
    m === "renko" ||
    m === "line" ||
    m === "area"
  ) {
    return m;
  }
  return "candlestick";
}

function computeSliceForPreset(
  rows: readonly Record<string, unknown>[],
  xField: string,
  preset: StockRangePreset
): readonly [number, number] {
  const n = rows.length;
  if (n <= 2 || preset === "All") return [0, Math.max(0, n - 1)];

  const lastMs = parseDateMs(rows[n - 1]?.[xField]);
  if (lastMs !== null) {
    const dayMs = 86_400_000;
    let cutoff = lastMs;
    if (preset === "1M") cutoff = lastMs - 30 * dayMs;
    else if (preset === "3M") cutoff = lastMs - 90 * dayMs;
    else if (preset === "6M") cutoff = lastMs - 180 * dayMs;
    else if (preset === "1Y") cutoff = lastMs - 365 * dayMs;
    else if (preset === "YTD") {
      const d = new Date(lastMs);
      cutoff = Date.UTC(d.getUTCFullYear(), 0, 1);
    }
    const startIdx = rows.findIndex((r) => {
      const t = parseDateMs(r[xField]);
      return t !== null && t >= cutoff;
    });
    if (startIdx >= 0 && startIdx < n - 1) return [startIdx, n - 1];
  }

  const ratioMap: Record<Exclude<StockRangePreset, "All">, number> = {
    "1M": 0.15,
    "3M": 0.3,
    "6M": 0.5,
    YTD: 0.65,
    "1Y": 0.85
  };
  const keep = Math.max(2, Math.round(n * ratioMap[preset]));
  return [Math.max(0, n - keep), n - 1];
}

export function StockChart<TDatum = Record<string, unknown>>(
  props: StockChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 720, height: props.height ?? 420 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const specData = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? "date";
  const series0 = props._specOverride?.series[0];
  const openField = props.openField ?? series0?.openKey ?? "open";
  const highField = props.highField ?? series0?.highKey ?? "high";
  const lowField = props.lowField ?? series0?.lowKey ?? "low";
  const closeField =
    props.closeField ??
    series0?.closeKey ??
    (typeof series0?.key === "string" ? series0.key : "close");
  const volumeField = props.volumeField ?? "volume";

  const dashboard = useChartDashboard();
  const effectiveRangeSyncId = props.rangeSyncId ?? props._specOverride?.rangeSyncId;
  const [activePreset, setActivePreset] = useState<StockRangePreset>("All");
  const [localRangeIndices, setLocalRangeIndices] = useState<readonly [number, number] | null>(null);
  const [navDrag, setNavDrag] = useState<{
    readonly mode: "window" | "left" | "right";
    readonly originX: number;
    readonly origStart: number;
    readonly origEnd: number;
    readonly plotW: number;
  } | null>(null);
  const [grouping, setGrouping] = useState<StockDataGrouping>(
    props.dataGrouping ?? props._specOverride?.dataGrouping ?? "none"
  );

  const compareSeriesList = useMemo<readonly StockCompareSeries[]>(() => {
    if (props.compareSeries && props.compareSeries.length > 0) return props.compareSeries;
    const extraSpecSeries = props._specOverride?.series.slice(1) ?? [];
    return extraSpecSeries.map((s) => ({
      ...(s.id ? { id: s.id } : {}),
      field: typeof s.key === "string" ? s.key : "close",
      ...(s.label ? { label: s.label } : {}),
      ...(s.color ? { color: s.color } : {})
    }));
  }, [props.compareSeries, props._specOverride]);

  const [comparePct, setComparePct] = useState<boolean>(
    props.comparePercent ?? props._specOverride?.comparePercent ?? compareSeriesList.length > 0
  );
  const [seriesMode, setSeriesMode] = useState<StockSeriesMode>(
    props.defaultSeriesMode ?? inferModeFromSpec(props._specOverride)
  );

  const activeIndicators: readonly StockIndicatorType[] =
    props.indicators ?? props._specOverride?.indicators ?? [];
  const flags: readonly StockFlagSpec[] =
    props.stockFlags ?? props._specOverride?.stockFlags ?? [];

  const groupedData = useMemo(
    () =>
      grouping === "none"
        ? specData
        : groupOhlcBars(specData, {
            xField,
            openField,
            highField,
            lowField,
            closeField,
            volumeField,
            unit: grouping
          }),
    [specData, grouping, xField, openField, highField, lowField, closeField, volumeField]
  );

  const totalCount = groupedData.length;
  const rangeIndices: readonly [number, number] | null = useMemo(() => {
    if (effectiveRangeSyncId && dashboard?.ranges[effectiveRangeSyncId] && totalCount > 1) {
      const [f0, f1] = clampNormalizedRange(dashboard.ranges[effectiveRangeSyncId]) ?? [0, 1];
      if (f0 <= 0.001 && f1 >= 0.999) return null;
      const s = Math.max(0, Math.min(totalCount - 2, Math.floor(f0 * (totalCount - 1))));
      const e = Math.max(s + 1, Math.min(totalCount - 1, Math.ceil(f1 * (totalCount - 1))));
      return [s, e];
    }
    return localRangeIndices;
  }, [effectiveRangeSyncId, dashboard?.ranges, totalCount, localRangeIndices]);

  const setRangeIndices = (next: readonly [number, number] | null) => {
    if (effectiveRangeSyncId && dashboard) {
      if (!next || totalCount <= 1) {
        dashboard.setRange(effectiveRangeSyncId, [0, 1]);
      } else {
        const denom = Math.max(1, totalCount - 1);
        dashboard.setRange(effectiveRangeSyncId, [next[0] / denom, next[1] / denom]);
      }
      return;
    }
    setLocalRangeIndices(next);
  };

  useEffect(() => {
    if (!navDrag || typeof window === "undefined") return;
    const onMove = (e: PointerEvent) => {
      if (totalCount <= 2) return;
      const clientX = Number.isFinite(e.clientX) ? e.clientX : navDrag.originX;
      const dx = clientX - navDrag.originX;
      const deltaBars = Math.round((dx / Math.max(1, navDrag.plotW)) * Math.max(1, totalCount - 1));
      let nextStart = navDrag.origStart;
      let nextEnd = navDrag.origEnd;
      if (navDrag.mode === "window") {
        const span = navDrag.origEnd - navDrag.origStart;
        nextStart = Math.max(0, Math.min(totalCount - 1 - span, navDrag.origStart + deltaBars));
        nextEnd = nextStart + span;
      } else if (navDrag.mode === "left") {
        nextStart = Math.max(0, Math.min(navDrag.origEnd - 1, navDrag.origStart + deltaBars));
      } else {
        nextEnd = Math.min(totalCount - 1, Math.max(navDrag.origStart + 1, navDrag.origEnd + deltaBars));
      }
      setActivePreset("All");
      if (nextStart === 0 && nextEnd === totalCount - 1) {
        setRangeIndices(null);
      } else {
        setRangeIndices([nextStart, nextEnd]);
      }
    };
    const onUp = () => setNavDrag(null);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, [navDrag, totalCount, effectiveRangeSyncId, dashboard]);

  const startIdx = Math.max(0, Math.min(totalCount - 1, rangeIndices?.[0] ?? 0));
  const endIdx = Math.max(startIdx, Math.min(totalCount - 1, rangeIndices?.[1] ?? Math.max(0, totalCount - 1)));
  const visibleRows = totalCount > 0 ? groupedData.slice(startIdx, endIdx + 1) : [];

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "stock",
        ...(props.title ? { title: props.title } : {}),
        data: specData,
        x: { field: xField },
        ...(activeIndicators.length > 0 ? { indicators: activeIndicators } : {}),
        ...(flags.length > 0 ? { stockFlags: flags } : {}),
        ...(props.showVolume !== undefined ? { showVolume: props.showVolume } : {}),
        ...(grouping !== "none" ? { dataGrouping: grouping } : {}),
        ...(comparePct ? { comparePercent: true } : {}),
        series: [
          {
            id: closeField,
            mark: seriesMode === "pointAndFigure" ? "candlestick" : seriesMode,
            key: closeField,
            openKey: openField,
            highKey: highField,
            lowKey: lowField,
            closeKey: closeField
          },
          ...compareSeriesList.map((cs) => ({
            id: cs.id ?? cs.field,
            mark: "line" as const,
            key: cs.field,
            ...(cs.label ? { label: cs.label } : {}),
            ...(cs.color ? { color: cs.color } : {})
          }))
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.showVolume,
      specData,
      xField,
      activeIndicators,
      flags,
      grouping,
      comparePct,
      closeField,
      seriesMode,
      openField,
      highField,
      lowField,
      compareSeriesList
    ]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const rawBars: OhlcBar[] = useMemo(
    () =>
      visibleRows.map((r) => {
        const c = num(r, closeField);
        const o = r[openField] !== undefined ? num(r, openField, c) : c;
        const h = r[highField] !== undefined ? num(r, highField, Math.max(o, c)) : Math.max(o, c);
        const l = r[lowField] !== undefined ? num(r, lowField, Math.min(o, c)) : Math.min(o, c);
        const v = r[volumeField] !== undefined ? num(r, volumeField, 0) : undefined;
        return {
          open: o,
          high: Math.max(h, o, c),
          low: Math.min(l, o, c),
          close: c,
          ...(v !== undefined ? { volume: v } : {})
        };
      }),
    [visibleRows, closeField, openField, highField, lowField, volumeField]
  );

  const hasVolumeData = useMemo(
    () => visibleRows.some((r) => isFiniteNumber(r[volumeField])),
    [visibleRows, volumeField]
  );
  const showVolumePane =
    (props.showVolume ?? props._specOverride?.showVolume ?? false) && hasVolumeData;

  const hasRsi = activeIndicators.includes("rsi");
  const hasMacd = activeIndicators.includes("macd");
  const hasStochastic = activeIndicators.includes("stochastic");
  const hasCci = activeIndicators.includes("cci");
  const hasAtr = activeIndicators.includes("atr");
  const hasAwesome = activeIndicators.includes("awesomeOscillator");
  const hasObv = activeIndicators.includes("obv");
  const hasCumSum = activeIndicators.includes("cumulativeSum");

  const subPaneCount =
    (showVolumePane ? 1 : 0) +
    (hasRsi ? 1 : 0) +
    (hasMacd ? 1 : 0) +
    (hasStochastic ? 1 : 0) +
    (hasCci ? 1 : 0) +
    (hasAtr ? 1 : 0) +
    (hasAwesome ? 1 : 0) +
    (hasObv ? 1 : 0) +
    (hasCumSum ? 1 : 0);
  const navigatorH = props.showNavigator !== false && totalCount > 2 ? 40 : 0;

  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        hasLeftAxis: true,
        hasBottomAxis: true,
        userMargin: { top: 14, right: 20, bottom: 28 + navigatorH, left: 56 }
      }),
    [width, height, navigatorH]
  );

  const displayBars: OhlcBar[] = useMemo(() => {
    if (seriesMode === "heikinAshi") return computeHeikinAshi(rawBars);
    return rawBars;
  }, [rawBars, seriesMode]);

  const closes = useMemo(() => displayBars.map((b) => b.close), [displayBars]);
  const pctSeries = useMemo(
    () => (comparePct ? normalizePercentChange(closes) : null),
    [comparePct, closes]
  );

  const compareSeriesAligned = useMemo(() => {
    if (compareSeriesList.length === 0) return [];
    return compareSeriesList.map((cs, csIdx) => {
      const externalByDate = cs.data
        ? new Map(cs.data.map((r) => [String(r[xField] ?? ""), num(r, cs.field, NaN)]))
        : null;
      const rawValues = visibleRows.map((row, idx) => {
        if (cs.data) {
          const byDate = externalByDate?.get(String(row[xField] ?? ""));
          if (byDate !== undefined && Number.isFinite(byDate)) return byDate;
          const byIdx = cs.data[startIdx + idx]?.[cs.field];
          return isFiniteNumber(byIdx) ? byIdx : null;
        }
        const v = row[cs.field];
        return isFiniteNumber(v) ? v : null;
      });
      const pctValues = comparePct ? normalizePercentChange(rawValues) : null;
      return {
        id: cs.id ?? cs.field,
        field: cs.field,
        label: cs.label ?? cs.field,
        color: cs.color ?? themeTokens.palette[(csIdx + 1) % themeTokens.palette.length] ?? "#f97316",
        rawValues,
        pctValues
      };
    });
  }, [compareSeriesList, visibleRows, xField, startIdx, comparePct, themeTokens.palette]);

  const smaValues = useMemo(
    () => (activeIndicators.includes("sma") && !comparePct ? computeSMA(closes, 14) : null),
    [activeIndicators, comparePct, closes]
  );
  const emaValues = useMemo(
    () => (activeIndicators.includes("ema") && !comparePct ? computeEMA(closes, 14) : null),
    [activeIndicators, comparePct, closes]
  );
  const bbValues = useMemo(
    () =>
      activeIndicators.includes("bollinger") && !comparePct
        ? computeBollingerBands(closes, Math.min(20, Math.max(2, closes.length - 1)), 2)
        : null,
    [activeIndicators, comparePct, closes]
  );
  const accelValues = useMemo(
    () =>
      activeIndicators.includes("accelerationBands") && !comparePct
        ? computeAccelerationBands(displayBars, Math.min(20, Math.max(2, displayBars.length - 1)), 4)
        : null,
    [activeIndicators, comparePct, displayBars]
  );
  const vwapValues = useMemo(
    () => (activeIndicators.includes("vwap") && !comparePct ? computeVWAP(displayBars) : null),
    [activeIndicators, comparePct, displayBars]
  );
  const psarValues = useMemo(
    () => (activeIndicators.includes("psar") && !comparePct ? computePSAR(displayBars) : null),
    [activeIndicators, comparePct, displayBars]
  );
  const ichimokuValues = useMemo(() => {
    if (!activeIndicators.includes("ichimoku") || comparePct) return null;
    const n = displayBars.length;
    const tP = n >= 52 ? 9 : Math.max(2, Math.floor(n * 0.2));
    const kP = n >= 52 ? 26 : Math.max(tP + 1, Math.floor(n * 0.4));
    const bP = n >= 52 ? 52 : Math.max(kP + 1, Math.floor(n * 0.65));
    return computeIchimoku(displayBars, tP, kP, bP, 0);
  }, [activeIndicators, comparePct, displayBars]);
  const pivotValues = useMemo(() => {
    if (!activeIndicators.includes("pivotPoints") || comparePct) return null;
    const block = Math.max(1, Math.floor(displayBars.length / 4));
    return computePivotPoints(displayBars, block);
  }, [activeIndicators, comparePct, displayBars]);

  const rsiValues = useMemo(
    () => (hasRsi ? computeRSI(closes, Math.min(14, Math.max(2, closes.length - 2))) : null),
    [hasRsi, closes]
  );
  const macdValues = useMemo(
    () => (hasMacd ? computeMACD(closes, 12, 26, 9) : null),
    [hasMacd, closes]
  );
  const stochasticValues = useMemo(
    () =>
      hasStochastic
        ? computeStochastic(displayBars, Math.min(14, Math.max(2, displayBars.length - 1)), 3)
        : null,
    [hasStochastic, displayBars]
  );
  const cciValues = useMemo(
    () =>
      hasCci
        ? computeCCI(displayBars, Math.min(20, Math.max(2, Math.floor(displayBars.length / 2))))
        : null,
    [hasCci, displayBars]
  );
  const atrValues = useMemo(
    () =>
      hasAtr
        ? computeATR(displayBars, Math.min(14, Math.max(2, Math.floor(displayBars.length / 2))))
        : null,
    [hasAtr, displayBars]
  );
  const awesomeValues = useMemo(() => {
    if (!hasAwesome) return null;
    const n = displayBars.length;
    const fast = n >= 40 ? 5 : Math.max(2, Math.floor(n * 0.15));
    const slow = n >= 40 ? 34 : Math.max(fast + 2, Math.floor(n * 0.55));
    return computeAwesomeOscillator(displayBars, fast, slow);
  }, [hasAwesome, displayBars]);
  const obvValues = useMemo(
    () => (hasObv ? computeOBV(displayBars) : null),
    [hasObv, displayBars]
  );
  const cumSumValues = useMemo(
    () => (hasCumSum ? computeCumulativeSum(closes) : null),
    [hasCumSum, closes]
  );

  const firstSubGap = subPaneCount > 0 ? 24 : 0;
  const subPaneGap = 10;
  const subGapTotal = subPaneCount > 0 ? firstSubGap + (subPaneCount - 1) * subPaneGap : 0;
  const maxSubTotalH = Math.max(60, viewport.plotBox.height * 0.52);
  const subPaneH =
    subPaneCount > 0
      ? Math.max(26, Math.min(68, (maxSubTotalH - subGapTotal) / subPaneCount))
      : 0;
  const mainPlotH = Math.max(
    80,
    viewport.plotBox.height - (subPaneCount > 0 ? subPaneCount * subPaneH + subGapTotal : 0)
  );
  const plotW = Math.max(1, viewport.plotBox.width);

  let minY = Infinity;
  let maxY = -Infinity;
  if (pctSeries) {
    for (const v of pctSeries) {
      if (v !== null) {
        if (v < minY) minY = v;
        if (v > maxY) maxY = v;
      }
    }
    for (const cs of compareSeriesAligned) {
      for (const v of cs.pctValues ?? []) {
        if (v !== null) {
          if (v < minY) minY = v;
          if (v > maxY) maxY = v;
        }
      }
    }
  } else {
    for (const b of displayBars) {
      if (b.low < minY) minY = b.low;
      if (b.high > maxY) maxY = b.high;
    }
    for (const cs of compareSeriesAligned) {
      for (const v of cs.rawValues) {
        if (v !== null) {
          if (v < minY) minY = v;
          if (v > maxY) maxY = v;
        }
      }
    }
    if (bbValues) {
      for (const p of bbValues) {
        if (p.lower !== null && p.lower < minY) minY = p.lower;
        if (p.upper !== null && p.upper > maxY) maxY = p.upper;
      }
    }
    if (accelValues) {
      for (const p of accelValues) {
        if (p.lower !== null && p.lower < minY) minY = p.lower;
        if (p.upper !== null && p.upper > maxY) maxY = p.upper;
      }
    }
    if (psarValues) {
      for (const p of psarValues) {
        if (p.value !== null) {
          if (p.value < minY) minY = p.value;
          if (p.value > maxY) maxY = p.value;
        }
      }
    }
    if (ichimokuValues) {
      for (const p of ichimokuValues) {
        for (const v of [p.tenkan, p.kijun, p.senkouA, p.senkouB]) {
          if (v !== null) {
            if (v < minY) minY = v;
            if (v > maxY) maxY = v;
          }
        }
      }
    }
    if (pivotValues) {
      for (const p of pivotValues) {
        for (const v of [p.r2, p.s2, p.pivot]) {
          if (v !== null) {
            if (v < minY) minY = v;
            if (v > maxY) maxY = v;
          }
        }
      }
    }
  }
  if (!Number.isFinite(minY) || !Number.isFinite(maxY)) {
    minY = 0;
    maxY = 100;
  }
  if (maxY <= minY) {
    minY -= 1;
    maxY += 1;
  }
  const padY = (maxY - minY) * 0.08;
  const yScale = scaleLinear({ domain: [minY - padY, maxY + padY], range: [mainPlotH, 0] });
  const xScale = scaleLinear({
    domain: [0, Math.max(1, visibleRows.length - 1)],
    range: [0, plotW]
  });

  const upColor = "#10b981";
  const downColor = "#ef4444";
  const lineColor = themeTokens.palette[0] ?? "#2563eb";
  const slotW = plotW / Math.max(1, visibleRows.length);
  const candleW =
    slotW < 4 ? Math.max(1.2, slotW * 0.72) : Math.max(3, Math.min(18, slotW * 0.62));
  const yTicks = niceTicks(yScale.domain()[0], yScale.domain()[1], 5);

  const kagiPts = useMemo(
    () => (seriesMode === "kagi" ? computeKagi(closes, 0.03) : []),
    [seriesMode, closes]
  );
  const renkoBricks = useMemo(
    () => (seriesMode === "renko" ? computeRenko(closes) : []),
    [seriesMode, closes]
  );
  const pnfCols = useMemo(
    () => (seriesMode === "pointAndFigure" ? computePointAndFigure(closes) : []),
    [seriesMode, closes]
  );

  // Navigator mini sparkline
  const allCloses = useMemo(
    () => groupedData.map((r) => num(r, closeField)),
    [groupedData, closeField]
  );
  const navMin = allCloses.length > 0 ? Math.min(...allCloses) : 0;
  const navMax = allCloses.length > 0 ? Math.max(...allCloses) : 1;
  const navX = scaleLinear({ domain: [0, Math.max(1, allCloses.length - 1)], range: [0, plotW] });
  const navY = scaleLinear({
    domain: navMin === navMax ? [navMin - 1, navMax + 1] : [navMin, navMax],
    range: [Math.max(12, navigatorH - 12), 4]
  });
  const navPath =
    allCloses.length > 1
      ? linePath(
          allCloses.map((v, i) => ({ i, v })),
          { x: (d) => navX(d.i), y: (d) => navY(d.v), curve: "linear" }
        )
      : "";

  const handlePreset = (preset: StockRangePreset): void => {
    setActivePreset(preset);
    if (preset === "All") {
      setRangeIndices(null);
    } else {
      setRangeIndices(computeSliceForPreset(groupedData, xField, preset));
    }
  };

  const handleGrouping = (next: StockDataGrouping): void => {
    setGrouping(next);
    if (activePreset === "All") {
      setRangeIndices(null);
      return;
    }
    const nextRows =
      next === "none"
        ? specData
        : groupOhlcBars(specData, {
            xField,
            openField,
            highField,
            lowField,
            closeField,
            volumeField,
            unit: next
          });
    if (nextRows.length <= 2) {
      setRangeIndices(null);
      setActivePreset("All");
      return;
    }
    const nextSlice = computeSliceForPreset(nextRows, xField, activePreset);
    if (effectiveRangeSyncId && dashboard) {
      const denom = Math.max(1, nextRows.length - 1);
      dashboard.setRange(effectiveRangeSyncId, [nextSlice[0] / denom, nextSlice[1] / denom]);
    } else {
      setLocalRangeIndices(nextSlice);
    }
  };

  const presets: readonly StockRangePreset[] = ["1M", "3M", "6M", "YTD", "1Y", "All"];
  const groupings: readonly { id: StockDataGrouping; label: string }[] = [
    { id: "none", label: "Raw" },
    { id: "day", label: "1D" },
    { id: "week", label: "1W" },
    { id: "month", label: "1M" }
  ];
  const modes: readonly { id: StockSeriesMode; label: string }[] = [
    { id: "candlestick", label: "Candle" },
    { id: "ohlc", label: "OHLC" },
    { id: "hollowCandlestick", label: "Hollow" },
    { id: "heikinAshi", label: "Heikin-Ashi" },
    { id: "line", label: "Line" },
    { id: "area", label: "Area" },
    { id: "kagi", label: "Kagi" },
    { id: "renko", label: "Renko" },
    { id: "pointAndFigure", label: "P&F" }
  ];

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="stock"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.description ? { description: props.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={visibleRows.length}
      seriesCount={1 + compareSeriesAligned.length}
      onContainerMeasure={setSize}
      headerSlot={
        props.showRangeSelector !== false ? (
          <div
            data-glimmer-role="stock-toolbar"
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              padding: "4px 12px 6px 12px",
              fontSize: 11
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap", gap: 4, alignItems: "center" }}>
              {presets.map((p) => {
                const active = activePreset === p && (p !== "All" || rangeIndices === null);
                return (
                  <button
                    key={p}
                    type="button"
                    data-glimmer-stock-range={p}
                    aria-pressed={active}
                    onClick={() => handlePreset(p)}
                    style={{
                      padding: "2px 7px",
                      borderRadius: 4,
                      border: `1px solid ${active ? lineColor : themeTokens.gridColor}`,
                      background: active ? lineColor : "transparent",
                      color: active ? "#ffffff" : themeTokens.foreground,
                      cursor: "pointer",
                      fontSize: 11,
                      fontFamily: "inherit"
                    }}
                  >
                    {p}
                  </button>
                );
              })}
              {props.showGroupingSelector !== false ? (
                <div style={{ display: "inline-flex", gap: 2, marginLeft: 4 }}>
                  {groupings.map((g) => {
                    const active = grouping === g.id;
                    return (
                      <button
                        key={g.id}
                        type="button"
                        data-glimmer-stock-grouping={g.id}
                        aria-pressed={active}
                        onClick={() => handleGrouping(g.id)}
                        style={{
                          padding: "2px 6px",
                          borderRadius: 4,
                          border: `1px solid ${active ? lineColor : themeTokens.gridColor}`,
                          background: active ? "rgba(37,99,235,0.12)" : "transparent",
                          color: active ? lineColor : themeTokens.mutedForeground,
                          cursor: "pointer",
                          fontSize: 10.5,
                          fontFamily: "inherit"
                        }}
                      >
                        {g.label}
                      </button>
                    );
                  })}
                </div>
              ) : null}
              <button
                type="button"
                data-glimmer-stock-compare="true"
                aria-pressed={comparePct}
                onClick={() => setComparePct((v) => !v)}
                style={{
                  padding: "2px 7px",
                  borderRadius: 4,
                  border: `1px solid ${comparePct ? lineColor : themeTokens.gridColor}`,
                  background: comparePct ? lineColor : "transparent",
                  color: comparePct ? "#ffffff" : themeTokens.foreground,
                  cursor: "pointer",
                  fontSize: 11,
                  fontFamily: "inherit",
                  marginLeft: 4
                }}
              >
                % Compare
              </button>
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 3 }}>
              {modes.map((m) => {
                const active = seriesMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    data-glimmer-stock-mode={m.id}
                    aria-pressed={active}
                    onClick={() => setSeriesMode(m.id)}
                    style={{
                      padding: "2px 6px",
                      borderRadius: 4,
                      border: `1px solid ${active ? lineColor : themeTokens.gridColor}`,
                      background: active ? "rgba(37,99,235,0.12)" : "transparent",
                      color: active ? lineColor : themeTokens.mutedForeground,
                      cursor: "pointer",
                      fontSize: 10.5,
                      fontFamily: "inherit"
                    }}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null
      }
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const hoverRow = (idx: number): void => {
          const row = visibleRows[idx];
          const bar = displayBars[idx];
          if (!row || !bar) return;
          const pct = pctSeries?.[idx];
          const px = viewport.plotBox.x + xScale(idx);
          const py = viewport.plotBox.y + yScale(pct ?? bar.close);
          const compareItems = compareSeriesAligned
            .map((cs) => {
              const val = comparePct ? cs.pctValues?.[idx] : cs.rawValues[idx];
              if (val === null || val === undefined) return null;
              return {
                seriesId: cs.id,
                label: cs.label,
                color: cs.color,
                value: val,
                formattedValue: comparePct
                  ? `${val >= 0 ? "+" : ""}${val.toFixed(2)}%`
                  : formatValue(val, "number")
              };
            })
            .filter((x): x is NonNullable<typeof x> => x !== null);

          ctx.setInteraction({
            mode: "hovering",
            activeIndex: idx,
            focusedSeriesIndex: 0,
            activeXLabel: String(row[xField] ?? idx + 1),
            pointerX: px,
            pointerY: py,
            items: comparePct && pct !== null && pct !== undefined
              ? [
                  {
                    seriesId: "pct",
                    label: props.title ? "Primary %" : closeField,
                    color: lineColor,
                    value: pct,
                    formattedValue: `${pct >= 0 ? "+" : ""}${pct.toFixed(2)}%`
                  },
                  ...compareItems
                ]
              : [
                  { seriesId: "open", label: "Open", color: lineColor, value: bar.open, formattedValue: formatValue(bar.open, "number") },
                  { seriesId: "high", label: "High", color: upColor, value: bar.high, formattedValue: formatValue(bar.high, "number") },
                  { seriesId: "low", label: "Low", color: downColor, value: bar.low, formattedValue: formatValue(bar.low, "number") },
                  { seriesId: "close", label: "Close", color: bar.close >= bar.open ? upColor : downColor, value: bar.close, formattedValue: formatValue(bar.close, "number") },
                  ...(bar.volume !== undefined
                    ? [{ seriesId: "volume", label: "Volume", color: themeTokens.mutedForeground, value: bar.volume, formattedValue: formatValue(bar.volume, "compact") }]
                    : []),
                  ...compareItems
                ]
          });
        };

        let nextSubTop = mainPlotH + firstSubGap;

        return (
          <g
            data-glimmer-role="plot-area"
            transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
            onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
          >
            {/* Grid & Y Axis */}
            <g data-glimmer-role="grid">
              {yTicks.map((t) => {
                const y = yScale(t);
                return (
                  <line
                    key={`yg-${t}`}
                    x1={0}
                    y1={y}
                    x2={plotW}
                    y2={y}
                    stroke={themeTokens.gridColor}
                    strokeDasharray="3 3"
                  />
                );
              })}
            </g>
            <g data-glimmer-role="y-axis">
              <line x1={0} y1={0} x2={0} y2={mainPlotH} stroke={themeTokens.axisColor} />
              {yTicks.map((t) => (
                <text
                  key={`yt-${t}`}
                  x={-8}
                  y={yScale(t) + 3}
                  textAnchor="end"
                  fontSize={10.5}
                  fill={themeTokens.mutedForeground}
                >
                  {comparePct ? `${t >= 0 ? "+" : ""}${t.toFixed(1)}%` : formatValue(t, "compact")}
                </text>
              ))}
            </g>

            {/* X Axis */}
            <g data-glimmer-role="x-axis">
              <line x1={0} y1={mainPlotH} x2={plotW} y2={mainPlotH} stroke={themeTokens.axisColor} />
              {visibleRows.length > 0
                ? [0, Math.floor((visibleRows.length - 1) / 2), visibleRows.length - 1]
                    .filter((v, i, arr) => arr.indexOf(v) === i)
                    .map((idx) => (
                      <text
                        key={`xt-${idx}`}
                        x={xScale(idx)}
                        y={mainPlotH + 14}
                        textAnchor={idx === 0 ? "start" : idx === visibleRows.length - 1 ? "end" : "middle"}
                        fontSize={10.5}
                        fill={themeTokens.mutedForeground}
                      >
                        {String(visibleRows[idx]?.[xField] ?? idx + 1)}
                      </text>
                    ))
                : null}
            </g>

            {/* Bollinger band area */}
            {bbValues && !comparePct ? (
              <g data-glimmer-indicator="bollinger">
                <path
                  d={areaPath(
                    bbValues
                      .map((p, i) => ({ ...p, i }))
                      .filter((p) => p.upper !== null && p.lower !== null),
                    {
                      x: (p) => xScale(p.i),
                      y0: (p) => yScale(p.lower!),
                      y1: (p) => yScale(p.upper!),
                      curve: "monotoneX"
                    }
                  )}
                  fill="#8b5cf6"
                  fillOpacity={0.12}
                />
                <path
                  d={linePath(
                    bbValues.map((p, i) => ({ v: p.upper, i })),
                    { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null) }
                  )}
                  fill="none"
                  stroke="#8b5cf6"
                  strokeWidth={1}
                  strokeDasharray="3 2"
                />
                <path
                  d={linePath(
                    bbValues.map((p, i) => ({ v: p.lower, i })),
                    { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null) }
                  )}
                  fill="none"
                  stroke="#8b5cf6"
                  strokeWidth={1}
                  strokeDasharray="3 2"
                />
              </g>
            ) : null}

            {/* Main series */}
            {comparePct && pctSeries ? (
              <g data-glimmer-role="series">
                <line
                  x1={0}
                  y1={yScale(0)}
                  x2={plotW}
                  y2={yScale(0)}
                  stroke={themeTokens.axisColor}
                  strokeDasharray="2 2"
                />
                <path
                  d={linePath(
                    pctSeries.map((v, i) => ({ v, i })),
                    { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null), curve: "monotoneX" }
                  )}
                  fill="none"
                  stroke={lineColor}
                  strokeWidth={2}
                />
                {pctSeries.map((v, i) =>
                  v !== null ? (
                    <circle
                      key={`pct-${i}`}
                      data-glimmer-role="datum"
                      cx={xScale(i)}
                      cy={yScale(v)}
                      r={3}
                      fill={lineColor}
                      onPointerMove={() => hoverRow(i)}
                    />
                  ) : null
                )}
                {compareSeriesAligned.map((cs) => (
                  <g key={`cmp-${cs.id}`} data-glimmer-stock-compare-series={cs.field}>
                    <path
                      d={linePath(
                        (cs.pctValues ?? []).map((v, i) => ({ v, i })),
                        { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null), curve: "monotoneX" }
                      )}
                      fill="none"
                      stroke={cs.color}
                      strokeWidth={1.8}
                    />
                    {(cs.pctValues ?? []).map((v, i) =>
                      v !== null ? (
                        <circle
                          key={`cmp-pt-${cs.id}-${i}`}
                          cx={xScale(i)}
                          cy={yScale(v)}
                          r={2.5}
                          fill={cs.color}
                          onPointerMove={() => hoverRow(i)}
                        />
                      ) : null
                    )}
                  </g>
                ))}
              </g>
            ) : seriesMode === "line" || seriesMode === "area" ? (
              <g data-glimmer-role="series">
                {seriesMode === "area" ? (
                  <path
                    d={areaPath(
                      displayBars.map((b, i) => ({ b, i })),
                      {
                        x: (d) => xScale(d.i),
                        y0: mainPlotH,
                        y1: (d) => yScale(d.b.close),
                        curve: "monotoneX"
                      }
                    )}
                    fill={lineColor}
                    fillOpacity={0.18}
                  />
                ) : null}
                <path
                  d={linePath(
                    displayBars.map((b, i) => ({ b, i })),
                    { x: (d) => xScale(d.i), y: (d) => yScale(d.b.close), curve: "monotoneX" }
                  )}
                  fill="none"
                  stroke={lineColor}
                  strokeWidth={2}
                />
                {displayBars.map((b, i) => (
                  <circle
                    key={`pt-${i}`}
                    data-glimmer-role="datum"
                    cx={xScale(i)}
                    cy={yScale(b.close)}
                    r={3}
                    fill={lineColor}
                    onPointerMove={() => hoverRow(i)}
                  />
                ))}
              </g>
            ) : seriesMode === "kagi" ? (
              <g data-glimmer-role="series">
                {kagiPts.slice(1).map((pt, idx) => {
                  const prev = kagiPts[idx]!;
                  const x1 = xScale(prev.index);
                  const y1 = yScale(prev.price);
                  const x2 = xScale(pt.index);
                  const y2 = yScale(pt.price);
                  const color = pt.thick ? upColor : downColor;
                  return (
                    <path
                      key={`kagi-${idx}`}
                      data-glimmer-role="datum"
                      d={`M${x1},${y1}H${x2}V${y2}`}
                      fill="none"
                      stroke={color}
                      strokeWidth={pt.thick ? 3.2 : 1.6}
                    />
                  );
                })}
              </g>
            ) : seriesMode === "renko" ? (
              <g data-glimmer-role="series">
                {renkoBricks.map((brick, idx) => {
                  const bw = Math.max(6, (plotW / Math.max(1, renkoBricks.length)) * 0.8);
                  const bx = (idx / Math.max(1, renkoBricks.length)) * plotW + 2;
                  const top = yScale(Math.max(brick.open, brick.close));
                  const bot = yScale(Math.min(brick.open, brick.close));
                  return (
                    <rect
                      key={`renko-${idx}`}
                      data-glimmer-role="datum"
                      x={bx}
                      y={top}
                      width={bw}
                      height={Math.max(2, bot - top)}
                      fill={brick.direction === "up" ? upColor : downColor}
                      rx={1}
                    />
                  );
                })}
              </g>
            ) : seriesMode === "pointAndFigure" ? (
              <g data-glimmer-role="series">
                {pnfCols.map((col, idx) => {
                  const colX = ((idx + 0.5) / Math.max(1, pnfCols.length)) * plotW;
                  return (
                    <g key={`pnf-${idx}`}>
                      {col.boxes.map((boxVal, bIdx) => {
                        const cy = yScale(boxVal);
                        return col.kind === "X" ? (
                          <text
                            key={`x-${bIdx}`}
                            data-glimmer-role="datum"
                            x={colX}
                            y={cy + 3}
                            textAnchor="middle"
                            fontSize={10}
                            fontWeight={700}
                            fill={upColor}
                          >
                            X
                          </text>
                        ) : (
                          <circle
                            key={`o-${bIdx}`}
                            data-glimmer-role="datum"
                            cx={colX}
                            cy={cy}
                            r={3.5}
                            fill="none"
                            stroke={downColor}
                            strokeWidth={1.6}
                          />
                        );
                      })}
                    </g>
                  );
                })}
              </g>
            ) : (
              /* candlestick, hollowCandlestick, heikinAshi, ohlc */
              <g data-glimmer-role="series">
                {displayBars.map((b, i) => {
                  const cx = xScale(i);
                  const isUp = b.close >= b.open;
                  const col = isUp ? upColor : downColor;
                  const yHigh = yScale(b.high);
                  const yLow = yScale(b.low);
                  const yOpen = yScale(b.open);
                  const yClose = yScale(b.close);

                  if (seriesMode === "ohlc") {
                    const tickW = Math.max(3, candleW * 0.55);
                    return (
                      <g
                        key={`ohlc-${i}`}
                        data-glimmer-role="datum"
                        onPointerMove={() => hoverRow(i)}
                      >
                        <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={col} strokeWidth={1.6} />
                        <line x1={cx - tickW} y1={yOpen} x2={cx} y2={yOpen} stroke={col} strokeWidth={1.6} />
                        <line x1={cx} y1={yClose} x2={cx + tickW} y2={yClose} stroke={col} strokeWidth={1.6} />
                      </g>
                    );
                  }

                  const top = Math.min(yOpen, yClose);
                  const bodyH = Math.max(2, Math.abs(yClose - yOpen));
                  const hollow = seriesMode === "hollowCandlestick" && isUp;
                  return (
                    <g
                      key={`candle-${i}`}
                      data-glimmer-role="datum"
                      onPointerMove={() => hoverRow(i)}
                    >
                      <line x1={cx} y1={yHigh} x2={cx} y2={yLow} stroke={col} strokeWidth={1.4} />
                      <rect
                        x={cx - candleW / 2}
                        y={top}
                        width={candleW}
                        height={bodyH}
                        fill={hollow ? themeTokens.background : col}
                        stroke={col}
                        strokeWidth={1.4}
                        rx={1}
                      />
                    </g>
                  );
                })}
              </g>
            )}

            {/* Overlay Indicators: SMA, EMA, VWAP, Acceleration Bands, Ichimoku, PSAR, Pivot Points */}
            {smaValues ? (
              <path
                data-glimmer-indicator="sma"
                d={linePath(
                  smaValues.map((v, i) => ({ v, i })),
                  { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null) }
                )}
                fill="none"
                stroke="#f59e0b"
                strokeWidth={1.6}
              />
            ) : null}
            {emaValues ? (
              <path
                data-glimmer-indicator="ema"
                d={linePath(
                  emaValues.map((v, i) => ({ v, i })),
                  { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null) }
                )}
                fill="none"
                stroke="#06b6d4"
                strokeWidth={1.6}
              />
            ) : null}
            {vwapValues ? (
              <path
                data-glimmer-indicator="vwap"
                d={linePath(
                  vwapValues.map((v, i) => ({ v, i })),
                  { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null) }
                )}
                fill="none"
                stroke="#ec4899"
                strokeWidth={1.5}
                strokeDasharray="4 2"
              />
            ) : null}
            {accelValues ? (
              <g data-glimmer-indicator="accelerationBands">
                <path
                  d={areaPath(
                    accelValues
                      .map((p, i) => ({ ...p, i }))
                      .filter((p) => p.upper !== null && p.lower !== null),
                    {
                      x: (p) => xScale(p.i),
                      y0: (p) => yScale(p.lower!),
                      y1: (p) => yScale(p.upper!),
                      curve: "monotoneX"
                    }
                  )}
                  fill="#0ea5e9"
                  fillOpacity={0.1}
                />
                <path
                  d={linePath(
                    accelValues.map((p, i) => ({ v: p.upper, i })),
                    { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null) }
                  )}
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth={1.1}
                  strokeDasharray="3 2"
                />
                <path
                  d={linePath(
                    accelValues.map((p, i) => ({ v: p.lower, i })),
                    { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null) }
                  )}
                  fill="none"
                  stroke="#0ea5e9"
                  strokeWidth={1.1}
                  strokeDasharray="3 2"
                />
              </g>
            ) : null}
            {ichimokuValues ? (
              <g data-glimmer-indicator="ichimoku">
                <path
                  d={areaPath(
                    ichimokuValues
                      .map((p, i) => ({ ...p, i }))
                      .filter((p) => p.senkouA !== null && p.senkouB !== null),
                    {
                      x: (p) => xScale(p.i),
                      y0: (p) => yScale(Math.min(p.senkouA!, p.senkouB!)),
                      y1: (p) => yScale(Math.max(p.senkouA!, p.senkouB!)),
                      curve: "monotoneX"
                    }
                  )}
                  fill="#10b981"
                  fillOpacity={0.14}
                />
                <path
                  d={linePath(
                    ichimokuValues.map((p, i) => ({ v: p.tenkan, i })),
                    { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null) }
                  )}
                  fill="none"
                  stroke="#0284c7"
                  strokeWidth={1.3}
                />
                <path
                  d={linePath(
                    ichimokuValues.map((p, i) => ({ v: p.kijun, i })),
                    { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null) }
                  )}
                  fill="none"
                  stroke="#dc2626"
                  strokeWidth={1.3}
                />
              </g>
            ) : null}
            {psarValues ? (
              <g data-glimmer-indicator="psar">
                {psarValues.map((p, i) =>
                  p.value !== null ? (
                    <circle
                      key={`psar-${i}`}
                      cx={xScale(i)}
                      cy={yScale(p.value)}
                      r={2.2}
                      fill={p.trend === "up" ? upColor : downColor}
                    />
                  ) : null
                )}
              </g>
            ) : null}
            {pivotValues ? (
              <g data-glimmer-indicator="pivotPoints">
                <path
                  d={linePath(
                    pivotValues.map((p, i) => ({ v: p.pivot, i })),
                    { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null), curve: "stepAfter" }
                  )}
                  fill="none"
                  stroke="#6366f1"
                  strokeWidth={1.2}
                  strokeDasharray="4 2"
                />
                <path
                  d={linePath(
                    pivotValues.map((p, i) => ({ v: p.r1, i })),
                    { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null), curve: "stepAfter" }
                  )}
                  fill="none"
                  stroke={upColor}
                  strokeWidth={1}
                  strokeDasharray="2 2"
                />
                <path
                  d={linePath(
                    pivotValues.map((p, i) => ({ v: p.s1, i })),
                    { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null), curve: "stepAfter" }
                  )}
                  fill="none"
                  stroke={downColor}
                  strokeWidth={1}
                  strokeDasharray="2 2"
                />
              </g>
            ) : null}
            {compareSeriesAligned.length > 0 && !comparePct ? (
              <g data-glimmer-role="compare-overlay">
                {compareSeriesAligned.map((cs) => (
                  <path
                    key={`cmp-raw-${cs.id}`}
                    data-glimmer-stock-compare-series={cs.field}
                    d={linePath(
                      cs.rawValues.map((v, i) => ({ v, i })),
                      { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? yScale(d.v) : null), curve: "monotoneX" }
                    )}
                    fill="none"
                    stroke={cs.color}
                    strokeWidth={1.6}
                    strokeDasharray="4 2"
                  />
                ))}
              </g>
            ) : null}
            {compareSeriesAligned.length > 0 ? (
              <g data-glimmer-role="stock-compare-legend" transform="translate(8, 12)">
                {[{ label: props.title ? "Primary" : closeField, color: lineColor }, ...compareSeriesAligned].map((item, idx) => (
                  <g key={`cleg-${idx}`} transform={`translate(${idx * 84}, 0)`}>
                    <line x1={0} y1={-3} x2={12} y2={-3} stroke={item.color} strokeWidth={2} />
                    <text x={16} y={0} fontSize={9.5} fill={themeTokens.foreground}>
                      {item.label}
                    </text>
                  </g>
                ))}
              </g>
            ) : null}

            {/* Stock event flags */}
            {flags.map((f, fIdx) => {
              const matchIdx = visibleRows.findIndex(
                (r) => String(r[xField] ?? "") === String(f.date)
              );
              if (matchIdx < 0) return null;
              const bar = displayBars[matchIdx];
              if (!bar) return null;
              const fx = xScale(matchIdx);
              const fy = Math.max(18, yScale(bar.high) - 10);
              return (
                <g key={`flag-${fIdx}`} data-glimmer-role="stock-flag">
                  <line
                    x1={fx}
                    y1={fy}
                    x2={fx}
                    y2={yScale(bar.high)}
                    stroke={lineColor}
                    strokeWidth={1.2}
                  />
                  <rect
                    x={fx - 12}
                    y={fy - 16}
                    width={24}
                    height={16}
                    rx={3}
                    fill={lineColor}
                  />
                  <text
                    x={fx}
                    y={fy - 5}
                    textAnchor="middle"
                    fontSize={9.5}
                    fontWeight={700}
                    fill="#ffffff"
                  >
                    {f.title}
                  </text>
                </g>
              );
            })}

            {/* Sub-pane: Volume */}
            {showVolumePane ? (() => {
              const paneTop = nextSubTop;
              nextSubTop += subPaneH + subPaneGap;
              const maxVol = Math.max(1, ...displayBars.map((b) => b.volume ?? 0));
              const volScale = scaleLinear({ domain: [0, maxVol], range: [paneTop + subPaneH, paneTop + 12] });
              const baseVolY = paneTop + subPaneH;
              return (
                <g data-glimmer-role="stock-volume-pane">
                  <rect
                    x={0}
                    y={paneTop}
                    width={plotW}
                    height={subPaneH}
                    fill="none"
                    stroke={themeTokens.gridColor}
                  />
                  <text x={4} y={paneTop + 11} fontSize={9.5} fill={themeTokens.mutedForeground}>
                    Volume
                  </text>
                  {displayBars.map((b, i) => {
                    const vol = b.volume ?? 0;
                    const yTop = volScale(vol);
                    return (
                      <rect
                        key={`vol-${i}`}
                        x={xScale(i) - Math.max(1.5, candleW * 0.4)}
                        y={yTop}
                        width={Math.max(3, candleW * 0.8)}
                        height={Math.max(1, baseVolY - yTop)}
                        fill={b.close >= b.open ? upColor : downColor}
                        fillOpacity={0.55}
                      />
                    );
                  })}
                </g>
              );
            })() : null}

            {/* Sub-pane: RSI */}
            {rsiValues ? (() => {
              const paneTop = nextSubTop;
              nextSubTop += subPaneH + subPaneGap;
              const rsiScale = scaleLinear({ domain: [0, 100], range: [paneTop + subPaneH, paneTop] });
              return (
                <g data-glimmer-indicator="rsi">
                  <rect
                    x={0}
                    y={paneTop}
                    width={plotW}
                    height={subPaneH}
                    fill="none"
                    stroke={themeTokens.gridColor}
                  />
                  <line x1={0} y1={rsiScale(70)} x2={plotW} y2={rsiScale(70)} stroke={themeTokens.gridColor} strokeDasharray="3 3" />
                  <line x1={0} y1={rsiScale(30)} x2={plotW} y2={rsiScale(30)} stroke={themeTokens.gridColor} strokeDasharray="3 3" />
                  <text x={4} y={paneTop + 11} fontSize={9.5} fill={themeTokens.mutedForeground}>
                    RSI(14)
                  </text>
                  <path
                    d={linePath(
                      rsiValues.map((v, i) => ({ v, i })),
                      { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? rsiScale(d.v) : null) }
                    )}
                    fill="none"
                    stroke="#8b5cf6"
                    strokeWidth={1.5}
                  />
                </g>
              );
            })() : null}

            {/* Sub-pane: MACD */}
            {macdValues ? (() => {
              const paneTop = nextSubTop;
              nextSubTop += subPaneH + subPaneGap;
              const vals = macdValues.flatMap((m) =>
                [m.macd, m.signal, m.histogram].filter((v): v is number => v !== null)
              );
              const absMax = Math.max(0.5, ...vals.map((v) => Math.abs(v)));
              const macdScale = scaleLinear({ domain: [-absMax, absMax], range: [paneTop + subPaneH, paneTop] });
              const zeroY = macdScale(0);
              return (
                <g data-glimmer-indicator="macd">
                  <rect
                    x={0}
                    y={paneTop}
                    width={plotW}
                    height={subPaneH}
                    fill="none"
                    stroke={themeTokens.gridColor}
                  />
                  <line x1={0} y1={zeroY} x2={plotW} y2={zeroY} stroke={themeTokens.axisColor} />
                  <text x={4} y={paneTop + 11} fontSize={9.5} fill={themeTokens.mutedForeground}>
                    MACD(12,26,9)
                  </text>
                  {macdValues.map((m, i) => {
                    if (m.histogram === null) return null;
                    const yVal = macdScale(m.histogram);
                    return (
                      <rect
                        key={`mh-${i}`}
                        x={xScale(i) - Math.max(1.5, candleW * 0.35)}
                        y={Math.min(zeroY, yVal)}
                        width={Math.max(3, candleW * 0.7)}
                        height={Math.max(1, Math.abs(yVal - zeroY))}
                        fill={m.histogram >= 0 ? upColor : downColor}
                        fillOpacity={0.55}
                      />
                    );
                  })}
                  <path
                    d={linePath(
                      macdValues.map((m, i) => ({ v: m.macd, i })),
                      { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? macdScale(d.v) : null) }
                    )}
                    fill="none"
                    stroke={lineColor}
                    strokeWidth={1.4}
                  />
                  <path
                    d={linePath(
                      macdValues.map((m, i) => ({ v: m.signal, i })),
                      { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? macdScale(d.v) : null) }
                    )}
                    fill="none"
                    stroke="#f97316"
                    strokeWidth={1.2}
                  />
                </g>
              );
            })() : null}

            {/* Sub-pane: Stochastic */}
            {stochasticValues ? (() => {
              const paneTop = nextSubTop;
              nextSubTop += subPaneH + subPaneGap;
              const stScale = scaleLinear({ domain: [0, 100], range: [paneTop + subPaneH, paneTop] });
              return (
                <g data-glimmer-indicator="stochastic">
                  <rect x={0} y={paneTop} width={plotW} height={subPaneH} fill="none" stroke={themeTokens.gridColor} />
                  <line x1={0} y1={stScale(80)} x2={plotW} y2={stScale(80)} stroke={themeTokens.gridColor} strokeDasharray="3 3" />
                  <line x1={0} y1={stScale(20)} x2={plotW} y2={stScale(20)} stroke={themeTokens.gridColor} strokeDasharray="3 3" />
                  <text x={4} y={paneTop + 11} fontSize={9.5} fill={themeTokens.mutedForeground}>
                    Stoch(14,3)
                  </text>
                  <path
                    d={linePath(
                      stochasticValues.map((s, i) => ({ v: s.k, i })),
                      { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? stScale(d.v) : null) }
                    )}
                    fill="none"
                    stroke={lineColor}
                    strokeWidth={1.4}
                  />
                  <path
                    d={linePath(
                      stochasticValues.map((s, i) => ({ v: s.d, i })),
                      { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? stScale(d.v) : null) }
                    )}
                    fill="none"
                    stroke="#f97316"
                    strokeWidth={1.2}
                  />
                </g>
              );
            })() : null}

            {/* Sub-pane: CCI */}
            {cciValues ? (() => {
              const paneTop = nextSubTop;
              nextSubTop += subPaneH + subPaneGap;
              const vals = cciValues.filter((v): v is number => v !== null);
              const absMax = Math.max(150, ...vals.map((v) => Math.abs(v)));
              const cciScale = scaleLinear({ domain: [-absMax, absMax], range: [paneTop + subPaneH, paneTop] });
              return (
                <g data-glimmer-indicator="cci">
                  <rect x={0} y={paneTop} width={plotW} height={subPaneH} fill="none" stroke={themeTokens.gridColor} />
                  <line x1={0} y1={cciScale(100)} x2={plotW} y2={cciScale(100)} stroke={themeTokens.gridColor} strokeDasharray="3 3" />
                  <line x1={0} y1={cciScale(-100)} x2={plotW} y2={cciScale(-100)} stroke={themeTokens.gridColor} strokeDasharray="3 3" />
                  <text x={4} y={paneTop + 11} fontSize={9.5} fill={themeTokens.mutedForeground}>
                    CCI(20)
                  </text>
                  <path
                    d={linePath(
                      cciValues.map((v, i) => ({ v, i })),
                      { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? cciScale(d.v) : null) }
                    )}
                    fill="none"
                    stroke="#06b6d4"
                    strokeWidth={1.4}
                  />
                </g>
              );
            })() : null}

            {/* Sub-pane: ATR */}
            {atrValues ? (() => {
              const paneTop = nextSubTop;
              nextSubTop += subPaneH + subPaneGap;
              const vals = atrValues.filter((v): v is number => v !== null);
              const lo = vals.length > 0 ? Math.min(...vals) : 0;
              const hi = vals.length > 0 ? Math.max(...vals) : 1;
              const atrScale = scaleLinear({
                domain: hi <= lo ? [lo - 1, hi + 1] : [lo * 0.9, hi * 1.05],
                range: [paneTop + subPaneH, paneTop + 12]
              });
              return (
                <g data-glimmer-indicator="atr">
                  <rect x={0} y={paneTop} width={plotW} height={subPaneH} fill="none" stroke={themeTokens.gridColor} />
                  <text x={4} y={paneTop + 11} fontSize={9.5} fill={themeTokens.mutedForeground}>
                    ATR(14)
                  </text>
                  <path
                    d={linePath(
                      atrValues.map((v, i) => ({ v, i })),
                      { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? atrScale(d.v) : null) }
                    )}
                    fill="none"
                    stroke="#f59e0b"
                    strokeWidth={1.5}
                  />
                </g>
              );
            })() : null}

            {/* Sub-pane: Awesome Oscillator */}
            {awesomeValues ? (() => {
              const paneTop = nextSubTop;
              nextSubTop += subPaneH + subPaneGap;
              const vals = awesomeValues.filter((v): v is number => v !== null);
              const absMax = Math.max(0.5, ...vals.map((v) => Math.abs(v)));
              const aoScale = scaleLinear({ domain: [-absMax, absMax], range: [paneTop + subPaneH, paneTop + 12] });
              const zeroY = aoScale(0);
              return (
                <g data-glimmer-indicator="awesomeOscillator">
                  <rect x={0} y={paneTop} width={plotW} height={subPaneH} fill="none" stroke={themeTokens.gridColor} />
                  <line x1={0} y1={zeroY} x2={plotW} y2={zeroY} stroke={themeTokens.axisColor} />
                  <text x={4} y={paneTop + 11} fontSize={9.5} fill={themeTokens.mutedForeground}>
                    AO
                  </text>
                  {awesomeValues.map((v, i) => {
                    if (v === null) return null;
                    const prev = i > 0 ? awesomeValues[i - 1] : null;
                    const rising = prev === null || prev === undefined || v >= prev;
                    const yVal = aoScale(v);
                    return (
                      <rect
                        key={`ao-${i}`}
                        x={xScale(i) - Math.max(1.5, candleW * 0.35)}
                        y={Math.min(zeroY, yVal)}
                        width={Math.max(3, candleW * 0.7)}
                        height={Math.max(1, Math.abs(yVal - zeroY))}
                        fill={rising ? upColor : downColor}
                        fillOpacity={0.7}
                      />
                    );
                  })}
                </g>
              );
            })() : null}

            {/* Sub-pane: OBV */}
            {obvValues ? (() => {
              const paneTop = nextSubTop;
              nextSubTop += subPaneH + subPaneGap;
              const lo = obvValues.length > 0 ? Math.min(...obvValues) : 0;
              const hi = obvValues.length > 0 ? Math.max(...obvValues) : 1;
              const obvScale = scaleLinear({
                domain: hi <= lo ? [lo - 1, hi + 1] : [lo, hi],
                range: [paneTop + subPaneH - 2, paneTop + 12]
              });
              return (
                <g data-glimmer-indicator="obv">
                  <rect x={0} y={paneTop} width={plotW} height={subPaneH} fill="none" stroke={themeTokens.gridColor} />
                  <text x={4} y={paneTop + 11} fontSize={9.5} fill={themeTokens.mutedForeground}>
                    OBV
                  </text>
                  <path
                    d={linePath(
                      obvValues.map((v, i) => ({ v, i })),
                      { x: (d) => xScale(d.i), y: (d) => obvScale(d.v) }
                    )}
                    fill="none"
                    stroke="#ec4899"
                    strokeWidth={1.5}
                  />
                </g>
              );
            })() : null}

            {/* Sub-pane: Cumulative Sum */}
            {cumSumValues ? (() => {
              const paneTop = nextSubTop;
              nextSubTop += subPaneH + subPaneGap;
              const vals = cumSumValues.filter((v): v is number => v !== null);
              const lo = vals.length > 0 ? Math.min(...vals) : 0;
              const hi = vals.length > 0 ? Math.max(...vals) : 1;
              const csScale = scaleLinear({
                domain: hi <= lo ? [lo - 1, hi + 1] : [lo, hi],
                range: [paneTop + subPaneH - 2, paneTop + 12]
              });
              return (
                <g data-glimmer-indicator="cumulativeSum">
                  <rect x={0} y={paneTop} width={plotW} height={subPaneH} fill="none" stroke={themeTokens.gridColor} />
                  <text x={4} y={paneTop + 11} fontSize={9.5} fill={themeTokens.mutedForeground}>
                    CumSum
                  </text>
                  <path
                    d={linePath(
                      cumSumValues.map((v, i) => ({ v, i })),
                      { x: (d) => xScale(d.i), y: (d) => (d.v !== null ? csScale(d.v) : null) }
                    )}
                    fill="none"
                    stroke="#14b8a6"
                    strokeWidth={1.5}
                  />
                </g>
              );
            })() : null}

            {/* Navigator mini-preview */}
            {navigatorH > 0 ? (() => {
              const navTop = viewport.plotBox.height + 22;
              const navInnerH = navigatorH - 8;
              const selX0 = navX(startIdx);
              const selX1 = Math.max(selX0 + 6, navX(endIdx));
              const startDrag = (mode: "window" | "left" | "right", e: React.PointerEvent) => {
                e.stopPropagation();
                e.preventDefault();
                ctx.setInteraction(IDLE_INTERACTION);
                setNavDrag({
                  mode,
                  originX: Number.isFinite(e.clientX) ? e.clientX : 0,
                  origStart: startIdx,
                  origEnd: endIdx,
                  plotW
                });
              };
              const handleTrackClick = (e: React.MouseEvent<SVGRectElement>) => {
                const span = endIdx - startIdx;
                if (totalCount <= 2 || span >= totalCount - 1) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const localX = rect.width > 0 ? ((e.clientX - rect.left) / rect.width) * plotW : 0;
                const centerIdx = Math.round((localX / Math.max(1, plotW)) * Math.max(1, totalCount - 1));
                const nextStart = Math.max(0, Math.min(totalCount - 1 - span, centerIdx - Math.floor(span / 2)));
                const nextEnd = nextStart + span;
                setActivePreset("All");
                setRangeIndices(nextStart === 0 && nextEnd === totalCount - 1 ? null : [nextStart, nextEnd]);
              };
              return (
                <g
                  data-glimmer-role="stock-navigator"
                  transform={`translate(0,${navTop})`}
                  onDoubleClick={() => {
                    setRangeIndices(null);
                    setActivePreset("All");
                  }}
                >
                  <rect
                    x={0}
                    y={0}
                    width={plotW}
                    height={navInnerH}
                    rx={3}
                    fill={themeTokens.gridColor}
                    fillOpacity={0.35}
                    stroke={themeTokens.gridColor}
                    style={{ cursor: "pointer" }}
                    onClick={handleTrackClick}
                  />
                  {navPath ? (
                    <path
                      d={navPath}
                      fill="none"
                      stroke={themeTokens.mutedForeground}
                      strokeWidth={1.2}
                      style={{ pointerEvents: "none" }}
                    />
                  ) : null}
                  <rect
                    data-glimmer-stock-nav="window"
                    x={selX0}
                    y={0}
                    width={selX1 - selX0}
                    height={navInnerH}
                    fill={lineColor}
                    fillOpacity={0.16}
                    stroke={lineColor}
                    strokeWidth={1.2}
                    style={{ cursor: navDrag?.mode === "window" ? "grabbing" : "grab" }}
                    onPointerDown={(e) => startDrag("window", e)}
                  />
                  <rect
                    data-glimmer-stock-nav="left"
                    x={Math.max(0, selX0 - 4)}
                    y={4}
                    width={8}
                    height={navInnerH - 8}
                    rx={2}
                    fill={lineColor}
                    style={{ cursor: "ew-resize" }}
                    onPointerDown={(e) => startDrag("left", e)}
                  />
                  <rect
                    data-glimmer-stock-nav="right"
                    x={Math.min(plotW - 8, selX1 - 4)}
                    y={4}
                    width={8}
                    height={navInnerH - 8}
                    rx={2}
                    fill={lineColor}
                    style={{ cursor: "ew-resize" }}
                    onPointerDown={(e) => startDrag("right", e)}
                  />
                </g>
              );
            })() : null}
          </g>
        );
      }}
    </ChartRoot>
  );
}

export function OhlcChart<TDatum = Record<string, unknown>>(
  props: Omit<StockChartProps<TDatum>, "defaultSeriesMode">
): React.ReactElement {
  return <StockChart {...props} defaultSeriesMode="ohlc" />;
}

export function HeikinAshiChart<TDatum = Record<string, unknown>>(
  props: Omit<StockChartProps<TDatum>, "defaultSeriesMode">
): React.ReactElement {
  return <StockChart {...props} defaultSeriesMode="heikinAshi" />;
}

export function KagiChart<TDatum = Record<string, unknown>>(
  props: Omit<StockChartProps<TDatum>, "defaultSeriesMode">
): React.ReactElement {
  return <StockChart {...props} defaultSeriesMode="kagi" />;
}

export function RenkoChart<TDatum = Record<string, unknown>>(
  props: Omit<StockChartProps<TDatum>, "defaultSeriesMode">
): React.ReactElement {
  return <StockChart {...props} defaultSeriesMode="renko" />;
}
