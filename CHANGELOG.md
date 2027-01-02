# Changelog

Notable changes to glimmercn are recorded here. The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added

- **primitives, react, digest, cli, storybook:** Added Cartography/TopoJSON (Waves 51–53), Sugiyama Layered Execution DAG + `GraphTopologyDigest` (Waves 57–59), and Scientific & ML Evaluation Suite (Waves 64–65): Equal Earth (`equalEarth`), Albers USA (`albersUsa`), and `naturalEarth1` geo projections, zero-DOM quantized TopoJSON arc decoder & reversed-arc (`~idx`) mesh stitcher (`decodeTopoJson`), `topology` / `topologyObject` support on `MapChart` plus `ChoroplethMap` and `BubbleMap` components, `computeGraphTopologyDigest` (`ChartDigest.topology` with node/edge/connected-component counts, DAG check, and top-10 degree hubs), Sugiyama layered `<DagChart>` (`ExecutionGraph`) with cycle breaking and barycentric crossing reduction, `<RocPrChart>` (`computeRocPrMetrics` with ROC AUC, PR AUC, and optimal F1 threshold), `<CalibrationChart>` (`computeCalibrationBins` reliability diagram with ECE and Brier score), and `<ConfusionMatrix>` (`computeConfusionMatrixSummary` multi-class accuracy, macro-precision/recall/F1, and top error pairs), complete with `ChartDigest.mlMetrics`, `extractChartSpec` / `<Chart spec>` / `specToTsx` round-trips, preview fixtures, terminal Braille renderers, and Storybook stories.
- **primitives, react, digest, cli, storybook:** Added Apache ECharts & ECharts-GL custom, v6, and 3D parity suite (Waves 38–46): `BumpChart`, `PolarLineChart`, `BarRaceChart`, `HalfDonutChart`, `NestedPieChart`, `EffectScatterChart`, `ScatterRegressionChart`, `SingleAxisScatterChart`, `ScatterMatrixChart`, `HexbinChart`, `PolarHeatmapChart`, `CircularGraphChart`, `RadialTreeChart`, `RingGaugeChart`, `PictorialBarChart`, `ThemeRiverChart`, `MatrixChart`, `CyclePlotChart`, `Scatter3DChart`, `Line3DChart`, `Surface3DChart`, `Bar3DGridChart`, `Globe3DChart`, `FlowFieldChart`, `LinesChart`, `ProfileChart`, `ErrorBarChart`, `ProfitChart`, `ContourChart`, `StageChart`, `SegmentedDonutChart`, `LiquidFillChart`, `CalendarPieChart`, `CartesianGraphChart`, `OrthogonalTreeChart`, `SpeedometerGaugeChart`, `GradeGaugeChart`, `Map3DChart`, `Polygons3DChart`, and `Graph3DChart`.
- **react, digest, storybook:** Added Wave A cross-chart interactivity, brushing & linked dashboards: `ChartDashboardProvider` (`useChartDashboard`, `useRequiredChartDashboard`, controlled/uncontrolled selection, shared filters, `rangeSyncId` synchronization, and `syncLegend` sharing), interactive `<Brush syncId="..." />` range selector across cartesian charts, `StockChart`, and `GanttChart`, linked `linkField` selection/filtering across `CartesianCharts`, `MapChart`, `GanttChart`, `KpiCard`, `DataGrid`, and `DashboardGrid`, legend solo-series (Alt/Meta/Shift-click or double-click) with `"Show all"` reset, `matchesFilterPredicate()` in `@glimmercn/digest`, and chart export utilities (`serializeChartSvg`, `exportChartCsv`, `extractDigestFromElement`, `exportChartPng`, `exportChartSvgFile`, `exportChartCsvFile`, and `<ChartExportToolbar />`).
- **primitives, react, digest, cli, storybook:** Enhanced `GanttChart` with drag-to-move/resize (`onTaskChange` callback), timeline navigator minimap with draggable window handles (`showNavigator`), multi-column super/sub grid axis headers, and `viewMode="resource"` grouping multiple tasks per resource row.
- **primitives, react, digest, cli, storybook:** Enhanced `MapChart` with marker clustering (`clusterMarkers`), wheel and double-click zoom, logarithmic (`colorAxisScale="log"`) and stepped (`colorAxisScale="stepped"`, `colorAxisSteps`) color axes and legends, IDW interpolated geo heatmaps (`mode="interpolatedHeatmap"` / `"geoheatmap"`), and hub-and-spoke / spiderfied marker maps (`mode="spiderMap"` / `"spider"`).
- **primitives, react, digest, cli, storybook:** Enhanced `StockChart` with a volume pane (`showVolume`), OHLC data grouping (`day`, `week`, `month`), multi-symbol percentage comparison (`compareSeries`), and 10 additional technical indicators (`stochastic`, `cci`, `atr`, `psar`, `ichimoku`, `pivotPoints`, `awesomeOscillator`, `accelerationBands`, `obv`, `cumulativeSum`).
- **react, digest, cli, storybook:** Added `BeeswarmChart`, `RaincloudChart`, `IcicleChart` (with `FlameChart` flame-graph mode and click-to-zoom subtree navigation), `WaffleChart`, `UnitChart` (`pictogram` and `parliament` variants), and `PolarAreaChart`, along with `ChartSpec` kinds, fixtures, `specToTsx()`, and Braille previews.
- **react:** Cartesian charts: `StreamgraphChart`, `RangeAreaChart`, `ColumnRangeChart`, `ParetoChart`, `VariwideChart`, `MarimekkoChart`, `WindbarbChart`, `VectorChart`, `ParallelCoordinatesChart`, `TilemapChart`, `TimelineChart`, and `Bar3DChart`.
- **react:** Proportional and graph charts: `PyramidChart`, `VariablePieChart`, `Pie3DChart`, `VennChart`, `WordCloudChart`, `PictorialChart`, `PackedBubbleChart`, `NetworkGraph`, `OrganizationChart`, `ArcDiagramChart`, `DependencyWheelChart`, and `DrilldownChart`.
- **react:** Stock charts: `StockChart`, `OhlcChart`, `HeikinAshiChart`, `KagiChart`, and `RenkoChart`.
- **react:** `MapChart` (also exported as `GeoChart`), `GanttChart`, `KpiCard`, and `DataGrid`.
- **primitives:** `geo` module with map projections, paths, centroids, and bundled world regions.
- **primitives:** `indicators` module with SMA, EMA, Bollinger Bands, RSI, MACD, VWAP, Heikin-Ashi, Kagi, Renko, and point-and-figure calculations.
- **primitives:** `layout` module with force graph, packed bubble, organization, Venn, word cloud, streamgraph, tilemap, and Gantt layouts.
- **digest, cli:** Chart spec kinds, fixtures, `specToTsx()` output, and Braille previews for the new charts.
- **storybook:** Stories for the new core, stock, map, Gantt, and dashboard components.
- **docs:** README gallery with screenshots, quick start, and AI-agent guide.
- **react:** `BubbleChart`, `LollipopChart`, `DumbbellChart`, `SlopeChart`, `ViolinChart`, `RidgelineChart`, `CalendarChart`, `CirclePackingChart`, `TreeChart`, `ChordChart`, and `GaugeChart`.
- Initial chart library, digest, CLI, previewers, and Storybook site.

### Fixed

- **digest:** `parseStreamingChartSpec()` falls back to the last complete value when a chunk is cut inside a key, number, or literal, and no longer reports partial numbers.
- **react:** `WordCloudChart` reads the `text` field and `VectorChart` the `length` field by default, instead of showing a missing-field diagnostic.
- **react:** `StreamingChart` holds back unfinished rows and series instead of flashing errors while a spec streams in.
- **storybook:** The streaming chart story stops when the spec is complete instead of looping.
- **react, primitives:** Overlapping axes, legends, diagnostics, and tooltips.
- **storybook:** Tables in MDX docs render correctly.
