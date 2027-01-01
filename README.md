```text
                      _   _
|        *           | | (_)
|   /\  /      __ _  | |  _   _ __ ___    _ __ ___     ___   _ __   ___   _ __
|  /  \/      / _` | | | | | | '_ ` _ \  | '_ ` _ \   / _ \ | '__| / __| | '_ \
| /          | (_| | | | | | | | | | | | | | | | | | |  __/ | |   | (__  | | | |
+---------    \__, | |_| |_| |_| |_| |_| |_| |_| |_|  \___| |_|    \___| |_| |_|
               __/ |
              |___/
```

[![@glimmercn/react on npm](https://img.shields.io/npm/v/%40glimmercn%2Freact?label=%40glimmercn%2Freact)](https://www.npmjs.com/package/@glimmercn/react)
[![@glimmercn/primitives on npm](https://img.shields.io/npm/v/%40glimmercn%2Fprimitives?label=%40glimmercn%2Fprimitives)](https://www.npmjs.com/package/@glimmercn/primitives)
[![@glimmercn/digest on npm](https://img.shields.io/npm/v/%40glimmercn%2Fdigest?label=%40glimmercn%2Fdigest)](https://www.npmjs.com/package/@glimmercn/digest)
[![@glimmercn/cli on npm](https://img.shields.io/npm/v/%40glimmercn%2Fcli?label=%40glimmercn%2Fcli)](https://www.npmjs.com/package/@glimmercn/cli)

**Zero-bloat, strict-TypeScript TSX replacement for D3.js and Recharts, engineered for humans and AI agents.**

Compose charts in React, or describe them as JSON. Either way, each chart can embed a compact, machine-readable digest of what it shows.

[Live Storybook](https://dbrrt.github.io/glimmercn/) · [Gallery](#gallery) · [Quick start](#quick-start) · [For AI agents](#for-ai-agents) · [Packages](#packages)

```tsx
import { Grid, Legend, LineChart, LineSeries, ReferenceLine, Tooltip, XAxis, YAxis } from "@glimmercn/react";

const data = [
  { month: "Jan", revenue: 124_500, cost: 82_000 },
  { month: "Feb", revenue: 138_200, cost: 85_400 },
  { month: "Mar", revenue: 131_800, cost: 87_900 }
  // …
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
  <img src="docs/screenshots/line.png" width="720" alt="Line chart of monthly revenue and operating cost with a target run-rate reference line" />
</p>

<p align="center"><sub>The same chart with twelve months of data.</sub></p>

## Gallery

Fifteen of the more complex components. Select one to open its live story.

<table>
  <tr>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/micro-multi-chart-dashboardgrid--four-panel-executive-grid"><img src="docs/screenshots/dashboard-grid.png" alt="DashboardGrid: coordinated multi-chart panels" /></a>
      <br /><b>DashboardGrid</b><br /><sub>Coordinated multi-chart panels</sub>
    </td>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/hierarchical-flow-sankeychart--token-routing-sankey"><img src="docs/screenshots/sankey.png" alt="SankeyChart: cycle-safe flow layout" /></a>
      <br /><b>SankeyChart</b><br /><sub>Cycle-safe flow layout</sub>
    </td>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/hierarchical-flow-chordchart--microservice-traffic-chord"><img src="docs/screenshots/chord.png" alt="ChordChart: traffic matrix between groups" /></a>
      <br /><b>ChordChart</b><br /><sub>Traffic matrix between groups</sub>
    </td>
  </tr>
  <tr>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/hierarchical-flow-sunburstchart--radial-hierarchy-sunburst"><img src="docs/screenshots/sunburst.png" alt="SunburstChart: radial hierarchy partition" /></a>
      <br /><b>SunburstChart</b><br /><sub>Radial hierarchy partition</sub>
    </td>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/hierarchical-flow-circlepackingchart--nested-module-enclosures"><img src="docs/screenshots/circle-packing.png" alt="CirclePackingChart: nested circle enclosures" /></a>
      <br /><b>CirclePackingChart</b><br /><sub>Nested circle enclosures</sub>
    </td>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/hierarchical-flow-treechart--horizontal-execution-tree"><img src="docs/screenshots/tree.png" alt="TreeChart: horizontal or vertical node-link tree" /></a>
      <br /><b>TreeChart</b><br /><sub>Horizontal or vertical node-link tree</sub>
    </td>
  </tr>
  <tr>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/hierarchical-flow-treemapchart--squarified-bundle-tree"><img src="docs/screenshots/treemap.png" alt="TreemapChart: squarified area layout" /></a>
      <br /><b>TreemapChart</b><br /><sub>Squarified area layout</sub>
    </td>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/statistical-financial-violinchart-ridgelinechart--mirrored-kde-violin-with-iqr"><img src="docs/screenshots/violin.png" alt="ViolinChart: mirrored kde with iqr" /></a>
      <br /><b>ViolinChart</b><br /><sub>Mirrored KDE with IQR</sub>
    </td>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/statistical-financial-candlestickchart--daily-ohlc-candlesticks"><img src="docs/screenshots/candlestick.png" alt="CandlestickChart: daily ohlc price action" /></a>
      <br /><b>CandlestickChart</b><br /><sub>Daily OHLC price action</sub>
    </td>
  </tr>
  <tr>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/cartesian-composedchart--dual-axis-revenue-and-margin"><img src="docs/screenshots/composed.png" alt="ComposedChart: mixed marks on dual axes" /></a>
      <br /><b>ComposedChart</b><br /><sub>Mixed marks on dual axes</sub>
    </td>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/cartesian-bubblechart--multivariate-portfolio-bubbles"><img src="docs/screenshots/bubble.png" alt="BubbleChart: multivariate scatter with sized marks" /></a>
      <br /><b>BubbleChart</b><br /><sub>Multivariate scatter with sized marks</sub>
    </td>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/radial-proportional-radarchart--multi-polygon-benchmark"><img src="docs/screenshots/radar.png" alt="RadarChart: multi-polygon comparison" /></a>
      <br /><b>RadarChart</b><br /><sub>Multi-polygon comparison</sub>
    </td>
  </tr>
  <tr>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/statistical-financial-calendarchart--half-year-activity-matrix"><img src="docs/screenshots/calendar.png" alt="CalendarChart: daily activity matrix" /></a>
      <br /><b>CalendarChart</b><br /><sub>Daily activity matrix</sub>
    </td>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/statistical-financial-heatmapchart--deployment-intensity-matrix"><img src="docs/screenshots/heatmap.png" alt="HeatmapChart: two-dimensional intensity matrix" /></a>
      <br /><b>HeatmapChart</b><br /><sub>Two-dimensional intensity matrix</sub>
    </td>
    <td width="33%" align="center">
      <a href="https://dbrrt.github.io/glimmercn/?path=/story/micro-multi-chart-facetgrid--regional-small-multiples"><img src="docs/screenshots/facet-grid.png" alt="FacetGrid: small multiples" /></a>
      <br /><b>FacetGrid</b><br /><sub>Small multiples</sub>
    </td>
  </tr>
</table>

[Browse every component in Storybook →](https://dbrrt.github.io/glimmercn/)

## Features

- **Composable TSX:** build charts from axes, grids, series, tooltips, legends, and reference marks.
- **JSON specs:** render a serializable `ChartSpec` with `<Chart spec={...} />`, or convert it to source with `specToTsx()`.
- **Own math engine:** scales, curves, layouts, and color live in `@glimmercn/primitives`, which has no runtime dependencies.
- **Large datasets:** LTTB downsampling, a 2D spatial index, and canvas series.
- **Accessible:** keyboard navigation, live announcements, and high-contrast and CVD-safe themes.
- **Self-healing diagnostics:** a mistyped field returns a suggestion and a JSON patch that fixes it.

## Quick start

Install `@glimmercn/react` (requires React 18 or 19):

```bash
npm install @glimmercn/react
```

Or clone the repository to run Storybook locally:

```bash
git clone https://github.com/dbrrt/glimmercn.git
cd glimmercn
npm install
npm run storybook
```

Storybook opens at <http://localhost:6006>.

## Components

| Family | Components |
| --- | --- |
| Cartesian | `LineChart` `AreaChart` `BarChart` `ScatterChart` `BubbleChart` `LollipopChart` `DumbbellChart` `SlopeChart` `ComposedChart` |
| Statistical and financial | `HistogramChart` `BoxPlotChart` `ViolinChart` `RidgelineChart` `BeeswarmChart` `RaincloudChart` `CalendarChart` `CandlestickChart` `WaterfallChart` `HeatmapChart` |
| Stock suite | `StockChart` `OhlcChart` `HeikinAshiChart` `KagiChart` `RenkoChart` |
| Radial and proportional | `PieChart` `DonutChart` `PolarAreaChart` `WaffleChart` `UnitChart` `GaugeChart` `RadarChart` `RadialBarChart` `FunnelChart` |
| Hierarchy and flow | `TreemapChart` `SunburstChart` `IcicleChart` `FlameChart` `CirclePackingChart` `TreeChart` `SankeyChart` `ChordChart` |
| Maps and scheduling | `MapChart` `GeoChart` `GanttChart` |
| Micro, multi-chart, and dashboard | `Sparkline` `BulletChart` `FacetGrid` `DashboardGrid` `ChartDashboardProvider` `KpiCard` `DataGrid` `ChartExportToolbar` |
| Spec-driven | `Chart` `StreamingChart` |

**Themes:** `light`, `dark`, `high-contrast`, and `cvd-safe`, set with the `theme` prop.

**Keyboard:** focus a chart, then use <kbd>←</kbd> <kbd>→</kbd> to move between points, <kbd>↑</kbd> <kbd>↓</kbd> to switch series, <kbd>Home</kbd> <kbd>End</kbd> to jump, <kbd>Enter</kbd> to pin the tooltip, and <kbd>Esc</kbd> to clear it.

## For AI agents

### Describe a chart as JSON

```tsx
import { Chart } from "@glimmercn/react";
import type { ChartSpec } from "@glimmercn/digest";

const spec: ChartSpec = {
  kind: "cartesian",
  title: "Revenue",
  data: [
    { month: "Jan", revenue: 124_500 },
    { month: "Feb", revenue: 138_200 },
    { month: "Mar", revenue: 131_800 }
  ],
  x: { field: "month" },
  series: [{ mark: "line", key: "revenue", label: "Revenue" }]
};

export const Revenue = () => <Chart spec={spec} />;
```

### Repair a broken spec

If the series key above were `"revnue"`, `validateChartSpec(spec)` would return a `repairedSpec` and this diagnostic:

```json
{
  "code": "GLIMMER_MISSING_FIELD_KEY",
  "severity": "error",
  "path": "/series/0/key",
  "message": "Series 'Revenue' references missing key 'revnue'.",
  "suggestion": "Did you mean field 'revenue'? Available numeric keys: ['revenue'].",
  "patch": [{ "op": "replace", "path": "/series/0/key", "value": "revenue" }]
}
```

### Read a chart without seeing it

A `ChartDigest` summarizes a chart's domains, extremes, trends, outliers, and diagnostics. Digests for the bundled fixtures are all under 2 KB. Charts embed theirs in a `<script data-glimmer-digest>` tag.

### Preview in the terminal

```bash
npm run glimmer -- preview --list
npm run glimmer -- preview line-multi-series --format braille
npm run glimmer -- preview sankey-energy-flow --format svg --out sankey.svg
npm run glimmer -- validate spec.json
```

### Connect over MCP

`npm run -s glimmer -- mcp` starts a JSON-RPC 2.0 MCP server with these tools:

| Tool | Purpose |
| --- | --- |
| `glimmer_validate_spec` | Validate and repair a spec, and return equivalent TSX |
| `glimmer_preview_chart` | Render a spec or fixture to Braille, a digest, and SVG |
| `glimmer_inspect_dom` | Extract digests from rendered HTML |
| `glimmer_recommend_chart` | Recommend chart specs for sample data |

## Packages

| Package | npm | Role |
| --- | --- | --- |
| [`@glimmercn/primitives`](packages/primitives) | [![npm](https://img.shields.io/npm/v/%40glimmercn%2Fprimitives)](https://www.npmjs.com/package/@glimmercn/primitives) | Math and geometry: 13 scales, 9 curve types, Gaussian KDE, OKLCH and CVD-safe color, ticks, LTTB, spatial index, and hierarchy, Sankey, and chord layouts |
| [`@glimmercn/react`](packages/react) | [![npm](https://img.shields.io/npm/v/%40glimmercn%2Freact)](https://www.npmjs.com/package/@glimmercn/react) | Composable chart components and `<Chart spec>` |
| [`@glimmercn/digest`](packages/digest) | [![npm](https://img.shields.io/npm/v/%40glimmercn%2Fdigest)](https://www.npmjs.com/package/@glimmercn/digest) | `ChartSpec` schema, `ChartDigest`, diagnostics, `specToTsx()`, and `profileDataset()` |
| [`@glimmercn/cli`](packages/cli) | [![npm](https://img.shields.io/npm/v/%40glimmercn%2Fcli)](https://www.npmjs.com/package/@glimmercn/cli) | Headless SVG and Braille previewer, and MCP server |

## Development

```bash
npm run typecheck         # Strict TypeScript build
npm test                  # Vitest suites
npm run storybook         # Component docs at http://localhost:6006
npm run build:storybook   # Static docs in storybook-static/
npm run preview:charts    # Human and AI-agent workbench at http://localhost:5173
```

Pushes to `main` are typechecked, tested, and deployed to [GitHub Pages](https://dbrrt.github.io/glimmercn/).
