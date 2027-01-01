# @glimmercn/cli

[![@glimmercn/cli on npm](https://img.shields.io/npm/v/%40glimmercn%2Fcli?label=%40glimmercn%2Fcli)](https://www.npmjs.com/package/@glimmercn/cli)

Headless SSR SVG + 2×4 Unicode Braille terminal chart previewer, `ChartSpec` validator, and Model Context Protocol (MCP) server for AI agents and CI workflows.

[Live Storybook](https://dbrrt.github.io/glimmercn/) · [GitHub Repository](https://github.com/dbrrt/glimmercn)

## Install

Run directly with `npx` or install globally / in your workspace:

```bash
npx @glimmercn/cli preview --list
# or
npm install -D @glimmercn/cli
```

## CLI usage

```bash
# List all built-in chart fixtures
glimmer preview --list

# Render a fixture as a 2x4 Unicode Braille plot + Markdown digest in the terminal
glimmer preview line-multi-series

# Output a specific format: all | braille | digest | markdown | svg | tsx
glimmer preview sankey-energy-flow --format braille
glimmer preview sankey-energy-flow --format svg --out sankey.svg

# Preview your own ChartSpec JSON file with custom dimensions and theme
glimmer preview --spec ./revenue-spec.json --width 800 --height 400 --theme dark --strict

# Validate and auto-repair a ChartSpec JSON file
glimmer validate ./revenue-spec.json

# Launch the stdio JSON-RPC 2.0 MCP server
glimmer mcp
```

### `glimmer preview` flags

| Flag | Description |
| --- | --- |
| `--list` | Print the catalog of built-in preview fixtures grouped by category |
| `--spec <file.json>` | Render a local `ChartSpec` JSON file instead of a built-in fixture |
| `--format <fmt>` | Output `all` (default), `braille`, `digest`, `markdown`, `svg`, or `tsx` |
| `--width <px>` / `--height <px>` | SVG viewport dimensions (default `720` × `360`) |
| `--cols <n>` / `--rows <n>` | Unicode Braille terminal dimensions in character cells |
| `--theme <name>` | `light`, `dark`, `high-contrast`, `cvd-safe`, or `auto` |
| `--out <file.svg>` | Write standalone SSR SVG output to disk |
| `--strict` | Exit with code `1` if the chart produces any `error`-severity diagnostic |

## MCP server for AI agents

Configure `glimmer mcp` in Claude Code, Cursor, or any MCP client over stdio:

```json
{
  "mcpServers": {
    "glimmer": {
      "command": "npx",
      "args": ["-y", "@glimmercn/cli", "mcp"]
    }
  }
}
```

### Exposed MCP tools

| Tool | Purpose |
| --- | --- |
| `glimmer_validate_spec` | Validate a `ChartSpec` object or JSON string, returning diagnostics, RFC 6902 patches, `repairedSpec`, and equivalent TSX |
| `glimmer_preview_chart` | Render a `ChartSpec` or `fixtureId` headlessly to Unicode Braille, `ChartDigest`, Markdown, and standalone SVG |
| `glimmer_inspect_dom` | Extract embedded `<script data-glimmer-digest>` payloads from rendered HTML |
| `glimmer_recommend_chart` | Profile sample dataset rows and return ranked `ChartSpec` recommendations |

## Programmatic API

```ts
import {
  extractDigestsFromHtml,
  handleMcpRequest,
  previewFixture,
  previewSpec,
  renderBrailleChart
} from "@glimmercn/cli";

const snapshot = previewFixture("line-multi-series", {
  width: 720,
  height: 360,
  cols: 54,
  rows: 12,
  theme: "dark"
});

console.log(snapshot.braille);
console.log(snapshot.digest);
// snapshot.svg, snapshot.tsx, snapshot.markdown, snapshot.metrics
```

## Related packages

| Package | Role |
| --- | --- |
| [`@glimmercn/react`](https://www.npmjs.com/package/@glimmercn/react) | Composable React TSX chart components and `<Chart spec>` renderer |
| [`@glimmercn/primitives`](https://www.npmjs.com/package/@glimmercn/primitives) | Zero-dependency visualization math, scales, curves, OKLCH color, and layouts |
| [`@glimmercn/digest`](https://www.npmjs.com/package/@glimmercn/digest) | `ChartSpec` schema, `ChartDigest` telemetry, self-healing diagnostics, and `specToTsx()` |

## License

MIT
