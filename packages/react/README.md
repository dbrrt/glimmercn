# @glimmercn/react

[![@glimmercn/react on npm](https://img.shields.io/npm/v/%40glimmercn%2Freact?label=%40glimmercn%2Freact)](https://www.npmjs.com/package/@glimmercn/react)

Composable React TSX chart components and declarative `<Chart spec>` engine for humans and AI agents.

[Live Storybook](https://dbrrt.github.io/glimmercn/) · [GitHub Repository](https://github.com/dbrrt/glimmercn)

## Install

Requires `react` and `react-dom` (`^18.0.0 || ^19.0.0`):

```bash
npm install @glimmercn/react
```

## Quick start

### Composable TSX

```tsx
import {
  Grid,
  Legend,
  LineChart,
  LineSeries,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis
} from "@glimmercn/react";

const data = [
  { month: "Jan", revenue: 124_500, cost: 82_000 },
  { month: "Feb", revenue: 138_200, cost: 85_400 },
  { month: "Mar", revenue: 131_800, cost: 87_900 },
  { month: "Apr", revenue: 149_000, cost: 90_200 }
];

export function RevenueChart() {
  return (
    <LineChart data={data} title="Monthly Revenue vs Operating Cost" width={720} height={350}>
      <Grid />
      <XAxis field="month" label="Month" />
      <YAxis unit="USD" format="currency-compact" />
      <LineSeries field="revenue" label="Revenue" curve="monotoneX" showDots />
      <LineSeries field="cost" label="Operating Cost" curve="monotoneX" strokeDasharray="5 4" />
      <ReferenceLine y={125_000} label="Target Run-Rate" />
      <Tooltip />
      <Legend />
    </LineChart>
  );
}
```

<p align="center">
  <img src="https://raw.githubusercontent.com/dbrrt/glimmercn/main/docs/screenshots/line.png" width="720" alt="Line chart of monthly revenue and operating cost with a target run-rate reference line" />
</p>

### Declarative JSON `ChartSpec` & streaming

Render any serializable `ChartSpec` directly, or stream partial JSON chunks from an LLM:

```tsx
import { Chart, StreamingChart } from "@glimmercn/react";
import type { ChartSpec } from "@glimmercn/digest";

const spec: ChartSpec = {
  kind: "cartesian",
  title: "Quarterly Revenue",
  data: [
    { quarter: "Q1", revenue: 394_500 },
    { quarter: "Q2", revenue: 442_100 },
    { quarter: "Q3", revenue: 468_900 }
  ],
  x: { field: "quarter" },
  series: [{ mark: "bar", key: "revenue", label: "Revenue" }]
};

export const QuarterlyRevenue = () => <Chart spec={spec} />;

export const LiveAgentChart = ({ partialJson }: { partialJson: string }) => (
  <StreamingChart chunk={partialJson} />
);
```

## Components

| Family | Components |
| --- | --- |
| Cartesian | `LineChart` `AreaChart` `BarChart` `HorizontalBarChart` `ScatterChart` `BubbleChart` `LollipopChart` `DumbbellChart` `SlopeChart` `StreamgraphChart` `RangeAreaChart` `RangeBarChart` `HorizontalRangeBarChart` `ColumnRangeChart` `ParetoChart` `VariwideChart` `MarimekkoChart` `ParallelCoordinatesChart` `TimelineChart` `TilemapChart` `WindbarbChart` `VectorChart` `Bar3DChart` `ComposedChart` |
| Statistical | `HistogramChart` `BoxPlotChart` `HorizontalBoxPlotChart` `ViolinChart` `RidgelineChart` `BeeswarmChart` `RaincloudChart` `QuadrantChart` `CalendarChart` `WaterfallChart` `HorizontalWaterfallChart` `HeatmapChart` |
| Financial & stock | `CandlestickChart` `HollowCandlestickChart` `StockChart` `OhlcChart` `HlcChart` `HeikinAshiChart` `KagiChart` `RenkoChart` |
| Radial & proportional | `PieChart` `DonutChart` `VariablePieChart` `Pie3DChart` `PolarAreaChart` `NightingaleChart` `RadialBarChart` `RadialColumnChart` `RadarChart` `RadarAreaChart` `RadarLineChart` `FunnelChart` `ConeFunnelChart` `PyramidChart` `WaffleChart` `UnitChart` `PictorialChart` `VennChart` `WordCloudChart` `GaugeChart` `LinearGaugeChart` |
| Hierarchy, graph & flow | `TreemapChart` `SunburstChart` `IcicleChart` `FlameChart` `CirclePackingChart` `PackedBubbleChart` `TreeChart` `OrganizationChart` `NetworkGraph` `ArcDiagramChart` `SankeyChart` `ChordChart` `DependencyWheelChart` `DrilldownChart` |
| Maps & scheduling | `MapChart` `GeoChart` `MapShapeChart` `MapLineChart` `MapMarkerChart` `GanttChart` |
| Micro & dashboards | `Sparkline` `BulletChart` `FacetGrid` `DashboardGrid` `ChartDashboardProvider` `KpiCard` `DataGrid` `ChartExportToolbar` `ResponsiveContainer` |
| Composable primitives | `XAxis` `YAxis` `Grid` `LineSeries` `AreaSeries` `BarSeries` `ScatterSeries` `CandlestickSeries` `CanvasSeries` `Tooltip` `Legend` `ReferenceLine` `ReferenceArea` `ReferenceDot` `Brush` |
| Spec-driven | `Chart` `StreamingChart` `extractChartSpec` `createTypedChart` |

## Themes, accessibility, and telemetry

- **Themes:** pass `theme="light"`, `"dark"`, `"high-contrast"`, `"cvd-safe"`, or `"auto"` to any chart component.
- **Keyboard navigation:** focus a chart and use <kbd>←</kbd> <kbd>→</kbd> between points, <kbd>↑</kbd> <kbd>↓</kbd> across series, <kbd>Home</kbd> <kbd>End</kbd> to jump, <kbd>Enter</kbd> to pin the tooltip, and <kbd>Esc</kbd> to dismiss.
- **Embedded `ChartDigest`:** charts embed a compact `<script type="application/json" data-glimmer-digest>` summary (domains, min/max, trends, outliers, diagnostics) so AI agents and tests can inspect rendered charts deterministically without vision screenshots.
- **Export helpers:** `serializeChartSvg`, `exportChartSvgFile`, `exportChartCsv`, `exportChartCsvFile`, and `extractDigestFromElement`.

## Related packages

| Package | Role |
| --- | --- |
| [`@glimmercn/primitives`](https://www.npmjs.com/package/@glimmercn/primitives) | Zero-dependency scales, curves, OKLCH color, KDE, projections, indicators, spatial index, and layouts |
| [`@glimmercn/digest`](https://www.npmjs.com/package/@glimmercn/digest) | `ChartSpec` schema, `ChartDigest` telemetry, self-healing diagnostics, `profileDataset()`, and `specToTsx()` |
| [`@glimmercn/cli`](https://www.npmjs.com/package/@glimmercn/cli) | Headless SSR SVG + Unicode Braille terminal previewer and MCP server |

## License

MIT
