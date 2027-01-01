# @glimmercn/digest

[![@glimmercn/digest on npm](https://img.shields.io/npm/v/%40glimmercn%2Fdigest?label=%40glimmercn%2Fdigest)](https://www.npmjs.com/package/@glimmercn/digest)

Serializable `ChartSpec` schema, deterministic token-bounded `ChartDigest` telemetry, self-healing RFC 6902 diagnostics, streaming JSON parser, dataset profiler, and `specToTsx()` compiler for AI agents and applications.

[Live Storybook](https://dbrrt.github.io/glimmercn/) · [GitHub Repository](https://github.com/dbrrt/glimmercn)

## Install

```bash
npm install @glimmercn/digest
```

## Usage

### Validate and self-heal a `ChartSpec`

`validateChartSpec` catches missing keys, invalid log domains, empty datasets, and low-contrast series, returning RFC 6902 JSON patches and an auto-repaired `ChartSpec`:

```ts
import { validateChartSpec } from "@glimmercn/digest";

const result = validateChartSpec({
  kind: "cartesian",
  title: "Revenue",
  data: [
    { month: "Jan", revenue: 124_500 },
    { month: "Feb", revenue: 138_200 }
  ],
  x: { field: "month" },
  series: [{ mark: "line", key: "revnue", label: "Revenue" }]
});

// result.diagnostics[0]:
// {
//   code: "GLIMMER_MISSING_FIELD_KEY",
//   severity: "error",
//   path: "/series/0/key",
//   suggestion: "Did you mean field 'revenue'? Available numeric keys: ['revenue'].",
//   patch: [{ op: "replace", path: "/series/0/key", value: "revenue" }]
// }
// result.repairedSpec.series[0].key === "revenue"
```

### Compute a token-bounded `ChartDigest`

Summarize domains, extremes, deltas, trend directions, z-score outliers, and landmarks in under 2 KB:

```ts
import {
  computeChartDigest,
  diffChartDigests,
  formatDigestMarkdown,
  type ChartSpec
} from "@glimmercn/digest";

const spec: ChartSpec = {
  kind: "cartesian",
  title: "Latency",
  data: [
    { hour: "00:00", p95: 42 },
    { hour: "01:00", p95: 39 },
    { hour: "02:00", p95: 118 },
    { hour: "03:00", p95: 44 }
  ],
  x: { field: "hour" },
  series: [{ mark: "line", key: "p95", label: "p95 Latency", unit: "ms" }]
};

const digest = computeChartDigest(spec);
const markdown = formatDigestMarkdown(digest);
```

Compare two snapshots semantically with `diffChartDigests(prevDigest, nextDigest)`.

### Compile `ChartSpec` to composable TSX

```ts
import { specToTsx } from "@glimmercn/digest";

const tsxSource = specToTsx(spec);
```

### Recommend charts from raw data & parse streaming LLM JSON

```ts
import {
  getChartSpecJsonSchema,
  parseStreamingChartSpec,
  profileDataset
} from "@glimmercn/digest";

// Profile columns and receive ranked ChartSpec recommendations
const profile = profileDataset(rows);

// Parse an incomplete JSON stream emitted token-by-token by an LLM
const partial = parseStreamingChartSpec('{"kind":"cartesian","data":[{"x":"A","y":10}');

// Export JSON Schema for structured LLM tool outputs
const schema = getChartSpecJsonSchema();
```

### Built-in preview fixtures

```ts
import { PREVIEW_FIXTURES, getPreviewFixture } from "@glimmercn/digest/fixtures";

const sankey = getPreviewFixture("sankey-energy-flow");
```

## Key exports

| Export | Purpose |
| --- | --- |
| `validateChartSpec(input)` | Validate a `ChartSpec`, produce `DiagnosticIssue[]` with RFC 6902 patches, and return `repairedSpec` |
| `computeChartDigest(spec, opts?)` | Produce a compact `ChartDigest` with domains, min/max, trends, outliers, landmarks, and diagnostics |
| `computeDashboardDigest(dashboardSpec)` | Aggregate digests and shared filters across multi-panel dashboards |
| `formatDigestMarkdown(digest)` | Render a `ChartDigest` as concise human/LLM-readable Markdown |
| `diffChartDigests(prev, next)` | Compute semantic changes between two `ChartDigest` snapshots |
| `specToTsx(spec)` | Compile any `ChartSpec` into idiomatic `@glimmercn/react` TSX code |
| `profileDataset(rows)` | Inspect column cardinalities/distributions and recommend `ChartSpec` candidates |
| `parseStreamingChartSpec(chunk)` | Incrementally repair and parse partial JSON chunks during LLM streaming |
| `getChartSpecJsonSchema()` | Return the JSON Schema describing `ChartSpec` |
| `applyJsonPatch(target, ops)` | Apply RFC 6902 `add` / `replace` / `remove` patch operations |

## Related packages

| Package | Role |
| --- | --- |
| [`@glimmercn/react`](https://www.npmjs.com/package/@glimmercn/react) | Composable React TSX chart components and `<Chart spec>` renderer |
| [`@glimmercn/primitives`](https://www.npmjs.com/package/@glimmercn/primitives) | Zero-dependency visualization math, scales, curves, OKLCH color, and layouts |
| [`@glimmercn/cli`](https://www.npmjs.com/package/@glimmercn/cli) | Headless SSR SVG + Unicode Braille terminal previewer and MCP server |

## License

MIT
