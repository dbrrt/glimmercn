import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  SYMBOL_TYPES,
  accessibleForeground,
  areaPath,
  bin,
  bisectNearest,
  createSpatialIndex,
  downsampleLttb,
  formatValue,
  interpolateOklch,
  isFiniteNumber,
  linePath,
  quantile,
  scaleBand,
  scaleLinear,
  scaleLog,
  scalePoint,
  scalePow,
  scaleSqrt,
  scaleSymlog,
  scaleTime,
  scaleUtc,
  stackLayout,
  symbolPath,
  type ContinuousScale,
  type CurveType,
  type StackOffsetMode,
  type SymbolType,
  type ValueFormatPreset
} from "@glimmercn/primitives";
import {
  computeChartDigest,
  humanizeKey,
  type AnnotationSpec,
  type AxisEncoding,
  type ChartKind,
  type ChartSpec,
  type DigestOptions,
  type MarkType,
  type ScaleKind,
  type SeriesEncoding
} from "@glimmercn/digest";
import {
  Grid,
  RenderGrid,
  RenderXAxis,
  RenderYAxis,
  XAxis,
  YAxis,
  type ComputedTick,
  type GlimmerTaggedComponent,
  type GridProps,
  type XAxisProps,
  type YAxisProps
} from "../axes/Axes.js";
import {
  ChartRoot,
  IDLE_INTERACTION,
  resolveThemeTokens,
  solveAutoMargins,
  type Margin,
  type TooltipPayloadItem
} from "../context/ChartContext.js";
import {
  Brush,
  Legend,
  ReferenceArea,
  ReferenceDot,
  ReferenceLine,
  RenderAnnotations,
  RenderBrushStrip,
  RenderCrosshair,
  RenderLegendBar,
  RenderTooltipOverlay,
  Tooltip,
  type BrushProps,
  type LegendProps,
  type ReferenceAreaProps,
  type ReferenceDotProps,
  type ReferenceLineProps,
  type ResolvedAnnotation,
  type TooltipProps
} from "../interaction/Overlays.js";
import {
  clampNormalizedRange,
  dashboardValuesMatch,
  useChartDashboard
} from "../dashboard/DashboardProvider.js";

export interface BaseSeriesProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly field?: (keyof TDatum & string) | string;
  readonly dataKey?: (keyof TDatum & string) | string; // Recharts migration alias
  readonly label?: string;
  readonly name?: string; // Recharts migration alias
  readonly color?: string;
  readonly stroke?: string; // Recharts migration alias
  readonly fill?: string; // Recharts migration alias
  readonly unit?: string;
  readonly format?: ValueFormatPreset;
  readonly yAxisId?: "left" | "right";
}

export interface LineSeriesProps<TDatum = Record<string, unknown>> extends BaseSeriesProps<TDatum> {
  readonly curve?: CurveType;
  readonly connectNulls?: boolean;
  readonly strokeDasharray?: string;
  readonly strokeWidth?: number;
  readonly showDots?: boolean;
  readonly downsample?: "auto" | "lttb" | false;
}

export interface AreaSeriesProps<TDatum = Record<string, unknown>> extends BaseSeriesProps<TDatum> {
  readonly y0Field?: (keyof TDatum & string) | string;
  readonly curve?: CurveType;
  readonly stackId?: string;
  readonly stackOffset?: StackOffsetMode;
  readonly connectNulls?: boolean;
  readonly fillOpacity?: number;
}

export interface BarSeriesProps<TDatum = Record<string, unknown>> extends BaseSeriesProps<TDatum> {
  readonly stackId?: string;
  readonly stackOffset?: StackOffsetMode;
  readonly radius?: number;
}

export interface ScatterSeriesProps<TDatum = Record<string, unknown>> extends BaseSeriesProps<TDatum> {
  readonly symbol?: SymbolType;
  readonly size?: number;
}

export interface CandlestickSeriesProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly openField?: (keyof TDatum & string) | string;
  readonly highField?: (keyof TDatum & string) | string;
  readonly lowField?: (keyof TDatum & string) | string;
  readonly closeField?: (keyof TDatum & string) | string;
  readonly label?: string;
  readonly unit?: string;
  readonly format?: ValueFormatPreset;
  readonly yAxisId?: "left" | "right";
}

export interface CanvasSeriesProps<TDatum = Record<string, unknown>> extends BaseSeriesProps<TDatum> {
  readonly pointRadius?: number;
}

export const LineSeries: GlimmerTaggedComponent<LineSeriesProps<never>> = Object.assign(
  function LineSeries(_props: LineSeriesProps<never>): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "LineSeries" }
);

export const AreaSeries: GlimmerTaggedComponent<AreaSeriesProps<never>> = Object.assign(
  function AreaSeries(_props: AreaSeriesProps<never>): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "AreaSeries" }
);

export const BarSeries: GlimmerTaggedComponent<BarSeriesProps<never>> = Object.assign(
  function BarSeries(_props: BarSeriesProps<never>): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "BarSeries" }
);

export const ScatterSeries: GlimmerTaggedComponent<ScatterSeriesProps<never>> = Object.assign(
  function ScatterSeries(_props: ScatterSeriesProps<never>): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "ScatterSeries" }
);

export const CandlestickSeries: GlimmerTaggedComponent<CandlestickSeriesProps<never>> =
  Object.assign(
    function CandlestickSeries(_props: CandlestickSeriesProps<never>): React.ReactElement | null {
      return null;
    },
    { glimmerNodeType: "CandlestickSeries" }
  );

export const CanvasSeries: GlimmerTaggedComponent<CanvasSeriesProps<never>> = Object.assign(
  function CanvasSeries(_props: CanvasSeriesProps<never>): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "CanvasSeries" }
);

export interface CartesianChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly width?: number;
  readonly height?: number;
  readonly aspectRatio?: number;
  readonly layout?: "vertical" | "horizontal";
  readonly margin?: Partial<Margin>;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly animate?: boolean;
  readonly linkField?: string;
  readonly rangeSyncId?: string;
  readonly onDatumClick?: (datum: TDatum, index: number) => void;
  readonly className?: string;
  readonly style?: React.CSSProperties;
  readonly children?: React.ReactNode;
  // Optional direct spec overrides used by <Chart spec={...}>
  readonly _specOverride?: ChartSpec<TDatum>;
}

interface ParsedCartesianConfig<TDatum> {
  readonly x?: AxisEncoding<TDatum>;
  readonly yAxes: readonly AxisEncoding<TDatum>[];
  readonly grid: GridProps | null;
  readonly series: readonly (SeriesEncoding<TDatum> & {
    readonly isCanvas?: boolean;
    readonly symbol?: SymbolType;
    readonly symbolSize?: number;
  })[];
  readonly annotations: readonly AnnotationSpec[];
  readonly tooltip: TooltipProps | null;
  readonly brush: BrushProps | null;
  readonly showLegend: boolean;
}

export function getGlimmerNodeType(el: React.ReactElement): string | null {
  const t = el.type as { glimmerNodeType?: string; displayName?: string; name?: string };
  return t?.glimmerNodeType ?? null;
}

export function parseCartesianChildren<TDatum>(
  children: React.ReactNode,
  defaultMark: MarkType,
  sampleData: readonly TDatum[]
): ParsedCartesianConfig<TDatum> {
  let xAxis: AxisEncoding<TDatum> | undefined;
  const yAxes: AxisEncoding<TDatum>[] = [];
  let grid: GridProps | null = null;
  let hasExplicitGrid = false;
  const series: (SeriesEncoding<TDatum> & {
    isCanvas?: boolean;
    symbol?: SymbolType;
    symbolSize?: number;
  })[] = [];
  const annotations: AnnotationSpec[] = [];
  let tooltip: TooltipProps | null = null;
  let hasExplicitTooltip = false;
  let brush: BrushProps | null = null;
  let showLegend = false;
  let hasExplicitLegend = false;

  const visit = (nodes: React.ReactNode) => {
    React.Children.forEach(nodes, (child) => {
      if (!React.isValidElement(child)) return;
      if (child.type === React.Fragment) {
        visit((child.props as { children?: React.ReactNode }).children);
        return;
      }
      const nodeType = getGlimmerNodeType(child);
      const p = child.props as Record<string, unknown>;

      if (nodeType === "XAxis") {
        xAxis = {
          ...(typeof p.field === "string" ? { field: p.field } : typeof p.dataKey === "string" ? { field: p.dataKey } : {}),
          ...(typeof p.label === "string" ? { label: p.label } : {}),
          ...(typeof p.unit === "string" ? { unit: p.unit } : {}),
          ...(typeof p.format === "string" ? { format: p.format as ValueFormatPreset } : {}),
          ...(typeof p.scale === "string" ? { scale: p.scale as ScaleKind } : {}),
          ...(Array.isArray(p.domain) && p.domain.length === 2
            ? { domain: p.domain as [number | string, number | string] }
            : {}),
          ...(typeof p.tickCount === "number" ? { tickCount: p.tickCount } : {}),
          ...(typeof p.hide === "boolean" ? { hide: p.hide } : {})
        };
      } else if (nodeType === "YAxis") {
        const id = p.id === "right" || p.orientation === "right" ? "right" : "left";
        yAxes.push({
          id,
          orientation: id,
          ...(typeof p.field === "string" ? { field: p.field } : {}),
          ...(typeof p.label === "string" ? { label: p.label } : {}),
          ...(typeof p.unit === "string" ? { unit: p.unit } : {}),
          ...(typeof p.format === "string" ? { format: p.format as ValueFormatPreset } : {}),
          ...(typeof p.scale === "string" ? { scale: p.scale as ScaleKind } : {}),
          ...(Array.isArray(p.domain) && p.domain.length === 2
            ? { domain: p.domain as [number, number] }
            : {}),
          ...(typeof p.tickCount === "number" ? { tickCount: p.tickCount } : {}),
          ...(typeof p.nice === "boolean" ? { nice: p.nice } : {}),
          ...(typeof p.hide === "boolean" ? { hide: p.hide } : {})
        });
      } else if (nodeType === "Grid") {
        hasExplicitGrid = true;
        grid = p as GridProps;
      } else if (
        nodeType === "LineSeries" ||
        nodeType === "AreaSeries" ||
        nodeType === "BarSeries" ||
        nodeType === "ScatterSeries" ||
        nodeType === "CanvasSeries"
      ) {
        const key = String(p.field ?? p.dataKey ?? "value");
        const mark: MarkType =
          nodeType === "AreaSeries"
            ? "area"
            : nodeType === "BarSeries"
              ? "bar"
              : nodeType === "ScatterSeries" || nodeType === "CanvasSeries"
                ? "scatter"
                : "line";
        const color = (p.color ?? p.stroke ?? p.fill) as string | undefined;
        series.push({
          id: typeof p.id === "string" ? p.id : key,
          mark,
          key,
          ...(typeof p.y0Field === "string" ? { y0Key: p.y0Field } : {}),
          label: typeof p.label === "string" ? p.label : typeof p.name === "string" ? p.name : humanizeKey(key),
          ...(color ? { color } : {}),
          ...(typeof p.unit === "string" ? { unit: p.unit } : {}),
          ...(typeof p.format === "string" ? { format: p.format as ValueFormatPreset } : {}),
          ...(typeof p.curve === "string" ? { curve: p.curve as CurveType } : {}),
          ...(typeof p.stackId === "string" ? { stackId: p.stackId } : {}),
          ...(typeof p.stackOffset === "string" ? { stackOffset: p.stackOffset as StackOffsetMode } : {}),
          ...(typeof p.connectNulls === "boolean" ? { connectNulls: p.connectNulls } : {}),
          ...(typeof p.strokeDasharray === "string" ? { strokeDasharray: p.strokeDasharray } : {}),
          ...(typeof p.strokeWidth === "number" ? { strokeWidth: p.strokeWidth } : {}),
          ...(typeof p.fillOpacity === "number" ? { fillOpacity: p.fillOpacity } : {}),
          ...(typeof p.showDots === "boolean" ? { showDots: p.showDots } : {}),
          ...(typeof p.radius === "number" ? { radius: p.radius } : {}),
          ...(p.yAxisId === "right" ? { yAxisId: "right" as const } : { yAxisId: "left" as const }),
          ...(nodeType === "CanvasSeries" ? { isCanvas: true } : {}),
          ...(typeof p.symbol === "string" ? { symbol: p.symbol as SymbolType } : {}),
          ...(typeof p.size === "number" ? { symbolSize: p.size } : {})
        });
      } else if (nodeType === "CandlestickSeries") {
        const closeKey = String(p.closeField ?? "close");
        series.push({
          id: typeof p.id === "string" ? p.id : "ohlc",
          mark: "candlestick",
          key: closeKey,
          openKey: String(p.openField ?? "open"),
          highKey: String(p.highField ?? "high"),
          lowKey: String(p.lowField ?? "low"),
          closeKey,
          label: typeof p.label === "string" ? p.label : "OHLC",
          ...(typeof p.unit === "string" ? { unit: p.unit } : {}),
          ...(typeof p.format === "string" ? { format: p.format as ValueFormatPreset } : {})
        });
      } else if (nodeType === "ReferenceLine") {
        const rp = p as ReferenceLineProps;
        annotations.push({
          kind: "line",
          ...(rp.x !== undefined ? { x: rp.x } : {}),
          ...(rp.y !== undefined ? { y: rp.y } : {}),
          ...(rp.label !== undefined ? { label: rp.label } : {}),
          ...(rp.color !== undefined ? { color: rp.color } : {})
        });
      } else if (nodeType === "ReferenceArea") {
        const rp = p as ReferenceAreaProps;
        annotations.push({
          kind: "area",
          ...(rp.x0 !== undefined ? { x0: rp.x0 } : {}),
          ...(rp.x1 !== undefined ? { x1: rp.x1 } : {}),
          ...(rp.y0 !== undefined ? { y0: rp.y0 } : {}),
          ...(rp.y1 !== undefined ? { y1: rp.y1 } : {}),
          ...(rp.label !== undefined ? { label: rp.label } : {}),
          ...(rp.color !== undefined ? { color: rp.color } : {})
        });
      } else if (nodeType === "ReferenceDot") {
        const rp = p as unknown as ReferenceDotProps;
        annotations.push({
          kind: "dot",
          x: rp.x,
          y: rp.y,
          ...(rp.label !== undefined ? { label: rp.label } : {}),
          ...(rp.color !== undefined ? { color: rp.color } : {})
        });
      } else if (nodeType === "Tooltip") {
        hasExplicitTooltip = true;
        const tp = p as TooltipProps;
        tooltip = tp.enabled === false ? null : tp;
      } else if (nodeType === "Brush") {
        brush = p as BrushProps;
      } else if (nodeType === "Legend") {
        hasExplicitLegend = true;
        showLegend = true;
      }
    });
  };

  visit(children);

  // Auto-infer sensible defaults if user wrote minimal `<LineChart data={rows} />`
  if (!xAxis && sampleData.length > 0 && typeof sampleData[0] === "object" && sampleData[0] !== null) {
    const firstRow = sampleData[0] as Record<string, unknown>;
    const strKey = Object.keys(firstRow).find(
      (k) => typeof firstRow[k] === "string" || firstRow[k] instanceof Date
    );
    const firstKey = strKey ?? Object.keys(firstRow)[0];
    if (firstKey) xAxis = { field: firstKey };
  }

  if (series.length === 0 && sampleData.length > 0 && typeof sampleData[0] === "object" && sampleData[0] !== null) {
    const firstRow = sampleData[0] as Record<string, unknown>;
    const numKeys = Object.keys(firstRow).filter(
      (k) => k !== xAxis?.field && typeof firstRow[k] === "number"
    );
    for (const nk of numKeys.slice(0, 4)) {
      series.push({
        id: nk,
        mark: defaultMark,
        key: nk,
        label: humanizeKey(nk)
      });
    }
  } else if (series.length === 0 && sampleData.length === 0) {
    series.push({
      id: "value",
      mark: defaultMark,
      key: "value",
      label: "Value"
    });
  }

  if (!hasExplicitGrid) grid = {};
  if (!hasExplicitTooltip) tooltip = {};
  if (!hasExplicitLegend && series.length > 1) showLegend = true;
  if (yAxes.length === 0) yAxes.push({ id: "left", orientation: "left" });

  return {
    ...(xAxis ? { x: xAxis } : {}),
    yAxes,
    grid,
    series,
    annotations,
    tooltip,
    brush,
    showLegend
  };
}

function buildContinuousYScale(
  encoding: AxisEncoding<unknown> | undefined,
  domain: readonly [number, number],
  range: readonly [number, number]
): ContinuousScale<number> {
  const kind = encoding?.scale ?? "linear";
  const shouldNice = encoding?.nice ?? true;
  const format = encoding?.format;
  const opts = {
    domain,
    range,
    nice: shouldNice,
    ...(format ? { format } : {})
  };

  if (kind === "log") return scaleLog(opts);
  if (kind === "symlog") return scaleSymlog(opts);
  if (kind === "sqrt") return scaleSqrt(opts);
  if (kind === "pow") return scalePow(opts);
  return scaleLinear(opts);
}

function getNumeric<T = unknown>(row: T, key: SeriesEncoding<T>["key"], idx: number): number | null {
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

function getRawX(row: unknown, xField: string | undefined, idx: number): string | number | Date {
  if (row && typeof row === "object" && xField) {
    const v = (row as Record<string, unknown>)[xField];
    if (v instanceof Date || typeof v === "string" || (typeof v === "number" && Number.isFinite(v))) {
      return v;
    }
  }
  return idx;
}

function CanvasPointLayer(props: {
  readonly width: number;
  readonly height: number;
  readonly points: readonly { x: number; y: number }[];
  readonly color: string;
  readonly radius: number;
}): React.ReactElement {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    ctx.clearRect(0, 0, props.width, props.height);
    ctx.fillStyle = props.color.startsWith("var(") ? "#2563eb" : props.color;
    ctx.globalAlpha = 0.72;
    for (const pt of props.points) {
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, props.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [props.width, props.height, props.points, props.color, props.radius]);

  return (
    <foreignObject x={0} y={0} width={props.width} height={props.height} pointerEvents="none">
      <canvas ref={canvasRef} width={props.width} height={props.height} />
    </foreignObject>
  );
}

export function BaseCartesianChart<TDatum = Record<string, unknown>>(
  props: CartesianChartProps<TDatum> & {
    readonly defaultMark: MarkType;
    readonly chartKind?: ChartKind;
  }
): React.ReactElement {
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: props.width ?? 640,
    height: props.height ?? 320
  });

  const width = props.width ?? containerSize.width;
  const height = props.height ?? containerSize.height;

  const dashboard = useChartDashboard();
  const [localBrushRange, setLocalBrushRange] = useState<readonly [number, number]>([0, 1]);

  const normalized = useMemo(() => {
    if (props._specOverride) {
      const sp = props._specOverride;
      const yAxes = Array.isArray(sp.y) ? sp.y : sp.y ? [sp.y] : [{ id: "left" as const, orientation: "left" as const }];
      const specBrush: BrushProps | null =
        sp.brush === true
          ? {}
          : sp.brush && typeof sp.brush === "object"
            ? sp.brush
            : null;
      return {
        spec: sp,
        x: sp.x,
        yAxes,
        grid: sp.grid === false ? null : {},
        series: sp.series as ParsedCartesianConfig<TDatum>["series"],
        annotations: sp.annotations ?? [],
        tooltip: sp.tooltip === false ? null : ({} as TooltipProps),
        brush: specBrush,
        showLegend: sp.legend ?? sp.series.length > 1
      };
    }

    const parsed = parseCartesianChildren(props.children, props.defaultMark, props.data);
    const spec: ChartSpec<TDatum> = {
      ...(props.id ? { id: props.id } : {}),
      kind: props.chartKind ?? "cartesian",
      ...(props.title ? { title: props.title } : {}),
      ...(props.description ? { description: props.description } : {}),
      ...(props.layout ? { layout: props.layout } : {}),
      data: props.data,
      ...(parsed.x ? { x: parsed.x } : {}),
      y: parsed.yAxes,
      series: parsed.series,
      ...(parsed.annotations.length > 0 ? { annotations: parsed.annotations } : {}),
      ...(props.linkField ? { linkField: props.linkField } : {}),
      ...(props.rangeSyncId ? { rangeSyncId: props.rangeSyncId } : {}),
      ...(props.theme ? { theme: props.theme } : {}),
      ...(props.digest !== undefined ? { digest: props.digest } : {})
    };

    return {
      spec,
      ...parsed
    };
  }, [
    props._specOverride,
    props.children,
    props.defaultMark,
    props.chartKind,
    props.data,
    props.id,
    props.title,
    props.description,
    props.layout,
    props.linkField,
    props.rangeSyncId,
    props.theme,
    props.digest
  ]);

  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? normalized.spec.theme ?? "auto"), [
    props.theme,
    normalized.spec.theme
  ]);

  const linkField = props.linkField ?? normalized.spec.linkField;
  const brushConfig = normalized.brush;
  const brushSyncId = brushConfig?.syncId ?? props.rangeSyncId ?? normalized.spec.rangeSyncId;
  const activeBrushRange: readonly [number, number] = useMemo(() => {
    if (brushConfig?.range) return clampNormalizedRange(brushConfig.range) ?? [0, 1];
    if (brushSyncId && dashboard?.ranges[brushSyncId]) {
      return clampNormalizedRange(dashboard.ranges[brushSyncId]) ?? [0, 1];
    }
    if (brushConfig?.defaultRange) return clampNormalizedRange(brushConfig.defaultRange) ?? [0, 1];
    return localBrushRange;
  }, [brushConfig, brushSyncId, dashboard?.ranges, localBrushRange]);

  const handleBrushRangeChange = (next: readonly [number, number]) => {
    const clamped = clampNormalizedRange(next) ?? [0, 1];
    if (!brushConfig?.range) {
      if (brushSyncId && dashboard) {
        dashboard.setRange(brushSyncId, clamped);
      } else {
        setLocalBrushRange(clamped);
      }
    }
    brushConfig?.onBrushChange?.(clamped);
  };

  // Preprocess special statistical datasets (histogram auto-binning, dashboard filtering, brush slicing)
  const fullData = useMemo(() => {
    let baseData = normalized.spec.data;
    if (dashboard) {
      baseData = dashboard.filterRows(baseData as readonly Record<string, unknown>[], {
        ...(linkField ? { excludeField: linkField } : {}),
        applySelection: Boolean(
          dashboard.selection && (!linkField || !dashboardValuesMatch(dashboard.selection.field, linkField))
        )
      }) as unknown as readonly TDatum[];
    }
    const kind = normalized.spec.kind;
    if (kind === "histogram" && normalized.series.length > 0) {
      const s0 = normalized.series[0]!;
      // If rows do not already have x0/x1 bins, bin the target numeric field
      const firstRow = baseData[0] as Record<string, unknown> | undefined;
      if (firstRow && !("binLabel" in firstRow)) {
        const buckets = bin({
          data: baseData,
          value: (d, idx) => getNumeric(d, s0.key, idx),
          ...(s0.bins ? { thresholds: s0.bins } : {})
        });
        return buckets.map((b) => ({
          binLabel: `${formatValue(b.x0, "compact")}–${formatValue(b.x1, "compact")}`,
          count: b.count
        })) as unknown as readonly TDatum[];
      }
    }
    return baseData;
  }, [normalized.spec, normalized.series, dashboard, linkField]);

  const effectiveData = useMemo(() => {
    if (!brushConfig && !brushSyncId) return fullData;
    if (fullData.length <= 2) return fullData;
    const [r0, r1] = activeBrushRange;
    if (r0 <= 0.001 && r1 >= 0.999) return fullData;
    const startIdx = Math.max(0, Math.min(fullData.length - 2, Math.floor(r0 * (fullData.length - 1))));
    const endIdx = Math.max(startIdx + 1, Math.min(fullData.length - 1, Math.ceil(r1 * (fullData.length - 1))));
    return fullData.slice(startIdx, endIdx + 1);
  }, [fullData, brushConfig, brushSyncId, activeBrushRange]);

  const brushValues = useMemo(() => {
    if (!brushConfig || normalized.series.length === 0) return [];
    const s0 = normalized.series[0]!;
    return fullData.map((row, idx) => getNumeric(row, s0.key, idx));
  }, [brushConfig, normalized.series, fullData]);

  const effectiveSpec = useMemo<ChartSpec<TDatum>>(() => {
    if (normalized.spec.kind === "histogram" && effectiveData !== normalized.spec.data) {
      return {
        ...normalized.spec,
        data: effectiveData,
        x: { field: "binLabel", label: normalized.x?.label ?? "Bin" },
        series: [
          {
            id: "count",
            mark: "bar",
            key: "count",
            label: normalized.series[0]?.label ?? "Count"
          }
        ]
      };
    }
    return normalized.spec;
  }, [normalized.spec, normalized.x, normalized.series, effectiveData]);

  const digestOpts = typeof props.digest === "object" ? props.digest : undefined;
  const digest = useMemo(() => computeChartDigest(effectiveSpec, digestOpts), [effectiveSpec, digestOpts]);

  const leftAxisEnc =
    normalized.yAxes.find((a) => (a.id ?? a.orientation ?? "left") === "left") ??
    normalized.yAxes[0];
  const rightAxisEnc = normalized.yAxes.find(
    (a) => (a.id ?? a.orientation) === "right"
  );
  const xEnc = effectiveSpec.x;
  const isHorizontalBar =
    (props.layout ?? effectiveSpec.layout) === "horizontal" &&
    (effectiveSpec.kind === "waterfall" ||
      effectiveSpec.kind === "boxplot" ||
      effectiveSpec.series.every((s) => s.mark === "bar"));

  // Estimate tick character lengths to feed auto-margin solver
  const xValues = useMemo(
    () => effectiveData.map((row, idx) => getRawX(row, xEnc?.field, idx)),
    [effectiveData, xEnc?.field]
  );

  const maxXChars = useMemo(
    () =>
      xValues.reduce<number>(
        (m, v) => Math.max(m, formatValue(v, xEnc?.format ?? "number").length),
        3
      ),
    [xValues, xEnc?.format]
  );

  const hasRightSeries = effectiveSpec.series.some((s) => s.yAxisId === "right");
  const rotatedBottom = xValues.length > 6 && maxXChars * 7 * xValues.length > width * 0.85;

  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        hasLeftAxis: leftAxisEnc?.hide !== true,
        hasRightAxis: Boolean(rightAxisEnc || hasRightSeries) && rightAxisEnc?.hide !== true,
        hasBottomAxis: xEnc?.hide !== true,
        hasBottomAxisLabel: Boolean(xEnc?.label),
        maxLeftTickChars: isHorizontalBar ? Math.min(14, maxXChars) : 7,
        maxRightTickChars: 6,
        rotatedBottomTicks: rotatedBottom,
        maxBottomTickChars: maxXChars,
        ...(props.margin ? { userMargin: props.margin } : {})
      }),
    [
      width,
      height,
      leftAxisEnc?.hide,
      rightAxisEnc,
      hasRightSeries,
      xEnc?.hide,
      xEnc?.label,
      isHorizontalBar,
      maxXChars,
      rotatedBottom,
      props.margin
    ]
  );

  // Special renderer for 2D HeatmapChart
  if (effectiveSpec.kind === "heatmap") {
    const s0 = effectiveSpec.series[0];
    const xField = xEnc?.field ?? "x";
    const yField = s0?.yField ?? leftAxisEnc?.field ?? "y";
    const valKey = s0?.key ?? "value";

    const xCats: string[] = [];
    const yCats: string[] = [];
    let minVal = Infinity;
    let maxVal = -Infinity;

    for (let i = 0; i < effectiveData.length; i++) {
      const row = effectiveData[i] as Record<string, unknown>;
      const xv = String(row?.[xField] ?? i);
      const yv = String(row?.[yField] ?? "");
      if (!xCats.includes(xv)) xCats.push(xv);
      if (!yCats.includes(yv)) yCats.push(yv);
      const num = getNumeric(row, valKey as SeriesEncoding<unknown>["key"], i);
      if (num !== null) {
        if (num < minVal) minVal = num;
        if (num > maxVal) maxVal = num;
      }
    }
    if (!Number.isFinite(minVal)) {
      minVal = 0;
      maxVal = 1;
    }

    const xBand = scaleBand({ domain: xCats, range: [0, viewport.plotBox.width], paddingInner: 0.08, paddingOuter: 0.04 });
    const yBand = scaleBand({ domain: yCats, range: [0, viewport.plotBox.height], paddingInner: 0.1, paddingOuter: 0.04 });
    const colorScale = interpolateOklch("#dbeafe", s0?.color ?? "#1d4ed8");

    const xTicks: ComputedTick[] = xCats.map((c) => ({
      key: c,
      coord: xBand.center(c) ?? 0,
      label: c
    }));
    const yTicks: ComputedTick[] = yCats.map((c) => ({
      key: c,
      coord: yBand.center(c) ?? 0,
      label: c
    }));

    return (
      <ChartRoot
        {...(props.id ? { id: props.id } : {})}
        kind="heatmap"
        {...(effectiveSpec.title ? { title: effectiveSpec.title } : {})}
        {...(effectiveSpec.description ? { description: effectiveSpec.description } : {})}
        {...(props.width !== undefined ? { width: props.width } : {})}
        {...(props.height !== undefined ? { height: props.height } : {})}
        {...(props.aspectRatio !== undefined ? { aspectRatio: props.aspectRatio } : {})}
        {...(props.theme ? { theme: props.theme } : {})}
        viewport={viewport}
        digest={digest}
        emitDigest={props.digest !== false}
        itemCount={effectiveData.length}
        seriesCount={1}
        onContainerMeasure={setContainerSize}
        htmlOverlaySlot={(ctx) =>
          normalized.tooltip ? <RenderTooltipOverlay ctx={ctx} customRender={normalized.tooltip.render} /> : null
        }
      >
        {(ctx) => (
          <>
            <RenderXAxis
              plotBox={viewport.plotBox}
              ticks={xTicks}
              domainLabel={`${xCats[0] ?? ""}..${xCats[xCats.length - 1] ?? ""}`}
              theme={themeTokens}
            />
            <RenderYAxis
              plotBox={viewport.plotBox}
              orientation="left"
              ticks={yTicks}
              domainLabel={`${yCats[0] ?? ""}..${yCats[yCats.length - 1] ?? ""}`}
              theme={themeTokens}
            />
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
            >
              <g data-glimmer-role="series" data-glimmer-series={s0?.id ?? "heatmap"} data-glimmer-mark="heatmap">
                {effectiveData.map((row, idx) => {
                  const rec = row as Record<string, unknown>;
                  const xv = String(rec?.[xField] ?? idx);
                  const yv = String(rec?.[yField] ?? "");
                  const num = getNumeric(row, valKey as SeriesEncoding<unknown>["key"], idx) ?? 0;
                  const t = maxVal > minVal ? (num - minVal) / (maxVal - minVal) : 0.5;
                  const fill = colorScale(t);
                  const fg = accessibleForeground(fill);
                  const rx = xBand(xv) ?? 0;
                  const ry = yBand(yv) ?? 0;
                  const rw = xBand.bandwidth();
                  const rh = yBand.bandwidth();

                  return (
                    <g
                      key={`hm-${idx}`}
                      onPointerMove={() =>
                        ctx.setInteraction({
                          mode: "hovering",
                          activeIndex: idx,
                          focusedSeriesIndex: 0,
                          activeXLabel: `${xv} · ${yv}`,
                          pointerX: viewport.plotBox.x + rx + rw / 2,
                          pointerY: viewport.plotBox.y + ry + rh / 2,
                          items: [
                            {
                              seriesId: s0?.id ?? "heatmap",
                              label: s0?.label ?? "Value",
                              color: fill,
                              value: num,
                              formattedValue: formatValue(num, s0?.format ?? "number")
                            }
                          ]
                        })
                      }
                      onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                    >
                      <rect
                        data-glimmer-role="datum"
                        data-glimmer-series={s0?.id ?? "heatmap"}
                        data-glimmer-index={idx}
                        data-glimmer-x={xv}
                        data-glimmer-y={num}
                        x={Number(rx.toFixed(2))}
                        y={Number(ry.toFixed(2))}
                        width={Number(rw.toFixed(2))}
                        height={Number(rh.toFixed(2))}
                        rx={4}
                        fill={fill}
                      />
                      {rw >= 26 && rh >= 18 ? (
                        <text
                          x={Number((rx + rw / 2).toFixed(2))}
                          y={Number((ry + rh / 2 + 4).toFixed(2))}
                          textAnchor="middle"
                          fill={fg}
                          fontSize={11}
                          fontWeight={600}
                          pointerEvents="none"
                          style={{ fontVariantNumeric: "tabular-nums" }}
                        >
                          {formatValue(num, s0?.format ?? "compact")}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </g>
            </g>
          </>
        )}
      </ChartRoot>
    );
  }

  return (
    <StandardCartesianRenderer
      chartProps={props}
      effectiveSpec={effectiveSpec}
      effectiveData={effectiveData}
      normalized={normalized}
      viewport={viewport}
      themeTokens={themeTokens}
      digest={digest}
      isHorizontalBar={isHorizontalBar}
      onContainerMeasure={setContainerSize}
      brushValues={brushValues}
      brushRange={activeBrushRange}
      onBrushRangeChange={handleBrushRangeChange}
      linkField={linkField}
    />
  );
}

function StandardCartesianRenderer<TDatum>(props: {
  readonly chartProps: CartesianChartProps<TDatum>;
  readonly effectiveSpec: ChartSpec<TDatum>;
  readonly effectiveData: readonly TDatum[];
  readonly normalized: {
    readonly x?: AxisEncoding<TDatum>;
    readonly yAxes: readonly AxisEncoding<TDatum>[];
    readonly grid: GridProps | null;
    readonly series: ParsedCartesianConfig<TDatum>["series"];
    readonly annotations: readonly AnnotationSpec[];
    readonly tooltip: TooltipProps | null;
    readonly brush: BrushProps | null;
    readonly showLegend: boolean;
  };
  readonly viewport: ReturnType<typeof solveAutoMargins>;
  readonly themeTokens: ReturnType<typeof resolveThemeTokens>;
  readonly digest: ReturnType<typeof computeChartDigest>;
  readonly isHorizontalBar: boolean;
  readonly onContainerMeasure: (s: { width: number; height: number }) => void;
  readonly brushValues: readonly (number | null)[];
  readonly brushRange: readonly [number, number];
  readonly onBrushRangeChange: (next: readonly [number, number]) => void;
  readonly linkField?: string | undefined;
}): React.ReactElement {
  const {
    chartProps,
    effectiveSpec,
    effectiveData,
    normalized,
    viewport,
    themeTokens,
    digest,
    isHorizontalBar
  } = props;

  const dashboard = useChartDashboard();
  const xEnc = effectiveSpec.x;
  const leftAxisEnc =
    normalized.yAxes.find((a) => (a.id ?? a.orientation ?? "left") === "left") ??
    normalized.yAxes[0];
  const rightAxisEnc = normalized.yAxes.find(
    (a) => (a.id ?? a.orientation) === "right"
  );

  const seriesMeta = useMemo(
    () =>
      effectiveSpec.series.map((s, idx) => {
        const id = s.id ?? (typeof s.key === "string" ? s.key : `series-${idx + 1}`);
        const fallbackColor =
          themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
        const color = s.color ?? fallbackColor;
        const label = s.label ?? humanizeKey(id);
        const extra = normalized.series[idx];
        return {
          ...s,
          id,
          label,
          color,
          yAxisId: s.yAxisId ?? ("left" as const),
          isCanvas: extra?.isCanvas ?? false,
          symbol: extra?.symbol ?? SYMBOL_TYPES[idx % SYMBOL_TYPES.length]!,
          symbolSize: extra?.symbolSize ?? 56
        };
      }),
    [effectiveSpec.series, normalized.series, themeTokens.palette]
  );

  return (
    <ChartRoot
      {...(chartProps.id ? { id: chartProps.id } : {})}
      kind={effectiveSpec.kind}
      {...(effectiveSpec.title ? { title: effectiveSpec.title } : {})}
      {...(effectiveSpec.description ? { description: effectiveSpec.description } : {})}
      {...(chartProps.width !== undefined ? { width: chartProps.width } : {})}
      {...(chartProps.height !== undefined ? { height: chartProps.height } : {})}
      {...(chartProps.aspectRatio !== undefined ? { aspectRatio: chartProps.aspectRatio } : {})}
      {...(chartProps.theme ? { theme: chartProps.theme } : {})}
      {...(chartProps.className ? { className: chartProps.className } : {})}
      {...(chartProps.style ? { style: chartProps.style } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={chartProps.digest !== false}
      itemCount={effectiveData.length}
      seriesCount={seriesMeta.length}
      onContainerMeasure={props.onContainerMeasure}
      resolveKeyboardItems={(datumIdx) => {
        if (datumIdx < 0 || datumIdx >= effectiveData.length) return null;
        const row = effectiveData[datumIdx]!;
        const rawX = getRawX(row, xEnc?.field, datumIdx);
        const xLabel = formatValue(rawX, xEnc?.format ?? "number");
        const frac =
          effectiveData.length > 1 ? datumIdx / (effectiveData.length - 1) : 0.5;
        const px = viewport.plotBox.x + frac * viewport.plotBox.width;
        const py = viewport.plotBox.y + viewport.plotBox.height * 0.35;
        const items: TooltipPayloadItem[] = seriesMeta.map((s) => {
          const val = getNumeric(row, s.key as SeriesEncoding<unknown>["key"], datumIdx);
          const fmtPreset =
            s.format ??
            (s.yAxisId === "right" ? rightAxisEnc?.format : leftAxisEnc?.format) ??
            "number";
          return {
            seriesId: s.id,
            label: s.label,
            color: s.color,
            value: val,
            formattedValue: formatValue(val, fmtPreset)
          };
        });
        return { xLabel, px, py, items };
      }}
      footerSlot={(ctx) => (
        <>
          {normalized.brush ? (
            <RenderBrushStrip
              width={viewport.width}
              marginLeft={viewport.margin.left}
              marginRight={viewport.margin.right}
              {...(normalized.brush.height !== undefined ? { height: normalized.brush.height } : {})}
              values={props.brushValues}
              range={props.brushRange}
              color={seriesMeta[0]?.color}
              theme={themeTokens}
              onRangeChange={props.onBrushRangeChange}
              onReset={() => normalized.brush?.onBrushChange?.(null)}
            />
          ) : null}
          {normalized.showLegend && seriesMeta.length > 0 ? (
            <RenderLegendBar
              items={seriesMeta.map((s) => ({ id: s.id, label: s.label, color: s.color }))}
              hiddenSeries={ctx.hiddenSeries}
              onToggle={ctx.toggleSeries}
              onSolo={(id) =>
                ctx.soloSeries(
                  id,
                  seriesMeta.map((s) => s.id)
                )
              }
              onShowAll={ctx.showAllSeries}
              onHover={ctx.setHighlightedSeriesId}
              theme={themeTokens}
            />
          ) : null}
        </>
      )}
      htmlOverlaySlot={(ctx) => (
        <>
          {normalized.tooltip ? (
            <RenderTooltipOverlay ctx={ctx} customRender={normalized.tooltip.render} />
          ) : null}
        </>
      )}
    >
      {(ctx) => {
        const visibleSeries = seriesMeta.filter((s) => !ctx.hiddenSeries.has(s.id));
        const rawXList = effectiveData.map((row, idx) => getRawX(row, xEnc?.field, idx));

        const allXNumbers =
          rawXList.length > 0 &&
          (xEnc?.scale === "linear" ||
            (xEnc?.scale === undefined &&
              visibleSeries.every((s) => s.mark === "scatter") &&
              rawXList.every((v) => typeof v === "number")));

        const allXDates =
          rawXList.length > 0 &&
          (xEnc?.scale === "time" ||
            xEnc?.scale === "utc" ||
            rawXList.every((v) => v instanceof Date));

        const hasBarLike = visibleSeries.some(
          (s) =>
            s.mark === "bar" ||
            s.mark === "candlestick" ||
            s.mark === "waterfall" ||
            s.mark === "boxplot" ||
            effectiveSpec.kind === "candlestick" ||
            effectiveSpec.kind === "waterfall" ||
            effectiveSpec.kind === "boxplot"
        );

        // Compute stack groups for stacked area / stacked bar
        const stackGroups = new Map<
          string,
          ReturnType<typeof stackLayout<TDatum>>
        >();
        const stackKeySets = new Map<string, { keys: string[]; offset: StackOffsetMode }>();
        for (const s of visibleSeries) {
          if (s.stackId) {
            const existing = stackKeySets.get(s.stackId) ?? {
              keys: [],
              offset: s.stackOffset ?? "none"
            };
            existing.keys.push(s.id);
            stackKeySets.set(s.stackId, existing);
          }
        }
        for (const [stackId, cfg] of stackKeySets.entries()) {
          const seriesById = new Map(visibleSeries.map((s) => [s.id, s]));
          const laidOut = stackLayout(effectiveData, {
            keys: cfg.keys,
            offset: cfg.offset,
            value: (d, k, idx) => {
              const ser = seriesById.get(k);
              return ser
                ? getNumeric(d, ser.key as SeriesEncoding<unknown>["key"], idx) ?? 0
                : 0;
            }
          });
          stackGroups.set(stackId, laidOut);
        }

        // Waterfall cumulative bounds
        const waterfallRanges: { y0: number; y1: number; delta: number }[] = [];
        if (effectiveSpec.kind === "waterfall" && visibleSeries[0]) {
          let running = 0;
          const s0 = visibleSeries[0];
          for (let i = 0; i < effectiveData.length; i++) {
            const delta =
              getNumeric(effectiveData[i], s0.key as SeriesEncoding<unknown>["key"], i) ?? 0;
            const y0 = running;
            const y1 = running + delta;
            waterfallRanges.push({ y0, y1, delta });
            running = y1;
          }
        }

        // Compute Y domains for left and right axes
        const calcYBounds = (axisId: "left" | "right"): [number, number] => {
          const axisEnc = axisId === "right" ? rightAxisEnc : leftAxisEnc;
          if (
            axisEnc?.domain &&
            typeof axisEnc.domain[0] === "number" &&
            typeof axisEnc.domain[1] === "number"
          ) {
            return [axisEnc.domain[0], axisEnc.domain[1]];
          }

          let minY = Infinity;
          let maxY = -Infinity;
          const pushVal = (v: number | null) => {
            if (v !== null && Number.isFinite(v)) {
              if (v < minY) minY = v;
              if (v > maxY) maxY = v;
            }
          };

          if (effectiveSpec.kind === "waterfall" && axisId === "left") {
            pushVal(0);
            for (const wr of waterfallRanges) {
              pushVal(wr.y0);
              pushVal(wr.y1);
            }
          } else {
            for (const s of visibleSeries) {
              if (s.yAxisId !== axisId) continue;
              if (s.stackId && stackGroups.has(s.stackId)) {
                const st = stackGroups.get(s.stackId)!;
                for (const layer of st) {
                  for (const pt of layer.points) {
                    pushVal(pt.y0);
                    pushVal(pt.y1);
                  }
                }
                continue;
              }
              if (s.mark === "candlestick" || effectiveSpec.kind === "candlestick") {
                for (let i = 0; i < effectiveData.length; i++) {
                  const row = effectiveData[i];
                  pushVal(getNumeric(row, (s.highKey ?? "high") as SeriesEncoding<unknown>["key"], i));
                  pushVal(getNumeric(row, (s.lowKey ?? "low") as SeriesEncoding<unknown>["key"], i));
                }
                continue;
              }
              if (s.mark === "boxplot" || effectiveSpec.kind === "boxplot") {
                for (let i = 0; i < effectiveData.length; i++) {
                  const rec = effectiveData[i] as Record<string, unknown> | undefined;
                  if (!rec) continue;
                  const sFieldVal = typeof s.key === "string" ? rec[s.key] : undefined;
                  if (Array.isArray(sFieldVal)) {
                    for (const v of sFieldVal) {
                      if (isFiniteNumber(v)) pushVal(v);
                    }
                  } else if (sFieldVal && typeof sFieldVal === "object") {
                    const obj = sFieldVal as Record<string, unknown>;
                    for (const k of ["min", "q1", "median", "q3", "max"]) {
                      if (isFiniteNumber(obj[k])) pushVal(obj[k] as number);
                    }
                  } else if (Array.isArray(rec.values)) {
                    for (const v of rec.values) {
                      if (isFiniteNumber(v)) pushVal(v);
                    }
                  } else {
                    for (const k of ["min", "q1", "median", "q3", "max"]) {
                      if (isFiniteNumber(rec[k])) pushVal(rec[k] as number);
                    }
                  }
                }
                continue;
              }
              if (s.mark === "area" || s.mark === "bar") pushVal(0);
              for (let i = 0; i < effectiveData.length; i++) {
                const row = effectiveData[i];
                pushVal(getNumeric(row, s.key as SeriesEncoding<unknown>["key"], i));
                if (s.y0Key) {
                  pushVal(getNumeric(row, s.y0Key as SeriesEncoding<unknown>["key"], i));
                }
              }
            }
          }

          // Include horizontal reference line values in domain
          if (axisId === "left") {
            for (const ann of normalized.annotations) {
              if (ann.y !== undefined) pushVal(ann.y);
              if (ann.y0 !== undefined) pushVal(ann.y0);
              if (ann.y1 !== undefined) pushVal(ann.y1);
            }
          }

          if (!Number.isFinite(minY) || !Number.isFinite(maxY)) return [0, 100];
          if (minY === maxY) {
            return minY === 0 ? [0, 10] : [minY * 0.9, maxY * 1.1];
          }
          return [minY, maxY];
        };

        const leftBounds = calcYBounds("left");
        const rightBounds = calcYBounds("right");

        const resolveBoxStats = (rec: Record<string, unknown>, seriesKey: unknown) => {
          const keyed = typeof seriesKey === "string" ? rec[seriesKey] : undefined;
          const samples = Array.isArray(keyed)
            ? (keyed as number[])
            : Array.isArray(rec.values)
              ? (rec.values as number[])
              : null;
          const src =
            keyed && typeof keyed === "object" && !Array.isArray(keyed)
              ? (keyed as Record<string, unknown>)
              : rec;
          const q1 = isFiniteNumber(src.q1) ? src.q1 : samples ? quantile(samples, 0.25) ?? 0 : 0;
          const med = isFiniteNumber(src.median) ? src.median : samples ? quantile(samples, 0.5) ?? 0 : 0;
          const q3 = isFiniteNumber(src.q3) ? src.q3 : samples ? quantile(samples, 0.75) ?? 0 : 0;
          const lo = isFiniteNumber(src.min) ? src.min : samples ? Math.min(...samples) : q1;
          const hi = isFiniteNumber(src.max) ? src.max : samples ? Math.max(...samples) : q3;
          return { lo, q1, med, q3, hi };
        };

        // Horizontal BarChart / Horizontal WaterfallChart / Horizontal BoxPlotChart swaps X (numeric) and Y (categorical band)
        if (isHorizontalBar) {
          const catLabels = rawXList.map((v) => String(v));
          const yBand = scaleBand({
            domain: catLabels,
            range: [0, viewport.plotBox.height],
            paddingInner: 0.24,
            paddingOuter: 0.12
          });
          const xNumScale = buildContinuousYScale(leftAxisEnc, leftBounds, [
            0,
            viewport.plotBox.width
          ]);
          const xTickNums = xNumScale.ticks(5);
          const xFmt = xNumScale.tickFormat(5, leftAxisEnc?.format ?? "compact");

          const xTicks: ComputedTick[] = xTickNums.map((v) => ({
            key: String(v),
            coord: xNumScale(v),
            label: xFmt(v)
          }));
          const yTicks: ComputedTick[] = catLabels.map((c) => ({
            key: c,
            coord: yBand.center(c) ?? 0,
            label: c
          }));

          const barSeries = visibleSeries.filter((s) => s.mark === "bar");
          const hBarSlotOrder: string[] = [];
          for (const bs of barSeries) {
            const slotKey = bs.stackId ? `stack:${bs.stackId}` : `bar:${bs.id}`;
            if (!hBarSlotOrder.includes(slotKey)) hBarSlotOrder.push(slotKey);
          }
          const barSlotCount = Math.max(1, hBarSlotOrder.length);
          const zeroX = xNumScale(Math.max(xNumScale.domain()[0], Math.min(xNumScale.domain()[1], 0)));

          return (
            <>
              {normalized.grid ? (
                <RenderGrid
                  plotBox={viewport.plotBox}
                  xTicks={xTicks}
                  yTicks={yTicks}
                  horizontal={false}
                  vertical={true}
                  theme={themeTokens}
                />
              ) : null}
              <RenderXAxis
                plotBox={viewport.plotBox}
                ticks={xTicks}
                domainLabel={`${xNumScale.domain()[0]}..${xNumScale.domain()[1]}`}
                theme={themeTokens}
              />
              <RenderYAxis
                plotBox={viewport.plotBox}
                orientation="left"
                ticks={yTicks}
                domainLabel={`${catLabels[0] ?? ""}..${catLabels[catLabels.length - 1] ?? ""}`}
                theme={themeTokens}
              />
              <g
                data-glimmer-role="plot-area"
                data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
                transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
              >
                {effectiveSpec.kind === "waterfall" && visibleSeries[0] ? (
                  <g
                    data-glimmer-role="series"
                    data-glimmer-series={visibleSeries[0].id}
                    data-glimmer-mark="waterfall"
                  >
                    {waterfallRanges.map((wr, idx) => {
                      const cat = catLabels[idx]!;
                      const cy = yBand.center(cat) ?? 0;
                      const bh = Math.max(8, yBand.bandwidth() * 0.72);
                      const px0 = xNumScale(wr.y0);
                      const px1 = xNumScale(wr.y1);
                      const left = Math.min(px0, px1);
                      const w = Math.max(2, Math.abs(px1 - px0));
                      const fill = wr.delta >= 0 ? "#0d9488" : "#e11d48";
                      const nextCat = idx < waterfallRanges.length - 1 ? catLabels[idx + 1] : undefined;
                      const nextCy = nextCat !== undefined ? (yBand.center(nextCat) ?? null) : null;

                      return (
                        <g key={`hwf-${idx}`}>
                          <rect
                            data-glimmer-role="datum"
                            data-glimmer-series={visibleSeries[0]!.id}
                            data-glimmer-index={idx}
                            data-glimmer-x={cat}
                            data-glimmer-y={wr.delta}
                            x={Number(left.toFixed(2))}
                            y={Number((cy - bh / 2).toFixed(2))}
                            width={Number(w.toFixed(2))}
                            height={Number(bh.toFixed(2))}
                            rx={3}
                            fill={fill}
                            onPointerMove={() =>
                              ctx.setInteraction({
                                mode: "hovering",
                                activeIndex: idx,
                                focusedSeriesIndex: 0,
                                activeXLabel: cat,
                                pointerX: viewport.plotBox.x + px1,
                                pointerY: viewport.plotBox.y + cy,
                                items: [
                                  {
                                    seriesId: visibleSeries[0]!.id,
                                    label: visibleSeries[0]!.label,
                                    color: fill,
                                    value: wr.delta,
                                    formattedValue: formatValue(wr.delta, leftAxisEnc?.format ?? "compact")
                                  }
                                ]
                              })
                            }
                            onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                          />
                          {nextCy !== null ? (
                            <line
                              x1={Number(px1.toFixed(2))}
                              x2={Number(px1.toFixed(2))}
                              y1={Number((cy + bh / 2).toFixed(2))}
                              y2={Number((nextCy - bh / 2).toFixed(2))}
                              stroke={themeTokens.mutedForeground}
                              strokeDasharray="3 3"
                              strokeWidth={1}
                            />
                          ) : null}
                        </g>
                      );
                    })}
                  </g>
                ) : effectiveSpec.kind === "boxplot" && visibleSeries.length > 0 ? (
                  visibleSeries.map((s, sIdx) => {
                    const boxSlotH = yBand.bandwidth() / Math.max(1, visibleSeries.length);
                    const boxH = Math.max(8, Math.min(32, boxSlotH * 0.72));
                    return (
                      <g
                        key={s.id}
                        data-glimmer-role="series"
                        data-glimmer-series={s.id}
                        data-glimmer-mark="boxplot"
                      >
                        {effectiveData.map((row, idx) => {
                          const cat = catLabels[idx]!;
                          const rec = row as Record<string, unknown>;
                          const { lo, q1, med, q3, hi } = resolveBoxStats(rec, s.key);
                          const cy = (yBand(cat) ?? 0) + sIdx * boxSlotH + boxSlotH / 2;
                          const col = s.color;
                          const xLo = xNumScale(lo);
                          const xHi = xNumScale(hi);
                          const xQ1 = xNumScale(q1);
                          const xQ3 = xNumScale(q3);
                          const xMed = xNumScale(med);

                          return (
                            <g
                              key={`hbp-${s.id}-${idx}`}
                              data-glimmer-role="datum"
                              data-glimmer-series={s.id}
                              data-glimmer-index={idx}
                              data-glimmer-x={cat}
                              data-glimmer-y={med}
                              onPointerMove={() =>
                                ctx.setInteraction({
                                  mode: "hovering",
                                  activeIndex: idx,
                                  focusedSeriesIndex: sIdx,
                                  activeXLabel: cat,
                                  pointerX: viewport.plotBox.x + xMed,
                                  pointerY: viewport.plotBox.y + cy,
                                  items: [
                                    {
                                      seriesId: s.id,
                                      label: `${s.label} Median`,
                                      color: col,
                                      value: med,
                                      formattedValue: formatValue(med, leftAxisEnc?.format ?? "compact")
                                    }
                                  ]
                                })
                              }
                              onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                            >
                              <line x1={xLo} x2={xHi} y1={cy} y2={cy} stroke={col} strokeWidth={1.5} />
                              <line x1={xHi} x2={xHi} y1={cy - boxH * 0.3} y2={cy + boxH * 0.3} stroke={col} strokeWidth={1.5} />
                              <line x1={xLo} x2={xLo} y1={cy - boxH * 0.3} y2={cy + boxH * 0.3} stroke={col} strokeWidth={1.5} />
                              <rect
                                x={Math.min(xQ1, xQ3)}
                                y={cy - boxH / 2}
                                width={Math.max(2, Math.abs(xQ3 - xQ1))}
                                height={boxH}
                                fill={col}
                                fillOpacity={0.25}
                                stroke={col}
                                strokeWidth={1.5}
                                rx={2}
                              />
                              <line x1={xMed} x2={xMed} y1={cy - boxH / 2} y2={cy + boxH / 2} stroke={col} strokeWidth={2.2} />
                            </g>
                          );
                        })}
                      </g>
                    );
                  })
                ) : (
                  barSeries.map((s, sIdx) => {
                    const slotKey = s.stackId ? `stack:${s.stackId}` : `bar:${s.id}`;
                    const slotIdx = Math.max(0, hBarSlotOrder.indexOf(slotKey));
                    const subH = Math.max(2, yBand.bandwidth() / barSlotCount - (barSlotCount > 1 ? 1 : 0));
                    const stackLayer = s.stackId
                      ? stackGroups.get(s.stackId)?.find((l) => l.key === s.id)
                      : undefined;

                    return (
                      <g
                        key={s.id}
                        data-glimmer-role="series"
                        data-glimmer-series={s.id}
                        data-glimmer-mark="bar"
                      >
                        {effectiveData.map((row, idx) => {
                          const cat = catLabels[idx]!;
                          const val = getNumeric(row, s.key as SeriesEncoding<unknown>["key"], idx);
                          if (val === null) return null;
                          const stPt = stackLayer?.points[idx];
                          const startX = stPt ? xNumScale(stPt.y0) : zeroX;
                          const targetX = stPt ? xNumScale(stPt.y1) : xNumScale(val);
                          const rx = Math.min(startX, targetX);
                          const rw = Math.max(1, Math.abs(targetX - startX));
                          const ry = (yBand(cat) ?? 0) + slotIdx * (subH + 1);
                          return (
                            <rect
                              key={`${s.id}-${idx}`}
                              data-glimmer-role="datum"
                              data-glimmer-series={s.id}
                              data-glimmer-index={idx}
                              data-glimmer-x={cat}
                              data-glimmer-y={val}
                              x={Number(rx.toFixed(2))}
                              y={Number(ry.toFixed(2))}
                              width={Number(rw.toFixed(2))}
                              height={Number(subH.toFixed(2))}
                              rx={s.radius ?? 3}
                              fill={s.color}
                              onPointerMove={() =>
                                ctx.setInteraction({
                                  mode: "hovering",
                                  activeIndex: idx,
                                  focusedSeriesIndex: sIdx,
                                  activeXLabel: cat,
                                  pointerX: viewport.plotBox.x + targetX,
                                  pointerY: viewport.plotBox.y + ry + subH / 2,
                                  items: [
                                    {
                                      seriesId: s.id,
                                      label: s.label,
                                      color: s.color,
                                      value: val,
                                      formattedValue: formatValue(
                                        val,
                                        s.format ?? leftAxisEnc?.format ?? "number"
                                      )
                                    }
                                  ]
                                })
                              }
                              onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                            />
                          );
                        })}
                      </g>
                    );
                  })
                )}
              </g>
            </>
          );
        }

        // Standard vertical Y scales
        const yLeftScale = buildContinuousYScale(leftAxisEnc, leftBounds, [
          viewport.plotBox.height,
          0
        ]);
        const yRightScale = buildContinuousYScale(rightAxisEnc, rightBounds, [
          viewport.plotBox.height,
          0
        ]);

        // Build X coordinate resolver + X ticks
        let xTicks: ComputedTick[] = [];
        let xDomainLabel = "";
        let resolveXCoord: (idx: number) => number;
        let bandWidth = 0;
        let invertPointerToIndex: (localX: number) => number;

        if (allXNumbers) {
          const nums = rawXList as number[];
          let minX = Math.min(...nums);
          let maxX = Math.max(...nums);
          if (minX === maxX) {
            minX -= 1;
            maxX += 1;
          }
          const xLin = scaleLinear({
            domain: [minX, maxX],
            range: [0, viewport.plotBox.width],
            nice: true
          });
          const fmt = xLin.tickFormat(6, xEnc?.format ?? "number");
          xTicks = xLin.ticks(6).map((t) => ({
            key: String(t),
            coord: xLin(t),
            label: fmt(t)
          }));
          xDomainLabel = `${xLin.domain()[0]}..${xLin.domain()[1]}`;
          resolveXCoord = (idx) => xLin(nums[idx] ?? 0);
          invertPointerToIndex = (localX) => {
            const target = xLin.invert(localX);
            let best = 0;
            let bestD = Infinity;
            for (let i = 0; i < nums.length; i++) {
              const d = Math.abs((nums[i] ?? 0) - target);
              if (d < bestD) {
                bestD = d;
                best = i;
              }
            }
            return best;
          };
        } else if (allXDates) {
          const dates = rawXList.map((d) => (d instanceof Date ? d : new Date(String(d))));
          const msList = dates.map((d) => d.getTime());
          const minMs = Math.min(...msList);
          const maxMs = Math.max(...msList);
          const builder = xEnc?.scale === "utc" ? scaleUtc : scaleTime;
          const xTime = builder({
            domain: [new Date(minMs), new Date(maxMs)],
            range: [0, viewport.plotBox.width]
          });
          const fmt = xTime.tickFormat(6, xEnc?.format);
          xTicks = xTime.ticks(6).map((dt) => ({
            key: String(dt.getTime()),
            coord: xTime(dt),
            label: fmt(dt)
          }));
          xDomainLabel = `${new Date(minMs).toISOString().slice(0, 10)}..${new Date(maxMs).toISOString().slice(0, 10)}`;
          resolveXCoord = (idx) => xTime(dates[idx] ?? new Date(minMs));
          invertPointerToIndex = (localX) => {
            const targetMs = xTime.invert(localX).getTime();
            return bisectNearest(msList, targetMs, (ms) => ms);
          };
        } else {
          const labels = rawXList.map((v, idx) => `${String(v)}__${idx}`);
          const displayLabels = rawXList.map((v) => formatValue(v, xEnc?.format ?? "number"));
          const catScale = hasBarLike
            ? scaleBand({
                domain: labels,
                range: [0, viewport.plotBox.width],
                paddingInner: 0.24,
                paddingOuter: 0.12
              })
            : scalePoint({
                domain: labels,
                range: [0, viewport.plotBox.width],
                padding: 0.25
              });

          bandWidth = catScale.bandwidth();
          resolveXCoord = (idx) =>
            hasBarLike
              ? catScale.center(labels[idx]!) ?? 0
              : catScale(labels[idx]!) ?? 0;

          xTicks = labels.map((lbl, idx) => ({
            key: lbl,
            coord: resolveXCoord(idx),
            label: displayLabels[idx]!
          }));
          xDomainLabel =
            displayLabels.length > 0
              ? `${displayLabels[0]}..${displayLabels[displayLabels.length - 1]}`
              : "";
          invertPointerToIndex = (localX) => catScale.invertIndex(localX);
        }

        const leftTicksRaw = yLeftScale.ticks(leftAxisEnc?.tickCount ?? 5);
        const leftFmt = yLeftScale.tickFormat(
          leftAxisEnc?.tickCount ?? 5,
          leftAxisEnc?.format ?? (leftAxisEnc?.unit === "USD" ? "currency-compact" : "compact")
        );
        const yLeftTicks: ComputedTick[] = leftTicksRaw.map((v) => ({
          key: String(v),
          coord: yLeftScale(v),
          label: leftFmt(v)
        }));

        const hasRight = Boolean(
          rightAxisEnc || seriesMeta.some((s) => s.yAxisId === "right")
        );
        const rightTicksRaw = yRightScale.ticks(rightAxisEnc?.tickCount ?? 5);
        const rightFmt = yRightScale.tickFormat(
          rightAxisEnc?.tickCount ?? 5,
          rightAxisEnc?.format ?? "compact"
        );
        const yRightTicks: ComputedTick[] = rightTicksRaw.map((v) => ({
          key: String(v),
          coord: yRightScale(v),
          label: rightFmt(v)
        }));

        // 2D spatial index when chart is pure scatter
        const isPureScatter =
          visibleSeries.length > 0 && visibleSeries.every((s) => s.mark === "scatter");
        const scatterPoints: {
          seriesIdx: number;
          seriesId: string;
          datumIdx: number;
          px: number;
          py: number;
          val: number;
        }[] = [];

        if (isPureScatter) {
          visibleSeries.forEach((s, sIdx) => {
            const ySc = s.yAxisId === "right" ? yRightScale : yLeftScale;
            for (let i = 0; i < effectiveData.length; i++) {
              const val = getNumeric(
                effectiveData[i],
                s.key as SeriesEncoding<unknown>["key"],
                i
              );
              if (val !== null) {
                scatterPoints.push({
                  seriesIdx: sIdx,
                  seriesId: s.id,
                  datumIdx: i,
                  px: resolveXCoord(i),
                  py: ySc(val),
                  val
                });
              }
            }
          });
        }

        const spatialIndex = isPureScatter
          ? createSpatialIndex(
              scatterPoints,
              (p) => p.px,
              (p) => p.py
            )
          : null;

        // Resolve annotations into pixel coordinates
        const resolvedAnnotations: ResolvedAnnotation[] = normalized.annotations.map((ann) => {
          const findX = (xTarget: string | number | undefined): number | undefined => {
            if (xTarget === undefined) return undefined;
            const idx = rawXList.findIndex((v) => String(v) === String(xTarget));
            return idx >= 0 ? resolveXCoord(idx) : undefined;
          };
          const px0 = findX(ann.x ?? ann.x0);
          const px1 = findX(ann.x1);
          const py0 =
            ann.y !== undefined
              ? yLeftScale(ann.y)
              : ann.y0 !== undefined
                ? yLeftScale(ann.y0)
                : undefined;
          const py1 = ann.y1 !== undefined ? yLeftScale(ann.y1) : undefined;

          return {
            kind: ann.kind,
            ...(px0 !== undefined ? { px0 } : {}),
            ...(px1 !== undefined ? { px1 } : {}),
            ...(py0 !== undefined ? { py0 } : {}),
            ...(py1 !== undefined ? { py1 } : {}),
            ...(ann.label ? { label: ann.label } : {}),
            ...(ann.color ? { color: ann.color } : {})
          };
        });

        // Group non-stacked bar series side-by-side within bandWidth
        const unstackedBars = visibleSeries.filter((s) => s.mark === "bar" && !s.stackId);
        const stackedBarGroups = [...new Set(visibleSeries.filter((s) => s.mark === "bar" && s.stackId).map((s) => s.stackId!))];
        const totalBarSlots = Math.max(1, unstackedBars.length + stackedBarGroups.length);

        const activeIdx = ctx.interaction.activeIndex;
        const crosshairX =
          activeIdx >= 0 && activeIdx < effectiveData.length && !isPureScatter
            ? resolveXCoord(activeIdx)
            : null;

        const activeCrosshairPoints: { x: number; y: number; color: string }[] = [];
        if (activeIdx >= 0 && activeIdx < effectiveData.length) {
          for (const s of visibleSeries) {
            const ySc = s.yAxisId === "right" ? yRightScale : yLeftScale;
            if (s.stackId && stackGroups.has(s.stackId)) {
              const layer = stackGroups.get(s.stackId)!.find((l) => l.key === s.id);
              const pt = layer?.points[activeIdx];
              if (pt) {
                activeCrosshairPoints.push({
                  x: resolveXCoord(activeIdx),
                  y: ySc(pt.y1),
                  color: s.color
                });
              }
            } else {
              const val = getNumeric(
                effectiveData[activeIdx],
                s.key as SeriesEncoding<unknown>["key"],
                activeIdx
              );
              if (val !== null) {
                activeCrosshairPoints.push({
                  x: resolveXCoord(activeIdx),
                  y: ySc(val),
                  color: s.color
                });
              }
            }
          }
        }

        const handlePointerMove = (e: React.PointerEvent<SVGRectElement>) => {
          if (ctx.interaction.mode === "pinned" || effectiveData.length === 0) return;
          const svgRect = e.currentTarget.getBoundingClientRect();
          const localX = Math.max(0, Math.min(viewport.plotBox.width, e.clientX - svgRect.left));
          const localY = Math.max(0, Math.min(viewport.plotBox.height, e.clientY - svgRect.top));

          if (spatialIndex) {
            const hit = spatialIndex.nearest(localX, localY, 64);
            if (!hit) {
              ctx.setInteraction(IDLE_INTERACTION);
              return;
            }
            const pt = hit.datum;
            const ser = visibleSeries[pt.seriesIdx]!;
            const rawX = rawXList[pt.datumIdx];
            ctx.setInteraction({
              mode: "hovering",
              activeIndex: pt.datumIdx,
              focusedSeriesIndex: pt.seriesIdx,
              activeXLabel: formatValue(rawX, xEnc?.format ?? "number"),
              pointerX: viewport.plotBox.x + pt.px,
              pointerY: viewport.plotBox.y + pt.py,
              items: [
                {
                  seriesId: ser.id,
                  label: ser.label,
                  color: ser.color,
                  value: pt.val,
                  formattedValue: formatValue(
                    pt.val,
                    ser.format ?? leftAxisEnc?.format ?? "number"
                  )
                }
              ]
            });
            return;
          }

          const nearestIdx = invertPointerToIndex(localX);
          if (nearestIdx < 0 || nearestIdx >= effectiveData.length) return;
          const row = effectiveData[nearestIdx]!;
          const rawX = rawXList[nearestIdx];
          const items: TooltipPayloadItem[] = visibleSeries.map((s) => {
            const val = getNumeric(row, s.key as SeriesEncoding<unknown>["key"], nearestIdx);
            const axisFmt =
              s.yAxisId === "right" ? rightAxisEnc?.format : leftAxisEnc?.format;
            const axisUnit =
              s.yAxisId === "right" ? rightAxisEnc?.unit : leftAxisEnc?.unit;
            const preset =
              s.format ?? axisFmt ?? (axisUnit === "USD" ? "currency-compact" : "number");
            return {
              seriesId: s.id,
              label: s.label,
              color: s.color,
              value: val,
              formattedValue: formatValue(val, preset)
            };
          });

          ctx.setInteraction({
            mode: "hovering",
            activeIndex: nearestIdx,
            focusedSeriesIndex: 0,
            activeXLabel: formatValue(rawX, xEnc?.format ?? "number"),
            pointerX: viewport.plotBox.x + resolveXCoord(nearestIdx),
            pointerY: viewport.plotBox.y + localY,
            items
          });
        };

        return (
          <>
            {normalized.grid ? (
              <RenderGrid
                plotBox={viewport.plotBox}
                xTicks={xTicks}
                yTicks={yLeftTicks}
                {...(normalized.grid.horizontal !== undefined
                  ? { horizontal: normalized.grid.horizontal }
                  : {})}
                {...(normalized.grid.vertical !== undefined
                  ? { vertical: normalized.grid.vertical }
                  : {})}
                {...(normalized.grid.strokeDasharray
                  ? { strokeDasharray: normalized.grid.strokeDasharray }
                  : {})}
                theme={themeTokens}
              />
            ) : null}

            {xEnc?.hide !== true ? (
              <RenderXAxis
                plotBox={viewport.plotBox}
                ticks={xTicks}
                domainLabel={xDomainLabel}
                {...(xEnc?.label ? { axisLabel: xEnc.label } : {})}
                theme={themeTokens}
              />
            ) : null}

            {leftAxisEnc?.hide !== true ? (
              <RenderYAxis
                plotBox={viewport.plotBox}
                orientation="left"
                ticks={yLeftTicks}
                domainLabel={`${yLeftScale.domain()[0]}..${yLeftScale.domain()[1]}`}
                {...(leftAxisEnc?.label ? { axisLabel: leftAxisEnc.label } : {})}
                theme={themeTokens}
              />
            ) : null}

            {hasRight && rightAxisEnc?.hide !== true ? (
              <RenderYAxis
                plotBox={viewport.plotBox}
                orientation="right"
                ticks={yRightTicks}
                domainLabel={`${yRightScale.domain()[0]}..${yRightScale.domain()[1]}`}
                {...(rightAxisEnc?.label ? { axisLabel: rightAxisEnc.label } : {})}
                theme={themeTokens}
              />
            ) : null}

            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
            >
              {/* BoxPlotChart special quartile mark (supports single or grouped multiple series) */}
              {effectiveSpec.kind === "boxplot" && visibleSeries.length > 0
                ? visibleSeries.map((s, sIdx) => {
                    const sCount = Math.max(1, visibleSeries.length);
                    const groupW = bandWidth * 0.72;
                    const slotW = groupW / sCount;
                    const boxW = Math.max(8, Math.min(44, slotW * 0.82));
                    const col = s.color;

                    return (
                      <g
                        key={s.id}
                        data-glimmer-role="series"
                        data-glimmer-series={s.id}
                        data-glimmer-mark="boxplot"
                      >
                        {effectiveData.map((row, idx) => {
                          const rec = row as Record<string, unknown>;
                          const baseCx = resolveXCoord(idx);
                          const cx =
                            sCount === 1
                              ? baseCx
                              : baseCx - groupW / 2 + sIdx * slotW + slotW / 2;
                          const { lo, q1, med, q3, hi } = resolveBoxStats(rec, s.key);

                          return (
                            <g
                              key={`bp-${s.id}-${idx}`}
                              data-glimmer-role="datum"
                              data-glimmer-series={s.id}
                              data-glimmer-index={idx}
                              data-glimmer-x={String(rawXList[idx])}
                              data-glimmer-y={med}
                            >
                              <line
                                x1={cx}
                                x2={cx}
                                y1={yLeftScale(hi)}
                                y2={yLeftScale(lo)}
                                stroke={col}
                                strokeWidth={1.5}
                              />
                              <line
                                x1={cx - boxW * 0.3}
                                x2={cx + boxW * 0.3}
                                y1={yLeftScale(hi)}
                                y2={yLeftScale(hi)}
                                stroke={col}
                                strokeWidth={1.5}
                              />
                              <line
                                x1={cx - boxW * 0.3}
                                x2={cx + boxW * 0.3}
                                y1={yLeftScale(lo)}
                                y2={yLeftScale(lo)}
                                stroke={col}
                                strokeWidth={1.5}
                              />
                              <rect
                                x={cx - boxW / 2}
                                y={yLeftScale(q3)}
                                width={boxW}
                                height={Math.max(2, yLeftScale(q1) - yLeftScale(q3))}
                                fill={col}
                                fillOpacity={0.25}
                                stroke={col}
                                strokeWidth={1.5}
                                rx={2}
                              />
                              <line
                                x1={cx - boxW / 2}
                                x2={cx + boxW / 2}
                                y1={yLeftScale(med)}
                                y2={yLeftScale(med)}
                                stroke={col}
                                strokeWidth={2.2}
                              />
                            </g>
                          );
                        })}
                      </g>
                    );
                  })
                : null}

              {/* WaterfallChart floating cumulative bars */}
              {effectiveSpec.kind === "waterfall" && visibleSeries[0] ? (
                <g
                  data-glimmer-role="series"
                  data-glimmer-series={visibleSeries[0].id}
                  data-glimmer-mark="waterfall"
                >
                  {waterfallRanges.map((wr, idx) => {
                    const cx = resolveXCoord(idx);
                    const bw = Math.max(8, bandWidth * 0.72);
                    const py0 = yLeftScale(wr.y0);
                    const py1 = yLeftScale(wr.y1);
                    const top = Math.min(py0, py1);
                    const h = Math.max(2, Math.abs(py1 - py0));
                    const fill = wr.delta >= 0 ? "#0d9488" : "#e11d48";
                    const nextCx =
                      idx < waterfallRanges.length - 1 ? resolveXCoord(idx + 1) : null;

                    return (
                      <g key={`wf-${idx}`}>
                        <rect
                          data-glimmer-role="datum"
                          data-glimmer-series={visibleSeries[0]!.id}
                          data-glimmer-index={idx}
                          data-glimmer-x={String(rawXList[idx])}
                          data-glimmer-y={wr.delta}
                          x={Number((cx - bw / 2).toFixed(2))}
                          y={Number(top.toFixed(2))}
                          width={Number(bw.toFixed(2))}
                          height={Number(h.toFixed(2))}
                          rx={3}
                          fill={fill}
                        />
                        {nextCx !== null ? (
                          <line
                            x1={Number((cx + bw / 2).toFixed(2))}
                            x2={Number((nextCx - bw / 2).toFixed(2))}
                            y1={Number(py1.toFixed(2))}
                            y2={Number(py1.toFixed(2))}
                            stroke={themeTokens.mutedForeground}
                            strokeDasharray="3 3"
                            strokeWidth={1}
                          />
                        ) : null}
                      </g>
                    );
                  })}
                </g>
              ) : null}

              {/* Standard Series Marks: Area, Bar, Candlestick, Line, Scatter, Canvas */}
              {effectiveSpec.kind !== "boxplot" && effectiveSpec.kind !== "waterfall"
                ? visibleSeries.map((s) => {
                    const ySc = s.yAxisId === "right" ? yRightScale : yLeftScale;
                    const dimmed =
                      ctx.highlightedSeriesId !== null && ctx.highlightedSeriesId !== s.id;
                    const groupOpacity = dimmed ? 0.25 : 1;

                    const zeroDomainClamped = Math.max(
                      ySc.domain()[0],
                      Math.min(ySc.domain()[1], 0)
                    );
                    const baselineY = ySc(zeroDomainClamped);

                    if (s.mark === "candlestick" || effectiveSpec.kind === "candlestick") {
                      const bw = Math.max(6, Math.min(28, bandWidth * 0.62));
                      return (
                        <g
                          key={s.id}
                          data-glimmer-role="series"
                          data-glimmer-series={s.id}
                          data-glimmer-mark="candlestick"
                          opacity={groupOpacity}
                        >
                          {effectiveData.map((row, idx) => {
                            const open = getNumeric(
                              row,
                              (s.openKey ?? "open") as SeriesEncoding<unknown>["key"],
                              idx
                            );
                            const high = getNumeric(
                              row,
                              (s.highKey ?? "high") as SeriesEncoding<unknown>["key"],
                              idx
                            );
                            const low = getNumeric(
                              row,
                              (s.lowKey ?? "low") as SeriesEncoding<unknown>["key"],
                              idx
                            );
                            const close = getNumeric(
                              row,
                              (s.closeKey ?? s.key) as SeriesEncoding<unknown>["key"],
                              idx
                            );
                            if (
                              open === null ||
                              high === null ||
                              low === null ||
                              close === null
                            ) {
                              return null;
                            }
                            const cx = resolveXCoord(idx);
                            const bullish = close >= open;
                            const col = bullish ? "#0d9488" : "#e11d48";
                            const top = Math.min(ySc(open), ySc(close));
                            const bodyH = Math.max(2, Math.abs(ySc(close) - ySc(open)));

                            return (
                              <g
                                key={`cs-${idx}`}
                                data-glimmer-role="datum"
                                data-glimmer-series={s.id}
                                data-glimmer-index={idx}
                                data-glimmer-x={String(rawXList[idx])}
                                data-glimmer-y={close}
                              >
                                <line
                                  x1={Number(cx.toFixed(2))}
                                  x2={Number(cx.toFixed(2))}
                                  y1={Number(ySc(high).toFixed(2))}
                                  y2={Number(ySc(low).toFixed(2))}
                                  stroke={col}
                                  strokeWidth={1.5}
                                />
                                <rect
                                  x={Number((cx - bw / 2).toFixed(2))}
                                  y={Number(top.toFixed(2))}
                                  width={Number(bw.toFixed(2))}
                                  height={Number(bodyH.toFixed(2))}
                                  rx={1.5}
                                  fill={col}
                                />
                              </g>
                            );
                          })}
                        </g>
                      );
                    }

                    if (s.mark === "bar") {
                      const slotIndex = s.stackId
                        ? unstackedBars.length + stackedBarGroups.indexOf(s.stackId)
                        : unstackedBars.findIndex((b) => b.id === s.id);
                      const effBand = bandWidth > 0 ? bandWidth : Math.max(12, viewport.plotBox.width / Math.max(2, effectiveData.length) * 0.7);
                      const gap = totalBarSlots > 1 ? 2 : 0;
                      const singleW = Math.max(
                        2,
                        (effBand - gap * (totalBarSlots - 1)) / totalBarSlots
                      );
                      const stackedLayer =
                        s.stackId && stackGroups.has(s.stackId)
                          ? stackGroups.get(s.stackId)!.find((l) => l.key === s.id)
                          : null;

                      return (
                        <g
                          key={s.id}
                          data-glimmer-role="series"
                          data-glimmer-series={s.id}
                          data-glimmer-mark="bar"
                          opacity={groupOpacity}
                        >
                          {effectiveData.map((row, idx) => {
                            const val = getNumeric(
                              row,
                              s.key as SeriesEncoding<unknown>["key"],
                              idx
                            );
                            if (val === null) return null;
                            const center = resolveXCoord(idx);
                            const bandLeft = center - effBand / 2;
                            const rx = bandLeft + slotIndex * (singleW + gap);

                            let py0 = baselineY;
                            let py1 = ySc(val);
                            if (stackedLayer) {
                              const sp = stackedLayer.points[idx];
                              if (sp) {
                                py0 = ySc(sp.y0);
                                py1 = ySc(sp.y1);
                              }
                            }
                            const top = Math.min(py0, py1);
                            const rh = Math.max(1, Math.abs(py1 - py0));
                            const rawX = rawXList[idx];
                            const selField = props.linkField;
                            const rowLinkVal =
                              selField && row && typeof row === "object"
                                ? (row as Record<string, unknown>)[selField]
                                : rawX;
                            const isDashboardFiltered =
                              Boolean(selField && dashboard?.selection) &&
                              dashboardValuesMatch(dashboard!.selection!.field, selField);
                            const isSelectedDatum =
                              isDashboardFiltered &&
                              dashboardValuesMatch(dashboard!.selection!.value, rowLinkVal);

                            return (
                              <rect
                                key={`${s.id}-${idx}`}
                                data-glimmer-role="datum"
                                data-glimmer-series={s.id}
                                data-glimmer-index={idx}
                                data-glimmer-x={String(rawX)}
                                data-glimmer-y={val}
                                data-glimmer-selected={isSelectedDatum ? "true" : undefined}
                                x={Number(rx.toFixed(2))}
                                y={Number(top.toFixed(2))}
                                width={Number(singleW.toFixed(2))}
                                height={Number(rh.toFixed(2))}
                                rx={s.radius ?? 3}
                                fill={s.color}
                                fillOpacity={isDashboardFiltered && !isSelectedDatum ? 0.3 : 1}
                                stroke={isSelectedDatum ? themeTokens.foreground : undefined}
                                strokeWidth={isSelectedDatum ? 1.8 : undefined}
                                style={chartProps.onDatumClick || selField ? { cursor: "pointer" } : undefined}
                                onClick={() => {
                                  chartProps.onDatumClick?.(row, idx);
                                  if (selField && dashboard && (typeof rowLinkVal === "string" || typeof rowLinkVal === "number")) {
                                    dashboard.toggleSelection(selField, rowLinkVal, ctx.chartId);
                                  }
                                }}
                              />
                            );
                          })}
                        </g>
                      );
                    }

                    if (s.mark === "area") {
                      const curve = s.curve ?? "monotoneX";
                      const stackedLayer =
                        s.stackId && stackGroups.has(s.stackId)
                          ? stackGroups.get(s.stackId)!.find((l) => l.key === s.id)
                          : null;

                      const indices = effectiveData.map((_, i) => i);
                      const dArea = areaPath(indices, {
                        x: (i) => resolveXCoord(i),
                        y0: (i) => {
                          if (stackedLayer) return ySc(stackedLayer.points[i]?.y0 ?? 0);
                          if (s.y0Key) {
                            const lo = getNumeric(
                              effectiveData[i],
                              s.y0Key as SeriesEncoding<unknown>["key"],
                              i
                            );
                            return lo !== null ? ySc(lo) : baselineY;
                          }
                          return baselineY;
                        },
                        y1: (i) => {
                          if (stackedLayer) return ySc(stackedLayer.points[i]?.y1 ?? 0);
                          const v = getNumeric(
                            effectiveData[i],
                            s.key as SeriesEncoding<unknown>["key"],
                            i
                          );
                          return v !== null ? ySc(v) : null;
                        },
                        curve,
                        connectNulls: s.connectNulls ?? false
                      });

                      const dTopLine = linePath(indices, {
                        x: (i) => resolveXCoord(i),
                        y: (i) => {
                          if (stackedLayer) return ySc(stackedLayer.points[i]?.y1 ?? 0);
                          const v = getNumeric(
                            effectiveData[i],
                            s.key as SeriesEncoding<unknown>["key"],
                            i
                          );
                          return v !== null ? ySc(v) : null;
                        },
                        curve,
                        connectNulls: s.connectNulls ?? false
                      });

                      return (
                        <g
                          key={s.id}
                          data-glimmer-role="series"
                          data-glimmer-series={s.id}
                          data-glimmer-mark="area"
                          opacity={groupOpacity}
                        >
                          <path
                            d={dArea}
                            fill={s.color}
                            fillOpacity={s.fillOpacity ?? 0.24}
                            stroke="none"
                          />
                          <path
                            d={dTopLine}
                            fill="none"
                            stroke={s.color}
                            strokeWidth={s.strokeWidth ?? 2}
                          />
                        </g>
                      );
                    }

                    if (s.mark === "scatter") {
                      const pts: { idx: number; x: number; y: number; val: number }[] = [];
                      for (let i = 0; i < effectiveData.length; i++) {
                        const v = getNumeric(
                          effectiveData[i],
                          s.key as SeriesEncoding<unknown>["key"],
                          i
                        );
                        if (v !== null) {
                          pts.push({ idx: i, x: resolveXCoord(i), y: ySc(v), val: v });
                        }
                      }

                      if (s.isCanvas || pts.length > 2500) {
                        return (
                          <g
                            key={s.id}
                            data-glimmer-role="series"
                            data-glimmer-series={s.id}
                            data-glimmer-mark="scatter"
                            opacity={groupOpacity}
                          >
                            <CanvasPointLayer
                              width={viewport.plotBox.width}
                              height={viewport.plotBox.height}
                              points={pts}
                              color={s.color}
                              radius={3}
                            />
                          </g>
                        );
                      }

                      const symD = symbolPath(s.symbol, s.symbolSize);
                      return (
                        <g
                          key={s.id}
                          data-glimmer-role="series"
                          data-glimmer-series={s.id}
                          data-glimmer-mark="scatter"
                          opacity={groupOpacity}
                        >
                          {pts.map((pt) => (
                            <path
                              key={`${s.id}-${pt.idx}`}
                              data-glimmer-role="datum"
                              data-glimmer-series={s.id}
                              data-glimmer-index={pt.idx}
                              data-glimmer-x={String(rawXList[pt.idx])}
                              data-glimmer-y={pt.val}
                              d={symD}
                              transform={`translate(${Number(pt.x.toFixed(2))},${Number(pt.y.toFixed(2))})`}
                              fill={s.color}
                              fillOpacity={0.82}
                              stroke="#ffffff"
                              strokeWidth={1}
                            />
                          ))}
                        </g>
                      );
                    }

                    // Default: LineSeries (with optional LTTB visual downsampling for dense data)
                    const curve = s.curve ?? "monotoneX";
                    const maxVisualPts = Math.max(64, Math.floor(viewport.plotBox.width * 2));
                    const shouldDownsample =
                      s.downsample !== false && effectiveData.length > maxVisualPts;

                    let renderIndices: number[] = effectiveData.map((_, i) => i);
                    if (shouldDownsample) {
                      const validPairs = renderIndices
                        .map((i) => ({
                          i,
                          v: getNumeric(
                            effectiveData[i],
                            s.key as SeriesEncoding<unknown>["key"],
                            i
                          )
                        }))
                        .filter((p): p is { i: number; v: number } => p.v !== null);
                      renderIndices = downsampleLttb(
                        validPairs,
                        maxVisualPts,
                        (p) => p.i,
                        (p) => p.v
                      ).map((p) => p.i);
                    }

                    const dLine = linePath(renderIndices, {
                      x: (i) => resolveXCoord(i),
                      y: (i) => {
                        const v = getNumeric(
                          effectiveData[i],
                          s.key as SeriesEncoding<unknown>["key"],
                          i
                        );
                        return v !== null ? ySc(v) : null;
                      },
                      curve,
                      connectNulls: s.connectNulls ?? false
                    });

                    const showDots =
                      s.showDots ??
                      (effectiveData.length <= 1 && effectiveData.length > 0);

                    return (
                      <g
                        key={s.id}
                        data-glimmer-role="series"
                        data-glimmer-series={s.id}
                        data-glimmer-mark="line"
                        opacity={groupOpacity}
                      >
                        {dLine ? (
                          <path
                            d={dLine}
                            fill="none"
                            stroke={s.color}
                            strokeWidth={s.strokeWidth ?? 2.25}
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeDasharray={s.strokeDasharray}
                          />
                        ) : null}
                        {showDots || effectiveData.length <= 36
                          ? effectiveData.map((row, idx) => {
                              const v = getNumeric(
                                row,
                                s.key as SeriesEncoding<unknown>["key"],
                                idx
                              );
                              if (v === null) return null;
                              return (
                                <circle
                                  key={`${s.id}-pt-${idx}`}
                                  data-glimmer-role="datum"
                                  data-glimmer-series={s.id}
                                  data-glimmer-index={idx}
                                  data-glimmer-x={String(rawXList[idx])}
                                  data-glimmer-y={v}
                                  cx={Number(resolveXCoord(idx).toFixed(2))}
                                  cy={Number(ySc(v).toFixed(2))}
                                  r={showDots ? 3.2 : 2.5}
                                  fill={showDots ? s.color : "transparent"}
                                  stroke={showDots ? "#ffffff" : "transparent"}
                                  strokeWidth={1.25}
                                />
                              );
                            })
                          : null}
                      </g>
                    );
                  })
                : null}

              <RenderAnnotations
                plotBox={{ x: 0, y: 0, width: viewport.plotBox.width, height: viewport.plotBox.height }}
                annotations={resolvedAnnotations}
                theme={themeTokens}
              />

              {/* Transparent pointer hit target covering plot area */}
              <rect
                data-glimmer-role="hit-surface"
                x={0}
                y={0}
                width={viewport.plotBox.width}
                height={viewport.plotBox.height}
                fill="transparent"
                style={{ cursor: "crosshair" }}
                onPointerMove={handlePointerMove}
                onPointerLeave={() => {
                  if (ctx.interaction.mode !== "pinned") {
                    ctx.setInteraction(IDLE_INTERACTION);
                  }
                }}
                onClick={() => {
                  if (ctx.interaction.activeIndex >= 0) {
                    const idx = ctx.interaction.activeIndex;
                    const row = effectiveData[idx];
                    if (row !== undefined) {
                      chartProps.onDatumClick?.(row, idx);
                      if (props.linkField && dashboard) {
                        const rawVal =
                          row && typeof row === "object" && props.linkField in (row as Record<string, unknown>)
                            ? (row as Record<string, unknown>)[props.linkField]
                            : rawXList[idx];
                        if (typeof rawVal === "string" || typeof rawVal === "number") {
                          dashboard.toggleSelection(props.linkField, rawVal, ctx.chartId);
                        }
                      }
                    }
                    ctx.setInteraction({
                      ...ctx.interaction,
                      mode: ctx.interaction.mode === "pinned" ? "hovering" : "pinned"
                    });
                  }
                }}
              />
            </g>

            <RenderCrosshair
              plotBox={viewport.plotBox}
              xCoord={crosshairX}
              activePoints={activeCrosshairPoints}
              theme={themeTokens}
            />
          </>
        );
      }}
    </ChartRoot>
  );
}

export function CartesianChart<TDatum = Record<string, unknown>>(
  props: CartesianChartProps<TDatum>
): React.ReactElement {
  return <BaseCartesianChart {...props} defaultMark="line" chartKind="cartesian" />;
}

export const ComposedChart = CartesianChart;

export function LineChart<TDatum = Record<string, unknown>>(
  props: CartesianChartProps<TDatum>
): React.ReactElement {
  return <BaseCartesianChart {...props} defaultMark="line" chartKind="cartesian" />;
}

export function AreaChart<TDatum = Record<string, unknown>>(
  props: CartesianChartProps<TDatum>
): React.ReactElement {
  return <BaseCartesianChart {...props} defaultMark="area" chartKind="cartesian" />;
}

export function BarChart<TDatum = Record<string, unknown>>(
  props: CartesianChartProps<TDatum>
): React.ReactElement {
  return <BaseCartesianChart {...props} defaultMark="bar" chartKind="cartesian" />;
}

export function HorizontalBarChart<TDatum = Record<string, unknown>>(
  props: Omit<CartesianChartProps<TDatum>, "layout">
): React.ReactElement {
  return <BaseCartesianChart {...props} layout="horizontal" defaultMark="bar" chartKind="cartesian" />;
}

export function ScatterChart<TDatum = Record<string, unknown>>(
  props: CartesianChartProps<TDatum>
): React.ReactElement {
  return <BaseCartesianChart {...props} defaultMark="scatter" chartKind="cartesian" />;
}

export function HistogramChart<TDatum = Record<string, unknown>>(
  props: CartesianChartProps<TDatum>
): React.ReactElement {
  return <BaseCartesianChart {...props} defaultMark="bar" chartKind="histogram" />;
}

export function BoxPlotChart<TDatum = Record<string, unknown>>(
  props: CartesianChartProps<TDatum>
): React.ReactElement {
  return <BaseCartesianChart {...props} defaultMark="boxplot" chartKind="boxplot" />;
}

export function HorizontalBoxPlotChart<TDatum = Record<string, unknown>>(
  props: Omit<CartesianChartProps<TDatum>, "layout">
): React.ReactElement {
  return <BaseCartesianChart {...props} layout="horizontal" defaultMark="boxplot" chartKind="boxplot" />;
}

export function CandlestickChart<TDatum = Record<string, unknown>>(
  props: CartesianChartProps<TDatum>
): React.ReactElement {
  return <BaseCartesianChart {...props} defaultMark="candlestick" chartKind="candlestick" />;
}

export function WaterfallChart<TDatum = Record<string, unknown>>(
  props: CartesianChartProps<TDatum>
): React.ReactElement {
  return <BaseCartesianChart {...props} defaultMark="waterfall" chartKind="waterfall" />;
}

export function HorizontalWaterfallChart<TDatum = Record<string, unknown>>(
  props: Omit<CartesianChartProps<TDatum>, "layout">
): React.ReactElement {
  return <BaseCartesianChart {...props} layout="horizontal" defaultMark="waterfall" chartKind="waterfall" />;
}

export function HeatmapChart<TDatum = Record<string, unknown>>(
  props: CartesianChartProps<TDatum>
): React.ReactElement {
  return <BaseCartesianChart {...props} defaultMark="heatmap" chartKind="heatmap" />;
}

/**
 * Zero-boilerplate generic binding factory so `field="..."` on XAxis, LineSeries,
 * AreaSeries, BarSeries, and ScatterSeries autocompletes only valid keys of `TDatum`.
 */
export function createTypedChart<TDatum extends Record<string, unknown>>() {
  return {
    LineChart: LineChart as React.FC<CartesianChartProps<TDatum>>,
    AreaChart: AreaChart as React.FC<CartesianChartProps<TDatum>>,
    BarChart: BarChart as React.FC<CartesianChartProps<TDatum>>,
    ScatterChart: ScatterChart as React.FC<CartesianChartProps<TDatum>>,
    ComposedChart: ComposedChart as React.FC<CartesianChartProps<TDatum>>,
    XAxis: XAxis as unknown as React.FC<XAxisProps<TDatum>>,
    YAxis: YAxis as unknown as React.FC<YAxisProps<TDatum>>,
    LineSeries: LineSeries as unknown as React.FC<LineSeriesProps<TDatum>>,
    AreaSeries: AreaSeries as unknown as React.FC<AreaSeriesProps<TDatum>>,
    BarSeries: BarSeries as unknown as React.FC<BarSeriesProps<TDatum>>,
    ScatterSeries: ScatterSeries as unknown as React.FC<ScatterSeriesProps<TDatum>>,
    Grid,
    Tooltip,
    Legend,
    Brush,
    ReferenceLine,
    ReferenceArea,
    ReferenceDot
  };
}
