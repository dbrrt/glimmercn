# @glimmercn/primitives

[![@glimmercn/primitives on npm](https://img.shields.io/npm/v/%40glimmercn%2Fprimitives?label=%40glimmercn%2Fprimitives)](https://www.npmjs.com/package/@glimmercn/primitives)

Zero-dependency, tree-shakeable TypeScript visualization math, scales, SVG path generators, OKLCH colors, spatial hit-testing, financial indicators, geographic projections, and graph/hierarchy layouts.

[Live Storybook](https://dbrrt.github.io/glimmercn/) · [GitHub Repository](https://github.com/dbrrt/glimmercn)

## Install

```bash
npm install @glimmercn/primitives
```

## Subpath exports

Import from `@glimmercn/primitives` or pull individual tree-shakeable subpaths:

| Entrypoint | Key exports |
| --- | --- |
| `@glimmercn/primitives/array` | `extent`, `quantile`, `summarizeSeries`, `niceDomain`, `niceTicks`, `bisectNearest`, `bin`, `downsampleLttb`, `kernelDensityEstimate`, `formatValue` |
| `@glimmercn/primitives/scale` | `scaleLinear`, `scalePow`, `scaleSqrt`, `scaleLog`, `scaleSymlog`, `scaleTime`, `scaleUtc`, `scaleBand`, `scalePoint`, `scaleOrdinal`, `scaleQuantize`, `scaleQuantile`, `scaleThreshold` |
| `@glimmercn/primitives/shape` | `linePath`, `areaPath`, `arcPath`, `arcCentroid`, `pieLayout`, `stackLayout`, `symbolPath`, `renderCurveCommands` |
| `@glimmercn/primitives/color` | `PALETTE_DEFAULT`, `PALETTE_CVD_SAFE`, `parseOklch`, `rgbToOklch`, `oklchToHex`, `interpolateOklch`, `contrastRatio`, `accessibleForeground`, `simulateCvd` |
| `@glimmercn/primitives/spatial` | `createSpatialIndex` (fast 2D nearest-neighbor hit-testing) |
| `@glimmercn/primitives/hierarchy` | `hierarchy`, `treemapLayout`, `partitionLayout`, `treeLayout`, `packLayout` |
| `@glimmercn/primitives/flow` | `sankeyLayout`, `sankeyLinkPath`, `chordLayout`, `chordRibbonPath` |
| `@glimmercn/primitives/geo` | `createGeoProjection`, `geoPath`, `geoCentroid`, `clusterGeoMarkers`, `spiderfyGeoMarkers`, `computeIdwGrid`, `WORLD_REGIONS_GEOJSON` |
| `@glimmercn/primitives/indicators` | `computeSMA`, `computeEMA`, `computeBollingerBands`, `computeRSI`, `computeMACD`, `computeVWAP`, `computeATR`, `computeIchimoku`, `computeHeikinAshi`, `computeKagi`, `computeRenko`, `groupOhlcBars` |
| `@glimmercn/primitives/layout` | `computeForceGraphLayout`, `computePackedBubblesLayout`, `computeOrgChartLayout`, `computeVennLayout`, `computeWordCloudLayout`, `computeStreamgraphStacks`, `computeTilemapCellPath`, `flattenGanttTasks` |

## Usage

### Scales and SVG curves

```ts
import { scaleLinear } from "@glimmercn/primitives/scale";
import { linePath } from "@glimmercn/primitives/shape";

const points = [
  { x: 0, y: 12 },
  { x: 1, y: 28 },
  { x: 2, y: 22 },
  { x: 3, y: 41 }
];

const xScale = scaleLinear({ domain: [0, 3], range: [0, 600] });
const yScale = scaleLinear({ domain: [0, 50], range: [300, 0], nice: true });

const d = linePath(points, {
  x: (p) => xScale(p.x),
  y: (p) => yScale(p.y),
  curve: "monotoneX"
});
```

### Perceptual OKLCH color & WCAG contrast

```ts
import { accessibleForeground, contrastRatio, interpolateOklch, simulateCvd } from "@glimmercn/primitives/color";

const midpoint = interpolateOklch("#2563eb", "#10b981", 0.5);
const fg = accessibleForeground(midpoint);
const ratio = contrastRatio(midpoint, fg);
const deuteranopia = simulateCvd(midpoint, "deuteranopia");
```

### LTTB downsampling & 2D spatial hit-testing

```ts
import { downsampleLttb } from "@glimmercn/primitives/array";
import { createSpatialIndex } from "@glimmercn/primitives/spatial";

const reduced = downsampleLttb(rawSeries, 500, (d) => d.timestamp, (d) => d.value);

const index = createSpatialIndex(
  reduced.map((d, i) => ({ x: i * 2, y: d.value, data: d }))
);
const nearest = index.nearest(120, 42, 24);
```

### Hierarchy and Sankey layouts

```ts
import { hierarchy, treemapLayout } from "@glimmercn/primitives/hierarchy";

const root = hierarchy(treeData, (d) => d.children).sum((d) => d.value ?? 0);
const treemap = treemapLayout(root, { width: 640, height: 400, paddingInner: 2 });
```

## Related packages

| Package | Role |
| --- | --- |
| [`@glimmercn/react`](https://www.npmjs.com/package/@glimmercn/react) | Composable React TSX chart components and `<Chart spec>` renderer |
| [`@glimmercn/digest`](https://www.npmjs.com/package/@glimmercn/digest) | `ChartSpec` schema, `ChartDigest` telemetry, self-healing diagnostics, and `specToTsx()` |
| [`@glimmercn/cli`](https://www.npmjs.com/package/@glimmercn/cli) | Headless SSR SVG + Unicode Braille terminal previewer and MCP server |

## License

MIT
