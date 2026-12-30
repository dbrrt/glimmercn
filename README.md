# glimmercn

Zero-bloat, strict-TypeScript TSX replacement for **D3.js** (pure math & geometric primitives) and **Recharts** (composable React TSX charts) — engineered for both **humans** and **AI agents**.

- **Live Storybook Documentation**: [https://dbrrt.github.io/glimmercn/](https://dbrrt.github.io/glimmercn/)

## Packages

- **`@glimmercn/primitives`** — Pure TypeScript math & geometry engine (13 scales, 10 curve interpolators, Gaussian KDE, perceptual OKLCH & CVD-safe palettes, Wilkinson & symlog nice ticks, LTTB downsampling, 2D spatial index, squarified treemap/partition/tree/pack, cycle-safe Sankey & Chord layouts).
- **`@glimmercn/react`** — 35 composable TSX chart components (`LineChart`, `AreaChart`, `BarChart`, `ScatterChart`, `BubbleChart`, `LollipopChart`, `DumbbellChart`, `SlopeChart`, `ComposedChart`, `HistogramChart`, `BoxPlotChart`, `ViolinChart`, `RidgelineChart`, `CalendarChart`, `CandlestickChart`, `WaterfallChart`, `HeatmapChart`, `PieChart`, `DonutChart`, `GaugeChart`, `RadarChart`, `RadialBarChart`, `FunnelChart`, `TreemapChart`, `SunburstChart`, `CirclePackingChart`, `TreeChart`, `SankeyChart`, `ChordChart`, `Sparkline`, `BulletChart`, `FacetGrid`, `DashboardGrid`, `StreamingChart`) + 1:1 `<Chart spec={...} />`.
- **`@glimmercn/digest`** — Token-bounded `< 1.5 KB` `ChartDigest` telemetry, Levenshtein self-healing `DiagnosticIssue` suggestions + RFC 6902 auto-fix patches, `specToTsx()`, and `profileDataset()`.
- **`@glimmercn/cli`** — Headless SSR SVG + 2×4 Unicode Braille terminal chart previewer (`glimmer preview`) & JSON-RPC 2.0 MCP server (`glimmer mcp`).

## Development

```bash
npm install
npm run typecheck           # Strict TypeScript build across all packages
npm test                    # Run Vitest unit & integration suites
npm run storybook           # Launch Storybook docs at http://localhost:6006
npm run preview:charts      # Launch Dual Human & AI-Agent Workbench at http://localhost:5173
npm run glimmer -- preview --list
```
