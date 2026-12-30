import React, { useMemo } from "react";
import {
  computeDashboardDigest,
  parseStreamingChartSpec,
  type ChartSpec,
  type DashboardSpec
} from "@glimmercn/digest";
import {
  AreaChart,
  BarChart,
  BaseCartesianChart,
  BoxPlotChart,
  CandlestickChart,
  CartesianChart,
  ComposedChart,
  HeatmapChart,
  HistogramChart,
  LineChart,
  ScatterChart,
  WaterfallChart,
  parseCartesianChildren
} from "../cartesian/CartesianCharts.js";
import {
  DonutChart,
  FunnelChart,
  GaugeChart,
  PieChart,
  RadarChart,
  RadialBarChart
} from "../radial/RadialCharts.js";
import {
  ChordChart,
  CirclePackingChart,
  SankeyChart,
  SunburstChart,
  TreeChart,
  TreemapChart
} from "../hierarchy/HierarchyCharts.js";
import { BulletChart, Sparkline } from "../micro/MicroCharts.js";
import {
  BubbleChart,
  CalendarChart,
  DumbbellChart,
  LollipopChart,
  RidgelineChart,
  SlopeChart,
  ViolinChart
} from "../statistical/StatisticalCharts.js";

export interface ChartProps<TDatum = Record<string, unknown>> {
  readonly spec: ChartSpec<TDatum>;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly className?: string;
  readonly style?: React.CSSProperties;
}

export function Chart<TDatum = Record<string, unknown>>(
  props: ChartProps<TDatum>
): React.ReactElement {
  const { spec } = props;
  const effWidth = props.width ?? spec.width;
  const effHeight = props.height ?? spec.height;
  const effTheme = props.theme ?? spec.theme;

  const sizeProps = {
    ...(spec.id ? { id: spec.id } : {}),
    ...(effWidth !== undefined ? { width: effWidth } : {}),
    ...(effHeight !== undefined ? { height: effHeight } : {}),
    ...(effTheme ? { theme: effTheme } : {}),
    ...(spec.digest !== undefined ? { digest: spec.digest } : {})
  };

  if (spec.kind === "pie") {
    return <PieChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "donut") {
    return <DonutChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "radar") {
    return <RadarChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "radialBar") {
    return <RadialBarChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "funnel") {
    return <FunnelChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "gauge") {
    return <GaugeChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "treemap") {
    return (
      <TreemapChart
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "sunburst") {
    return (
      <SunburstChart
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "pack") {
    return (
      <CirclePackingChart
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "tree") {
    return (
      <TreeChart
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "sankey") {
    return (
      <SankeyChart
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "chord") {
    return (
      <ChordChart
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "bubble") {
    return <BubbleChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "lollipop") {
    return <LollipopChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "dumbbell") {
    return <DumbbellChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "slope") {
    return <SlopeChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "violin") {
    return <ViolinChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "ridgeline") {
    return <RidgelineChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "calendar") {
    return <CalendarChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "sparkline") {
    return <Sparkline data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "bullet") {
    return <BulletChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }

  return (
    <BaseCartesianChart
      data={spec.data}
      defaultMark={spec.series[0]?.mark ?? "line"}
      chartKind={spec.kind}
      _specOverride={spec}
      {...(props.className ? { className: props.className } : {})}
      {...(props.style ? { style: props.style } : {})}
      {...sizeProps}
    />
  );
}

/**
 * Extracts a canonical JSON-serializable `ChartSpec` from a Glimmer React element
 * (`<LineChart>`, `<BarChart>`, `<DonutChart>`, `<Chart spec={...}>`, etc.).
 */
export function extractChartSpec(
  element: React.ReactElement
): ChartSpec<Record<string, unknown>> | null {
  const p = element.props as Record<string, unknown>;
  if (element.type === Chart && p.spec) {
    return p.spec as ChartSpec<Record<string, unknown>>;
  }

  const data = (Array.isArray(p.data) ? p.data : []) as readonly Record<string, unknown>[];
  const title = typeof p.title === "string" ? p.title : undefined;
  const id = typeof p.id === "string" ? p.id : undefined;

  if (element.type === PieChart || element.type === DonutChart) {
    const cat = typeof p.categoryField === "string" ? p.categoryField : "name";
    const val = typeof p.valueField === "string" ? p.valueField : "value";
    return {
      ...(id ? { id } : {}),
      kind: element.type === DonutChart ? "donut" : "pie",
      ...(title ? { title } : {}),
      data,
      x: { field: cat },
      series: [{ id: val, mark: "pie", key: val, categoryKey: cat }]
    };
  }

  if (element.type === GaugeChart) {
    const valField = typeof p.valueField === "string" ? p.valueField : "value";
    const gaugeData =
      data.length > 0
        ? data
        : typeof p.value === "number"
          ? [{ label: typeof p.label === "string" ? p.label : (title ?? "Gauge"), [valField]: p.value }]
          : [];
    return {
      ...(id ? { id } : {}),
      kind: "gauge",
      ...(title ? { title } : {}),
      ...(typeof p.min === "number" ? { min: p.min } : {}),
      ...(typeof p.max === "number" ? { max: p.max } : {}),
      ...(typeof p.target === "number" ? { target: p.target } : {}),
      ...(Array.isArray(p.ranges) ? { ranges: p.ranges as readonly number[] } : {}),
      data: gaugeData,
      series: [{ id: valField, mark: "gauge", key: valField }]
    };
  }

  if (element.type === BubbleChart) {
    const xField = typeof p.xField === "string" ? p.xField : "x";
    const yField = typeof p.yField === "string" ? p.yField : "y";
    const sizeField = typeof p.sizeField === "string" ? p.sizeField : "size";
    return {
      ...(id ? { id } : {}),
      kind: "bubble",
      ...(title ? { title } : {}),
      data,
      x: { field: xField },
      series: [
        {
          id: yField,
          mark: "bubble",
          key: yField,
          sizeKey: sizeField,
          ...(typeof p.categoryField === "string" ? { categoryKey: p.categoryField } : {})
        }
      ]
    };
  }

  if (element.type === LollipopChart) {
    const cat = typeof p.categoryField === "string" ? p.categoryField : "category";
    const val = typeof p.valueField === "string" ? p.valueField : "value";
    return {
      ...(id ? { id } : {}),
      kind: "lollipop",
      ...(title ? { title } : {}),
      ...(p.layout === "horizontal" ? { layout: "horizontal" } : {}),
      data,
      x: { field: cat },
      series: [{ id: val, mark: "lollipop", key: val }]
    };
  }

  if (element.type === DumbbellChart || element.type === SlopeChart) {
    const cat = typeof p.categoryField === "string" ? p.categoryField : "category";
    const startField = typeof p.startField === "string" ? p.startField : "start";
    const endField = typeof p.endField === "string" ? p.endField : "end";
    const kind = element.type === DumbbellChart ? "dumbbell" : "slope";
    return {
      ...(id ? { id } : {}),
      kind,
      ...(title ? { title } : {}),
      data,
      x: { field: cat },
      series: [{ id: endField, mark: kind, key: endField, y0Key: startField }]
    };
  }

  if (element.type === ViolinChart || element.type === RidgelineChart) {
    const cat = typeof p.categoryField === "string" ? p.categoryField : "category";
    const val = typeof p.valueField === "string" ? p.valueField : "values";
    const kind = element.type === ViolinChart ? "violin" : "ridgeline";
    return {
      ...(id ? { id } : {}),
      kind,
      ...(title ? { title } : {}),
      data,
      x: { field: cat },
      series: [{ id: val, mark: kind, key: val }]
    };
  }

  if (element.type === CalendarChart) {
    const dateField = typeof p.dateField === "string" ? p.dateField : "date";
    const val = typeof p.valueField === "string" ? p.valueField : "value";
    return {
      ...(id ? { id } : {}),
      kind: "calendar",
      ...(title ? { title } : {}),
      data,
      x: { field: dateField },
      series: [{ id: val, mark: "calendar", key: val }]
    };
  }

  const cartesianComponentMarks = new Map<unknown, { kind: ChartSpec["kind"]; mark: ChartSpec["series"][number]["mark"] }>([
    [LineChart, { kind: "cartesian", mark: "line" }],
    [AreaChart, { kind: "cartesian", mark: "area" }],
    [BarChart, { kind: "cartesian", mark: "bar" }],
    [ScatterChart, { kind: "cartesian", mark: "scatter" }],
    [CartesianChart, { kind: "cartesian", mark: "line" }],
    [ComposedChart, { kind: "cartesian", mark: "line" }],
    [HistogramChart, { kind: "histogram", mark: "bar" }],
    [BoxPlotChart, { kind: "boxplot", mark: "boxplot" }],
    [CandlestickChart, { kind: "candlestick", mark: "candlestick" }],
    [WaterfallChart, { kind: "waterfall", mark: "waterfall" }],
    [HeatmapChart, { kind: "heatmap", mark: "heatmap" }]
  ]);

  const match = cartesianComponentMarks.get(element.type);
  if (match) {
    const parsed = parseCartesianChildren(p.children as React.ReactNode, match.mark, data);
    return {
      ...(id ? { id } : {}),
      kind: match.kind,
      ...(title ? { title } : {}),
      ...(p.layout === "horizontal" ? { layout: "horizontal" } : {}),
      data,
      ...(parsed.x ? { x: parsed.x } : {}),
      y: parsed.yAxes,
      series: parsed.series,
      ...(parsed.annotations.length > 0 ? { annotations: parsed.annotations } : {})
    };
  }

  return null;
}

export interface ResponsiveContainerProps {
  readonly width?: number | string;
  readonly height?: number | string;
  readonly aspect?: number;
  readonly children: React.ReactElement;
}

/**
 * Recharts migration compatibility wrapper. All Glimmer charts already observe their
 * container natively via ResizeObserver, so this forwards dimensions cleanly without double-wrapping bugs.
 */
export function ResponsiveContainer(props: ResponsiveContainerProps): React.ReactElement {
  const numW = typeof props.width === "number" ? props.width : undefined;
  const numH = typeof props.height === "number" ? props.height : undefined;
  return (
    <div
      data-glimmer-role="responsive-container"
      style={{
        width: typeof props.width === "number" ? `${props.width}px` : (props.width ?? "100%"),
        ...(typeof props.height === "number"
          ? { height: `${props.height}px` }
          : typeof props.height === "string"
            ? { height: props.height }
            : {})
      }}
    >
      {React.cloneElement(props.children as React.ReactElement<Record<string, unknown>>, {
        ...(numW !== undefined ? { width: numW } : {}),
        ...(numH !== undefined ? { height: numH } : {}),
        ...(props.aspect !== undefined ? { aspectRatio: props.aspect } : {})
      })}
    </div>
  );
}

export interface StreamingChartProps {
  readonly partialJson: string;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
}

export function StreamingChart(props: StreamingChartProps): React.ReactElement {
  const parsed = useMemo(() => parseStreamingChartSpec(props.partialJson), [props.partialJson]);
  const fallbackSpec: ChartSpec<Record<string, unknown>> = {
    kind: parsed.spec?.kind ?? "cartesian",
    ...(parsed.spec?.title ? { title: parsed.spec.title } : { title: "Streaming Chart…" }),
    data: Array.isArray(parsed.spec?.data) ? parsed.spec.data : [],
    ...(parsed.spec?.x ? { x: parsed.spec.x } : {}),
    ...(parsed.spec?.y ? { y: parsed.spec.y } : {}),
    series:
      Array.isArray(parsed.spec?.series) && parsed.spec.series.length > 0
        ? parsed.spec.series
        : [{ id: "value", mark: "line", key: "value", label: "Streaming" }]
  };

  return (
    <div data-glimmer-streaming={parsed.complete ? "complete" : "partial"}>
      <Chart
        spec={fallbackSpec}
        {...(props.width !== undefined ? { width: props.width } : {})}
        {...(props.height !== undefined ? { height: props.height } : {})}
        {...(props.theme ? { theme: props.theme } : {})}
      />
    </div>
  );
}

export interface DashboardGridProps {
  readonly spec: DashboardSpec;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
}

export function DashboardGrid(props: DashboardGridProps): React.ReactElement {
  const cols = Math.max(1, Math.min(12, props.spec.columns ?? 12));
  const dashboardDigest = useMemo(() => computeDashboardDigest(props.spec), [props.spec]);
  const filters = props.spec.sharedFilters ?? [];

  return (
    <div
      data-glimmer-dashboard={props.spec.id}
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gap: 14,
        width: "100%"
      }}
    >
      {props.spec.panels.map((panel) => {
        const span = Math.max(1, Math.min(cols, panel.span ?? 6));
        const filteredRows =
          filters.length > 0
            ? panel.chart.data.filter((row) =>
                filters.every((f) =>
                  f.operator === "eq" ? row[f.field] === f.value : true
                )
              )
            : panel.chart.data;

        return (
          <div key={panel.panelId} style={{ gridColumn: `span ${span}` }}>
            <Chart
              spec={{ ...panel.chart, id: panel.chart.id ?? panel.panelId, data: filteredRows }}
              {...(props.theme ? { theme: props.theme } : {})}
            />
          </div>
        );
      })}
      <script
        type="application/glimmer-dashboard+json"
        data-glimmer-dashboard-digest={props.spec.id}
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(dashboardDigest).replace(/</g, "\\u003c")
        }}
      />
    </div>
  );
}
