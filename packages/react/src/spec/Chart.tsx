import React, { useMemo } from "react";
import type { ValueFormatPreset } from "@glimmercn/primitives";
import {
  computeDashboardDigest,
  humanizeKey,
  matchesFilterPredicate,
  parseStreamingChartSpec,
  type ChartSpec,
  type DashboardSpec
} from "@glimmercn/digest";
import {
  ChartDashboardProvider,
  useChartDashboard
} from "../dashboard/DashboardProvider.js";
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
  HorizontalBarChart,
  HorizontalBoxPlotChart,
  HorizontalWaterfallChart,
  LineChart,
  ScatterChart,
  WaterfallChart,
  parseCartesianChildren
} from "../cartesian/CartesianCharts.js";
import {
  DonutChart,
  FunnelChart,
  GaugeChart,
  NightingaleChart,
  PieChart,
  PolarAreaChart,
  RadarAreaChart,
  RadarChart,
  RadarLineChart,
  RadialBarChart,
  RadialColumnChart
} from "../radial/RadialCharts.js";
import {
  ChordChart,
  CirclePackingChart,
  FlameChart,
  IcicleChart,
  SankeyChart,
  SunburstChart,
  TreeChart,
  TreemapChart
} from "../hierarchy/HierarchyCharts.js";
import { BulletChart, LinearGaugeChart, Sparkline } from "../micro/MicroCharts.js";
import {
  BeeswarmChart,
  BubbleChart,
  CalendarChart,
  DumbbellChart,
  LollipopChart,
  QuadrantChart,
  RaincloudChart,
  RidgelineChart,
  SlopeChart,
  ViolinChart
} from "../statistical/StatisticalCharts.js";
import {
  Bar3DChart,
  ColumnRangeChart,
  HorizontalRangeBarChart,
  MarimekkoChart,
  ParallelCoordinatesChart,
  ParetoChart,
  RangeAreaChart,
  RangeBarChart,
  StreamgraphChart,
  TilemapChart,
  TimelineChart,
  VariwideChart,
  VectorChart,
  WindbarbChart
} from "../core/CartesianCoreCharts.js";
import {
  ArcDiagramChart,
  ConeFunnelChart,
  DrilldownChart,
  NetworkGraph,
  OrganizationChart,
  PackedBubbleChart,
  PictorialChart,
  Pie3DChart,
  PyramidChart,
  UnitChart,
  VariablePieChart,
  VennChart,
  WaffleChart,
  WordCloudChart
} from "../core/ProportionalAndGraphCharts.js";
import {
  HeikinAshiChart,
  HlcChart,
  HollowCandlestickChart,
  KagiChart,
  OhlcChart,
  RenkoChart,
  StockChart
} from "../stock/StockCharts.js";
import {
  BubbleMap,
  ChoroplethMap,
  MapChart,
  MapLineChart,
  MapMarkerChart,
  MapShapeChart
} from "../maps/MapCharts.js";
import { GanttChart } from "../gantt/GanttChart.js";
import {
  BarRaceChart,
  BumpChart,
  CircularGraphChart,
  CyclePlotChart,
  EffectScatterChart,
  HalfDonutChart,
  HexbinChart,
  MatrixChart,
  NestedPieChart,
  PictorialBarChart,
  PolarHeatmapChart,
  PolarLineChart,
  RadialTreeChart,
  RingGaugeChart,
  ScatterMatrixChart,
  ScatterRegressionChart,
  SingleAxisScatterChart,
  ThemeRiverChart
} from "../echarts/ECharts2DCharts.js";
import {
  Bar3DGridChart,
  FlowFieldChart,
  Globe3DChart,
  Graph3DChart,
  Line3DChart,
  Map3DChart,
  Polygons3DChart,
  Scatter3DChart,
  Surface3DChart
} from "../echarts/ECharts3DCharts.js";
import {
  CalendarPieChart,
  CartesianGraphChart,
  ContourChart,
  ErrorBarChart,
  GradeGaugeChart,
  LinesChart,
  LiquidFillChart,
  OrthogonalTreeChart,
  ProfileChart,
  ProfitChart,
  SegmentedDonutChart,
  SpeedometerGaugeChart,
  StageChart
} from "../echarts/EChartsCustomCharts.js";
import {
  CalibrationChart,
  ConfusionMatrix,
  ConfusionMatrixChart,
  DagChart,
  ExecutionGraph,
  RocPrChart
} from "../ml/MlAndDagCharts.js";
import {
  EventStrip,
  HorizonChart,
  QuantileHeatmap,
  SloBurnChart,
  StatusTimelineChart
} from "../observability/ObservabilityAndStoryCharts.js";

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
  if (spec.kind === "polarArea") {
    return <PolarAreaChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "radar") {
    return <RadarChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "radialBar") {
    return <RadialBarChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "radialColumn") {
    return <RadialColumnChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "funnel") {
    return <FunnelChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "coneFunnel") {
    return <ConeFunnelChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "gauge") {
    return <GaugeChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "linearGauge") {
    return <LinearGaugeChart data={spec.data} _specOverride={spec} {...sizeProps} />;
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
  if (spec.kind === "icicle") {
    return (
      <IcicleChart
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "bubble") {
    return <BubbleChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "quadrant") {
    return <QuadrantChart data={spec.data} _specOverride={spec} {...sizeProps} />;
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
  if (spec.kind === "beeswarm") {
    return <BeeswarmChart data={spec.data} _specOverride={spec} {...sizeProps} />;
  }
  if (spec.kind === "raincloud") {
    return <RaincloudChart data={spec.data} _specOverride={spec} {...sizeProps} />;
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
  if (spec.kind === "streamgraph") {
    return (
      <StreamgraphChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "rangeArea") {
    return (
      <RangeAreaChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "rangeBar") {
    return (
      <RangeBarChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "columnRange") {
    return (
      <ColumnRangeChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "pareto") {
    return (
      <ParetoChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "variwide") {
    return (
      <VariwideChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "marimekko") {
    return (
      <MarimekkoChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "windbarb") {
    return (
      <WindbarbChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "vector") {
    return (
      <VectorChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "parallelCoordinates") {
    return (
      <ParallelCoordinatesChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "tilemap") {
    return (
      <TilemapChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "timeline") {
    return (
      <TimelineChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "bar3d") {
    return (
      <Bar3DChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "pyramid") {
    return (
      <PyramidChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "variablePie") {
    return (
      <VariablePieChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "pie3d") {
    return (
      <Pie3DChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "venn") {
    return (
      <VennChart
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "wordCloud") {
    return (
      <WordCloudChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "pictorial") {
    return (
      <PictorialChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "waffle") {
    return (
      <WaffleChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "unit") {
    return (
      <UnitChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "packedBubble") {
    return (
      <PackedBubbleChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "network") {
    return (
      <NetworkGraph
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "organization") {
    return (
      <OrganizationChart
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "arcDiagram") {
    return (
      <ArcDiagramChart
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "stock") {
    return (
      <StockChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "map") {
    return (
      <MapChart
        data={spec.data}
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  if (spec.kind === "gantt") {
    return (
      <GanttChart
        _specOverride={spec as unknown as ChartSpec<Record<string, unknown>>}
        {...sizeProps}
      />
    );
  }
  const overrideSpec = spec as unknown as ChartSpec<Record<string, unknown>>;
  if (spec.kind === "bump") {
    return <BumpChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "polarLine") {
    return <PolarLineChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "barRace") {
    return <BarRaceChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "halfDonut") {
    return <HalfDonutChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "nestedPie") {
    return <NestedPieChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "effectScatter") {
    return <EffectScatterChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "scatterRegression") {
    return <ScatterRegressionChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "singleAxisScatter") {
    return <SingleAxisScatterChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "scatterMatrix") {
    return <ScatterMatrixChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "hexbin") {
    return <HexbinChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "polarHeatmap") {
    return <PolarHeatmapChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "circularGraph") {
    return <CircularGraphChart _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "radialTree") {
    return <RadialTreeChart _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "ringGauge") {
    return <RingGaugeChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "pictorialBar") {
    return <PictorialBarChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "themeRiver") {
    return <ThemeRiverChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "matrix") {
    return <MatrixChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "cyclePlot") {
    return <CyclePlotChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "scatter3d") {
    return <Scatter3DChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "line3d") {
    return <Line3DChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "surface3d") {
    return <Surface3DChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "bar3dGrid") {
    return <Bar3DGridChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "globe3d") {
    return <Globe3DChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "flowGL") {
    return <FlowFieldChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "lines") {
    return <LinesChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "profile") {
    return <ProfileChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "errorBar") {
    return <ErrorBarChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "profit") {
    return <ProfitChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "contour") {
    return <ContourChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "stage") {
    return <StageChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "segmentedDonut") {
    return <SegmentedDonutChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "liquidFill") {
    return <LiquidFillChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "calendarPie") {
    return <CalendarPieChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "cartesianGraph") {
    return <CartesianGraphChart _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "orthogonalTree") {
    return <OrthogonalTreeChart _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "speedometerGauge") {
    return <SpeedometerGaugeChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "gradeGauge") {
    return <GradeGaugeChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "map3d") {
    return <Map3DChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "polygons3d") {
    return <Polygons3DChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "graph3d") {
    return <Graph3DChart _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "dag") {
    return <DagChart _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "rocPr") {
    return <RocPrChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "calibration") {
    return <CalibrationChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "confusionMatrix") {
    return <ConfusionMatrix data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "horizon") {
    return <HorizonChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "eventStrip") {
    return <EventStrip data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "quantileHeatmap") {
    return <QuantileHeatmap data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
  }
  if (spec.kind === "sloBurn") {
    return <SloBurnChart data={spec.data} _specOverride={overrideSpec} {...sizeProps} />;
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

  if (
    element.type === PieChart ||
    element.type === DonutChart ||
    element.type === PolarAreaChart ||
    element.type === NightingaleChart
  ) {
    const firstRow = data[0];
    const cat =
      typeof p.categoryField === "string"
        ? p.categoryField
        : firstRow
          ? (Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "name")
          : "name";
    const val =
      typeof p.valueField === "string"
        ? p.valueField
        : firstRow
          ? (Object.keys(firstRow).find((k) => typeof firstRow[k] === "number") ?? "value")
          : "value";
    const kind =
      element.type === DonutChart
        ? "donut"
        : element.type === PolarAreaChart || element.type === NightingaleChart
          ? "polarArea"
          : "pie";
    const seriesFields =
      kind === "polarArea" && Array.isArray(p.seriesFields) && p.seriesFields.length > 0
        ? (p.seriesFields as readonly string[])
        : [val];
    return {
      ...(id ? { id } : {}),
      kind,
      ...(title ? { title } : {}),
      ...(kind === "polarArea" && typeof p.reversed === "boolean" ? { reversed: p.reversed } : {}),
      data,
      x: { field: cat },
      series: seriesFields.map((sf) => ({
        id: sf,
        mark: kind === "polarArea" ? ("polarArea" as const) : ("pie" as const),
        key: sf,
        categoryKey: cat,
        ...(kind === "polarArea" && p.stackMode === "stacked" ? { stackId: "polar" } : {})
      }))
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

  if (element.type === LinearGaugeChart) {
    const valField = typeof p.valueField === "string" ? p.valueField : "value";
    const gaugeData =
      data.length > 0
        ? data
        : typeof p.value === "number"
          ? [{ label: typeof p.label === "string" ? p.label : (title ?? "Linear Gauge"), [valField]: p.value }]
          : [];
    return {
      ...(id ? { id } : {}),
      kind: "linearGauge",
      ...(p.layout === "vertical" || p.layout === "horizontal" ? { layout: p.layout } : {}),
      ...(title ? { title } : {}),
      ...(typeof p.min === "number" ? { min: p.min } : {}),
      ...(typeof p.max === "number" ? { max: p.max } : {}),
      ...(typeof p.target === "number" ? { target: p.target } : {}),
      ...(Array.isArray(p.ranges) ? { ranges: p.ranges as readonly number[] } : {}),
      ...(typeof p.showLabels === "boolean" ? { showLabels: p.showLabels } : {}),
      data: gaugeData,
      series: [{ id: valField, mark: "linearGauge", key: valField }]
    };
  }

  if (element.type === QuadrantChart) {
    const firstRow = data[0] ?? {};
    const numCols = Object.keys(firstRow).filter((k) => typeof firstRow[k] === "number");
    const xField = typeof p.xField === "string" ? p.xField : (numCols[0] ?? "x");
    const yField = typeof p.yField === "string" ? p.yField : (numCols[1] ?? numCols[0] ?? "y");
    return {
      ...(id ? { id } : {}),
      kind: "quadrant",
      ...(title ? { title } : {}),
      ...(typeof p.xThreshold === "number" ? { xThreshold: p.xThreshold } : {}),
      ...(typeof p.yThreshold === "number" ? { yThreshold: p.yThreshold } : {}),
      ...(p.quadrantLabels && typeof p.quadrantLabels === "object"
        ? { quadrantLabels: p.quadrantLabels as ChartSpec["quadrantLabels"] }
        : {}),
      ...(typeof p.showLabels === "boolean" ? { showLabels: p.showLabels } : {}),
      data,
      x: { field: xField },
      series: [
        {
          id: yField,
          mark: "quadrant",
          key: yField,
          ...(typeof p.sizeField === "string" ? { sizeKey: p.sizeField } : {}),
          ...(typeof p.categoryField === "string" ? { categoryKey: p.categoryField } : {})
        }
      ]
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

  if (
    element.type === ViolinChart ||
    element.type === RidgelineChart ||
    element.type === BeeswarmChart ||
    element.type === RaincloudChart
  ) {
    const firstRow = data[0];
    const cat =
      typeof p.categoryField === "string"
        ? p.categoryField
        : firstRow
          ? (Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "category")
          : "category";
    const val =
      typeof p.valueField === "string"
        ? p.valueField
        : firstRow
          ? (Object.keys(firstRow).find(
              (k) => k !== cat && (typeof firstRow[k] === "number" || Array.isArray(firstRow[k]))
            ) ?? "values")
          : "values";
    const kind =
      element.type === ViolinChart
        ? "violin"
        : element.type === RidgelineChart
          ? "ridgeline"
          : element.type === BeeswarmChart
            ? "beeswarm"
            : "raincloud";
    return {
      ...(id ? { id } : {}),
      kind,
      ...(title ? { title } : {}),
      ...(p.layout === "horizontal" || p.layout === "vertical" ? { layout: p.layout } : {}),
      data,
      x: { field: cat },
      series: [{ id: val, mark: kind, key: val }]
    };
  }

  if (element.type === IcicleChart || element.type === FlameChart) {
    const icicleMode: "icicle" | "flame" =
      element.type === FlameChart
        ? "flame"
        : p.mode === "flame"
          ? "flame"
          : "icicle";
    const valField = typeof p.valueField === "string" ? p.valueField : "value";
    const catField = typeof p.categoryField === "string" ? p.categoryField : "name";
    const hierarchyRoot = p.root as ChartSpec["hierarchyRoot"] | undefined;
    return {
      ...(id ? { id } : {}),
      kind: "icicle",
      icicleMode,
      ...(title ? { title } : {}),
      data: hierarchyRoot ? [] : data,
      ...(hierarchyRoot ? { hierarchyRoot } : { x: { field: catField } }),
      series: [{ id: valField, mark: "icicle", key: valField }]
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

  if (element.type === DrilldownChart && p.spec) {
    return p.spec as ChartSpec<Record<string, unknown>>;
  }

  if (
    element.type === StockChart ||
    element.type === OhlcChart ||
    element.type === HlcChart ||
    element.type === HollowCandlestickChart ||
    element.type === HeikinAshiChart ||
    element.type === KagiChart ||
    element.type === RenkoChart
  ) {
    const xField = typeof p.xField === "string" ? p.xField : "date";
    const closeField = typeof p.closeField === "string" ? p.closeField : "close";
    const openField = typeof p.openField === "string" ? p.openField : "open";
    const highField = typeof p.highField === "string" ? p.highField : "high";
    const lowField = typeof p.lowField === "string" ? p.lowField : "low";
    const mode =
      element.type === OhlcChart
        ? "ohlc"
        : element.type === HlcChart
          ? "hlc"
          : element.type === HollowCandlestickChart
            ? "hollowCandlestick"
            : element.type === HeikinAshiChart
              ? "heikinAshi"
              : element.type === KagiChart
                ? "kagi"
                : element.type === RenkoChart
                  ? "renko"
                  : typeof p.defaultSeriesMode === "string"
                    ? (p.defaultSeriesMode as ChartSpec["series"][number]["mark"])
                    : typeof p.defaultMode === "string"
                      ? (p.defaultMode as ChartSpec["series"][number]["mark"])
                      : "candlestick";
    const compareSeries = Array.isArray(p.compareSeries)
      ? (p.compareSeries as readonly { id?: string; field: string; label?: string; color?: string }[]).map((cs) => ({
          id: cs.id ?? cs.field,
          mark: "line" as const,
          key: cs.field,
          ...(cs.label ? { label: cs.label } : {}),
          ...(cs.color ? { color: cs.color } : {})
        }))
      : [];
    return {
      ...(id ? { id } : {}),
      kind: "stock",
      ...(title ? { title } : {}),
      data,
      x: { field: xField },
      series: [
        {
          id: closeField,
          mark: mode,
          key: closeField,
          openKey: openField,
          highKey: highField,
          lowKey: lowField,
          closeKey: closeField
        },
        ...compareSeries
      ],
      ...(Array.isArray(p.indicators)
        ? { indicators: p.indicators as ChartSpec["indicators"] }
        : {}),
      ...(Array.isArray(p.stockFlags)
        ? { stockFlags: p.stockFlags as ChartSpec["stockFlags"] }
        : {}),
      ...(typeof p.showVolume === "boolean" ? { showVolume: p.showVolume } : {}),
      ...(typeof p.dataGrouping === "string"
        ? { dataGrouping: p.dataGrouping as ChartSpec["dataGrouping"] }
        : {}),
      ...(typeof p.comparePercent === "boolean" ? { comparePercent: p.comparePercent } : {}),
      ...(typeof p.priceFormat === "string" || p.scaleType === "log"
        ? {
            y: {
              ...(typeof p.priceFormat === "string"
                ? { format: p.priceFormat as ValueFormatPreset }
                : {}),
              ...(p.scaleType === "log" ? { scale: "log" as const } : {})
            }
          }
        : {}),
      ...(Array.isArray(p.priceLines) && p.priceLines.length > 0
        ? {
            annotations: (
              p.priceLines as readonly { value: number; label?: string; color?: string }[]
            ).map((pl) => ({
              kind: "line" as const,
              y: pl.value,
              ...(pl.label ? { label: pl.label } : {}),
              ...(pl.color ? { color: pl.color } : {})
            }))
          }
        : {}),
      ...(typeof p.linkField === "string" ? { linkField: p.linkField } : {}),
      ...(typeof p.rangeSyncId === "string" ? { rangeSyncId: p.rangeSyncId } : {})
    };
  }

  if (
    element.type === MapChart ||
    element.type === MapShapeChart ||
    element.type === MapLineChart ||
    element.type === MapMarkerChart ||
    element.type === ChoroplethMap ||
    element.type === BubbleMap
  ) {
    const mapCoordKeys = new Set([
      "lon",
      "lng",
      "lat",
      "fromLon",
      "fromLat",
      "toLon",
      "toLat"
    ]);
    const keySet = new Set<string>();
    const stringKeys: string[] = [];
    const numericKeys: string[] = [];
    const limit = Math.min(data.length, 25);
    for (let i = 0; i < limit; i++) {
      const r = data[i];
      if (!r || typeof r !== "object") continue;
      for (const [k, v] of Object.entries(r)) {
        keySet.add(k);
        if (typeof v === "string" && !stringKeys.includes(k)) {
          stringKeys.push(k);
        } else if (
          typeof v === "number" &&
          Number.isFinite(v) &&
          !mapCoordKeys.has(k) &&
          !numericKeys.includes(k)
        ) {
          numericKeys.push(k);
        }
      }
    }
    const inferredXField =
      typeof p.joinBy === "string"
        ? p.joinBy
        : data.length === 0
          ? "code"
          : (["code", "name", "label", "region", "id", "from"].find((c) => keySet.has(c)) ??
            stringKeys[0]);
    const hasValueField =
      typeof p.valueField === "string" ||
      data.length === 0 ||
      keySet.has("value") ||
      numericKeys.length > 0;
    const valueField =
      typeof p.valueField === "string"
        ? p.valueField
        : keySet.has("value") || data.length === 0
          ? "value"
          : (numericKeys[0] ?? "value");
    const mode =
      typeof p.mode === "string"
        ? (p.mode as ChartSpec["series"][number]["mark"])
        : element.type === MapLineChart
          ? "mapline"
          : element.type === MapMarkerChart
            ? "mappoint"
            : element.type === BubbleMap
              ? "mapbubble"
              : "choropleth";
    return {
      ...(id ? { id } : {}),
      kind: "map",
      ...(title ? { title } : {}),
      data,
      ...(Array.isArray(p.features)
        ? { geoFeatures: p.features as ChartSpec["geoFeatures"] }
        : {}),
      ...(typeof p.topology === "object" && p.topology !== null
        ? { topology: p.topology as ChartSpec["topology"] }
        : {}),
      ...(typeof p.topologyObject === "string" ? { topologyObject: p.topologyObject } : {}),
      ...(typeof p.projection === "string"
        ? { projection: p.projection as ChartSpec["projection"] }
        : {}),
      ...(typeof p.clusterMarkers === "boolean" ? { clusterMarkers: p.clusterMarkers } : {}),
      ...(typeof p.colorAxisScale === "string"
        ? { colorAxisScale: p.colorAxisScale as ChartSpec["colorAxisScale"] }
        : {}),
      ...(typeof p.colorAxisSteps === "number" ? { colorAxisSteps: p.colorAxisSteps } : {}),
      ...(typeof p.linkField === "string" ? { linkField: p.linkField } : {}),
      ...(inferredXField ? { x: { field: inferredXField } } : {}),
      series: [
        hasValueField
          ? { id: valueField, mark: mode, key: valueField }
          : { id: "markers", mark: mode, key: () => 1 }
      ]
    };
  }

  if (element.type === GanttChart) {
    const tasks = Array.isArray(p.tasks) ? (p.tasks as ChartSpec["ganttTasks"]) : undefined;
    return {
      ...(id ? { id } : {}),
      kind: "gantt",
      ...(title ? { title } : {}),
      data,
      ...(tasks ? { ganttTasks: tasks } : {}),
      ...(typeof p.viewMode === "string"
        ? { ganttViewMode: p.viewMode as ChartSpec["ganttViewMode"] }
        : {}),
      ...(typeof p.showNavigator === "boolean" ? { showNavigator: p.showNavigator } : {}),
      ...(typeof p.linkField === "string" ? { linkField: p.linkField } : {}),
      ...(typeof p.rangeSyncId === "string" ? { rangeSyncId: p.rangeSyncId } : {}),
      series: [{ id: "gantt", mark: "gantt", key: "progress" }]
    };
  }

  if (element.type === VennChart) {
    const sets = Array.isArray(p.sets) ? (p.sets as ChartSpec["vennSets"]) : [];
    return {
      ...(id ? { id } : {}),
      kind: "venn",
      ...(title ? { title } : {}),
      data: [],
      vennSets: sets,
      series: [{ id: "venn", mark: "venn", key: "value" }]
    };
  }

  if (element.type === NetworkGraph || element.type === ArcDiagramChart) {
    const kind = element.type === ArcDiagramChart ? "arcDiagram" : "network";
    const nodes = Array.isArray(p.nodes) ? p.nodes : [];
    const links = Array.isArray(p.links) ? p.links : [];
    return {
      ...(id ? { id } : {}),
      kind,
      ...(title ? { title } : {}),
      data: [],
      graph: { nodes, links } as ChartSpec["graph"],
      series: [{ id: kind, mark: kind, key: "value" }]
    };
  }

  if (element.type === OrganizationChart) {
    return {
      ...(id ? { id } : {}),
      kind: "organization",
      ...(title ? { title } : {}),
      data: [],
      ...(p.root ? { orgRoot: p.root as ChartSpec["orgRoot"] } : {}),
      series: [{ id: "org", mark: "organization", key: "name" }]
    };
  }

  if (
    element.type === RadarChart ||
    element.type === RadarLineChart ||
    element.type === RadarAreaChart ||
    element.type === RadialBarChart ||
    element.type === RadialColumnChart ||
    element.type === FunnelChart ||
    element.type === ConeFunnelChart
  ) {
    const kind =
      element.type === RadarChart ||
      element.type === RadarLineChart ||
      element.type === RadarAreaChart
        ? "radar"
        : element.type === RadialBarChart
          ? "radialBar"
          : element.type === RadialColumnChart
            ? "radialColumn"
            : element.type === ConeFunnelChart
              ? "coneFunnel"
              : "funnel";
    const firstRow = data[0];
    const catField =
      typeof p.angleField === "string"
        ? p.angleField
        : typeof p.categoryField === "string"
          ? p.categoryField
          : firstRow
            ? (Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ??
              (kind === "radar" ? "metric" : kind === "coneFunnel" ? "stage" : "name"))
            : kind === "radar"
              ? "metric"
              : kind === "coneFunnel"
                ? "stage"
                : "name";
    const valField =
      typeof p.valueField === "string"
        ? p.valueField
        : firstRow
          ? (Object.keys(firstRow).find((k) => k !== catField && typeof firstRow[k] === "number") ??
            "value")
          : "value";
    const parsedChildren = p.children
      ? parseCartesianChildren(p.children as React.ReactNode, kind, data)
      : null;
    const seriesFields =
      Array.isArray(p.seriesFields) && p.seriesFields.length > 0
        ? (p.seriesFields as readonly string[])
        : null;
    const stackMode = p.stackMode;
    const radarVariant: "area" | "line" | undefined =
      element.type === RadarLineChart
        ? "line"
        : element.type === RadarAreaChart
          ? "area"
          : p.variant === "line" || p.variant === "area"
            ? p.variant
            : undefined;
    const series =
      parsedChildren && parsedChildren.series.length > 0
        ? parsedChildren.series
        : (seriesFields ?? [valField]).map((sf) => ({
            id: sf,
            mark: kind as ChartSpec["series"][number]["mark"],
            key: sf,
            categoryKey: catField,
            ...(stackMode === "stacked" || stackMode === "normalized"
              ? { stackId: `${kind}-stack` }
              : {}),
            ...(stackMode === "normalized" ? { stackOffset: "expand" as const } : {})
          }));
    return {
      ...(id ? { id } : {}),
      kind,
      ...(title ? { title } : {}),
      ...(p.layout === "horizontal" || p.layout === "vertical" ? { layout: p.layout } : {}),
      ...(radarVariant ? { radarVariant } : {}),
      ...(typeof p.reversed === "boolean" ? { reversed: p.reversed } : {}),
      ...(typeof p.innerRadiusRatio === "number" ? { innerRadiusRatio: p.innerRadiusRatio } : {}),
      ...(typeof p.showLabels === "boolean" ? { showLabels: p.showLabels } : {}),
      data,
      x: { field: parsedChildren?.x?.field ?? catField },
      series
    };
  }

  if (element.type === RangeBarChart || element.type === HorizontalRangeBarChart) {
    const firstRow = data[0] ?? {};
    const keys = Object.keys(firstRow);
    const xField =
      typeof p.xField === "string"
        ? p.xField
        : typeof p.categoryField === "string"
          ? p.categoryField
          : (keys.find((k) => typeof firstRow[k] === "string") ?? keys[0] ?? "category");
    const layout =
      element.type === HorizontalRangeBarChart
        ? "horizontal"
        : p.layout === "horizontal"
          ? "horizontal"
          : undefined;
    const rangeSeries = Array.isArray(p.rangeSeries)
      ? (p.rangeSeries as readonly {
          id?: string;
          label?: string;
          lowField: string;
          highField: string;
          color?: string;
        }[])
      : null;
    const numKeys = keys.filter((k) => k !== xField && typeof firstRow[k] === "number");
    const lowField = typeof p.lowField === "string" ? p.lowField : (numKeys[0] ?? "low");
    const highField =
      typeof p.highField === "string" ? p.highField : (numKeys[1] ?? numKeys[0] ?? "high");
    return {
      ...(id ? { id } : {}),
      kind: "rangeBar",
      ...(layout ? { layout } : {}),
      ...(title ? { title } : {}),
      ...(typeof p.showLabels === "boolean" ? { showLabels: p.showLabels } : {}),
      data,
      x: { field: xField },
      series: rangeSeries
        ? rangeSeries.map((rs, idx) => ({
            id: rs.id ?? `${rs.lowField}-${rs.highField}-${idx}`,
            mark: "rangeBar" as const,
            key: rs.highField,
            lowKey: rs.lowField,
            highKey: rs.highField,
            y0Key: rs.lowField,
            ...(rs.label ? { label: rs.label } : {}),
            ...(rs.color ? { color: rs.color } : {})
          }))
        : [
            {
              id: highField,
              mark: "rangeBar",
              key: highField,
              lowKey: lowField,
              highKey: highField,
              y0Key: lowField
            }
          ]
    };
  }

  if (element.type === UnitChart) {
    const firstRow = data[0];
    const cat =
      typeof p.categoryField === "string"
        ? p.categoryField
        : firstRow
          ? (Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "name")
          : "name";
    const val =
      typeof p.valueField === "string"
        ? p.valueField
        : firstRow
          ? (Object.keys(firstRow).find((k) => typeof firstRow[k] === "number") ?? "value")
          : "value";
    const unitVariant =
      p.variant === "parliament" || p.variant === "pictogram" ? p.variant : "pictogram";
    return {
      ...(id ? { id } : {}),
      kind: "unit",
      unitVariant,
      ...(title ? { title } : {}),
      data,
      x: { field: cat },
      series: [{ id: val, mark: "unit", key: val, categoryKey: cat }]
    };
  }

  const coreSimpleKinds = new Map<unknown, ChartSpec["kind"]>([
    [StreamgraphChart, "streamgraph"],
    [RangeAreaChart, "rangeArea"],
    [ColumnRangeChart, "columnRange"],
    [ParetoChart, "pareto"],
    [VariwideChart, "variwide"],
    [MarimekkoChart, "marimekko"],
    [WindbarbChart, "windbarb"],
    [VectorChart, "vector"],
    [ParallelCoordinatesChart, "parallelCoordinates"],
    [TilemapChart, "tilemap"],
    [TimelineChart, "timeline"],
    [Bar3DChart, "bar3d"],
    [PyramidChart, "pyramid"],
    [VariablePieChart, "variablePie"],
    [Pie3DChart, "pie3d"],
    [WordCloudChart, "wordCloud"],
    [PictorialChart, "pictorial"],
    [WaffleChart, "waffle"],
    [PackedBubbleChart, "packedBubble"]
  ]);

  const coreKind = coreSimpleKinds.get(element.type);
  if (coreKind) {
    const firstRow = data[0] ?? {};
    const keys = Object.keys(firstRow);
    const xField =
      typeof p.xField === "string"
        ? p.xField
        : typeof p.categoryField === "string"
          ? p.categoryField
          : typeof p.textField === "string"
            ? p.textField
            : (keys[0] ?? "x");
    const yField =
      typeof p.yField === "string"
        ? p.yField
        : typeof p.valueField === "string"
          ? p.valueField
          : typeof p.weightField === "string"
            ? p.weightField
            : typeof p.highField === "string"
              ? p.highField
              : (keys.find((k) => k !== xField && typeof firstRow[k] === "number") ?? "value");
    const seriesFields = Array.isArray(p.seriesFields)
      ? (p.seriesFields as readonly string[])
      : [yField];
    return {
      ...(id ? { id } : {}),
      kind: coreKind,
      ...(title ? { title } : {}),
      ...(typeof p.invertedDifference === "boolean"
        ? { invertedDifference: p.invertedDifference }
        : {}),
      ...(typeof p.showLabels === "boolean" ? { showLabels: p.showLabels } : {}),
      data,
      x: { field: xField },
      series: seriesFields.map((f) => ({
        id: f,
        mark: coreKind as ChartSpec["series"][number]["mark"],
        key: f,
        ...(typeof p.lowField === "string" ? { y0Key: p.lowField, lowKey: p.lowField } : {}),
        ...(typeof p.highField === "string" ? { highKey: p.highField } : {})
      }))
    };
  }

  const cartesianComponentMarks = new Map<
    unknown,
    { kind: ChartSpec["kind"]; mark: ChartSpec["series"][number]["mark"]; horizontal?: boolean }
  >([
    [LineChart, { kind: "cartesian", mark: "line" }],
    [AreaChart, { kind: "cartesian", mark: "area" }],
    [BarChart, { kind: "cartesian", mark: "bar" }],
    [HorizontalBarChart, { kind: "cartesian", mark: "bar", horizontal: true }],
    [ScatterChart, { kind: "cartesian", mark: "scatter" }],
    [CartesianChart, { kind: "cartesian", mark: "line" }],
    [ComposedChart, { kind: "cartesian", mark: "line" }],
    [HistogramChart, { kind: "histogram", mark: "bar" }],
    [BoxPlotChart, { kind: "boxplot", mark: "boxplot" }],
    [HorizontalBoxPlotChart, { kind: "boxplot", mark: "boxplot", horizontal: true }],
    [CandlestickChart, { kind: "candlestick", mark: "candlestick" }],
    [WaterfallChart, { kind: "waterfall", mark: "waterfall" }],
    [HorizontalWaterfallChart, { kind: "waterfall", mark: "waterfall", horizontal: true }],
    [HeatmapChart, { kind: "heatmap", mark: "heatmap" }]
  ]);

  const match = cartesianComponentMarks.get(element.type);
  if (match) {
    const parsed = parseCartesianChildren(p.children as React.ReactNode, match.mark, data);
    const extractedBrush: ChartSpec["brush"] | undefined = parsed.brush
      ? parsed.brush.syncId || parsed.brush.defaultRange
        ? {
            ...(parsed.brush.syncId ? { syncId: parsed.brush.syncId } : {}),
            ...(parsed.brush.defaultRange ? { defaultRange: parsed.brush.defaultRange } : {})
          }
        : true
      : undefined;
    const isHorizontal = Boolean(match.horizontal || p.layout === "horizontal");
    return {
      ...(id ? { id } : {}),
      kind: match.kind,
      ...(title ? { title } : {}),
      ...(isHorizontal ? { layout: "horizontal" } : {}),
      data,
      ...(parsed.x ? { x: parsed.x } : {}),
      y: parsed.yAxes,
      series: parsed.series,
      ...(parsed.annotations.length > 0 ? { annotations: parsed.annotations } : {}),
      ...(extractedBrush !== undefined ? { brush: extractedBrush } : {}),
      ...(typeof p.linkField === "string" ? { linkField: p.linkField } : {}),
      ...(typeof p.rangeSyncId === "string" ? { rangeSyncId: p.rangeSyncId } : {})
    };
  }

  if (element.type === BumpChart) {
    const xField = typeof p.xField === "string" ? p.xField : "period";
    const sample = data[0] ?? {};
    const keys =
      Array.isArray(p.seriesFields) && p.seriesFields.length > 0
        ? (p.seriesFields as readonly string[])
        : Object.keys(sample).filter((k) => k !== xField && typeof sample[k] === "number");
    return {
      ...(id ? { id } : {}),
      kind: "bump",
      ...(title ? { title } : {}),
      data,
      x: { field: xField },
      series: (keys.length > 0 ? keys : ["rank"]).map((k) => ({ id: k, mark: "bump", key: k }))
    };
  }

  if (element.type === PolarLineChart) {
    const angleField = typeof p.angleField === "string" ? p.angleField : "angle";
    const radiusField = typeof p.radiusField === "string" ? p.radiusField : "radius";
    return {
      ...(id ? { id } : {}),
      kind: "polarLine",
      ...(title ? { title } : {}),
      data,
      x: { field: angleField },
      series: [{ id: radiusField, mark: "polarLine", key: radiusField }]
    };
  }

  if (element.type === BarRaceChart) {
    const cat = typeof p.categoryField === "string" ? p.categoryField : "name";
    const val = typeof p.valueField === "string" ? p.valueField : "value";
    const frameField = typeof p.frameField === "string" ? p.frameField : "year";
    return {
      ...(id ? { id } : {}),
      kind: "barRace",
      ...(title ? { title } : {}),
      frameField,
      data,
      x: { field: cat },
      series: [{ id: val, mark: "barRace", key: val, categoryKey: cat }]
    };
  }

  if (
    element.type === HalfDonutChart ||
    element.type === NestedPieChart ||
    element.type === RingGaugeChart ||
    element.type === PictorialBarChart
  ) {
    const firstRow = data[0];
    const cat =
      typeof p.categoryField === "string"
        ? p.categoryField
        : firstRow
          ? (Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "name")
          : "name";
    const val =
      typeof p.valueField === "string"
        ? p.valueField
        : firstRow
          ? (Object.keys(firstRow).find((k) => k !== cat && typeof firstRow[k] === "number") ?? "value")
          : "value";
    const kind =
      element.type === HalfDonutChart
        ? "halfDonut"
        : element.type === NestedPieChart
          ? "nestedPie"
          : element.type === RingGaugeChart
            ? "ringGauge"
            : "pictorialBar";
    return {
      ...(id ? { id } : {}),
      kind,
      ...(title ? { title } : {}),
      ...(kind === "pictorialBar" &&
      (p.variant === "hill" || p.variant === "dotted" || p.variant === "symbol")
        ? { pictorialVariant: p.variant }
        : {}),
      data,
      x: { field: cat },
      series: [{ id: val, mark: kind, key: val, categoryKey: cat }]
    };
  }

  if (element.type === EffectScatterChart) {
    const xField = typeof p.xField === "string" ? p.xField : "x";
    const yField = typeof p.yField === "string" ? p.yField : "y";
    return {
      ...(id ? { id } : {}),
      kind: "effectScatter",
      ...(title ? { title } : {}),
      data,
      x: { field: xField },
      series: [
        {
          id: yField,
          mark: "effectScatter",
          key: yField,
          ...(typeof p.sizeField === "string" ? { sizeKey: p.sizeField } : {})
        }
      ]
    };
  }

  if (element.type === ScatterRegressionChart) {
    const xField = typeof p.xField === "string" ? p.xField : "x";
    const yField = typeof p.yField === "string" ? p.yField : "y";
    return {
      ...(id ? { id } : {}),
      kind: "scatterRegression",
      ...(title ? { title } : {}),
      ...(typeof p.model === "string"
        ? { regressionModel: p.model as ChartSpec["regressionModel"] }
        : {}),
      ...(typeof p.degree === "number" ? { regressionDegree: p.degree } : {}),
      data,
      x: { field: xField },
      series: [{ id: yField, mark: "scatterRegression", key: yField }]
    };
  }

  if (element.type === SingleAxisScatterChart) {
    const xField = typeof p.xField === "string" ? p.xField : "hour";
    const valField = typeof p.valueField === "string" ? p.valueField : "value";
    return {
      ...(id ? { id } : {}),
      kind: "singleAxisScatter",
      ...(title ? { title } : {}),
      data,
      x: { field: xField },
      series: [
        {
          id: valField,
          mark: "singleAxisScatter",
          key: valField,
          ...(typeof p.rowField === "string" ? { yField: p.rowField } : {})
        }
      ]
    };
  }

  if (element.type === ScatterMatrixChart) {
    const sample = data[0] ?? {};
    const dims =
      Array.isArray(p.dimensions) && p.dimensions.length >= 2
        ? (p.dimensions as readonly string[])
        : Object.keys(sample).filter(
            (k) => k !== p.categoryField && typeof sample[k] === "number"
          );
    const firstDim = dims[0] ?? "x";
    return {
      ...(id ? { id } : {}),
      kind: "scatterMatrix",
      ...(title ? { title } : {}),
      ...(dims.length >= 2 ? { matrixDimensions: dims } : {}),
      data,
      x: { field: firstDim },
      series: (dims.length > 0 ? dims : ["y"]).map((d) => ({
        id: d,
        mark: "scatterMatrix",
        key: d,
        ...(typeof p.categoryField === "string" ? { categoryKey: p.categoryField } : {})
      }))
    };
  }

  if (element.type === HexbinChart) {
    const xField = typeof p.xField === "string" ? p.xField : "x";
    const yField = typeof p.yField === "string" ? p.yField : "y";
    return {
      ...(id ? { id } : {}),
      kind: "hexbin",
      ...(title ? { title } : {}),
      ...(typeof p.hexRadius === "number" ? { hexRadius: p.hexRadius } : {}),
      data,
      x: { field: xField },
      series: [{ id: yField, mark: "hexbin", key: yField }]
    };
  }

  if (element.type === PolarHeatmapChart) {
    const angleField = typeof p.angleField === "string" ? p.angleField : "angle";
    const radiusField = typeof p.radiusField === "string" ? p.radiusField : "radius";
    const valField = typeof p.valueField === "string" ? p.valueField : "value";
    return {
      ...(id ? { id } : {}),
      kind: "polarHeatmap",
      ...(title ? { title } : {}),
      data,
      x: { field: angleField },
      series: [{ id: valField, mark: "polarHeatmap", key: valField, yField: radiusField }]
    };
  }

  if (element.type === CircularGraphChart) {
    const nodes = Array.isArray(p.nodes) ? p.nodes : [];
    const links = Array.isArray(p.links) ? p.links : [];
    return {
      ...(id ? { id } : {}),
      kind: "circularGraph",
      ...(title ? { title } : {}),
      data: [],
      graph: { nodes, links } as ChartSpec["graph"],
      series: [{ id: "degree", mark: "circularGraph", key: "value" }]
    };
  }

  if (element.type === RadialTreeChart) {
    const hierarchyRoot = (p.root as ChartSpec["hierarchyRoot"]) ?? { name: "Root", children: [] };
    return {
      ...(id ? { id } : {}),
      kind: "radialTree",
      ...(title ? { title } : {}),
      data: [],
      hierarchyRoot,
      series: [{ id: "value", mark: "radialTree", key: "value" }]
    };
  }

  if (element.type === ThemeRiverChart) {
    const xField = typeof p.xField === "string" ? p.xField : "date";
    const sample = data[0] ?? {};
    const themeField = typeof p.themeField === "string" ? p.themeField : "theme";
    const valueField = typeof p.valueField === "string" ? p.valueField : "value";
    const isLong = sample[themeField] !== undefined && sample[valueField] !== undefined;
    const keys = Array.isArray(p.seriesFields)
      ? (p.seriesFields as readonly string[])
      : isLong
        ? [valueField]
        : Object.keys(sample).filter((k) => k !== xField && typeof sample[k] === "number");
    return {
      ...(id ? { id } : {}),
      kind: "themeRiver",
      ...(title ? { title } : {}),
      data,
      x: { field: xField },
      series: (keys.length > 0 ? keys : [valueField]).map((k) => ({
        id: k,
        mark: "themeRiver",
        key: k
      }))
    };
  }

  if (element.type === MatrixChart) {
    const colField = typeof p.colField === "string" ? p.colField : "col";
    const rowField = typeof p.rowField === "string" ? p.rowField : "row";
    const valField = typeof p.valueField === "string" ? p.valueField : "value";
    return {
      ...(id ? { id } : {}),
      kind: "matrix",
      ...(title ? { title } : {}),
      ...(p.cellMark === "heatmap" ||
      p.cellMark === "bubble" ||
      p.cellMark === "bar" ||
      p.cellMark === "pie"
        ? { matrixCellMark: p.cellMark }
        : {}),
      data,
      x: { field: colField },
      series: [{ id: valField, mark: "matrix", key: valField, yField: rowField }]
    };
  }

  if (element.type === CyclePlotChart) {
    const cycleField = typeof p.cycleField === "string" ? p.cycleField : "month";
    const subField = typeof p.subField === "string" ? p.subField : "year";
    const valField = typeof p.valueField === "string" ? p.valueField : "value";
    return {
      ...(id ? { id } : {}),
      kind: "cyclePlot",
      ...(title ? { title } : {}),
      data,
      x: { field: cycleField },
      series: [{ id: valField, mark: "cyclePlot", key: valField, categoryKey: subField }]
    };
  }

  if (
    element.type === Scatter3DChart ||
    element.type === Line3DChart ||
    element.type === Surface3DChart ||
    element.type === Bar3DGridChart
  ) {
    const xField = typeof p.xField === "string" ? p.xField : "x";
    const yField = typeof p.yField === "string" ? p.yField : "y";
    const zField = typeof p.zField === "string" ? p.zField : "z";
    const kind =
      element.type === Scatter3DChart
        ? "scatter3d"
        : element.type === Line3DChart
          ? "line3d"
          : element.type === Surface3DChart
            ? "surface3d"
            : "bar3dGrid";
    return {
      ...(id ? { id } : {}),
      kind,
      ...(title ? { title } : {}),
      zField,
      ...(typeof p.yawDeg === "number" ? { yawDeg: p.yawDeg } : {}),
      ...(typeof p.pitchDeg === "number" ? { pitchDeg: p.pitchDeg } : {}),
      data,
      x: { field: xField },
      series: [
        {
          id: zField,
          mark: kind,
          key: zField,
          yField,
          ...(typeof p.sizeField === "string" ? { sizeKey: p.sizeField } : {}),
          ...(typeof p.categoryField === "string" ? { categoryKey: p.categoryField } : {})
        }
      ]
    };
  }

  if (element.type === Globe3DChart) {
    const labelField = typeof p.labelField === "string" ? p.labelField : "city";
    const valueField = typeof p.valueField === "string" ? p.valueField : "traffic";
    return {
      ...(id ? { id } : {}),
      kind: "globe3d",
      ...(title ? { title } : {}),
      ...(typeof p.centerLonDeg === "number" ? { centerLonDeg: p.centerLonDeg } : {}),
      ...(typeof p.centerLatDeg === "number" ? { centerLatDeg: p.centerLatDeg } : {}),
      ...(Array.isArray(p.flights)
        ? { globeFlights: p.flights as ChartSpec["globeFlights"] }
        : {}),
      ...(Array.isArray(p.features)
        ? { geoFeatures: p.features as ChartSpec["geoFeatures"] }
        : {}),
      data,
      x: { field: labelField },
      series: [{ id: valueField, mark: "globe3d", key: valueField }]
    };
  }

  if (element.type === FlowFieldChart) {
    const xField = typeof p.xField === "string" ? p.xField : "x";
    const yField = typeof p.yField === "string" ? p.yField : "y";
    const vxField = typeof p.vxField === "string" ? p.vxField : "vx";
    return {
      ...(id ? { id } : {}),
      kind: "flowGL",
      ...(title ? { title } : {}),
      data,
      x: { field: xField },
      series: [{ id: "speed", mark: "flowGL", key: vxField, yField }]
    };
  }

  if (element.type === LinesChart) {
    const sample = data[0] ?? {};
    const inferredGeo =
      "fromLon" in sample || "toLon" in sample || "lon1" in sample || Boolean(p.features);
    const mode =
      p.mode === "geo" || p.mode === "cartesian"
        ? p.mode
        : inferredGeo
          ? "geo"
          : "cartesian";
    const labelField = typeof p.labelField === "string" ? p.labelField : "route";
    const valueField = typeof p.valueField === "string" ? p.valueField : "value";
    return {
      ...(id ? { id } : {}),
      kind: "lines",
      linesMode: mode,
      ...(title ? { title } : {}),
      ...(Array.isArray(p.features)
        ? { geoFeatures: p.features as ChartSpec["geoFeatures"] }
        : {}),
      data,
      x: { field: labelField },
      series: [
        {
          id: valueField,
          mark: "lines",
          key: valueField,
          ...(typeof p.categoryField === "string" ? { categoryKey: p.categoryField } : {})
        }
      ]
    };
  }

  if (element.type === ProfileChart) {
    const categoryField = typeof p.categoryField === "string" ? p.categoryField : "category";
    const startField = typeof p.startField === "string" ? p.startField : "start";
    const endField = typeof p.endField === "string" ? p.endField : "end";
    const groupField = typeof p.groupField === "string" ? p.groupField : "group";
    const unit = typeof p.unit === "string" ? p.unit : undefined;
    return {
      ...(id ? { id } : {}),
      kind: "profile",
      ...(title ? { title } : {}),
      data,
      x: { field: categoryField },
      series: [
        {
          id: endField,
          mark: "profile",
          key: endField,
          lowKey: startField,
          highKey: endField,
          categoryKey: groupField,
          ...(unit ? { unit } : {})
        }
      ]
    };
  }

  if (element.type === ErrorBarChart) {
    const xField = typeof p.xField === "string" ? p.xField : "category";
    const valueField = typeof p.valueField === "string" ? p.valueField : "value";
    const lowField = typeof p.lowField === "string" ? p.lowField : "low";
    const highField = typeof p.highField === "string" ? p.highField : "high";
    const primaryMark =
      p.primaryMark === "bar" || p.primaryMark === "scatter" ? p.primaryMark : "bar";
    return {
      ...(id ? { id } : {}),
      kind: "errorBar",
      errorPrimaryMark: primaryMark,
      ...(title ? { title } : {}),
      data,
      x: { field: xField },
      series: [
        {
          id: valueField,
          mark: "errorBar",
          key: valueField,
          lowKey: lowField,
          highKey: highField,
          ...(typeof p.format === "string" ? { format: p.format as ValueFormatPreset } : {})
        }
      ]
    };
  }

  if (element.type === ProfitChart) {
    const categoryField = typeof p.categoryField === "string" ? p.categoryField : "name";
    const profitField = typeof p.profitField === "string" ? p.profitField : "profit";
    const widthField = typeof p.widthField === "string" ? p.widthField : "volume";
    return {
      ...(id ? { id } : {}),
      kind: "profit",
      ...(title ? { title } : {}),
      data,
      x: { field: categoryField },
      series: [
        {
          id: profitField,
          mark: "profit",
          key: profitField,
          sizeKey: widthField,
          ...(typeof p.format === "string" ? { format: p.format as ValueFormatPreset } : {})
        }
      ]
    };
  }

  if (element.type === ContourChart) {
    const xField = typeof p.xField === "string" ? p.xField : "x";
    const yField = typeof p.yField === "string" ? p.yField : "y";
    const zField = typeof p.zField === "string" ? p.zField : undefined;
    const specKey = zField ?? yField;
    return {
      ...(id ? { id } : {}),
      kind: "contour",
      ...(title ? { title } : {}),
      ...(zField ? { zField } : {}),
      ...(typeof p.levels === "number" ? { contourLevels: p.levels } : {}),
      ...(typeof p.showPoints === "boolean" ? { contourShowPoints: p.showPoints } : {}),
      data,
      x: { field: xField },
      series: [{ id: specKey, mark: "contour", key: specKey, yField }]
    };
  }

  if (element.type === StageChart) {
    const stageField = typeof p.stageField === "string" ? p.stageField : "stage";
    const startField = typeof p.startField === "string" ? p.startField : "start";
    const endField = typeof p.endField === "string" ? p.endField : "end";
    return {
      ...(id ? { id } : {}),
      kind: "stage",
      ...(title ? { title } : {}),
      data,
      x: { field: stageField },
      series: [
        {
          id: endField,
          mark: "stage",
          key: endField,
          lowKey: startField,
          highKey: endField
        }
      ]
    };
  }

  if (element.type === SegmentedDonutChart) {
    const cat = typeof p.categoryField === "string" ? p.categoryField : "name";
    const val = typeof p.valueField === "string" ? p.valueField : "value";
    const segRows =
      data.length > 0
        ? data
        : [
            {
              [cat]: typeof p.centerLabel === "string" ? p.centerLabel : "Progress",
              [val]: typeof p.value === "number" ? p.value : 72
            }
          ];
    return {
      ...(id ? { id } : {}),
      kind: "segmentedDonut",
      ...(title ? { title } : {}),
      ...(typeof p.segmentCount === "number" ? { segmentCount: p.segmentCount } : {}),
      ...(typeof p.max === "number" ? { max: p.max } : {}),
      ...(typeof p.centerLabel === "string" ? { centerLabel: p.centerLabel } : {}),
      data: segRows,
      x: { field: cat },
      series: [{ id: val, mark: "segmentedDonut", key: val, categoryKey: cat }]
    };
  }

  if (element.type === LiquidFillChart) {
    const val = typeof p.valueField === "string" ? p.valueField : "value";
    const liqRows =
      data.length > 0
        ? data
        : [
            {
              label: typeof p.label === "string" ? p.label : "Level",
              [val]: typeof p.value === "number" ? p.value : 0.64
            }
          ];
    return {
      ...(id ? { id } : {}),
      kind: "liquidFill",
      ...(title ? { title } : {}),
      ...(p.shape === "circle" || p.shape === "rect" || p.shape === "diamond"
        ? { liquidShape: p.shape }
        : {}),
      ...(typeof p.max === "number" ? { max: p.max } : {}),
      data: liqRows,
      series: [{ id: val, mark: "liquidFill", key: val }]
    };
  }

  if (element.type === CalendarPieChart) {
    const dateField = typeof p.dateField === "string" ? p.dateField : "date";
    const sample = data[0] ?? {};
    const sliceKeys =
      Array.isArray(p.sliceFields) && p.sliceFields.length > 0
        ? (p.sliceFields as readonly string[])
        : Object.keys(sample).filter((k) => k !== dateField && typeof sample[k] === "number");
    return {
      ...(id ? { id } : {}),
      kind: "calendarPie",
      ...(title ? { title } : {}),
      data,
      x: { field: dateField },
      series: (sliceKeys.length > 0 ? sliceKeys : ["value"]).map((k) => ({
        id: k,
        mark: "calendarPie",
        key: k
      }))
    };
  }

  if (element.type === CartesianGraphChart) {
    const nodes = Array.isArray(p.nodes) ? p.nodes : [];
    const links = Array.isArray(p.links) ? p.links : [];
    return {
      ...(id ? { id } : {}),
      kind: "cartesianGraph",
      ...(title ? { title } : {}),
      data: [],
      graph: { nodes, links } as ChartSpec["graph"],
      series: [{ id: "degree", mark: "cartesianGraph", key: "value" }]
    };
  }

  if (element.type === OrthogonalTreeChart) {
    const hierarchyRoot =
      (p.root as ChartSpec["hierarchyRoot"]) ?? { name: "Root", children: [] };
    return {
      ...(id ? { id } : {}),
      kind: "orthogonalTree",
      ...(p.orientation === "vertical" || p.orientation === "horizontal"
        ? { layout: p.orientation }
        : {}),
      ...(title ? { title } : {}),
      data: [],
      hierarchyRoot,
      series: [{ id: "value", mark: "orthogonalTree", key: "value" }]
    };
  }

  if (element.type === SpeedometerGaugeChart) {
    const val = typeof p.valueField === "string" ? p.valueField : "value";
    const gaugeRows =
      data.length > 0
        ? data
        : [
            {
              label: typeof p.label === "string" ? p.label : "Speed",
              [val]: typeof p.value === "number" ? p.value : 148
            }
          ];
    return {
      ...(id ? { id } : {}),
      kind: "speedometerGauge",
      ...(title ? { title } : {}),
      ...(typeof p.min === "number" ? { min: p.min } : {}),
      ...(typeof p.max === "number" ? { max: p.max } : {}),
      data: gaugeRows,
      series: [
        {
          id: val,
          mark: "speedometerGauge",
          key: val,
          ...(typeof p.unit === "string" ? { unit: p.unit } : {})
        }
      ]
    };
  }

  if (element.type === GradeGaugeChart) {
    const val = typeof p.valueField === "string" ? p.valueField : "value";
    const gaugeRows =
      data.length > 0
        ? data
        : [
            {
              label: typeof p.label === "string" ? p.label : "Rating",
              [val]: typeof p.value === "number" ? p.value : 82
            }
          ];
    return {
      ...(id ? { id } : {}),
      kind: "gradeGauge",
      ...(title ? { title } : {}),
      ...(typeof p.min === "number" ? { min: p.min } : {}),
      ...(typeof p.max === "number" ? { max: p.max } : {}),
      ...(Array.isArray(p.bands)
        ? { gradeBands: p.bands as ChartSpec["gradeBands"] }
        : {}),
      data: gaugeRows,
      series: [{ id: val, mark: "gradeGauge", key: val }]
    };
  }

  if (element.type === Map3DChart) {
    const regionField = typeof p.regionField === "string" ? p.regionField : "code";
    const valueField = typeof p.valueField === "string" ? p.valueField : "value";
    return {
      ...(id ? { id } : {}),
      kind: "map3d",
      ...(title ? { title } : {}),
      ...(typeof p.yawDeg === "number" ? { yawDeg: p.yawDeg } : {}),
      ...(typeof p.pitchDeg === "number" ? { pitchDeg: p.pitchDeg } : {}),
      ...(typeof p.showLabels === "boolean" ? { showLabels: p.showLabels } : {}),
      ...(Array.isArray(p.features)
        ? { geoFeatures: p.features as ChartSpec["geoFeatures"] }
        : {}),
      data,
      x: { field: regionField },
      series: [{ id: valueField, mark: "map3d", key: valueField }]
    };
  }

  if (element.type === Polygons3DChart) {
    const heightField = typeof p.heightField === "string" ? p.heightField : "height";
    const labelField = typeof p.labelField === "string" ? p.labelField : "label";
    return {
      ...(id ? { id } : {}),
      kind: "polygons3d",
      ...(title ? { title } : {}),
      zField: heightField,
      ...(typeof p.yawDeg === "number" ? { yawDeg: p.yawDeg } : {}),
      ...(typeof p.pitchDeg === "number" ? { pitchDeg: p.pitchDeg } : {}),
      ...(Array.isArray(p.polygons)
        ? { polygons3d: p.polygons as ChartSpec["polygons3d"] }
        : {}),
      data,
      x: { field: labelField },
      series: [
        {
          id: heightField,
          mark: "polygons3d",
          key: heightField,
          ...(typeof p.categoryField === "string" ? { categoryKey: p.categoryField } : {})
        }
      ]
    };
  }

  if (element.type === Graph3DChart) {
    const nodes = Array.isArray(p.nodes) ? p.nodes : [];
    const links = Array.isArray(p.links) ? p.links : [];
    return {
      ...(id ? { id } : {}),
      kind: "graph3d",
      ...(title ? { title } : {}),
      ...(typeof p.yawDeg === "number" ? { yawDeg: p.yawDeg } : {}),
      ...(typeof p.pitchDeg === "number" ? { pitchDeg: p.pitchDeg } : {}),
      ...(typeof p.showLabels === "boolean" ? { showLabels: p.showLabels } : {}),
      data: [],
      graph: { nodes, links } as ChartSpec["graph"],
      series: [{ id: "value", mark: "graph3d", key: "value" }]
    };
  }

  if (element.type === DagChart || element.type === ExecutionGraph) {
    const nodes = Array.isArray(p.nodes) ? p.nodes : [];
    const links = Array.isArray(p.links) ? p.links : [];
    return {
      ...(id ? { id } : {}),
      kind: "dag",
      ...(title ? { title } : {}),
      ...(typeof p.description === "string" ? { description: p.description } : {}),
      ...(p.orientation === "horizontal" || p.orientation === "vertical"
        ? { dagOrientation: p.orientation }
        : {}),
      data: [],
      graph: { nodes, links } as ChartSpec["graph"],
      series: [{ id: "value", mark: "dag", key: "value", label: "Stage Weight" }]
    };
  }

  if (element.type === RocPrChart) {
    const labelField = typeof p.labelField === "string" ? p.labelField : "label";
    const scoreField = typeof p.scoreField === "string" ? p.scoreField : "score";
    return {
      ...(id ? { id } : {}),
      kind: "rocPr",
      ...(title ? { title } : {}),
      ...(typeof p.description === "string" ? { description: p.description } : {}),
      ...(p.mode === "roc" || p.mode === "pr" || p.mode === "both" ? { rocMode: p.mode } : {}),
      data,
      x: { field: labelField },
      series: [
        {
          id: scoreField,
          mark: "rocPr",
          key: scoreField,
          categoryKey: labelField,
          label: "Predicted Probability"
        }
      ]
    };
  }

  if (element.type === CalibrationChart) {
    const labelField = typeof p.labelField === "string" ? p.labelField : "label";
    const scoreField = typeof p.scoreField === "string" ? p.scoreField : "score";
    return {
      ...(id ? { id } : {}),
      kind: "calibration",
      ...(title ? { title } : {}),
      ...(typeof p.description === "string" ? { description: p.description } : {}),
      ...(typeof p.bins === "number" ? { calibrationBins: p.bins } : {}),
      data,
      x: { field: labelField },
      series: [
        {
          id: scoreField,
          mark: "calibration",
          key: scoreField,
          categoryKey: labelField,
          label: "Predicted Probability"
        }
      ]
    };
  }

  if (element.type === ConfusionMatrix || element.type === ConfusionMatrixChart) {
    const actualField = typeof p.actualField === "string" ? p.actualField : "actual";
    const predictedField = typeof p.predictedField === "string" ? p.predictedField : "predicted";
    const countField = typeof p.countField === "string" ? p.countField : "count";
    return {
      ...(id ? { id } : {}),
      kind: "confusionMatrix",
      ...(title ? { title } : {}),
      ...(typeof p.description === "string" ? { description: p.description } : {}),
      ...(p.normalize === "none" || p.normalize === "row" || p.normalize === "total"
        ? { confusionNormalize: p.normalize }
        : {}),
      ...(Array.isArray(p.classLabels)
        ? { classLabels: p.classLabels as readonly string[] }
        : {}),
      data,
      x: { field: actualField },
      series: [
        {
          id: countField,
          mark: "confusionMatrix",
          key: countField,
          yField: predictedField,
          label: "Predictions"
        }
      ]
    };
  }

  if (element.type === HorizonChart) {
    const xField = typeof p.xField === "string" ? p.xField : "time";
    const fields = Array.isArray(p.fields)
      ? (p.fields as readonly unknown[]).filter((f): f is string => typeof f === "string")
      : typeof p.valueField === "string"
        ? [p.valueField]
        : ["value"];
    return {
      ...(id ? { id } : {}),
      kind: "horizon",
      ...(title ? { title } : {}),
      ...(typeof p.description === "string" ? { description: p.description } : {}),
      ...(typeof p.bands === "number" ? { horizonBands: p.bands } : {}),
      ...(typeof p.baseline === "number" || p.baseline === "mean"
        ? { horizonBaseline: p.baseline }
        : {}),
      data,
      x: { field: xField },
      series: fields.map((f) => ({
        id: f,
        mark: "horizon" as const,
        key: f,
        label: humanizeKey(f)
      }))
    };
  }

  if (element.type === EventStrip || element.type === StatusTimelineChart) {
    const startField = typeof p.startField === "string" ? p.startField : "start";
    const endField = typeof p.endField === "string" ? p.endField : "end";
    const laneField = typeof p.laneField === "string" ? p.laneField : "lane";
    const severityField = typeof p.severityField === "string" ? p.severityField : "severity";
    return {
      ...(id ? { id } : {}),
      kind: "eventStrip",
      ...(title ? { title } : {}),
      ...(typeof p.description === "string" ? { description: p.description } : {}),
      eventEndField: endField,
      eventSeverityField: severityField,
      data,
      x: { field: startField },
      series: [
        {
          id: startField,
          mark: "eventStrip",
          key: startField,
          yField: laneField,
          label: humanizeKey(startField)
        }
      ]
    };
  }

  if (element.type === QuantileHeatmap) {
    const xField = typeof p.xField === "string" ? p.xField : "time";
    const latencyField = typeof p.latencyField === "string" ? p.latencyField : "latency";
    const countField = typeof p.countField === "string" ? p.countField : "count";
    return {
      ...(id ? { id } : {}),
      kind: "quantileHeatmap",
      ...(title ? { title } : {}),
      ...(typeof p.description === "string" ? { description: p.description } : {}),
      ...(typeof p.buckets === "number" ? { quantileBuckets: p.buckets } : {}),
      ...(p.scale === "linear" || p.scale === "log" ? { quantileScale: p.scale } : {}),
      data,
      x: { field: xField },
      series: [
        {
          id: latencyField,
          mark: "quantileHeatmap",
          key: latencyField,
          sizeKey: countField,
          ...(typeof p.unit === "string" ? { unit: p.unit } : { unit: "ms" }),
          label: humanizeKey(latencyField)
        }
      ]
    };
  }

  if (element.type === SloBurnChart) {
    const xField = typeof p.xField === "string" ? p.xField : "time";
    const errField =
      typeof p.errorRateField === "string"
        ? p.errorRateField
        : typeof p.errorsField === "string"
          ? p.errorsField
          : "errorRate";
    const totalField = typeof p.totalField === "string" ? p.totalField : "total";
    return {
      ...(id ? { id } : {}),
      kind: "sloBurn",
      ...(title ? { title } : {}),
      ...(typeof p.description === "string" ? { description: p.description } : {}),
      ...(typeof p.sloTarget === "number" ? { sloTarget: p.sloTarget } : {}),
      ...(typeof p.fastBurnThreshold === "number"
        ? { fastBurnThreshold: p.fastBurnThreshold }
        : {}),
      ...(typeof p.slowBurnThreshold === "number"
        ? { slowBurnThreshold: p.slowBurnThreshold }
        : {}),
      data,
      x: { field: xField },
      series: [
        {
          id: errField,
          mark: "sloBurn",
          key: errField,
          sizeKey: totalField,
          label: humanizeKey(errField)
        }
      ]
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

type StreamedSpec = Partial<ChartSpec<Record<string, unknown>>>;

/**
 * Drops the parts of a partial spec that are still being written. JSON arrives in order, so only the
 * last key can be unfinished. Drawing it early would flash errors and unstacked series.
 */
function settleStreamedSpec(spec: StreamedSpec): StreamedSpec {
  const lastKey = Object.keys(spec).at(-1) as keyof StreamedSpec | undefined;
  if (!lastKey || lastKey === "title") return spec;

  if (lastKey === "data" && Array.isArray(spec.data)) {
    return { ...spec, data: spec.data.slice(0, -1) };
  }
  if (lastKey === "series" && Array.isArray(spec.series)) {
    const settled = spec.series.slice(0, -1);
    const first = spec.series[0];
    // A lone series is drawn as soon as its key names a real field
    const firstIsUsable =
      typeof first?.key === "string" && (spec.data?.some((row) => String(first.key) in row) ?? false);
    return { ...spec, series: settled.length === 0 && first && firstIsUsable ? [first] : settled };
  }

  const { [lastKey]: _unfinished, ...rest } = spec;
  return rest;
}

export function StreamingChart(props: StreamingChartProps): React.ReactElement {
  const parsed = useMemo(() => parseStreamingChartSpec(props.partialJson), [props.partialJson]);
  const streamed = useMemo(
    () => (parsed.spec && !parsed.complete ? settleStreamedSpec(parsed.spec) : parsed.spec),
    [parsed]
  );
  const series = Array.isArray(streamed?.series) ? streamed.series : [];
  // Rows without a series are a spec error, so hold them back until one arrives
  const hasSeries = series.length > 0;
  const fallbackSpec: ChartSpec<Record<string, unknown>> = {
    kind: streamed?.kind ?? "cartesian",
    ...(streamed?.title ? { title: streamed.title } : { title: "Streaming Chart…" }),
    data: hasSeries && Array.isArray(streamed?.data) ? streamed.data : [],
    ...(streamed?.x ? { x: streamed.x } : {}),
    ...(streamed?.y ? { y: streamed.y } : {}),
    series: hasSeries
      ? series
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
  readonly syncLegend?: boolean;
}

function DashboardGridInner(props: DashboardGridProps): React.ReactElement {
  const cols = Math.max(1, Math.min(12, props.spec.columns ?? 12));
  const dashboardDigest = useMemo(() => computeDashboardDigest(props.spec), [props.spec]);
  const dashboard = useChartDashboard();
  const filters = dashboard?.filters ?? props.spec.sharedFilters ?? [];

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
                filters.every((f) => matchesFilterPredicate(row, f))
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

export function DashboardGrid(props: DashboardGridProps): React.ReactElement {
  const outerDashboard = useChartDashboard();
  if (outerDashboard) {
    return <DashboardGridInner {...props} />;
  }
  return (
    <ChartDashboardProvider
      defaultFilters={props.spec.sharedFilters ?? []}
      {...(props.syncLegend !== undefined ? { syncLegend: props.syncLegend } : {})}
    >
      <DashboardGridInner {...props} />
    </ChartDashboardProvider>
  );
}
