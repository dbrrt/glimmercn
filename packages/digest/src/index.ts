import {
  computeCalibrationBins,
  computeConfusionMatrixSummary,
  computeGraphTopologyDigest,
  computeHorizonBands,
  computeQuantileHeatmap,
  computeRocPrMetrics,
  computeSloBurnMetrics,
  contrastRatio,
  decodeTopoJson,
  downsampleLttb,
  formatValue,
  hierarchy,
  isFiniteNumber,
  summarizeSeries,
  type BinaryClassificationSample,
  type ConfusionCellInput,
  type CurveType,
  type DagNodeInput,
  type GanttTaskInput,
  type GeoColorAxisScale,
  type GeoFeature,
  type GeoProjectionType,
  type GraphLinkInput,
  type GraphTopologyDigest,
  type OrgNodeInput,
  type QuantileLatencySample,
  type RegressionModelType,
  type SankeyInput,
  type SloBurnSampleInput,
  type SloHealthStatus,
  type StackOffsetMode,
  type TilemapShape,
  type TopoJsonTopology,
  type TrendDirection,
  type ValueFormatPreset,
  type VennSetInput
} from "@glimmercn/primitives";

export interface GlobeFlightSpec {
  readonly from: readonly [number, number];
  readonly to: readonly [number, number];
  readonly label?: string;
  readonly value?: number;
  readonly color?: string;
}

export interface GradeBandSpec {
  readonly max: number;
  readonly label: string;
  readonly color?: string;
}

export interface Polygon3DSpec {
  readonly id?: string;
  readonly label?: string;
  readonly vertices: readonly (readonly [number, number])[];
  readonly height: number;
  readonly value?: number;
  readonly category?: string;
  readonly color?: string;
}

export type ChartKind =
  | "cartesian"
  | "pie"
  | "donut"
  | "radar"
  | "radialBar"
  | "gauge"
  | "treemap"
  | "sunburst"
  | "pack"
  | "tree"
  | "sankey"
  | "chord"
  | "funnel"
  | "heatmap"
  | "calendar"
  | "sparkline"
  | "bullet"
  | "histogram"
  | "boxplot"
  | "violin"
  | "ridgeline"
  | "candlestick"
  | "waterfall"
  | "bubble"
  | "lollipop"
  | "dumbbell"
  | "slope"
  | "network"
  | "organization"
  | "arcDiagram"
  | "timeline"
  | "streamgraph"
  | "packedBubble"
  | "variablePie"
  | "variwide"
  | "marimekko"
  | "pyramid"
  | "venn"
  | "wordCloud"
  | "pareto"
  | "rangeArea"
  | "columnRange"
  | "windbarb"
  | "vector"
  | "tilemap"
  | "parallelCoordinates"
  | "pictorial"
  | "bar3d"
  | "pie3d"
  | "stock"
  | "map"
  | "gantt"
  | "beeswarm"
  | "raincloud"
  | "icicle"
  | "waffle"
  | "unit"
  | "polarArea"
  | "quadrant"
  | "rangeBar"
  | "radialColumn"
  | "coneFunnel"
  | "linearGauge"
  | "bump"
  | "polarLine"
  | "barRace"
  | "halfDonut"
  | "nestedPie"
  | "effectScatter"
  | "scatterRegression"
  | "singleAxisScatter"
  | "scatterMatrix"
  | "hexbin"
  | "polarHeatmap"
  | "circularGraph"
  | "radialTree"
  | "ringGauge"
  | "pictorialBar"
  | "themeRiver"
  | "matrix"
  | "cyclePlot"
  | "scatter3d"
  | "line3d"
  | "surface3d"
  | "bar3dGrid"
  | "globe3d"
  | "flowGL"
  | "lines"
  | "profile"
  | "errorBar"
  | "profit"
  | "contour"
  | "stage"
  | "segmentedDonut"
  | "liquidFill"
  | "calendarPie"
  | "cartesianGraph"
  | "orthogonalTree"
  | "speedometerGauge"
  | "gradeGauge"
  | "map3d"
  | "polygons3d"
  | "graph3d"
  | "dag"
  | "rocPr"
  | "calibration"
  | "confusionMatrix"
  | "horizon"
  | "eventStrip"
  | "quantileHeatmap"
  | "sloBurn";

export type MarkType =
  | "line"
  | "area"
  | "bar"
  | "scatter"
  | "bubble"
  | "lollipop"
  | "dumbbell"
  | "slope"
  | "pie"
  | "radar"
  | "radialBar"
  | "gauge"
  | "candlestick"
  | "heatmap"
  | "calendar"
  | "treemap"
  | "sunburst"
  | "pack"
  | "tree"
  | "sankey"
  | "chord"
  | "funnel"
  | "histogram"
  | "boxplot"
  | "violin"
  | "ridgeline"
  | "waterfall"
  | "sparkline"
  | "bullet"
  | "network"
  | "organization"
  | "arcDiagram"
  | "timeline"
  | "streamgraph"
  | "packedBubble"
  | "variablePie"
  | "variwide"
  | "marimekko"
  | "pyramid"
  | "venn"
  | "wordCloud"
  | "pareto"
  | "rangeArea"
  | "columnRange"
  | "errorbar"
  | "windbarb"
  | "vector"
  | "tilemap"
  | "parallelCoordinates"
  | "pictorial"
  | "bar3d"
  | "pie3d"
  | "ohlc"
  | "hlc"
  | "hollowCandlestick"
  | "heikinAshi"
  | "kagi"
  | "renko"
  | "flags"
  | "choropleth"
  | "mappoint"
  | "mapbubble"
  | "mapline"
  | "flowmap"
  | "geoheatmap"
  | "interpolatedHeatmap"
  | "spiderMap"
  | "spider"
  | "gantt"
  | "beeswarm"
  | "raincloud"
  | "icicle"
  | "waffle"
  | "unit"
  | "polarArea"
  | "quadrant"
  | "rangeBar"
  | "radialColumn"
  | "coneFunnel"
  | "linearGauge"
  | "bump"
  | "polarLine"
  | "barRace"
  | "halfDonut"
  | "nestedPie"
  | "effectScatter"
  | "scatterRegression"
  | "singleAxisScatter"
  | "scatterMatrix"
  | "hexbin"
  | "polarHeatmap"
  | "circularGraph"
  | "radialTree"
  | "ringGauge"
  | "pictorialBar"
  | "themeRiver"
  | "matrix"
  | "cyclePlot"
  | "scatter3d"
  | "line3d"
  | "surface3d"
  | "bar3dGrid"
  | "globe3d"
  | "flowGL"
  | "lines"
  | "profile"
  | "errorBar"
  | "profit"
  | "contour"
  | "stage"
  | "segmentedDonut"
  | "liquidFill"
  | "calendarPie"
  | "cartesianGraph"
  | "orthogonalTree"
  | "speedometerGauge"
  | "gradeGauge"
  | "map3d"
  | "polygons3d"
  | "graph3d"
  | "dag"
  | "rocPr"
  | "calibration"
  | "confusionMatrix"
  | "horizon"
  | "eventStrip"
  | "quantileHeatmap"
  | "sloBurn";

export type ScaleKind =
  | "linear"
  | "pow"
  | "sqrt"
  | "log"
  | "symlog"
  | "time"
  | "utc"
  | "band"
  | "point";

export interface HierarchyDatum {
  readonly name: string;
  readonly value?: number;
  readonly color?: string;
  readonly children?: readonly HierarchyDatum[];
}

export interface AxisEncoding<TDatum = Record<string, unknown>> {
  readonly id?: "left" | "right";
  readonly field?: (keyof TDatum & string) | string;
  readonly label?: string;
  readonly unit?: string;
  readonly format?: ValueFormatPreset;
  readonly scale?: ScaleKind;
  readonly domain?: readonly [number | string, number | string];
  readonly orientation?: "left" | "right" | "bottom" | "top";
  readonly tickCount?: number;
  readonly nice?: boolean;
  readonly hide?: boolean;
}

export type AccessorFn<TDatum, TOut> = (datum: TDatum, index: number) => TOut;

export interface ChordInput {
  readonly names: readonly string[];
  readonly matrix: readonly (readonly number[])[];
}

export interface SeriesEncoding<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly mark: MarkType;
  readonly key: (keyof TDatum & string) | string | AccessorFn<TDatum, number | null>;
  readonly y0Key?: string;
  readonly sizeKey?: string;
  readonly openKey?: string;
  readonly highKey?: string;
  readonly lowKey?: string;
  readonly closeKey?: string;
  readonly categoryKey?: string;
  readonly yField?: string;
  readonly label?: string;
  readonly startLabel?: string;
  readonly endLabel?: string;
  readonly unit?: string;
  readonly format?: ValueFormatPreset;
  readonly color?: string;
  readonly curve?: CurveType;
  readonly stackId?: string;
  readonly stackOffset?: StackOffsetMode;
  readonly connectNulls?: boolean;
  readonly downsample?: "auto" | "lttb" | false;
  readonly yAxisId?: "left" | "right";
  readonly strokeDasharray?: string;
  readonly strokeWidth?: number;
  readonly fillOpacity?: number;
  readonly showDots?: boolean;
  readonly radius?: number;
  readonly minRadius?: number;
  readonly maxRadius?: number;
  readonly bins?: number;
}

export interface AnnotationSpec {
  readonly kind: "line" | "area" | "dot";
  readonly x?: string | number;
  readonly x0?: string | number;
  readonly x1?: string | number;
  readonly y?: number;
  readonly y0?: number;
  readonly y1?: number;
  readonly label?: string;
  readonly color?: string;
}

export interface DigestOptions {
  readonly maxLandmarks?: number;
  readonly maxOutliers?: number;
}

export interface GraphSpecInput {
  readonly nodes: readonly DagNodeInput[];
  readonly links: readonly GraphLinkInput[];
}

export interface StockFlagSpec {
  readonly date: string | number;
  readonly title: string;
  readonly text?: string;
}

export type StockIndicatorType =
  | "sma"
  | "ema"
  | "bollinger"
  | "rsi"
  | "macd"
  | "vwap"
  | "stochastic"
  | "cci"
  | "atr"
  | "psar"
  | "ichimoku"
  | "pivotPoints"
  | "awesomeOscillator"
  | "accelerationBands"
  | "obv"
  | "cumulativeSum";

export interface ChartSpec<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly kind: ChartKind;
  readonly title?: string;
  readonly description?: string;
  readonly width?: number;
  readonly height?: number;
  readonly layout?: "vertical" | "horizontal";
  readonly data: readonly TDatum[];
  readonly hierarchyRoot?: HierarchyDatum;
  readonly sankey?: SankeyInput;
  readonly chord?: ChordInput;
  readonly graph?: GraphSpecInput;
  readonly orgRoot?: OrgNodeInput;
  readonly vennSets?: readonly VennSetInput[];
  readonly ganttTasks?: readonly GanttTaskInput[];
  readonly ganttViewMode?: "tree" | "resource";
  readonly showNavigator?: boolean;
  readonly geoFeatures?: readonly GeoFeature[];
  readonly topology?: TopoJsonTopology;
  readonly topologyObject?: string;
  readonly projection?: GeoProjectionType;
  readonly clusterMarkers?: boolean;
  readonly colorAxisScale?: GeoColorAxisScale;
  readonly colorAxisSteps?: number;
  readonly tileShape?: TilemapShape;
  readonly stockFlags?: readonly StockFlagSpec[];
  readonly indicators?: readonly StockIndicatorType[];
  readonly showVolume?: boolean;
  readonly dataGrouping?: "none" | "day" | "week" | "month";
  readonly comparePercent?: boolean;
  readonly icicleMode?: "icicle" | "flame";
  readonly unitVariant?: "pictogram" | "parliament";
  readonly quadrantLabels?: {
    readonly topRight?: string;
    readonly topLeft?: string;
    readonly bottomLeft?: string;
    readonly bottomRight?: string;
  };
  readonly xThreshold?: number;
  readonly yThreshold?: number;
  readonly reversed?: boolean;
  readonly radarVariant?: "area" | "line";
  readonly innerRadiusRatio?: number;
  readonly invertedDifference?: boolean;
  readonly showLabels?: boolean;
  readonly regressionModel?: RegressionModelType;
  readonly regressionDegree?: number;
  readonly pictorialVariant?: "hill" | "dotted" | "symbol";
  readonly matrixCellMark?: "heatmap" | "bubble" | "bar" | "pie";
  readonly matrixDimensions?: readonly string[];
  readonly zField?: string;
  readonly yawDeg?: number;
  readonly pitchDeg?: number;
  readonly globeFlights?: readonly GlobeFlightSpec[];
  readonly centerLonDeg?: number;
  readonly centerLatDeg?: number;
  readonly frameField?: string;
  readonly activeFrame?: string | number;
  readonly hexRadius?: number;
  readonly linesMode?: "geo" | "cartesian";
  readonly errorPrimaryMark?: "bar" | "scatter";
  readonly contourLevels?: number;
  readonly contourShowPoints?: boolean;
  readonly segmentCount?: number;
  readonly liquidShape?: "circle" | "rect" | "diamond";
  readonly gradeBands?: readonly GradeBandSpec[];
  readonly polygons3d?: readonly Polygon3DSpec[];
  readonly dagOrientation?: "horizontal" | "vertical";
  readonly rocMode?: "roc" | "pr" | "both";
  readonly calibrationBins?: number;
  readonly confusionNormalize?: "none" | "row" | "total";
  readonly classLabels?: readonly string[];
  readonly horizonBands?: number;
  readonly horizonBaseline?: number | "mean";
  readonly quantileBuckets?: number;
  readonly quantileScale?: "linear" | "log";
  readonly sloTarget?: number;
  readonly fastBurnThreshold?: number;
  readonly slowBurnThreshold?: number;
  readonly eventSeverityField?: string;
  readonly eventEndField?: string;
  readonly drilldown?: Readonly<
    Record<string, { readonly title?: string; readonly data: readonly TDatum[] }>
  >;
  readonly min?: number;
  readonly max?: number;
  readonly target?: number;
  readonly ranges?: readonly number[];
  readonly centerLabel?: string;
  readonly centerValue?: string;
  readonly x?: AxisEncoding<TDatum>;
  readonly y?: AxisEncoding<TDatum> | readonly AxisEncoding<TDatum>[];
  readonly series: readonly SeriesEncoding<TDatum>[];
  readonly annotations?: readonly AnnotationSpec[];
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly grid?: boolean;
  readonly legend?: boolean;
  readonly tooltip?: boolean;
  readonly brush?: boolean | { readonly syncId?: string; readonly defaultRange?: readonly [number, number] };
  readonly linkField?: string;
  readonly rangeSyncId?: string;
  readonly digest?: boolean | DigestOptions;
  readonly animate?: boolean;
}

export type DiagnosticCode =
  | "GLIMMER_EMPTY_DATA"
  | "GLIMMER_SINGLE_DATUM"
  | "GLIMMER_MISSING_FIELD_KEY"
  | "GLIMMER_NON_FINITE_DATUM"
  | "GLIMMER_INVALID_LOG_DOMAIN"
  | "GLIMMER_UNSORTED_X_DOMAIN"
  | "GLIMMER_LOW_CONTRAST"
  | "GLIMMER_PIE_SLICE_OVERLOAD"
  | "GLIMMER_INVALID_SPEC";

export interface JsonPatchOp {
  readonly op: "replace" | "add" | "remove";
  readonly path: string;
  readonly value?: unknown;
}

export interface DiagnosticIssue {
  readonly code: DiagnosticCode;
  readonly severity: "info" | "warning" | "error";
  readonly path: string;
  readonly message: string;
  readonly suggestion: string;
  readonly patch?: readonly JsonPatchOp[];
}

export interface DigestPoint {
  readonly x: string | number;
  readonly y: number;
}

export interface DigestOutlier extends DigestPoint {
  readonly zScore: number;
}

export interface SeriesDigest {
  readonly id: string;
  readonly label: string;
  readonly mark: MarkType;
  readonly unit: string | null;
  readonly count: number;
  readonly validCount: number;
  readonly nullCount: number;
  readonly min: DigestPoint | null;
  readonly max: DigestPoint | null;
  readonly first: DigestPoint | null;
  readonly last: DigestPoint | null;
  readonly mean: number | null;
  readonly median: number | null;
  readonly delta: number | null;
  readonly deltaPct: number | null;
  readonly trend: TrendDirection;
  readonly outliers: readonly DigestOutlier[];
  readonly landmarks: readonly (readonly [string | number, number])[];
}

export type ChartStatus = "ready" | "empty" | "single-datum" | "degraded";

export interface MlEvaluationDigest {
  readonly rocAuc?: number;
  readonly prAuc?: number;
  readonly bestThreshold?: number;
  readonly bestF1?: number;
  readonly brierScore?: number;
  readonly ece?: number;
  readonly accuracy?: number;
  readonly macroF1?: number;
}

export interface ObservabilityDigest {
  readonly horizonBands?: number;
  readonly horizonBaseline?: number;
  readonly horizonMaxMagnitude?: number;
  readonly laneCount?: number;
  readonly eventCount?: number;
  readonly severityCounts?: Readonly<Record<string, number>>;
  readonly p50?: number;
  readonly p95?: number;
  readonly p99?: number;
  readonly quantileScale?: "linear" | "log";
  readonly bucketCount?: number;
  readonly sloTarget?: number;
  readonly remainingBudgetPct?: number;
  readonly currentBurnRate?: number;
  readonly peakBurnRate?: number;
  readonly breached?: boolean;
  readonly breachTime?: string | null;
  readonly sloStatus?: SloHealthStatus;
}

export interface ChartDigest {
  readonly schemaVersion: "1.0";
  readonly chartId: string;
  readonly kind: ChartKind;
  readonly status: ChartStatus;
  readonly title: string | null;
  readonly caption: string;
  readonly xDomain: readonly [string | number, string | number] | readonly string[] | null;
  readonly yDomain: {
    readonly left?: readonly [number, number];
    readonly right?: readonly [number, number];
  };
  readonly series: readonly SeriesDigest[];
  readonly topology?: GraphTopologyDigest;
  readonly mlMetrics?: MlEvaluationDigest;
  readonly observability?: ObservabilityDigest;
  readonly diagnostics: readonly DiagnosticIssue[];
}

export interface FilterPredicate {
  readonly field: string;
  readonly operator: "eq" | "in" | "between";
  readonly value: unknown;
}

export interface DashboardSpec {
  readonly id: string;
  readonly title?: string;
  readonly columns?: number;
  readonly sharedFilters?: readonly FilterPredicate[];
  readonly panels: readonly {
    readonly panelId: string;
    readonly span?: number;
    readonly chart: ChartSpec<Record<string, unknown>>;
  }[];
}

export interface DashboardDigest {
  readonly id: string;
  readonly title: string | null;
  readonly activeFilters: readonly FilterPredicate[];
  readonly panels: readonly ChartDigest[];
}

export function levenshteinDistance(a: string, b: string): number {
  const s = a.toLowerCase();
  const t = b.toLowerCase();
  const m = s.length;
  const n = t.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0]!;
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j]!;
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[j] = Math.min((dp[j] ?? 0) + 1, (dp[j - 1] ?? 0) + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n] ?? m;
}

export function findClosestField(target: string, candidates: readonly string[]): string | null {
  if (candidates.length === 0) return null;
  let best: string | null = null;
  let bestScore = Infinity;

  for (const cand of candidates) {
    // Substring containment bonus + edit distance
    const dist = levenshteinDistance(target, cand);
    const containsBonus =
      cand.toLowerCase().includes(target.toLowerCase()) ||
      target.toLowerCase().includes(cand.toLowerCase())
        ? -1.5
        : 0;
    const score = dist + containsBonus;
    if (score < bestScore) {
      bestScore = score;
      best = cand;
    }
  }
  return best;
}

export function humanizeKey(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase())
    .trim();
}

export function applyJsonPatch<T>(input: T, ops: readonly JsonPatchOp[]): T {
  const clone = structuredClone(input) as unknown;
  for (const op of ops) {
    const parts = op.path
      .split("/")
      .slice(1)
      .map((p) => p.replace(/~1/g, "/").replace(/~0/g, "~"));
    if (parts.length === 0) continue;

    let cursor: unknown = clone;
    for (let i = 0; i < parts.length - 1; i++) {
      const seg = parts[i]!;
      if (Array.isArray(cursor)) {
        cursor = cursor[Number(seg)];
      } else if (cursor && typeof cursor === "object") {
        cursor = (cursor as Record<string, unknown>)[seg];
      }
    }
    const lastSeg = parts[parts.length - 1]!;
    if (Array.isArray(cursor)) {
      const idx = Number(lastSeg);
      if (op.op === "replace" || op.op === "add") {
        cursor[idx] = op.value;
      } else if (op.op === "remove") {
        cursor.splice(idx, 1);
      }
    } else if (cursor && typeof cursor === "object") {
      const obj = cursor as Record<string, unknown>;
      if (op.op === "replace" || op.op === "add") {
        obj[lastSeg] = op.value;
      } else if (op.op === "remove") {
        delete obj[lastSeg];
      }
    }
  }
  return clone as T;
}

function inspectSampleKeys(rows: readonly unknown[]): {
  allKeys: string[];
  numericKeys: string[];
  stringKeys: string[];
} {
  const keySet = new Set<string>();
  const numSet = new Set<string>();
  const strSet = new Set<string>();

  const limit = Math.min(rows.length, 25);
  for (let i = 0; i < limit; i++) {
    const r = rows[i];
    if (!r || typeof r !== "object") continue;
    for (const [k, v] of Object.entries(r as Record<string, unknown>)) {
      keySet.add(k);
      if (typeof v === "number" && Number.isFinite(v)) numSet.add(k);
      else if (Array.isArray(v) && v.some((x) => typeof x === "number" && Number.isFinite(x))) numSet.add(k);
      else if (typeof v === "string" || v instanceof Date) strSet.add(k);
    }
  }

  return {
    allKeys: [...keySet],
    numericKeys: [...numSet],
    stringKeys: [...strSet]
  };
}

function extractPrimaryYEncoding<T>(
  y: ChartSpec<T>["y"],
  axisId: "left" | "right" = "left"
): AxisEncoding<T> | undefined {
  if (!y) return undefined;
  if (Array.isArray(y)) {
    const arr = y as readonly AxisEncoding<T>[];
    return (
      arr.find((a) => (a.id ?? a.orientation ?? "left") === axisId) ??
      (axisId === "left" ? arr[0] : arr[1])
    );
  }
  return axisId === "left" ? (y as AxisEncoding<T>) : undefined;
}

export function validateChartSpec<T = Record<string, unknown>>(
  rawSpec: unknown
): {
  readonly valid: boolean;
  readonly diagnostics: readonly DiagnosticIssue[];
  readonly repairedSpec?: ChartSpec<T>;
} {
  const diagnostics: DiagnosticIssue[] = [];
  const autoPatches: JsonPatchOp[] = [];

  if (!rawSpec || typeof rawSpec !== "object") {
    diagnostics.push({
      code: "GLIMMER_INVALID_SPEC",
      severity: "error",
      path: "/",
      message: "ChartSpec must be a non-null JSON object.",
      suggestion: "Pass an object containing `kind`, `data`, and `series`."
    });
    return { valid: false, diagnostics };
  }

  const spec = rawSpec as Partial<ChartSpec<T>>;
  const validKinds: readonly ChartKind[] = [
    "cartesian",
    "pie",
    "donut",
    "radar",
    "radialBar",
    "gauge",
    "treemap",
    "sunburst",
    "pack",
    "tree",
    "sankey",
    "chord",
    "funnel",
    "heatmap",
    "calendar",
    "sparkline",
    "bullet",
    "histogram",
    "boxplot",
    "violin",
    "ridgeline",
    "candlestick",
    "waterfall",
    "bubble",
    "lollipop",
    "dumbbell",
    "slope",
    "network",
    "organization",
    "arcDiagram",
    "timeline",
    "streamgraph",
    "packedBubble",
    "variablePie",
    "variwide",
    "marimekko",
    "pyramid",
    "venn",
    "wordCloud",
    "pareto",
    "rangeArea",
    "columnRange",
    "windbarb",
    "vector",
    "tilemap",
    "parallelCoordinates",
    "pictorial",
    "bar3d",
    "pie3d",
    "stock",
    "map",
    "gantt",
    "beeswarm",
    "raincloud",
    "icicle",
    "waffle",
    "unit",
    "polarArea",
    "quadrant",
    "rangeBar",
    "radialColumn",
    "coneFunnel",
    "linearGauge",
    "bump",
    "polarLine",
    "barRace",
    "halfDonut",
    "nestedPie",
    "effectScatter",
    "scatterRegression",
    "singleAxisScatter",
    "scatterMatrix",
    "hexbin",
    "polarHeatmap",
    "circularGraph",
    "radialTree",
    "ringGauge",
    "pictorialBar",
    "themeRiver",
    "matrix",
    "cyclePlot",
    "scatter3d",
    "line3d",
    "surface3d",
    "bar3dGrid",
    "globe3d",
    "flowGL",
    "lines",
    "profile",
    "errorBar",
    "profit",
    "contour",
    "stage",
    "segmentedDonut",
    "liquidFill",
    "calendarPie",
    "cartesianGraph",
    "orthogonalTree",
    "speedometerGauge",
    "gradeGauge",
    "map3d",
    "polygons3d",
    "graph3d",
    "dag",
    "rocPr",
    "calibration",
    "confusionMatrix",
    "horizon",
    "eventStrip",
    "quantileHeatmap",
    "sloBurn"
  ];

  if (!spec.kind || !validKinds.includes(spec.kind)) {
    diagnostics.push({
      code: "GLIMMER_INVALID_SPEC",
      severity: "error",
      path: "/kind",
      message: `Invalid or missing chart kind '${String(spec.kind)}'.`,
      suggestion: `Use one of: ${validKinds.join(", ")}.`
    });
    return { valid: false, diagnostics };
  }

  const dataRows = Array.isArray(spec.data) ? spec.data : [];
  const hasHierarchy = Boolean(spec.hierarchyRoot);
  const hasSankey = Boolean(spec.sankey && spec.sankey.nodes.length > 0);
  const hasChord = Boolean(spec.chord && spec.chord.names.length > 0);
  const hasGraph = Boolean(spec.graph && spec.graph.nodes.length > 0);
  const hasOrg = Boolean(spec.orgRoot);
  const hasVenn = Boolean(spec.vennSets && spec.vennSets.length > 0);
  const hasGantt = Boolean(spec.ganttTasks && spec.ganttTasks.length > 0);
  const hasGeo = Boolean(spec.geoFeatures && spec.geoFeatures.length > 0);
  const hasTopoJson = Boolean(spec.topology && spec.topology.type === "Topology");
  const hasGlobeFlights = Boolean(spec.globeFlights && spec.globeFlights.length > 0);
  const hasPolygons3d = Boolean(spec.polygons3d && spec.polygons3d.length > 0);
  const hasStructuredPayload =
    hasHierarchy ||
    hasSankey ||
    hasChord ||
    hasGraph ||
    hasOrg ||
    hasVenn ||
    hasGantt ||
    hasGeo ||
    hasTopoJson ||
    hasGlobeFlights ||
    hasPolygons3d ||
    spec.kind === "globe3d" ||
    spec.kind === "flowGL" ||
    spec.kind === "map3d";

  if (dataRows.length === 0 && !hasStructuredPayload) {
    diagnostics.push({
      code: "GLIMMER_EMPTY_DATA",
      severity: "info",
      path: "/data",
      message: "Chart dataset is empty (`data.length === 0`).",
      suggestion: "Provide at least 1 record in `data` to render visual marks."
    });
  } else if (
    dataRows.length === 1 &&
    !hasStructuredPayload &&
    spec.kind !== "bullet" &&
    spec.kind !== "gauge" &&
    spec.kind !== "linearGauge" &&
    spec.kind !== "ringGauge" &&
    spec.kind !== "speedometerGauge" &&
    spec.kind !== "gradeGauge" &&
    spec.kind !== "liquidFill" &&
    spec.kind !== "segmentedDonut"
  ) {
    diagnostics.push({
      code: "GLIMMER_SINGLE_DATUM",
      severity: "info",
      path: "/data",
      message: "Dataset contains a single datum; lines/areas will render an isolated anchor point.",
      suggestion: "Provide 2 or more records if you intend to show a continuous trend."
    });
  }

  const seriesList = Array.isArray(spec.series) ? spec.series : [];
  if (seriesList.length === 0 && dataRows.length > 0 && !hasStructuredPayload) {
    diagnostics.push({
      code: "GLIMMER_INVALID_SPEC",
      severity: "error",
      path: "/series",
      message: "ChartSpec requires at least one series encoding in `series`.",
      suggestion: "Add a series item such as `{ mark: 'line', key: 'value' }`."
    });
  }

  const { allKeys, numericKeys, stringKeys } = inspectSampleKeys(dataRows);

  // Check x.field existence if data is non-empty
  if (spec.x?.field && dataRows.length > 0 && allKeys.length > 0 && !allKeys.includes(spec.x.field)) {
    const closest = findClosestField(
      spec.x.field,
      stringKeys.length > 0 ? stringKeys : allKeys
    );
    const patch: JsonPatchOp[] | undefined = closest
      ? [{ op: "replace", path: "/x/field", value: closest }]
      : undefined;
    if (patch) autoPatches.push(...patch);

    diagnostics.push({
      code: "GLIMMER_MISSING_FIELD_KEY",
      severity: "error",
      path: "/x/field",
      message: `X-axis field '${spec.x.field}' does not exist on dataset records.`,
      suggestion: closest
        ? `Did you mean '${closest}'? Available fields: [${allKeys.map((k) => `'${k}'`).join(", ")}].`
        : `Available fields: [${allKeys.map((k) => `'${k}'`).join(", ")}].`,
      ...(patch ? { patch } : {})
    });
  }

  // Check series keys, non-finite values, and log domain validity
  const leftY = extractPrimaryYEncoding(spec.y, "left");
  const rightY = extractPrimaryYEncoding(spec.y, "right");

  for (let sIdx = 0; sIdx < seriesList.length; sIdx++) {
    const s = seriesList[sIdx]!;
    if (typeof s.key === "string" && dataRows.length > 0 && allKeys.length > 0) {
      if (!allKeys.includes(s.key)) {
        const candidates = numericKeys.length > 0 ? numericKeys : allKeys;
        const closest = findClosestField(s.key, candidates);
        const patch: JsonPatchOp[] | undefined = closest
          ? [{ op: "replace", path: `/series/${sIdx}/key`, value: closest }]
          : undefined;
        if (patch) autoPatches.push(...patch);

        diagnostics.push({
          code: "GLIMMER_MISSING_FIELD_KEY",
          severity: "error",
          path: `/series/${sIdx}/key`,
          message: `Series '${s.label ?? s.id ?? s.key}' references missing key '${s.key}'.`,
          suggestion: closest
            ? `Did you mean field '${closest}'? Available numeric keys: [${candidates.map((k) => `'${k}'`).join(", ")}].`
            : `Use one of available keys: [${allKeys.map((k) => `'${k}'`).join(", ")}].`,
          ...(patch ? { patch } : {})
        });
        continue;
      }

      // Check for NaN / Infinity values (distinct from clean `null` gaps)
      let badCount = 0;
      let hasZeroOrNeg = false;
      let hasPos = false;

      for (let i = 0; i < dataRows.length; i++) {
        const row = dataRows[i] as Record<string, unknown> | undefined;
        if (!row) continue;
        const raw = row[s.key];
        if (typeof raw === "number") {
          if (!Number.isFinite(raw)) badCount++;
          else {
            if (raw <= 0) hasZeroOrNeg = true;
            if (raw > 0) hasPos = true;
          }
        }
      }

      if (badCount > 0) {
        diagnostics.push({
          code: "GLIMMER_NON_FINITE_DATUM",
          severity: "warning",
          path: `/series/${sIdx}/key`,
          message: `Series '${s.key}' contains ${badCount} NaN/Infinity value(s); they were coerced to null gaps.`,
          suggestion: "Sanitize NaN/Infinity values to `null` or finite numbers upstream."
        });
      }

      const activeAxis = (s.yAxisId ?? "left") === "right" ? rightY : leftY;
      if (activeAxis?.scale === "log" && hasZeroOrNeg && (hasPos || dataRows.length > 0)) {
        const yPath = Array.isArray(spec.y)
          ? `/y/${s.yAxisId === "right" ? 1 : 0}/scale`
          : "/y/scale";
        const patch: JsonPatchOp[] = [{ op: "replace", path: yPath, value: "symlog" }];
        autoPatches.push(...patch);

        diagnostics.push({
          code: "GLIMMER_INVALID_LOG_DOMAIN",
          severity: "warning",
          path: yPath,
          message: `Logarithmic Y scale cannot cross or include zero for series '${s.key}'; automatically fell back to 'symlog'.`,
          suggestion: "Use `scale: 'symlog'` for zero-crossing domains or filter values > 0.",
          patch
        });
      }
    }

    if (s.color && s.color.startsWith("#")) {
      const bg = spec.theme === "dark" ? "#09090b" : "#ffffff";
      const ratio = contrastRatio(s.color, bg);
      if (ratio < 1.6) {
        diagnostics.push({
          code: "GLIMMER_LOW_CONTRAST",
          severity: "warning",
          path: `/series/${sIdx}/color`,
          message: `Series color '${s.color}' has low contrast (${ratio.toFixed(2)}:1) against background.`,
          suggestion: "Omit `color` to use the perceptual OKLCH palette or choose a higher-contrast shade."
        });
      }
    }
  }

  // Check unsorted numeric X domain on line/area charts
  if (
    spec.kind === "cartesian" &&
    spec.x?.field &&
    dataRows.length >= 3 &&
    seriesList.some((s) => s.mark === "line" || s.mark === "area")
  ) {
    let allNumeric = true;
    let unsorted = false;
    let prevX = -Infinity;
    for (let i = 0; i < dataRows.length; i++) {
      const row = dataRows[i] as Record<string, unknown>;
      const v = row?.[spec.x.field];
      if (typeof v !== "number" || !Number.isFinite(v)) {
        allNumeric = false;
        break;
      }
      if (v < prevX) unsorted = true;
      prevX = v;
    }
    if (allNumeric && unsorted) {
      diagnostics.push({
        code: "GLIMMER_UNSORTED_X_DOMAIN",
        severity: "warning",
        path: "/data",
        message: `Numeric X field '${spec.x.field}' is not sorted ascending, which can cause zig-zag line paths.`,
        suggestion: `Sort \`data\` by '${spec.x.field}' ascending before rendering line/area marks.`
      });
    }
  }

  // Perceptual check: pie/donut with too many slices
  if ((spec.kind === "pie" || spec.kind === "donut") && dataRows.length > 7) {
    diagnostics.push({
      code: "GLIMMER_PIE_SLICE_OVERLOAD",
      severity: "warning",
      path: "/kind",
      message: `${spec.kind} chart has ${dataRows.length} slices (> 7), degrading human angle comparison.`,
      suggestion: "Consider grouping tail slices into 'Other' or switching to a sorted horizontal `BarChart`."
    });
  }

  const hasError = diagnostics.some((d) => d.severity === "error");
  let repairedSpec: ChartSpec<T> | undefined;
  if (autoPatches.length > 0) {
    try {
      repairedSpec = applyJsonPatch(rawSpec as ChartSpec<T>, autoPatches);
    } catch {
      repairedSpec = undefined;
    }
  }

  return {
    valid: !hasError,
    diagnostics,
    ...(repairedSpec ? { repairedSpec } : {})
  };
}

function resolveXLabel<T>(datum: T, index: number, xField?: string): string | number {
  if (datum && typeof datum === "object") {
    const rec = datum as Record<string, unknown>;
    if (xField && xField in rec) {
      const raw = rec[xField];
      if (raw instanceof Date) return raw.toISOString().slice(0, 10);
      if (typeof raw === "number" && Number.isFinite(raw)) return raw;
      if (typeof raw === "string") return raw;
    }
    for (const fallback of ["name", "label", "category", "date", "month", "x"]) {
      if (fallback in rec) {
        const raw = rec[fallback];
        if (typeof raw === "string" || (typeof raw === "number" && Number.isFinite(raw))) {
          return raw;
        }
      }
    }
  }
  return index;
}

function extractNumericValue<T>(
  datum: T,
  index: number,
  key: SeriesEncoding<T>["key"]
): number | null {
  if (typeof key === "function") {
    const v = key(datum, index);
    return isFiniteNumber(v) ? v : null;
  }
  if (datum && typeof datum === "object") {
    const raw = (datum as Record<string, unknown>)[key];
    if (isFiniteNumber(raw)) return raw;
    if (Array.isArray(raw)) {
      const nums = raw.filter((x): x is number => isFiniteNumber(x));
      if (nums.length > 0) {
        return nums.reduce((acc, n) => acc + n, 0) / nums.length;
      }
    }
  }
  return null;
}

export function computeChartDigest<T = Record<string, unknown>>(
  spec: ChartSpec<T>,
  opts?: DigestOptions
): ChartDigest {
  const inlineOpts = typeof spec.digest === "object" ? spec.digest : undefined;
  const maxLandmarks = Math.max(3, Math.min(64, opts?.maxLandmarks ?? inlineOpts?.maxLandmarks ?? 12));
  const maxOutliers = Math.max(1, Math.min(10, opts?.maxOutliers ?? inlineOpts?.maxOutliers ?? 5));

  const chartId = spec.id ?? "glimmer-chart";
  const validation = validateChartSpec(spec);
  const diagnostics = validation.diagnostics;
  const hasError = diagnostics.some((d) => d.severity === "error");

  // Synthesize rows for hierarchy or sankey when `data` is empty
  let effectiveRows: readonly Record<string, unknown>[] = (spec.data ?? []) as unknown as readonly Record<
    string,
    unknown
  >[];
  let effectiveSeries: readonly SeriesEncoding<Record<string, unknown>>[] =
    spec.series as unknown as readonly SeriesEncoding<Record<string, unknown>>[];
  let effectiveXField = spec.x?.field;

  if (effectiveRows.length === 0 && spec.hierarchyRoot) {
    const root = hierarchy(spec.hierarchyRoot).sum((d) => d.value ?? 1);
    effectiveRows = root.leaves().map((leaf) => ({
      name: leaf.data.name,
      value: leaf.value
    }));
    effectiveXField = "name";
    if (effectiveSeries.length === 0) {
      const hMark: MarkType =
        spec.kind === "sunburst"
          ? "sunburst"
          : spec.kind === "pack"
            ? "pack"
            : spec.kind === "tree"
              ? "tree"
              : spec.kind === "radialTree"
                ? "radialTree"
                : spec.kind === "orthogonalTree"
                  ? "orthogonalTree"
                  : spec.kind === "icicle"
                    ? "icicle"
                    : "treemap";
      effectiveSeries = [
        {
          id: "hierarchy-value",
          mark: hMark,
          key: "value",
          label: spec.title ?? "Value"
        }
      ];
    }
  } else if (effectiveRows.length === 0 && spec.sankey) {
    effectiveRows = spec.sankey.links.map((l) => ({
      flow: `${l.source} → ${l.target}`,
      value: l.value
    }));
    effectiveXField = "flow";
    if (effectiveSeries.length === 0) {
      effectiveSeries = [
        {
          id: "flow-value",
          mark: "sankey",
          key: "value",
          label: "Flow Volume"
        }
      ];
    }
  } else if (effectiveRows.length === 0 && spec.chord) {
    const chordRows: Record<string, unknown>[] = [];
    for (let i = 0; i < spec.chord.matrix.length; i++) {
      const row = spec.chord.matrix[i] ?? [];
      for (let j = 0; j < row.length; j++) {
        const v = row[j] ?? 0;
        if (v > 0) {
          chordRows.push({
            flow: `${spec.chord.names[i] ?? i} → ${spec.chord.names[j] ?? j}`,
            value: v
          });
        }
      }
    }
    effectiveRows = chordRows;
    effectiveXField = "flow";
    if (effectiveSeries.length === 0) {
      effectiveSeries = [
        {
          id: "chord-flow",
          mark: "chord",
          key: "value",
          label: "Relational Flow"
        }
      ];
    }
  } else if (effectiveRows.length === 0 && spec.graph) {
    effectiveRows = spec.graph.nodes.map((n) => ({
      name: n.label ?? n.id,
      value: n.value ?? spec.graph!.links.filter((l) => l.source === n.id || l.target === n.id).length
    }));
    effectiveXField = "name";
    if (effectiveSeries.length === 0) {
      const gMark: MarkType =
        spec.kind === "arcDiagram"
          ? "arcDiagram"
          : spec.kind === "circularGraph"
            ? "circularGraph"
            : spec.kind === "cartesianGraph"
              ? "cartesianGraph"
              : spec.kind === "graph3d"
                ? "graph3d"
                : spec.kind === "dag"
                  ? "dag"
                  : "network";
      effectiveSeries = [{ id: "graph-degree", mark: gMark, key: "value", label: "Node Weight" }];
    }
  } else if (effectiveRows.length === 0 && spec.orgRoot) {
    const orgRows: Record<string, unknown>[] = [];
    const walkOrg = (node: OrgNodeInput, depth: number): void => {
      orgRows.push({ name: node.name, depth: depth + 1 });
      for (const c of node.children ?? []) walkOrg(c, depth + 1);
    };
    walkOrg(spec.orgRoot, 0);
    effectiveRows = orgRows;
    effectiveXField = "name";
    if (effectiveSeries.length === 0) {
      effectiveSeries = [{ id: "org-depth", mark: "organization", key: "depth", label: "Org Depth" }];
    }
  } else if (effectiveRows.length === 0 && spec.vennSets) {
    effectiveRows = spec.vennSets.map((v) => ({
      name: v.label ?? v.sets.join(" ∩ "),
      value: v.value
    }));
    effectiveXField = "name";
    if (effectiveSeries.length === 0) {
      effectiveSeries = [{ id: "venn-value", mark: "venn", key: "value", label: "Set Size" }];
    }
  } else if (effectiveRows.length === 0 && spec.ganttTasks) {
    effectiveRows = spec.ganttTasks.map((t) => {
      const startMs = typeof t.start === "number" ? t.start : Date.parse(String(t.start));
      const endMs = typeof t.end === "number" ? t.end : Date.parse(String(t.end));
      const days = Math.max(0, Math.round((endMs - startMs) / 86_400_000));
      return { name: t.name, durationDays: Number.isFinite(days) ? days : 1 };
    });
    effectiveXField = "name";
    if (effectiveSeries.length === 0) {
      effectiveSeries = [{ id: "gantt-duration", mark: "gantt", key: "durationDays", label: "Duration (days)" }];
    }
  } else if (effectiveRows.length === 0 && (spec.geoFeatures || spec.topology)) {
    const resolvedGeo =
      spec.geoFeatures && spec.geoFeatures.length > 0
        ? spec.geoFeatures
        : spec.topology
          ? decodeTopoJson(spec.topology, spec.topologyObject).features
          : [];
    effectiveRows = resolvedGeo.map((f, idx) => ({
      name: String(f.properties?.name ?? f.properties?.code ?? f.id ?? `Region ${idx + 1}`),
      value: Number(f.properties?.value ?? 1)
    }));
    effectiveXField = "name";
    if (effectiveSeries.length === 0) {
      effectiveSeries = [{ id: "geo-value", mark: "choropleth", key: "value", label: "Region Value" }];
    }
  } else if (effectiveRows.length === 0 && spec.globeFlights && spec.globeFlights.length > 0) {
    effectiveRows = spec.globeFlights.map((fl, idx) => ({
      route: fl.label ?? `Route ${idx + 1}`,
      value: fl.value ?? 1
    }));
    effectiveXField = "route";
    if (effectiveSeries.length === 0) {
      effectiveSeries = [{ id: "globe-flights", mark: "globe3d", key: "value", label: "Flight Traffic" }];
    }
  } else if (effectiveRows.length === 0 && spec.polygons3d && spec.polygons3d.length > 0) {
    effectiveRows = spec.polygons3d.map((poly, idx) => ({
      name: poly.label ?? poly.id ?? `Polygon ${idx + 1}`,
      height: poly.value ?? poly.height
    }));
    effectiveXField = "name";
    if (effectiveSeries.length === 0) {
      effectiveSeries = [{ id: "poly-height", mark: "polygons3d", key: "height", label: "Extruded Height" }];
    }
  } else if (
    effectiveRows.length === 0 &&
    (spec.kind === "globe3d" || spec.kind === "flowGL" || spec.kind === "map3d")
  ) {
    effectiveRows = [{ name: spec.kind, value: 1 }];
    effectiveXField = "name";
    if (effectiveSeries.length === 0) {
      effectiveSeries = [{ id: spec.kind, mark: spec.kind, key: "value", label: spec.title ?? spec.kind }];
    }
  }

  let status: ChartStatus = "ready";
  if (hasError) {
    status = "degraded";
  } else if (effectiveRows.length === 0) {
    status = "empty";
  } else if (
    effectiveRows.length === 1 &&
    spec.kind !== "bullet" &&
    spec.kind !== "gauge" &&
    spec.kind !== "linearGauge" &&
    spec.kind !== "ringGauge" &&
    spec.kind !== "speedometerGauge" &&
    spec.kind !== "gradeGauge" &&
    spec.kind !== "liquidFill" &&
    spec.kind !== "segmentedDonut" &&
    spec.kind !== "globe3d" &&
    spec.kind !== "flowGL" &&
    spec.kind !== "map3d"
  ) {
    status = "single-datum";
  }

  const xLabels = effectiveRows.map((row, i) =>
    resolveXLabel(row, i, effectiveXField ?? effectiveSeries[0]?.categoryKey)
  );

  let xDomain: ChartDigest["xDomain"] = null;
  if (xLabels.length > 0) {
    const allNumbers = xLabels.every((x): x is number => typeof x === "number");
    if (allNumbers) {
      let minX = xLabels[0]!;
      let maxX = xLabels[0]!;
      for (const v of xLabels) {
        if (v < minX) minX = v;
        if (v > maxX) maxX = v;
      }
      xDomain = [minX, maxX];
    } else if (xLabels.length <= 12) {
      xDomain = xLabels.map(String);
    } else {
      xDomain = [String(xLabels[0]), String(xLabels[xLabels.length - 1])];
    }
  }

  let leftMin = Infinity;
  let leftMax = -Infinity;
  let rightMin = Infinity;
  let rightMax = -Infinity;

  const leftYAxis = extractPrimaryYEncoding(spec.y, "left");
  const rightYAxis = extractPrimaryYEncoding(spec.y, "right");

  const seriesDigests: SeriesDigest[] = effectiveSeries.map((s, sIdx) => {
    const id =
      s.id ?? (typeof s.key === "string" ? s.key : `series-${sIdx + 1}`);
    const label = s.label ?? humanizeKey(id);
    const axisId = s.yAxisId ?? "left";
    const axisUnit = (axisId === "right" ? rightYAxis?.unit : leftYAxis?.unit) ?? null;
    const unit = s.unit ?? axisUnit;

    const values = effectiveRows.map((r, i) =>
      extractNumericValue(
        r as unknown as T,
        i,
        (s.closeKey ?? s.key) as SeriesEncoding<T>["key"]
      )
    );
    const stats = summarizeSeries(values, maxOutliers);

    if (stats.min && stats.max) {
      if (axisId === "right") {
        if (stats.min.value < rightMin) rightMin = stats.min.value;
        if (stats.max.value > rightMax) rightMax = stats.max.value;
      } else {
        if (stats.min.value < leftMin) leftMin = stats.min.value;
        if (stats.max.value > leftMax) leftMax = stats.max.value;
      }
    }

    const toPt = (pt: { index: number; value: number } | null): DigestPoint | null =>
      pt ? { x: xLabels[pt.index] ?? pt.index, y: pt.value } : null;

    const validIndexed: { idx: number; xLabel: string | number; y: number }[] = [];
    for (let i = 0; i < values.length; i++) {
      const v = values[i];
      if (isFiniteNumber(v)) {
        validIndexed.push({ idx: i, xLabel: xLabels[i] ?? i, y: v });
      }
    }

    const sampled = downsampleLttb(
      validIndexed,
      maxLandmarks,
      (d) => d.idx,
      (d) => d.y
    );

    const landmarks: (readonly [string | number, number])[] = sampled.map((p) => [
      p.xLabel,
      Number(p.y.toPrecision(8))
    ]);

    const outliers: DigestOutlier[] = stats.outliers.map((o) => ({
      x: xLabels[o.index] ?? o.index,
      y: o.value,
      zScore: o.zScore
    }));

    return {
      id,
      label,
      mark: s.mark,
      unit,
      count: stats.count,
      validCount: stats.validCount,
      nullCount: stats.nullCount,
      min: toPt(stats.min),
      max: toPt(stats.max),
      first: toPt(stats.first),
      last: toPt(stats.last),
      mean: stats.mean,
      median: stats.median,
      delta: stats.delta,
      deltaPct: stats.deltaPct,
      trend: stats.trend,
      outliers,
      landmarks
    };
  });

  const yDomain: ChartDigest["yDomain"] = {
    ...(Number.isFinite(leftMin) && Number.isFinite(leftMax)
      ? { left: [leftMin, leftMax] as const }
      : {}),
    ...(Number.isFinite(rightMin) && Number.isFinite(rightMax)
      ? { right: [rightMin, rightMax] as const }
      : {})
  };

  const topology: GraphTopologyDigest | undefined = spec.graph
    ? computeGraphTopologyDigest(spec.graph.nodes, spec.graph.links)
    : undefined;

  let mlMetrics: MlEvaluationDigest | undefined;
  if (spec.kind === "rocPr" && effectiveRows.length > 0) {
    const scoreKey = typeof effectiveSeries[0]?.key === "string" ? effectiveSeries[0].key : "score";
    const labelKey = effectiveSeries[0]?.categoryKey ?? spec.x?.field ?? "label";
    const samples: BinaryClassificationSample[] = [];
    for (const r of effectiveRows) {
      const sc = r[scoreKey];
      const lb = r[labelKey];
      if (isFiniteNumber(sc) && (typeof lb === "number" || typeof lb === "boolean")) {
        samples.push({ label: lb, score: sc });
      }
    }
    if (samples.length > 0) {
      const roc = computeRocPrMetrics(samples);
      mlMetrics = {
        rocAuc: roc.rocAuc,
        prAuc: roc.prAuc,
        bestThreshold: roc.bestThreshold,
        bestF1: roc.bestF1
      };
    }
  } else if (spec.kind === "calibration" && effectiveRows.length > 0) {
    const scoreKey = typeof effectiveSeries[0]?.key === "string" ? effectiveSeries[0].key : "score";
    const labelKey = effectiveSeries[0]?.categoryKey ?? spec.x?.field ?? "label";
    const samples: BinaryClassificationSample[] = [];
    for (const r of effectiveRows) {
      const sc = r[scoreKey];
      const lb = r[labelKey];
      if (isFiniteNumber(sc) && (typeof lb === "number" || typeof lb === "boolean")) {
        samples.push({ label: lb, score: sc });
      }
    }
    if (samples.length > 0) {
      const cal = computeCalibrationBins(samples, spec.calibrationBins ?? 10);
      mlMetrics = {
        brierScore: cal.brierScore,
        ece: cal.ece
      };
    }
  } else if (spec.kind === "confusionMatrix" && effectiveRows.length > 0) {
    const actualKey = spec.x?.field ?? "actual";
    const predKey = effectiveSeries[0]?.yField ?? effectiveSeries[0]?.categoryKey ?? "predicted";
    const countKey = typeof effectiveSeries[0]?.key === "string" ? effectiveSeries[0].key : "count";
    const cells: ConfusionCellInput[] = [];
    for (const r of effectiveRows) {
      const a = r[actualKey];
      const p = r[predKey];
      const c = r[countKey];
      if (a !== undefined && p !== undefined && isFiniteNumber(c)) {
        cells.push({ actual: String(a), predicted: String(p), count: c });
      }
    }
    if (cells.length > 0) {
      const cm = computeConfusionMatrixSummary(cells, spec.classLabels);
      mlMetrics = {
        accuracy: cm.accuracy,
        macroF1: cm.macroF1
      };
    }
  }

  let observability: ObservabilityDigest | undefined;
  if (spec.kind === "horizon" && effectiveRows.length > 0) {
    const allValues: number[] = [];
    for (const s of effectiveSeries) {
      for (let i = 0; i < effectiveRows.length; i++) {
        const v = extractNumericValue(
          effectiveRows[i] as unknown as T,
          i,
          s.key as SeriesEncoding<T>["key"]
        );
        if (isFiniteNumber(v)) allValues.push(v);
      }
    }
    if (allValues.length > 0) {
      const hb = computeHorizonBands(allValues, {
        bands: spec.horizonBands ?? 3,
        baseline: spec.horizonBaseline ?? 0
      });
      observability = {
        horizonBands: hb.bands,
        horizonBaseline: Number(hb.baselineValue.toFixed(3)),
        horizonMaxMagnitude: Number(hb.maxMagnitude.toFixed(3))
      };
    }
  } else if (spec.kind === "eventStrip" && effectiveRows.length > 0) {
    const laneKey = effectiveSeries[0]?.yField ?? effectiveSeries[0]?.categoryKey ?? "lane";
    const sevKey = spec.eventSeverityField ?? "severity";
    const lanes = new Set<string>();
    const severityCounts: Record<string, number> = {};
    for (const r of effectiveRows) {
      const ln = r[laneKey];
      if (ln !== undefined && ln !== null) lanes.add(String(ln));
      const sevRaw = r[sevKey] ?? r["status"] ?? "info";
      const sev = String(sevRaw).toLowerCase();
      severityCounts[sev] = (severityCounts[sev] ?? 0) + 1;
    }
    observability = {
      laneCount: Math.max(1, lanes.size),
      eventCount: effectiveRows.length,
      severityCounts
    };
  } else if (spec.kind === "quantileHeatmap" && effectiveRows.length > 0) {
    const timeKey = spec.x?.field ?? "time";
    const latKey = typeof effectiveSeries[0]?.key === "string" ? effectiveSeries[0].key : "latency";
    const countKey = effectiveSeries[0]?.sizeKey ?? "count";
    const samples: QuantileLatencySample[] = [];
    for (let i = 0; i < effectiveRows.length; i++) {
      const r = effectiveRows[i]!;
      const lat = r[latKey];
      if (isFiniteNumber(lat)) {
        const cnt = r[countKey];
        samples.push({
          time: String(r[timeKey] ?? i),
          latency: lat,
          ...(isFiniteNumber(cnt) ? { count: cnt } : {})
        });
      }
    }
    if (samples.length > 0) {
      const qh = computeQuantileHeatmap(samples, {
        buckets: spec.quantileBuckets ?? 12,
        scale: spec.quantileScale ?? "log"
      });
      observability = {
        p50: qh.overallP50,
        p95: qh.overallP95,
        p99: qh.overallP99,
        quantileScale: qh.scale,
        bucketCount: qh.bucketEdges.length - 1
      };
    }
  } else if (spec.kind === "sloBurn" && effectiveRows.length > 0) {
    const timeKey = spec.x?.field ?? "time";
    const primaryKey = typeof effectiveSeries[0]?.key === "string" ? effectiveSeries[0].key : "errorRate";
    const totalKey = effectiveSeries[0]?.sizeKey ?? "total";
    const samples: SloBurnSampleInput[] = effectiveRows.map((r, i) => {
      const rawPrimary = r[primaryKey];
      const rawErrors = r["errors"];
      const rawTotal = r[totalKey];
      const rawRate = r["errorRate"];
      const isErrorsField = primaryKey === "errors";
      return {
        time: String(r[timeKey] ?? i),
        ...(isFiniteNumber(rawTotal) ? { total: rawTotal } : {}),
        ...(isErrorsField && isFiniteNumber(rawPrimary)
          ? { errors: rawPrimary }
          : isFiniteNumber(rawErrors)
            ? { errors: rawErrors }
            : {}),
        ...(!isErrorsField && isFiniteNumber(rawPrimary)
          ? { errorRate: rawPrimary }
          : isFiniteNumber(rawRate)
            ? { errorRate: rawRate }
            : {})
      };
    });
    const slo = computeSloBurnMetrics(samples, {
      ...(spec.sloTarget !== undefined ? { sloTarget: spec.sloTarget } : {}),
      ...(spec.fastBurnThreshold !== undefined ? { fastBurnThreshold: spec.fastBurnThreshold } : {}),
      ...(spec.slowBurnThreshold !== undefined ? { slowBurnThreshold: spec.slowBurnThreshold } : {})
    });
    observability = {
      sloTarget: slo.sloTarget,
      remainingBudgetPct: slo.finalRemainingBudgetPct,
      currentBurnRate: slo.currentBurnRate,
      peakBurnRate: slo.peakBurnRate,
      breached: slo.breached,
      breachTime: slo.breachTime,
      sloStatus: slo.status
    };
  }

  // Build deterministic factual 1-2 sentence caption
  const titlePrefix = spec.title ? `${spec.title}: ` : "";
  let caption: string;

  if (status === "degraded") {
    const firstErr = diagnostics.find((d) => d.severity === "error");
    caption = `${titlePrefix}Degraded ${spec.kind} chart (${firstErr?.message ?? "configuration error"}).`;
  } else if (status === "empty") {
    caption = `${titlePrefix}Empty ${spec.kind} chart with 0 data points.`;
  } else if (spec.kind === "rocPr" && mlMetrics?.rocAuc !== undefined) {
    caption =
      `${titlePrefix}ROC / Precision-Recall evaluation (${effectiveRows.length} samples). ` +
      `ROC-AUC ${mlMetrics.rocAuc.toFixed(3)}, PR-AUC ${(mlMetrics.prAuc ?? 0).toFixed(3)}, ` +
      `optimal F1 ${(mlMetrics.bestF1 ?? 0).toFixed(3)} at threshold ${(mlMetrics.bestThreshold ?? 0.5).toFixed(2)}.`;
  } else if (spec.kind === "calibration" && mlMetrics?.brierScore !== undefined) {
    caption =
      `${titlePrefix}Calibration reliability diagram (${effectiveRows.length} samples, ${spec.calibrationBins ?? 10} bins). ` +
      `Brier score ${mlMetrics.brierScore.toFixed(4)}, ECE ${(mlMetrics.ece ?? 0).toFixed(4)}.`;
  } else if (spec.kind === "confusionMatrix" && mlMetrics?.accuracy !== undefined) {
    caption =
      `${titlePrefix}Confusion matrix evaluation across ${effectiveRows.length} cells. ` +
      `Accuracy ${(mlMetrics.accuracy * 100).toFixed(1)}%, macro-F1 ${(mlMetrics.macroF1 ?? 0).toFixed(3)}.`;
  } else if (spec.kind === "horizon" && observability?.horizonBands !== undefined) {
    caption =
      `${titlePrefix}Horizon telemetry chart (${seriesDigests.length} strip(s), ${observability.horizonBands} folded bands around baseline ${observability.horizonBaseline ?? 0}, ` +
      `max deviation ±${observability.horizonMaxMagnitude ?? 0}).`;
  } else if (spec.kind === "eventStrip" && observability?.eventCount !== undefined) {
    const sevSummary = Object.entries(observability.severityCounts ?? {})
      .map(([k, v]) => `${v} ${k}`)
      .join(", ");
    caption =
      `${titlePrefix}Event strip timeline with ${observability.eventCount} events across ${observability.laneCount ?? 1} lane(s)` +
      (sevSummary ? ` (${sevSummary}).` : ".");
  } else if (spec.kind === "quantileHeatmap" && observability?.p99 !== undefined) {
    caption =
      `${titlePrefix}Tail-latency quantile heatmap (${observability.quantileScale ?? "log"} scale, ${observability.bucketCount ?? 12} buckets): ` +
      `p50=${observability.p50 ?? 0}, p95=${observability.p95 ?? 0}, p99=${observability.p99}.`;
  } else if (spec.kind === "sloBurn" && observability?.sloTarget !== undefined) {
    const targetPct = Number(((observability.sloTarget ?? 0.999) * 100).toFixed(3));
    const breachClause = observability.breached
      ? ` (budget exhausted at ${observability.breachTime ?? "window end"})`
      : "";
    caption =
      `${titlePrefix}SLO ${targetPct}% error-budget burn [${observability.sloStatus ?? "healthy"}]: ` +
      `${(observability.remainingBudgetPct ?? 100).toFixed(1)}% budget remaining, current burn ${(observability.currentBurnRate ?? 0).toFixed(2)}x, peak ${(observability.peakBurnRate ?? 0).toFixed(2)}x${breachClause}.`;
  } else {
    const primary = seriesDigests[0];
    const fmtPreset =
      effectiveSeries[0]?.format ??
      leftYAxis?.format ??
      (primary?.unit === "USD" ? "currency-compact" : "compact");

    if (primary && primary.min && primary.max && primary.last) {
      const domainPhrase =
        xDomain && xDomain.length >= 2
          ? ` across ${String(xDomain[0])}..${String(xDomain[xDomain.length - 1])}`
          : "";
      const deltaStr =
        primary.deltaPct !== null
          ? ` (${primary.deltaPct >= 0 ? "+" : ""}${primary.deltaPct}% overall, ${primary.trend})`
          : ` (${primary.trend})`;
      const secondaryClause =
        seriesDigests.length > 1
          ? ` Includes ${seriesDigests.length} series (${seriesDigests.map((s) => s.label).join(", ")}).`
          : "";
      const topoClause =
        topology && spec.kind === "dag"
          ? ` Topology: ${topology.nodeCount} nodes, ${topology.edgeCount} edges, ${topology.isDag ? "acyclic DAG" : "cyclic graph"}.`
          : "";
      caption =
        `${titlePrefix}${humanizeKey(spec.kind)} chart${domainPhrase}. ` +
        `${primary.label} ranges from ${formatValue(primary.min.y, fmtPreset)} (${String(primary.min.x)}) ` +
        `to ${formatValue(primary.max.y, fmtPreset)} (${String(primary.max.x)}), ending at ${formatValue(primary.last.y, fmtPreset)}${deltaStr}.${secondaryClause}${topoClause}`;
    } else {
      caption = `${titlePrefix}${humanizeKey(spec.kind)} chart with ${effectiveRows.length} records.`;
    }
  }

  return {
    schemaVersion: "1.0",
    chartId,
    kind: spec.kind,
    status,
    title: spec.title ?? null,
    caption,
    xDomain,
    yDomain,
    series: seriesDigests,
    ...(topology ? { topology } : {}),
    ...(mlMetrics ? { mlMetrics } : {}),
    ...(observability ? { observability } : {}),
    diagnostics
  };
}

export function estimateTokenCount(payload: string | unknown): number {
  const text = typeof payload === "string" ? payload : JSON.stringify(payload);
  return Math.max(1, Math.ceil(text.length / 4));
}

export function formatDigestMarkdown(digest: ChartDigest): string {
  const lines: string[] = [];
  lines.push(`### ${digest.title ?? digest.chartId} (\`${digest.kind}\` · \`${digest.status}\`)`);
  lines.push("");
  lines.push(`> ${digest.caption}`);
  lines.push("");

  if (digest.series.length > 0) {
    lines.push("| Series | Mark | Min | Max | Mean | Delta % | Trend |");
    lines.push("|---|---|---:|---:|---:|---:|---|");
    for (const s of digest.series) {
      const minStr = s.min ? `${s.min.y} (@ ${String(s.min.x)})` : "—";
      const maxStr = s.max ? `${s.max.y} (@ ${String(s.max.x)})` : "—";
      const meanStr = s.mean !== null ? String(Number(s.mean.toFixed(2))) : "—";
      const pctStr =
        s.deltaPct !== null ? `${s.deltaPct >= 0 ? "+" : ""}${s.deltaPct}%` : "—";
      lines.push(`| ${s.label} | \`${s.mark}\` | ${minStr} | ${maxStr} | ${meanStr} | ${pctStr} | ${s.trend} |`);
    }
  }

  if (digest.topology) {
    lines.push("");
    lines.push(
      `**Topology**: ${digest.topology.nodeCount} nodes · ${digest.topology.edgeCount} edges · ${digest.topology.componentCount} component(s) · \`isDag=${digest.topology.isDag}\``
    );
  }

  if (digest.mlMetrics) {
    const parts: string[] = [];
    if (digest.mlMetrics.rocAuc !== undefined) parts.push(`ROC-AUC=${digest.mlMetrics.rocAuc}`);
    if (digest.mlMetrics.prAuc !== undefined) parts.push(`PR-AUC=${digest.mlMetrics.prAuc}`);
    if (digest.mlMetrics.bestF1 !== undefined) parts.push(`Best F1=${digest.mlMetrics.bestF1}`);
    if (digest.mlMetrics.brierScore !== undefined) parts.push(`Brier=${digest.mlMetrics.brierScore}`);
    if (digest.mlMetrics.ece !== undefined) parts.push(`ECE=${digest.mlMetrics.ece}`);
    if (digest.mlMetrics.accuracy !== undefined) parts.push(`Accuracy=${digest.mlMetrics.accuracy}`);
    if (digest.mlMetrics.macroF1 !== undefined) parts.push(`Macro-F1=${digest.mlMetrics.macroF1}`);
    if (parts.length > 0) {
      lines.push("");
      lines.push(`**ML Metrics**: ${parts.join(" · ")}`);
    }
  }

  if (digest.observability) {
    const obs = digest.observability;
    const parts: string[] = [];
    if (obs.horizonBands !== undefined) {
      parts.push(`Bands=${obs.horizonBands}`, `Baseline=${obs.horizonBaseline ?? 0}`, `Max±=${obs.horizonMaxMagnitude ?? 0}`);
    }
    if (obs.eventCount !== undefined) {
      parts.push(`Events=${obs.eventCount}`, `Lanes=${obs.laneCount ?? 1}`);
    }
    if (obs.p99 !== undefined) {
      parts.push(`p50=${obs.p50 ?? 0}`, `p95=${obs.p95 ?? 0}`, `p99=${obs.p99}`);
    }
    if (obs.sloStatus !== undefined) {
      parts.push(
        `SLO=${Number(((obs.sloTarget ?? 0.999) * 100).toFixed(3))}%`,
        `Status=${obs.sloStatus}`,
        `RemainingBudget=${obs.remainingBudgetPct ?? 100}%`,
        `Burn=${obs.currentBurnRate ?? 0}x (peak ${obs.peakBurnRate ?? 0}x)`
      );
    }
    if (parts.length > 0) {
      lines.push("");
      lines.push(`**Observability**: ${parts.join(" · ")}`);
    }
  }

  if (digest.diagnostics.length > 0) {
    lines.push("");
    lines.push("#### Diagnostics");
    for (const d of digest.diagnostics) {
      lines.push(`- **[${d.severity.toUpperCase()}] \`${d.code}\`** (\`${d.path}\`): ${d.message} _${d.suggestion}_`);
    }
  }

  return lines.join("\n");
}

export function getChartSpecJsonSchema(): Record<string, unknown> {
  return {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    $id: "https://glimmercn.dev/schemas/chart-spec-v1.json",
    title: "GlimmerChartSpec",
    type: "object",
    required: ["kind", "data", "series"],
    properties: {
      id: { type: "string", pattern: "^[a-zA-Z0-9_-]{1,64}$" },
      kind: {
        type: "string",
        enum: [
          "cartesian",
          "pie",
          "donut",
          "radar",
          "radialBar",
          "gauge",
          "treemap",
          "sunburst",
          "pack",
          "tree",
          "sankey",
          "chord",
          "funnel",
          "heatmap",
          "calendar",
          "sparkline",
          "bullet",
          "histogram",
          "boxplot",
          "violin",
          "ridgeline",
          "candlestick",
          "waterfall",
          "bubble",
          "lollipop",
          "dumbbell",
          "slope",
          "network",
          "organization",
          "arcDiagram",
          "timeline",
          "streamgraph",
          "packedBubble",
          "variablePie",
          "variwide",
          "marimekko",
          "pyramid",
          "venn",
          "wordCloud",
          "pareto",
          "rangeArea",
          "columnRange",
          "windbarb",
          "vector",
          "tilemap",
          "parallelCoordinates",
          "pictorial",
          "bar3d",
          "pie3d",
          "stock",
          "map",
          "gantt",
          "beeswarm",
          "raincloud",
          "icicle",
          "waffle",
          "unit",
          "polarArea",
          "quadrant",
          "rangeBar",
          "radialColumn",
          "coneFunnel",
          "linearGauge",
          "bump",
          "polarLine",
          "barRace",
          "halfDonut",
          "nestedPie",
          "effectScatter",
          "scatterRegression",
          "singleAxisScatter",
          "scatterMatrix",
          "hexbin",
          "polarHeatmap",
          "circularGraph",
          "radialTree",
          "ringGauge",
          "pictorialBar",
          "themeRiver",
          "matrix",
          "cyclePlot",
          "scatter3d",
          "line3d",
          "surface3d",
          "bar3dGrid",
          "globe3d",
          "flowGL",
          "lines",
          "profile",
          "errorBar",
          "profit",
          "contour",
          "stage",
          "segmentedDonut",
          "liquidFill",
          "calendarPie",
          "cartesianGraph",
          "orthogonalTree",
          "speedometerGauge",
          "gradeGauge",
          "map3d",
          "polygons3d",
          "graph3d",
          "dag",
          "rocPr",
          "calibration",
          "confusionMatrix",
          "horizon",
          "eventStrip",
          "quantileHeatmap",
          "sloBurn"
        ]
      },
      projection: {
        type: "string",
        enum: [
          "equirectangular",
          "mercator",
          "naturalEarth",
          "naturalEarth1",
          "equalEarth",
          "albersUsa",
          "orthographic"
        ]
      },
      title: { type: "string", maxLength: 160 },
      description: { type: "string", maxLength: 500 },
      data: { type: "array", items: { type: "object" } },
      x: {
        type: "object",
        properties: {
          field: { type: "string" },
          label: { type: "string" },
          unit: { type: "string" },
          format: { type: "string" },
          scale: {
            type: "string",
            enum: ["linear", "pow", "sqrt", "log", "symlog", "time", "utc", "band", "point"]
          }
        }
      },
      y: {
        oneOf: [
          { type: "object" },
          { type: "array", minItems: 1, maxItems: 2, items: { type: "object" } }
        ]
      },
      series: {
        type: "array",
        minItems: 1,
        maxItems: 32,
        items: {
          type: "object",
          required: ["mark", "key"],
          properties: {
            id: { type: "string" },
            mark: { type: "string" },
            key: { type: "string" },
            label: { type: "string" },
            color: { type: "string" },
            curve: { type: "string" },
            stackId: { type: "string" },
            connectNulls: { type: "boolean" },
            yAxisId: { type: "string", enum: ["left", "right"] }
          }
        }
      }
    }
  };
}

/**
 * Generates clean, human-idiomatic TSX source code corresponding 1:1 to a `ChartSpec`.
 */
export function specToTsx<T = Record<string, unknown>>(spec: ChartSpec<T>): string {
  const heightProp = spec.height ? ` height={${spec.height}}` : " height={320}";
  const titleProp = spec.title ? ` title=${JSON.stringify(spec.title)}` : "";

  if (spec.kind === "pie" || spec.kind === "donut") {
    const tag = spec.kind === "donut" ? "DonutChart" : "PieChart";
    const s = spec.series[0];
    const key = typeof s?.key === "string" ? s.key : "value";
    const cat = s?.categoryKey ?? spec.x?.field ?? "name";
    const centerProps =
      spec.kind === "donut" && spec.centerValue
        ? ` centerLabel=${JSON.stringify(spec.centerLabel ?? "")} centerValue=${JSON.stringify(spec.centerValue)}`
        : "";
    return [
      `<${tag}`,
      `  data={data}${titleProp}${heightProp}`,
      `  categoryField=${JSON.stringify(cat)}`,
      `  valueField=${JSON.stringify(key)}${centerProps}`,
      `>`,
      `  <Tooltip />`,
      `  <Legend />`,
      `</${tag}>`
    ].join("\n");
  }

  if (spec.kind === "radar") {
    const cat = spec.x?.field ?? "metric";
    const seriesLines = spec.series.map((s) => {
      const k = typeof s.key === "string" ? s.key : "value";
      return `  <LineSeries field=${JSON.stringify(k)} label=${JSON.stringify(s.label ?? humanizeKey(k))} />`;
    });
    return [
      `<RadarChart data={data}${titleProp}${heightProp} angleField=${JSON.stringify(cat)}>`,
      ...seriesLines,
      `  <Tooltip />`,
      `  <Legend />`,
      `</RadarChart>`
    ].join("\n");
  }

  if (spec.kind === "treemap" || spec.kind === "sunburst" || spec.kind === "pack" || spec.kind === "tree" || spec.kind === "icicle") {
    const tag =
      spec.kind === "sunburst"
        ? "SunburstChart"
        : spec.kind === "pack"
          ? "CirclePackingChart"
          : spec.kind === "tree"
            ? "TreeChart"
            : spec.kind === "icicle"
              ? "IcicleChart"
              : "TreemapChart";
    const modeAttr = spec.kind === "icicle" && spec.icicleMode ? ` mode=${JSON.stringify(spec.icicleMode)}` : "";
    return `<${tag} root={hierarchyRoot}${modeAttr}${titleProp}${heightProp} />`;
  }

  if (spec.kind === "sankey") {
    return `<SankeyChart nodes={sankey.nodes} links={sankey.links}${titleProp}${heightProp} />`;
  }

  if (spec.kind === "chord") {
    return `<ChordChart names={chord.names} matrix={chord.matrix}${titleProp}${heightProp} />`;
  }

  if (spec.kind === "gauge") {
    const k = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    const tgt = spec.target !== undefined ? ` target={${spec.target}}` : "";
    return `<GaugeChart data={data} valueField=${JSON.stringify(k)}${tgt}${titleProp}${heightProp} />`;
  }

  if (spec.kind === "calendar") {
    const dateField = spec.x?.field ?? "date";
    const valField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<CalendarChart data={data} dateField=${JSON.stringify(dateField)} valueField=${JSON.stringify(valField)}${titleProp} height={190} />`;
  }

  if (spec.kind === "bubble") {
    const xField = spec.x?.field ?? "x";
    const s0 = spec.series[0];
    const yField = typeof s0?.key === "string" ? s0.key : "y";
    const sizeField = s0?.sizeKey ?? "size";
    return `<BubbleChart data={data} xField=${JSON.stringify(xField)} yField=${JSON.stringify(yField)} sizeField=${JSON.stringify(sizeField)}${titleProp}${heightProp} />`;
  }

  if (spec.kind === "lollipop") {
    const catField = spec.x?.field ?? "category";
    const valField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    const layoutAttr = spec.layout ? ` layout=${JSON.stringify(spec.layout)}` : "";
    return `<LollipopChart data={data} categoryField=${JSON.stringify(catField)} valueField=${JSON.stringify(valField)}${layoutAttr}${titleProp}${heightProp} />`;
  }

  if (spec.kind === "dumbbell" || spec.kind === "slope") {
    const tag = spec.kind === "slope" ? "SlopeChart" : "DumbbellChart";
    const catField = spec.x?.field ?? "category";
    const s0 = spec.series[0];
    const startField = s0?.y0Key ?? "start";
    const endField = typeof s0?.key === "string" ? s0.key : "end";
    return `<${tag} data={data} categoryField=${JSON.stringify(catField)} startField=${JSON.stringify(startField)} endField=${JSON.stringify(endField)}${titleProp}${heightProp} />`;
  }

  if (spec.kind === "violin" || spec.kind === "ridgeline" || spec.kind === "beeswarm" || spec.kind === "raincloud") {
    const tag =
      spec.kind === "ridgeline"
        ? "RidgelineChart"
        : spec.kind === "beeswarm"
          ? "BeeswarmChart"
          : spec.kind === "raincloud"
            ? "RaincloudChart"
            : "ViolinChart";
    const catField = spec.x?.field ?? "category";
    const valField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "values";
    const layoutAttr = spec.layout ? ` layout=${JSON.stringify(spec.layout)}` : "";
    return `<${tag} data={data} categoryField=${JSON.stringify(catField)} valueField=${JSON.stringify(valField)}${layoutAttr}${titleProp}${heightProp} />`;
  }

  if (spec.kind === "sparkline") {
    const k = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<Sparkline data={data} field=${JSON.stringify(k)}${titleProp} height={64} />`;
  }

  if (spec.kind === "bullet") {
    const k = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<BulletChart data={data} field=${JSON.stringify(k)} target={${spec.target ?? 100}}${titleProp} height={96} />`;
  }

  if (spec.kind === "network") {
    return `<NetworkGraph nodes={graph.nodes} links={graph.links}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "organization") {
    return `<OrganizationChart root={orgRoot}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "arcDiagram") {
    return `<ArcDiagramChart nodes={graph.nodes} links={graph.links}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "timeline") {
    return `<TimelineChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "streamgraph") {
    return `<StreamgraphChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "packedBubble") {
    return `<PackedBubbleChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "variablePie") {
    return `<VariablePieChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "variwide") {
    return `<VariwideChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "marimekko") {
    return `<MarimekkoChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "pyramid") {
    return `<PyramidChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "venn") {
    return `<VennChart sets={vennSets}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "wordCloud") {
    return `<WordCloudChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "pareto") {
    return `<ParetoChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "rangeArea") {
    return `<RangeAreaChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "columnRange") {
    return `<ColumnRangeChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "windbarb") {
    return `<WindbarbChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "vector") {
    return `<VectorChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "tilemap") {
    return `<TilemapChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "parallelCoordinates") {
    return `<ParallelCoordinatesChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "pictorial") {
    return `<PictorialChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "waffle") {
    const cat = spec.series[0]?.categoryKey ?? spec.x?.field ?? "name";
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<WaffleChart data={data} categoryField=${JSON.stringify(cat)} valueField=${JSON.stringify(val)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "unit") {
    const cat = spec.series[0]?.categoryKey ?? spec.x?.field ?? "name";
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    const varAttr = spec.unitVariant ? ` variant=${JSON.stringify(spec.unitVariant)}` : "";
    return `<UnitChart data={data} categoryField=${JSON.stringify(cat)} valueField=${JSON.stringify(val)}${varAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "polarArea") {
    const cat = spec.series[0]?.categoryKey ?? spec.x?.field ?? "name";
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<PolarAreaChart data={data} categoryField=${JSON.stringify(cat)} valueField=${JSON.stringify(val)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "quadrant") {
    const xField = spec.x?.field ?? "x";
    const s0 = spec.series[0];
    const yField = typeof s0?.key === "string" ? s0.key : "y";
    const sizeAttr = s0?.sizeKey ? ` sizeField=${JSON.stringify(s0.sizeKey)}` : "";
    const catAttr = s0?.categoryKey ? ` categoryField=${JSON.stringify(s0.categoryKey)}` : "";
    return `<QuadrantChart data={data} xField=${JSON.stringify(xField)} yField=${JSON.stringify(yField)}${sizeAttr}${catAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "rangeBar") {
    const xField = spec.x?.field ?? "category";
    const s0 = spec.series[0];
    const lowField = s0?.lowKey ?? s0?.y0Key ?? "low";
    const highField = s0?.highKey ?? (typeof s0?.key === "string" ? s0.key : "high");
    const layoutAttr = spec.layout ? ` layout=${JSON.stringify(spec.layout)}` : "";
    return `<RangeBarChart data={data} xField=${JSON.stringify(xField)} lowField=${JSON.stringify(lowField)} highField=${JSON.stringify(highField)}${layoutAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "radialColumn") {
    const cat = spec.series[0]?.categoryKey ?? spec.x?.field ?? "name";
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    const revAttr = spec.reversed ? ` reversed` : "";
    return `<RadialColumnChart data={data} categoryField=${JSON.stringify(cat)} valueField=${JSON.stringify(val)}${revAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "coneFunnel") {
    const cat = spec.series[0]?.categoryKey ?? spec.x?.field ?? "stage";
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    const layoutAttr = spec.layout ? ` layout=${JSON.stringify(spec.layout)}` : "";
    return `<ConeFunnelChart data={data} categoryField=${JSON.stringify(cat)} valueField=${JSON.stringify(val)}${layoutAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "linearGauge") {
    const k = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    const tgt = spec.target !== undefined ? ` target={${spec.target}}` : "";
    const layoutAttr = spec.layout ? ` layout=${JSON.stringify(spec.layout)}` : "";
    return `<LinearGaugeChart data={data} valueField=${JSON.stringify(k)}${tgt}${layoutAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "bar3d") {
    return `<Bar3DChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "pie3d") {
    return `<Pie3DChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "stock") {
    const indProp =
      spec.indicators && spec.indicators.length > 0
        ? ` indicators={${JSON.stringify(spec.indicators)}}`
        : "";
    const volProp = spec.showVolume !== undefined ? ` showVolume={${spec.showVolume}}` : "";
    const groupProp =
      spec.dataGrouping && spec.dataGrouping !== "none"
        ? ` dataGrouping=${JSON.stringify(spec.dataGrouping)}`
        : "";
    const compareProp = spec.comparePercent ? ` comparePercent` : "";
    const extraCompare = spec.series.slice(1).map((s) => ({
      field: typeof s.key === "string" ? s.key : "close",
      ...(s.label ? { label: s.label } : {}),
      ...(s.color ? { color: s.color } : {})
    }));
    const compareSeriesProp =
      extraCompare.length > 0 ? ` compareSeries={${JSON.stringify(extraCompare)}}` : "";
    const stockMark = spec.series[0]?.mark;
    const stockTag =
      stockMark === "hlc"
        ? "HlcChart"
        : stockMark === "hollowCandlestick"
          ? "HollowCandlestickChart"
          : stockMark === "ohlc"
            ? "OhlcChart"
            : "StockChart";
    return `<${stockTag} data={data}${titleProp}${indProp}${volProp}${groupProp}${compareProp}${compareSeriesProp} height={${spec.height ?? 420}} />`;
  }
  if (spec.kind === "map") {
    const modeMark = spec.series[0]?.mark;
    const modeProp =
      modeMark && modeMark !== "choropleth" ? ` mode=${JSON.stringify(modeMark)}` : "";
    const projProp =
      spec.projection && spec.projection !== "naturalEarth"
        ? ` projection=${JSON.stringify(spec.projection)}`
        : "";
    const clusterProp = spec.clusterMarkers ? ` clusterMarkers` : "";
    const scaleProp =
      spec.colorAxisScale && spec.colorAxisScale !== "linear"
        ? ` colorAxisScale=${JSON.stringify(spec.colorAxisScale)}`
        : "";
    const stepsProp =
      spec.colorAxisSteps !== undefined ? ` colorAxisSteps={${spec.colorAxisSteps}}` : "";
    const geoProp = spec.topology
      ? ` topology={topology}${spec.topologyObject ? ` topologyObject=${JSON.stringify(spec.topologyObject)}` : ""}`
      : ` features={geoFeatures}`;
    return `<MapChart data={data}${geoProp}${modeProp}${projProp}${clusterProp}${scaleProp}${stepsProp}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "gantt") {
    const viewAttr = spec.ganttViewMode && spec.ganttViewMode !== "tree"
      ? ` viewMode=${JSON.stringify(spec.ganttViewMode)}`
      : "";
    const navAttr = spec.showNavigator === false ? ` showNavigator={false}` : "";
    return `<GanttChart tasks={ganttTasks}${viewAttr}${navAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "bump") {
    const xField = spec.x?.field ?? "period";
    return `<BumpChart data={data} xField=${JSON.stringify(xField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "polarLine") {
    const angleField = spec.x?.field ?? "angle";
    const radiusField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "radius";
    return `<PolarLineChart data={data} angleField=${JSON.stringify(angleField)} radiusField=${JSON.stringify(radiusField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "barRace") {
    const cat = spec.series[0]?.categoryKey ?? spec.x?.field ?? "name";
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    const frameAttr = spec.frameField ? ` frameField=${JSON.stringify(spec.frameField)}` : "";
    return `<BarRaceChart data={data} categoryField=${JSON.stringify(cat)} valueField=${JSON.stringify(val)}${frameAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "halfDonut") {
    const cat = spec.series[0]?.categoryKey ?? spec.x?.field ?? "name";
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<HalfDonutChart data={data} categoryField=${JSON.stringify(cat)} valueField=${JSON.stringify(val)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "nestedPie") {
    const cat = spec.series[0]?.categoryKey ?? spec.x?.field ?? "name";
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<NestedPieChart data={data} categoryField=${JSON.stringify(cat)} valueField=${JSON.stringify(val)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "effectScatter") {
    const xField = spec.x?.field ?? "x";
    const yField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "y";
    return `<EffectScatterChart data={data} xField=${JSON.stringify(xField)} yField=${JSON.stringify(yField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "scatterRegression") {
    const xField = spec.x?.field ?? "x";
    const yField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "y";
    const modelAttr = spec.regressionModel ? ` model=${JSON.stringify(spec.regressionModel)}` : "";
    return `<ScatterRegressionChart data={data} xField=${JSON.stringify(xField)} yField=${JSON.stringify(yField)}${modelAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "singleAxisScatter") {
    const xField = spec.x?.field ?? "hour";
    const valField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<SingleAxisScatterChart data={data} xField=${JSON.stringify(xField)} valueField=${JSON.stringify(valField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "scatterMatrix") {
    const dimsAttr =
      spec.matrixDimensions && spec.matrixDimensions.length > 0
        ? ` dimensions={${JSON.stringify(spec.matrixDimensions)}}`
        : "";
    return `<ScatterMatrixChart data={data}${dimsAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "hexbin") {
    const xField = spec.x?.field ?? "x";
    const yField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "y";
    return `<HexbinChart data={data} xField=${JSON.stringify(xField)} yField=${JSON.stringify(yField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "polarHeatmap") {
    const angleField = spec.x?.field ?? "angle";
    const radiusField = spec.series[0]?.yField ?? "radius";
    const valField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<PolarHeatmapChart data={data} angleField=${JSON.stringify(angleField)} radiusField=${JSON.stringify(radiusField)} valueField=${JSON.stringify(valField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "circularGraph") {
    return `<CircularGraphChart nodes={graph.nodes} links={graph.links}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "radialTree") {
    return `<RadialTreeChart root={hierarchyRoot}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "ringGauge") {
    const cat = spec.series[0]?.categoryKey ?? spec.x?.field ?? "name";
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<RingGaugeChart data={data} categoryField=${JSON.stringify(cat)} valueField=${JSON.stringify(val)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "pictorialBar") {
    const cat = spec.series[0]?.categoryKey ?? spec.x?.field ?? "name";
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    const varAttr = spec.pictorialVariant ? ` variant=${JSON.stringify(spec.pictorialVariant)}` : "";
    return `<PictorialBarChart data={data} categoryField=${JSON.stringify(cat)} valueField=${JSON.stringify(val)}${varAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "themeRiver") {
    const xField = spec.x?.field ?? "date";
    return `<ThemeRiverChart data={data} xField=${JSON.stringify(xField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "matrix") {
    const cellAttr = spec.matrixCellMark ? ` cellMark=${JSON.stringify(spec.matrixCellMark)}` : "";
    return `<MatrixChart data={data}${cellAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "cyclePlot") {
    const cycleField = spec.x?.field ?? "month";
    const subField = spec.series[0]?.categoryKey ?? "year";
    const valField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<CyclePlotChart data={data} cycleField=${JSON.stringify(cycleField)} subField=${JSON.stringify(subField)} valueField=${JSON.stringify(valField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "scatter3d") {
    const xField = spec.x?.field ?? "x";
    const yField = spec.series[0]?.yField ?? "y";
    const zField = spec.zField ?? (typeof spec.series[0]?.key === "string" ? spec.series[0].key : "z");
    return `<Scatter3DChart data={data} xField=${JSON.stringify(xField)} yField=${JSON.stringify(yField)} zField=${JSON.stringify(zField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "line3d") {
    const xField = spec.x?.field ?? "x";
    const yField = spec.series[0]?.yField ?? "y";
    const zField = spec.zField ?? (typeof spec.series[0]?.key === "string" ? spec.series[0].key : "z");
    return `<Line3DChart data={data} xField=${JSON.stringify(xField)} yField=${JSON.stringify(yField)} zField=${JSON.stringify(zField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "surface3d") {
    const xField = spec.x?.field ?? "x";
    const yField = spec.series[0]?.yField ?? "y";
    const zField = spec.zField ?? (typeof spec.series[0]?.key === "string" ? spec.series[0].key : "z");
    return `<Surface3DChart data={data} xField=${JSON.stringify(xField)} yField=${JSON.stringify(yField)} zField=${JSON.stringify(zField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "bar3dGrid") {
    const xField = spec.x?.field ?? "x";
    const yField = spec.series[0]?.yField ?? "y";
    const zField = spec.zField ?? (typeof spec.series[0]?.key === "string" ? spec.series[0].key : "z");
    return `<Bar3DGridChart data={data} xField=${JSON.stringify(xField)} yField=${JSON.stringify(yField)} zField=${JSON.stringify(zField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "globe3d") {
    return `<Globe3DChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "flowGL") {
    return `<FlowFieldChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "lines") {
    const modeAttr = spec.linesMode ? ` mode=${JSON.stringify(spec.linesMode)}` : "";
    return `<LinesChart data={data}${modeAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "profile") {
    const catField = spec.x?.field ?? "category";
    return `<ProfileChart data={data} categoryField=${JSON.stringify(catField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "errorBar") {
    const xField = spec.x?.field ?? "category";
    const valField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    const primaryAttr = spec.errorPrimaryMark ? ` primaryMark=${JSON.stringify(spec.errorPrimaryMark)}` : "";
    return `<ErrorBarChart data={data} xField=${JSON.stringify(xField)} valueField=${JSON.stringify(valField)}${primaryAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "profit") {
    const catField = spec.x?.field ?? "name";
    const valField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "profit";
    return `<ProfitChart data={data} categoryField=${JSON.stringify(catField)} profitField=${JSON.stringify(valField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "contour") {
    const xField = spec.x?.field ?? "x";
    const yField = spec.series[0]?.yField ?? (typeof spec.series[0]?.key === "string" ? spec.series[0].key : "y");
    return `<ContourChart data={data} xField=${JSON.stringify(xField)} yField=${JSON.stringify(yField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "stage") {
    const stageField = spec.x?.field ?? "stage";
    return `<StageChart data={data} stageField=${JSON.stringify(stageField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "segmentedDonut") {
    const cat = spec.series[0]?.categoryKey ?? spec.x?.field ?? "name";
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<SegmentedDonutChart data={data} categoryField=${JSON.stringify(cat)} valueField=${JSON.stringify(val)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "liquidFill") {
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    const shapeAttr = spec.liquidShape ? ` shape=${JSON.stringify(spec.liquidShape)}` : "";
    return `<LiquidFillChart data={data} valueField=${JSON.stringify(val)}${shapeAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "calendarPie") {
    const dateField = spec.x?.field ?? "date";
    return `<CalendarPieChart data={data} dateField=${JSON.stringify(dateField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "cartesianGraph") {
    return `<CartesianGraphChart nodes={graph.nodes} links={graph.links}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "orthogonalTree") {
    const orientAttr = spec.layout ? ` orientation=${JSON.stringify(spec.layout)}` : "";
    return `<OrthogonalTreeChart root={hierarchyRoot}${orientAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "speedometerGauge") {
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<SpeedometerGaugeChart data={data} valueField=${JSON.stringify(val)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "gradeGauge") {
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<GradeGaugeChart data={data} valueField=${JSON.stringify(val)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "map3d") {
    const cat = spec.x?.field ?? "code";
    const val = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "value";
    return `<Map3DChart data={data} regionField=${JSON.stringify(cat)} valueField=${JSON.stringify(val)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "polygons3d") {
    return `<Polygons3DChart data={data}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "graph3d") {
    return `<Graph3DChart nodes={graph.nodes} links={graph.links}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "dag") {
    const orientAttr =
      spec.dagOrientation && spec.dagOrientation !== "horizontal"
        ? ` orientation=${JSON.stringify(spec.dagOrientation)}`
        : "";
    return `<DagChart nodes={graph.nodes} links={graph.links}${orientAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "rocPr") {
    const labelField = spec.series[0]?.categoryKey ?? spec.x?.field ?? "label";
    const scoreField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "score";
    const modeAttr =
      spec.rocMode && spec.rocMode !== "both" ? ` mode=${JSON.stringify(spec.rocMode)}` : "";
    return `<RocPrChart data={data} labelField=${JSON.stringify(labelField)} scoreField=${JSON.stringify(scoreField)}${modeAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "calibration") {
    const labelField = spec.series[0]?.categoryKey ?? spec.x?.field ?? "label";
    const scoreField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "score";
    const binsAttr = spec.calibrationBins ? ` bins={${spec.calibrationBins}}` : "";
    return `<CalibrationChart data={data} labelField=${JSON.stringify(labelField)} scoreField=${JSON.stringify(scoreField)}${binsAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "confusionMatrix") {
    const actualField = spec.x?.field ?? "actual";
    const predictedField = spec.series[0]?.yField ?? spec.series[0]?.categoryKey ?? "predicted";
    const countField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "count";
    const normAttr =
      spec.confusionNormalize && spec.confusionNormalize !== "row"
        ? ` normalize=${JSON.stringify(spec.confusionNormalize)}`
        : "";
    return `<ConfusionMatrix data={data} actualField=${JSON.stringify(actualField)} predictedField=${JSON.stringify(predictedField)} countField=${JSON.stringify(countField)}${normAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "horizon") {
    const xField = spec.x?.field ?? "time";
    const keys = spec.series
      .map((s) => (typeof s.key === "string" ? s.key : null))
      .filter((k): k is string => k !== null);
    const fieldAttr =
      keys.length > 1
        ? ` fields={${JSON.stringify(keys)}}`
        : ` valueField=${JSON.stringify(keys[0] ?? "value")}`;
    const bandsAttr = spec.horizonBands && spec.horizonBands !== 3 ? ` bands={${spec.horizonBands}}` : "";
    const baseAttr =
      spec.horizonBaseline === "mean"
        ? ` baseline="mean"`
        : typeof spec.horizonBaseline === "number" && spec.horizonBaseline !== 0
          ? ` baseline={${spec.horizonBaseline}}`
          : "";
    return `<HorizonChart data={data} xField=${JSON.stringify(xField)}${fieldAttr}${bandsAttr}${baseAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "eventStrip") {
    const startField = spec.x?.field ?? "start";
    const endField = spec.eventEndField ?? "end";
    const laneField = spec.series[0]?.yField ?? spec.series[0]?.categoryKey ?? "lane";
    const severityField = spec.eventSeverityField ?? "severity";
    return `<EventStrip data={data} startField=${JSON.stringify(startField)} endField=${JSON.stringify(endField)} laneField=${JSON.stringify(laneField)} severityField=${JSON.stringify(severityField)}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "quantileHeatmap") {
    const xField = spec.x?.field ?? "time";
    const latencyField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "latency";
    const countAttr =
      spec.series[0]?.sizeKey && spec.series[0].sizeKey !== "count"
        ? ` countField=${JSON.stringify(spec.series[0].sizeKey)}`
        : "";
    const bucketsAttr =
      spec.quantileBuckets && spec.quantileBuckets !== 12 ? ` buckets={${spec.quantileBuckets}}` : "";
    const scaleAttr =
      spec.quantileScale && spec.quantileScale !== "log"
        ? ` scale=${JSON.stringify(spec.quantileScale)}`
        : "";
    return `<QuantileHeatmap data={data} xField=${JSON.stringify(xField)} latencyField=${JSON.stringify(latencyField)}${countAttr}${bucketsAttr}${scaleAttr}${titleProp}${heightProp} />`;
  }
  if (spec.kind === "sloBurn") {
    const xField = spec.x?.field ?? "time";
    const errField = typeof spec.series[0]?.key === "string" ? spec.series[0].key : "errorRate";
    const targetAttr =
      spec.sloTarget !== undefined && spec.sloTarget !== 0.999 ? ` sloTarget={${spec.sloTarget}}` : "";
    return `<SloBurnChart data={data} xField=${JSON.stringify(xField)} errorRateField=${JSON.stringify(errField)}${targetAttr}${titleProp}${heightProp} />`;
  }

  const uniqueMarks = new Set(spec.series.map((s) => s.mark));
  let rootTag = "ComposedChart";
  if (spec.kind === "histogram") rootTag = "HistogramChart";
  else if (spec.kind === "boxplot") rootTag = "BoxPlotChart";
  else if (spec.kind === "candlestick") rootTag = "CandlestickChart";
  else if (spec.kind === "waterfall") rootTag = "WaterfallChart";
  else if (spec.kind === "heatmap") rootTag = "HeatmapChart";
  else if (spec.kind === "funnel") rootTag = "FunnelChart";
  else if (spec.kind === "radialBar") rootTag = "RadialBarChart";
  else if (uniqueMarks.size === 1) {
    const only = spec.series[0]?.mark;
    if (only === "line") rootTag = "LineChart";
    else if (only === "area") rootTag = "AreaChart";
    else if (only === "bar") rootTag = "BarChart";
    else if (only === "scatter") rootTag = "ScatterChart";
  }

  const children: string[] = [];
  if (spec.grid !== false) children.push("  <Grid />");
  if (spec.x?.field) {
    const fmtAttr = spec.x.format ? ` format=${JSON.stringify(spec.x.format)}` : "";
    children.push(`  <XAxis field=${JSON.stringify(spec.x.field)}${fmtAttr} />`);
  }

  const yAxes = Array.isArray(spec.y) ? spec.y : spec.y ? [spec.y] : [{}];
  for (const ya of yAxes) {
    const idAttr = ya.id && ya.id !== "left" ? ` id=${JSON.stringify(ya.id)} orientation="right"` : "";
    const unitAttr = ya.unit ? ` unit=${JSON.stringify(ya.unit)}` : "";
    const fmtAttr = ya.format ? ` format=${JSON.stringify(ya.format)}` : "";
    const scaleAttr = ya.scale && ya.scale !== "linear" ? ` scale=${JSON.stringify(ya.scale)}` : "";
    children.push(`  <YAxis${idAttr}${unitAttr}${fmtAttr}${scaleAttr} />`);
  }

  for (const s of spec.series) {
    const keyStr = typeof s.key === "string" ? s.key : "value";
    const labelAttr = s.label ? ` label=${JSON.stringify(s.label)}` : "";
    const stackAttr = s.stackId ? ` stackId=${JSON.stringify(s.stackId)}` : "";
    const curveAttr = s.curve && s.curve !== "monotoneX" ? ` curve=${JSON.stringify(s.curve)}` : "";
    const dashAttr = s.strokeDasharray ? ` strokeDasharray=${JSON.stringify(s.strokeDasharray)}` : "";
    const axisAttr = s.yAxisId === "right" ? ` yAxisId="right"` : "";

    if (s.mark === "area") {
      children.push(`  <AreaSeries field=${JSON.stringify(keyStr)}${labelAttr}${stackAttr}${curveAttr}${axisAttr} />`);
    } else if (s.mark === "bar") {
      children.push(`  <BarSeries field=${JSON.stringify(keyStr)}${labelAttr}${stackAttr}${axisAttr} />`);
    } else if (s.mark === "scatter") {
      children.push(`  <ScatterSeries field=${JSON.stringify(keyStr)}${labelAttr}${axisAttr} />`);
    } else if (s.mark === "candlestick") {
      children.push(
        `  <CandlestickSeries openField=${JSON.stringify(s.openKey ?? "open")} highField=${JSON.stringify(s.highKey ?? "high")} lowField=${JSON.stringify(s.lowKey ?? "low")} closeField=${JSON.stringify(s.closeKey ?? keyStr)} />`
      );
    } else {
      children.push(
        `  <LineSeries field=${JSON.stringify(keyStr)}${labelAttr}${curveAttr}${dashAttr}${axisAttr} />`
      );
    }
  }

  if (spec.annotations) {
    for (const ann of spec.annotations) {
      if (ann.kind === "line" && ann.y !== undefined) {
        const lbl = ann.label ? ` label=${JSON.stringify(ann.label)}` : "";
        children.push(`  <ReferenceLine y={${ann.y}}${lbl} />`);
      } else if (ann.kind === "area" && ann.y0 !== undefined && ann.y1 !== undefined) {
        const lbl = ann.label ? ` label=${JSON.stringify(ann.label)}` : "";
        children.push(`  <ReferenceArea y0={${ann.y0}} y1={${ann.y1}}${lbl} />`);
      }
    }
  }

  if (spec.tooltip !== false) children.push("  <Tooltip />");
  if (spec.legend !== false && spec.series.length > 1) children.push("  <Legend />");

  return [`<${rootTag} data={data}${titleProp}${heightProp}>`, ...children, `</${rootTag}>`].join("\n");
}

export interface DatasetColumnProfile {
  readonly field: string;
  readonly inferredType: "numeric" | "temporal" | "categorical";
  readonly distinctCount: number;
  readonly nullCount: number;
}

export interface DatasetProfile<T extends Record<string, unknown> = Record<string, unknown>> {
  readonly rowCount: number;
  readonly columns: readonly DatasetColumnProfile[];
  readonly recommendations: readonly {
    readonly reason: string;
    readonly spec: ChartSpec<T>;
  }[];
}

export function profileDataset<T extends Record<string, unknown>>(
  rows: readonly T[],
  intent = ""
): DatasetProfile<T> {
  const rowCount = rows.length;
  if (rowCount === 0) {
    return { rowCount: 0, columns: [], recommendations: [] };
  }

  const keys = Object.keys(rows[0] ?? {});
  const columns: DatasetColumnProfile[] = keys.map((field) => {
    let numCount = 0;
    let dateLikeCount = 0;
    let nullCount = 0;
    const distinct = new Set<string>();

    for (const r of rows) {
      const v = r[field];
      if (v === null || v === undefined) {
        nullCount++;
        continue;
      }
      distinct.add(String(v));
      if (typeof v === "number" && Number.isFinite(v)) {
        numCount++;
      } else if (
        v instanceof Date ||
        (typeof v === "string" &&
          (/^\d{4}-\d{2}/.test(v) || /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)/i.test(v) || /^Q[1-4]\b/i.test(v)))
      ) {
        dateLikeCount++;
      }
    }

    const valid = Math.max(1, rowCount - nullCount);
    const inferredType: DatasetColumnProfile["inferredType"] =
      numCount / valid >= 0.8
        ? "numeric"
        : dateLikeCount / valid >= 0.7
          ? "temporal"
          : "categorical";

    return {
      field,
      inferredType,
      distinctCount: distinct.size,
      nullCount
    };
  });

  const temporalCol = columns.find((c) => c.inferredType === "temporal");
  const catCol = columns.find((c) => c.inferredType === "categorical");
  const numCols = columns.filter((c) => c.inferredType === "numeric");
  const recommendations: { reason: string; spec: ChartSpec<T> }[] = [];
  const lowerIntent = intent.toLowerCase();

  if (temporalCol && numCols.length > 0) {
    recommendations.push({
      reason: `Temporal field '${temporalCol.field}' paired with ${numCols.slice(0, 3).length} numeric metric(s) suits a multi-series LineChart.`,
      spec: {
        kind: "cartesian",
        title: `${numCols.slice(0, 2).map((c) => humanizeKey(c.field)).join(" vs ")} over ${humanizeKey(temporalCol.field)}`,
        data: rows,
        x: { field: temporalCol.field },
        y: { format: "compact" },
        series: numCols.slice(0, 3).map((c) => ({
          mark: "line" as const,
          key: c.field,
          label: humanizeKey(c.field)
        }))
      }
    });
  }

  if (catCol && numCols.length > 0) {
    const firstNum = numCols[0]!;
    if (lowerIntent.includes("share") || lowerIntent.includes("proportion") || lowerIntent.includes("pie")) {
      if (rowCount <= 6) {
        recommendations.push({
          reason: `Part-to-whole proportion with ${rowCount} categories (<= 6) fits a DonutChart cleanly.`,
          spec: {
            kind: "donut",
            title: `${humanizeKey(firstNum.field)} Share by ${humanizeKey(catCol.field)}`,
            data: rows,
            x: { field: catCol.field },
            series: [{ mark: "pie", key: firstNum.field, categoryKey: catCol.field }]
          }
        });
      } else {
        recommendations.push({
          reason: `Dataset has ${rowCount} categories (> 6); recommending a horizontal BarChart instead of an overloaded PieChart for accurate human comparison.`,
          spec: {
            kind: "cartesian",
            layout: "horizontal",
            title: `${humanizeKey(firstNum.field)} by ${humanizeKey(catCol.field)}`,
            data: rows,
            x: { field: catCol.field },
            series: [{ mark: "bar", key: firstNum.field, label: humanizeKey(firstNum.field) }]
          }
        });
      }
    } else {
      recommendations.push({
        reason: `Categorical dimension '${catCol.field}' with numeric value(s) compares best with a grouped BarChart.`,
        spec: {
          kind: "cartesian",
          title: `${humanizeKey(firstNum.field)} by ${humanizeKey(catCol.field)}`,
          data: rows,
          x: { field: catCol.field },
          series: numCols.slice(0, 2).map((c) => ({
            mark: "bar" as const,
            key: c.field,
            label: humanizeKey(c.field)
          }))
        }
      });
    }
  }

  if (numCols.length >= 2) {
    recommendations.push({
      reason: `Two continuous metrics ('${numCols[0]!.field}' vs '${numCols[1]!.field}') enable correlation inspection via ScatterChart.`,
      spec: {
        kind: "cartesian",
        title: `${humanizeKey(numCols[1]!.field)} vs ${humanizeKey(numCols[0]!.field)}`,
        data: rows,
        x: { field: numCols[0]!.field, scale: "linear" },
        y: { format: "compact" },
        series: [{ mark: "scatter", key: numCols[1]!.field, label: humanizeKey(numCols[1]!.field) }]
      }
    });
  }

  return { rowCount, columns, recommendations };
}

export interface SemanticSeriesChange {
  readonly id: string;
  readonly meanDelta: number | null;
  readonly maxDelta: number | null;
  readonly maxDeltaPct: number | null;
  readonly trendBefore: TrendDirection | null;
  readonly trendAfter: TrendDirection | null;
  readonly newOutliers: readonly DigestOutlier[];
  readonly resolvedOutliersCount: number;
}

export interface SemanticChartDiff {
  readonly kindChanged: boolean;
  readonly statusChanged: boolean;
  readonly titleChanged: boolean;
  readonly domainChanged: boolean;
  readonly addedSeries: readonly string[];
  readonly removedSeries: readonly string[];
  readonly seriesChanges: readonly SemanticSeriesChange[];
  readonly observabilityShift: string | null;
  readonly summary: string;
  readonly markdown: string;
}

export interface SpecChartDiff extends SemanticChartDiff {
  readonly encodingChanges: readonly string[];
  readonly rowCountBefore: number;
  readonly rowCountAfter: number;
  readonly prevDigest: ChartDigest;
  readonly nextDigest: ChartDigest;
}

export function diffChartDigests(prev: ChartDigest, next: ChartDigest): SemanticChartDiff {
  const prevMap = new Map(prev.series.map((s) => [s.id, s]));
  const nextIds = new Set(next.series.map((s) => s.id));
  const addedSeries = next.series.filter((s) => !prevMap.has(s.id)).map((s) => s.id);
  const removedSeries = prev.series.filter((s) => !nextIds.has(s.id)).map((s) => s.id);

  const changes: SemanticSeriesChange[] = next.series.map((curr) => {
    const old = prevMap.get(curr.id);
    const meanDelta =
      old?.mean !== null && old?.mean !== undefined && curr.mean !== null
        ? Number((curr.mean - old.mean).toFixed(4))
        : null;
    const maxDelta =
      old?.max && curr.max ? Number((curr.max.y - old.max.y).toFixed(4)) : null;
    const maxDeltaPct =
      old?.max && curr.max && old.max.y !== 0
        ? Number((((curr.max.y - old.max.y) / Math.abs(old.max.y)) * 100).toFixed(2))
        : null;

    const prevOutlierKeys = new Set((old?.outliers ?? []).map((o) => String(o.x)));
    const nextOutlierKeys = new Set(curr.outliers.map((o) => String(o.x)));
    const newOutliers = curr.outliers.filter((o) => !prevOutlierKeys.has(String(o.x)));
    const resolvedOutliersCount = (old?.outliers ?? []).filter(
      (o) => !nextOutlierKeys.has(String(o.x))
    ).length;

    return {
      id: curr.id,
      meanDelta,
      maxDelta,
      maxDeltaPct,
      trendBefore: old?.trend ?? null,
      trendAfter: curr.trend,
      newOutliers,
      resolvedOutliersCount
    };
  });

  const domainChanged = JSON.stringify(prev.xDomain) !== JSON.stringify(next.xDomain);
  const titleChanged = prev.title !== next.title;

  const obsParts: string[] = [];
  if (prev.observability && next.observability) {
    const pObs = prev.observability;
    const nObs = next.observability;
    if (pObs.sloStatus && nObs.sloStatus && pObs.sloStatus !== nObs.sloStatus) {
      obsParts.push(`SLO status ${pObs.sloStatus} → ${nObs.sloStatus}`);
    }
    if (
      pObs.remainingBudgetPct !== undefined &&
      nObs.remainingBudgetPct !== undefined &&
      pObs.remainingBudgetPct !== nObs.remainingBudgetPct
    ) {
      obsParts.push(`remaining budget ${pObs.remainingBudgetPct}% → ${nObs.remainingBudgetPct}%`);
    }
    if (pObs.p99 !== undefined && nObs.p99 !== undefined && pObs.p99 !== nObs.p99) {
      obsParts.push(`p99 latency ${pObs.p99} → ${nObs.p99}`);
    }
    if (pObs.eventCount !== undefined && nObs.eventCount !== undefined && pObs.eventCount !== nObs.eventCount) {
      obsParts.push(`events ${pObs.eventCount} → ${nObs.eventCount}`);
    }
  }
  const observabilityShift = obsParts.length > 0 ? obsParts.join(", ") : null;

  const summaryParts: string[] = [];
  if (prev.kind !== next.kind) summaryParts.push(`kind changed ${prev.kind} → ${next.kind}`);
  if (prev.status !== next.status) summaryParts.push(`status changed ${prev.status} → ${next.status}`);
  if (addedSeries.length > 0) summaryParts.push(`added series [${addedSeries.join(", ")}]`);
  if (removedSeries.length > 0) summaryParts.push(`removed series [${removedSeries.join(", ")}]`);
  if (domainChanged) summaryParts.push("x-domain shifted");
  for (const ch of changes) {
    if (ch.trendBefore && ch.trendBefore !== ch.trendAfter) {
      summaryParts.push(`${ch.id} trend shifted ${ch.trendBefore} → ${ch.trendAfter}`);
    } else if (ch.meanDelta !== null && ch.meanDelta !== 0) {
      summaryParts.push(`${ch.id} mean shifted ${ch.meanDelta > 0 ? "+" : ""}${ch.meanDelta}`);
    }
    if (ch.maxDeltaPct !== null && Math.abs(ch.maxDeltaPct) >= 5) {
      summaryParts.push(`${ch.id} peak ${ch.maxDeltaPct > 0 ? "+" : ""}${ch.maxDeltaPct}%`);
    }
    if (ch.newOutliers.length > 0) {
      summaryParts.push(
        `${ch.newOutliers.length} new outlier(s) on ${ch.newOutliers.map((o) => String(o.x)).join(", ")}`
      );
    }
  }
  if (observabilityShift) summaryParts.push(observabilityShift);

  const summary =
    summaryParts.length > 0 ? summaryParts.join("; ") : "No semantic differences detected.";

  const mdLines: string[] = [
    `### Semantic Chart Diff: ${prev.title ?? prev.chartId} → ${next.title ?? next.chartId}`,
    "",
    `> ${summary}`
  ];
  if (changes.length > 0) {
    mdLines.push("", "| Series | Mean Δ | Peak Δ% | Trend | New Outliers |");
    mdLines.push("|---|---:|---:|---|---:|");
    for (const ch of changes) {
      const mStr = ch.meanDelta !== null ? `${ch.meanDelta > 0 ? "+" : ""}${ch.meanDelta}` : "—";
      const pStr = ch.maxDeltaPct !== null ? `${ch.maxDeltaPct > 0 ? "+" : ""}${ch.maxDeltaPct}%` : "—";
      const tStr =
        ch.trendBefore && ch.trendBefore !== ch.trendAfter
          ? `${ch.trendBefore} → ${ch.trendAfter}`
          : ch.trendAfter ?? "—";
      mdLines.push(`| ${ch.id} | ${mStr} | ${pStr} | ${tStr} | ${ch.newOutliers.length} |`);
    }
  }

  return {
    kindChanged: prev.kind !== next.kind,
    statusChanged: prev.status !== next.status,
    titleChanged,
    domainChanged,
    addedSeries,
    removedSeries,
    seriesChanges: changes,
    observabilityShift,
    summary,
    markdown: mdLines.join("\n")
  };
}

export function diffChartSpecs<
  TPrev = Record<string, unknown>,
  TNext = Record<string, unknown>
>(prevSpec: ChartSpec<TPrev>, nextSpec: ChartSpec<TNext>, opts?: DigestOptions): SpecChartDiff {
  const prevDigest = computeChartDigest(prevSpec, opts);
  const nextDigest = computeChartDigest(nextSpec, opts);
  const baseDiff = diffChartDigests(prevDigest, nextDigest);

  const encodingChanges: string[] = [];
  if (prevSpec.kind !== nextSpec.kind) {
    encodingChanges.push(`kind: ${prevSpec.kind} → ${nextSpec.kind}`);
  }
  if ((prevSpec.x?.field ?? null) !== (nextSpec.x?.field ?? null)) {
    encodingChanges.push(`x.field: ${prevSpec.x?.field ?? "none"} → ${nextSpec.x?.field ?? "none"}`);
  }
  if ((prevSpec.x?.scale ?? "band") !== (nextSpec.x?.scale ?? "band")) {
    encodingChanges.push(`x.scale: ${prevSpec.x?.scale ?? "band"} → ${nextSpec.x?.scale ?? "band"}`);
  }
  const prevMarks = prevSpec.series.map((s) => s.mark).join(",");
  const nextMarks = nextSpec.series.map((s) => s.mark).join(",");
  if (prevMarks !== nextMarks) {
    encodingChanges.push(`series.marks: [${prevMarks}] → [${nextMarks}]`);
  }
  if ((prevSpec.theme ?? "auto") !== (nextSpec.theme ?? "auto")) {
    encodingChanges.push(`theme: ${prevSpec.theme ?? "auto"} → ${nextSpec.theme ?? "auto"}`);
  }

  const combinedSummary =
    encodingChanges.length > 0 && baseDiff.summary === "No semantic differences detected."
      ? `Encoding changed (${encodingChanges.join(", ")})`
      : baseDiff.summary;

  return {
    ...baseDiff,
    summary: combinedSummary,
    encodingChanges,
    rowCountBefore: Array.isArray(prevSpec.data) ? prevSpec.data.length : 0,
    rowCountAfter: Array.isArray(nextSpec.data) ? nextSpec.data.length : 0,
    prevDigest,
    nextDigest
  };
}

export interface DataStoryStepSpec<TDatum = Record<string, unknown>> {
  readonly id: string;
  readonly title: string;
  readonly callout: string;
  readonly spec: ChartSpec<TDatum>;
  readonly highlightValues?: readonly (string | number)[];
  readonly filters?: readonly FilterPredicate[];
}

export interface DataStorySpec<TDatum = Record<string, unknown>> {
  readonly id: string;
  readonly title: string;
  readonly subtitle?: string;
  readonly steps: readonly DataStoryStepSpec<TDatum>[];
}

export interface DataStoryStepDigest {
  readonly id: string;
  readonly index: number;
  readonly title: string;
  readonly callout: string;
  readonly highlightValues: readonly (string | number)[];
  readonly digest: ChartDigest;
  readonly transitionFromPrev: SemanticChartDiff | null;
}

export interface DataStoryDigest {
  readonly id: string;
  readonly title: string;
  readonly subtitle: string | null;
  readonly stepCount: number;
  readonly steps: readonly DataStoryStepDigest[];
  readonly markdown: string;
}

export function computeDataStoryDigest<TDatum = Record<string, unknown>>(
  story: DataStorySpec<TDatum>,
  opts?: DigestOptions
): DataStoryDigest {
  const stepDigests: DataStoryStepDigest[] = [];
  for (let i = 0; i < story.steps.length; i++) {
    const step = story.steps[i]!;
    let rows = step.spec.data as unknown as readonly Record<string, unknown>[];
    if (step.filters && step.filters.length > 0 && Array.isArray(rows) && rows.length > 0) {
      rows = rows.filter((r) => step.filters!.every((f) => matchesFilterPredicate(r, f)));
    }
    const effectiveSpec: ChartSpec<Record<string, unknown>> = {
      ...(step.spec as unknown as ChartSpec<Record<string, unknown>>),
      id: step.spec.id ?? `${story.id}-${step.id}`,
      data: rows
    };
    const digest = computeChartDigest(effectiveSpec, opts);
    const prevStep = i > 0 ? stepDigests[i - 1] ?? null : null;
    const transitionFromPrev = prevStep ? diffChartDigests(prevStep.digest, digest) : null;
    stepDigests.push({
      id: step.id,
      index: i,
      title: step.title,
      callout: step.callout,
      highlightValues: step.highlightValues ?? [],
      digest,
      transitionFromPrev
    });
  }

  const mdLines: string[] = [
    `## ${story.title}`,
    ...(story.subtitle ? [`_${story.subtitle}_`, ""] : [""])
  ];
  for (const s of stepDigests) {
    mdLines.push(`### ${s.index + 1}. ${s.title}`);
    mdLines.push(`- **Takeaway**: ${s.callout}`);
    mdLines.push(`- **Chart Digest**: ${s.digest.caption}`);
    if (s.highlightValues.length > 0) {
      mdLines.push(`- **Focus**: ${s.highlightValues.map(String).join(", ")}`);
    }
    if (s.transitionFromPrev && s.transitionFromPrev.summary !== "No semantic differences detected.") {
      mdLines.push(`- **Transition**: ${s.transitionFromPrev.summary}`);
    }
    mdLines.push("");
  }

  return {
    id: story.id,
    title: story.title,
    subtitle: story.subtitle ?? null,
    stepCount: stepDigests.length,
    steps: stepDigests,
    markdown: mdLines.join("\n").trim()
  };
}

export function matchesFilterPredicate(
  row: Record<string, unknown>,
  f: FilterPredicate
): boolean {
  const v = row[f.field];
  if (f.operator === "eq") return v === f.value;
  if (f.operator === "in" && Array.isArray(f.value)) return f.value.includes(v);
  if (
    f.operator === "between" &&
    Array.isArray(f.value) &&
    typeof v === "number" &&
    typeof f.value[0] === "number" &&
    typeof f.value[1] === "number"
  ) {
    return v >= f.value[0] && v <= f.value[1];
  }
  return true;
}

export function computeDashboardDigest(spec: DashboardSpec, opts?: DigestOptions): DashboardDigest {
  const filters = spec.sharedFilters ?? [];
  const panels = spec.panels.map((panel) => {
    let filteredData = panel.chart.data;
    if (filters.length > 0 && filteredData.length > 0) {
      filteredData = filteredData.filter((row) =>
        filters.every((f) => matchesFilterPredicate(row, f))
      );
    }
    return computeChartDigest(
      { ...panel.chart, id: panel.chart.id ?? panel.panelId, data: filteredData },
      { maxLandmarks: opts?.maxLandmarks ?? 8 }
    );
  });

  return {
    id: spec.id,
    title: spec.title ?? null,
    activeFilters: filters,
    panels
  };
}

export interface StreamingParseResult {
  readonly complete: boolean;
  readonly spec: Partial<ChartSpec<Record<string, unknown>>> | null;
}

/**
 * Incrementally closes partial JSON chunks streamed from an LLM tool call so `<StreamingChart>`
 * can progressively render chart chrome, axes, and incoming rows without throwing syntax errors.
 * A chunk cut inside a key, number, or literal falls back to the last complete value, so the spec
 * never drops back to `null` once the root object has opened.
 */
export function parseStreamingChartSpec(partialJsonChunk: string): StreamingParseResult {
  const trimmed = partialJsonChunk.trim();
  if (!trimmed) return { complete: false, spec: null };

  try {
    const parsed = JSON.parse(trimmed) as Partial<ChartSpec<Record<string, unknown>>>;
    return { complete: true, spec: parsed };
  } catch {
    // Balance open strings, brackets, and trailing commas
    let attempt = trimmed;
    const stack: string[] = [];
    let inString = false;
    let escaped = false;
    let lastSafe: string | null = null;

    for (let i = 0; i < attempt.length; i++) {
      const ch = attempt[i]!;
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        escaped = true;
        continue;
      }
      if (ch === '"') {
        inString = !inString;
        continue;
      }
      if (!inString) {
        if (ch === "{") stack.push("}");
        else if (ch === "[") stack.push("]");
        else if (ch === "}" || ch === "]") stack.pop();

        if (ch === "{" || ch === "[" || ch === ",") {
          const end = ch === "," ? i : i + 1;
          lastSafe = attempt.slice(0, end) + [...stack].reverse().join("");
        }
      }
    }

    // A trailing number may still be missing digits (`420` of `42000`), so never report it
    const endsInNumber = !inString && /(^|[\s:,[])-?\d[\d.eE+-]*$/.test(attempt);
    if (endsInNumber && lastSafe !== null) attempt = lastSafe;
    if (endsInNumber) stack.length = 0;

    if (inString) attempt += escaped ? '\\"' : '"';
    attempt = attempt.replace(/,\s*$/, "").replace(/:\s*$/, ": null");
    while (stack.length > 0) {
      attempt += stack.pop()!;
    }

    try {
      const repaired = JSON.parse(attempt) as Partial<ChartSpec<Record<string, unknown>>>;
      return { complete: false, spec: repaired };
    } catch {
      if (lastSafe === null) return { complete: false, spec: null };
      try {
        const truncated = JSON.parse(lastSafe) as Partial<ChartSpec<Record<string, unknown>>>;
        return { complete: false, spec: truncated };
      } catch {
        return { complete: false, spec: null };
      }
    }
  }
}

export * from "./fixtures.js";

