# glimmercn Constitution

## Core Principles

### I. Declarative TSX-First Rendering
All visual output MUST be expressed through declarative TSX components rather than imperative DOM
selections or mutations. Low-level visualization math (scales, curves, arcs, stacks, and layouts)
MUST remain pure functions returning coordinates, SVG path data, or typed geometry structures so
the TSX runtime exclusively owns DOM/SVG lifecycle and reconciliation.

### II. Two-Tier Architecture: Primitives and Composable Charts
Every visualization capability MUST be structured across two cleanly separated layers:
- **Primitives layer (D3.js replacement)**: Pure, headless TypeScript utilities for scales,
  domains/ticks, interpolators, shape/path generators, data statistics, and layout algorithms with
  zero UI framework coupling.
- **Component layer (Recharts replacement)**: Ergonomic, composable TSX components (`<Chart>`,
  series, axes, grids, legends, tooltips, and responsive containers) built strictly atop the
  primitives layer.

### III. End-to-End TypeScript Type Safety
Public APIs MUST be authored in strict TypeScript (`strict: true`, no public `any`). Datum types
MUST propagate generically from chart containers and scale definitions through data accessors,
series components, and tooltip/event payloads so invalid field references fail at compile time.

### IV. Test-First Determinism (NON-NEGOTIABLE)
Primitives MUST have deterministic unit tests covering boundary domains, degenerate datasets
(empty, single-point, `NaN`/`null` gaps, negative/zero values), and SVG path precision. TSX chart
components MUST have rendering and interaction tests verifying SVG structure, coordinate mapping,
and event callbacks.

### V. Zero-Bloat Modularity, Accessibility, and Performance
Packages MUST be tree-shakeable ESM with no runtime dependency on `d3` or `recharts`. Rendered
charts MUST emit accessible SVG semantics (`role`, `aria-label`, `<title>`/`<desc>`, and keyboard
focusable data/tooltip navigation) and sustain responsive 60fps pointer interactions without layout
thrashing.

### VI. Dual-Audience Ergonomics: Optimized for AI Agents and Humans
Every chart and API MUST treat both human viewers/developers and AI agents as first-class citizens:
- **For Humans**: Perceptually uniform palettes (OKLCH), tabular numerals, collision-aware tick and
  label placement, fluid 60fps crosshairs/tooltips, `prefers-reduced-motion` respect, and an
  interactive browser preview workbench for immediate visual inspection.
- **For AI Agents**: Low-token, predictable TSX composition paired with a 1:1 JSON-serializable
  `ChartSpec` schema, actionable structured diagnostics (never silent blank SVGs), semantic
  `data-glimmer-*` DOM attributes, deterministic `ChartDigest` summaries (domains, extrema, trends,
  outliers, tabular series values), and headless CLI/SSR preview outputs (SVG + Unicode Braille /
  ASCII + JSON digest) so terminal and browser agents can author, preview, and verify charts
  without OCR guesswork.

## Technical Constraints

- **Language & Syntax**: TypeScript and TSX (`strict` mode enabled).
- **Rendering Target**: Standards-compliant inline SVG via TSX (with optional Canvas acceleration
  for high-density series where explicitly specified), SSR-safe with no unconditional
  `window`/`document` access during initial render.
- **Preview Infrastructure**: Every chart capability MUST be previewable both interactively in the
  browser preview workbench and headlessly via deterministic CLI/SSR renderers.
- **Styling**: Composable styling via CSS variables / class names (`className`) and typed style
  props so charts integrate natively into modern design systems (such as shadcn/ui-style tokens).
- **Dependencies**: Zero third-party charting or D3 sub-package dependencies in production output.

## Development Workflow & Quality Gates

- All features MUST follow the Spec Kit workflow (`specify` → `plan` → `tasks` → `implement`)
  executed in incremental, independently previewable waves.
- Feature specifications and plans under `/specs/` are local working artifacts excluded from the
  git tree via `.gitignore`.
- No component in the high-level chart layer may re-implement math that belongs in the primitives
  layer; shared calculations MUST be extracted and unit-tested as primitives first.
- Every wave MUST ship with working human preview stories/fixtures, AI-agent digest/telemetry
  coverage, passing typechecks, and deterministic test suites before advancing to the next wave.

## Governance

This constitution supersedes ad-hoc architectural choices across `glimmercn`. Amendments require
updating `.specify/memory/constitution.md`, incrementing the semantic version below (`MAJOR` for
breaking principle changes, `MINOR` for new principles or constraints, `PATCH` for clarifications),
and verifying alignment across active plans and templates.

**Version**: 1.1.0 | **Ratified**: 2026-12-30 | **Last Amended**: 2026-12-30
