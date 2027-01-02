import React, { useId, useMemo, useState } from "react";
import {
  accessibleForeground,
  computeCalibrationBins,
  computeConfusionMatrixSummary,
  computeRocPrMetrics,
  formatValue,
  interpolateOklch,
  isFiniteNumber,
  scaleLinear,
  sugiyamaDagLayout,
  type BinaryClassificationSample,
  type ConfusionCellInput,
  type DagNodeInput,
  type GraphLinkInput
} from "@glimmercn/primitives";
import {
  computeChartDigest,
  type ChartSpec,
  type DigestOptions
} from "@glimmercn/digest";
import {
  ChartRoot,
  resolveThemeTokens,
  solveAutoMargins
} from "../context/ChartContext.js";
import { RenderTooltipOverlay } from "../interaction/Overlays.js";

export interface MlAndDagCommonProps {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}

function formatDurationBadge(ms: number | undefined): string | null {
  if (!isFiniteNumber(ms) || ms < 0) return null;
  if (ms >= 60_000) return `${(ms / 60_000).toFixed(1)}m`;
  if (ms >= 1000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.round(ms)}ms`;
}

const DAG_STATUS_COLORS: Readonly<Record<NonNullable<DagNodeInput["status"]>, string>> = {
  ok: "#10b981",
  running: "#0ea5e9",
  warning: "#f59e0b",
  error: "#ef4444"
};

/* ============================================================================
 * 1. Wave 58: DagChart / ExecutionGraph (Sugiyama Layered DAG + Topology Digest)
 * ========================================================================== */
export interface DagChartProps extends MlAndDagCommonProps {
  readonly nodes?: readonly DagNodeInput[];
  readonly links?: readonly GraphLinkInput[];
  readonly orientation?: "horizontal" | "vertical";
}

export function DagChart(props: DagChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 720, height: props.height ?? 380 });
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const markerUid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const activeNodes: readonly DagNodeInput[] =
    props._specOverride?.graph?.nodes ?? props.nodes ?? [];
  const activeLinks: readonly GraphLinkInput[] =
    props._specOverride?.graph?.links ?? props.links ?? [];
  const orientation: "horizontal" | "vertical" =
    props.orientation ?? props._specOverride?.dagOrientation ?? "horizontal";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "dag",
        dagOrientation: orientation,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: [],
        graph: { nodes: activeNodes, links: activeLinks },
        series: [{ id: "value", mark: "dag", key: "value", label: "Stage Weight" }]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      orientation,
      activeNodes,
      activeLinks
    ]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        userMargin: { top: 28, right: 20, bottom: 20, left: 20 }
      }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  const layout = useMemo(
    () =>
      sugiyamaDagLayout(activeNodes, activeLinks, pw, ph, {
        orientation
      }),
    [activeNodes, activeLinks, pw, ph, orientation]
  );

  const neighborIds = useMemo(() => {
    if (!hoveredId) return null;
    const set = new Set<string>([hoveredId]);
    for (const e of layout.edges) {
      if (e.source === hoveredId) set.add(e.target);
      if (e.target === hoveredId) set.add(e.source);
    }
    return set;
  }, [hoveredId, layout.edges]);

  const arrowId = `glimmer-dag-arrow-${markerUid}`;
  const arrowBackId = `glimmer-dag-arrow-back-${markerUid}`;
  const accentColor = themeTokens.palette[0] ?? "#2563eb";
  const warnColor = "#f59e0b";

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="dag"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={layout.nodes.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          <defs>
            <marker
              id={arrowId}
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={themeTokens.mutedForeground} />
            </marker>
            <marker
              id={arrowBackId}
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill={warnColor} />
            </marker>
          </defs>

          {/* Topology Telemetry Header Strip */}
          <text
            data-glimmer-role="dag-topology-summary"
            x={pw}
            y={-10}
            textAnchor="end"
            fontSize={10.5}
            fill={themeTokens.mutedForeground}
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`${layout.topology.nodeCount} nodes · ${layout.topology.edgeCount} edges · ${layout.layerCount} stages · ${layout.topology.isDag ? "DAG" : "Cycle-broken"}`}
          </text>

          {/* Subtle Stage Guide Lines */}
          {layout.layerCount > 1 &&
            Array.from({ length: layout.layerCount }, (_, lIdx) => {
              const sampleNode = layout.nodes.find((n) => n.layer === lIdx);
              if (!sampleNode) return null;
              return orientation === "horizontal" ? (
                <g key={`dag-stage-${lIdx}`} data-glimmer-role="dag-stage">
                  <line
                    x1={sampleNode.x}
                    y1={0}
                    x2={sampleNode.x}
                    y2={ph}
                    stroke={themeTokens.gridColor}
                    strokeDasharray="3 4"
                    strokeOpacity={0.55}
                  />
                  <text
                    x={sampleNode.x}
                    y={-10}
                    textAnchor="middle"
                    fontSize={9.5}
                    fill={themeTokens.mutedForeground}
                  >
                    {`L${lIdx + 1}`}
                  </text>
                </g>
              ) : (
                <g key={`dag-stage-${lIdx}`} data-glimmer-role="dag-stage">
                  <line
                    x1={0}
                    y1={sampleNode.y}
                    x2={pw}
                    y2={sampleNode.y}
                    stroke={themeTokens.gridColor}
                    strokeDasharray="3 4"
                    strokeOpacity={0.55}
                  />
                </g>
              );
            })}

          {/* Directed Bezier Edges */}
          <g data-glimmer-role="dag-edges">
            {layout.edges.map((edge, eIdx) => {
              const isHighlighted =
                hoveredId !== null && (edge.source === hoveredId || edge.target === hoveredId);
              const isDimmed = hoveredId !== null && !isHighlighted;
              return (
                <path
                  key={`dag-edge-${edge.source}-${edge.target}-${eIdx}`}
                  data-glimmer-role="dag-edge"
                  d={edge.path}
                  fill="none"
                  stroke={
                    edge.reversed
                      ? warnColor
                      : isHighlighted
                        ? accentColor
                        : themeTokens.mutedForeground
                  }
                  strokeWidth={isHighlighted ? 2.2 : 1.5}
                  strokeOpacity={isDimmed ? 0.22 : isHighlighted ? 0.96 : 0.68}
                  strokeDasharray={edge.reversed ? "4 3" : undefined}
                  markerEnd={`url(#${edge.reversed ? arrowBackId : arrowId})`}
                />
              );
            })}
          </g>

          {/* Layered DAG Nodes */}
          <g data-glimmer-role="dag-nodes">
            {layout.nodes.map((node, nIdx) => {
              const isHovered = hoveredId === node.id;
              const isDimmed = neighborIds !== null && !neighborIds.has(node.id);
              const statusColor = node.status
                ? DAG_STATUS_COLORS[node.status]
                : (themeTokens.palette[node.layer % themeTokens.palette.length] ?? accentColor);
              const durLabel = formatDurationBadge(node.durationMs);
              const labelText = node.label ?? node.id;
              const maxChars = Math.max(6, Math.floor((node.width - 22) / 6.2));
              const displayLabel =
                labelText.length > maxChars ? `${labelText.slice(0, maxChars - 1)}…` : labelText;

              return (
                <g
                  key={`dag-node-${node.id}`}
                  data-glimmer-role="datum"
                  data-glimmer-node-id={node.id}
                  data-glimmer-layer={node.layer}
                  transform={`translate(${(node.x - node.width / 2).toFixed(1)},${(node.y - node.height / 2).toFixed(1)})`}
                  opacity={isDimmed ? 0.34 : 1}
                  style={{ cursor: "pointer" }}
                  onPointerEnter={() => setHoveredId(node.id)}
                  onPointerLeave={() => {
                    setHoveredId(null);
                    ctx.setInteraction({
                      mode: "idle",
                      activeIndex: -1,
                      focusedSeriesIndex: 0,
                      activeXLabel: "",
                      pointerX: 0,
                      pointerY: 0,
                      items: []
                    });
                  }}
                  onPointerMove={() =>
                    ctx.setInteraction({
                      mode: "hovering",
                      activeIndex: nIdx,
                      focusedSeriesIndex: 0,
                      activeXLabel: `${labelText} (Stage L${node.layer + 1})`,
                      pointerX: viewport.plotBox.x + node.x,
                      pointerY: viewport.plotBox.y + node.y - node.height / 2,
                      items: [
                        {
                          seriesId: "degree",
                          label: "In / Out Edges",
                          color: statusColor,
                          value: node.inDegree + node.outDegree,
                          formattedValue: `${node.inDegree} in → ${node.outDegree} out`
                        },
                        ...(durLabel
                          ? [
                              {
                                seriesId: "duration",
                                label: "Duration",
                                color: statusColor,
                                value: node.durationMs ?? 0,
                                formattedValue: durLabel
                              }
                            ]
                          : []),
                        ...(node.status
                          ? [
                              {
                                seriesId: "status",
                                label: "Status",
                                color: statusColor,
                                value: 1,
                                formattedValue: node.status.toUpperCase()
                              }
                            ]
                          : [])
                      ]
                    })
                  }
                >
                  <rect
                    width={node.width}
                    height={node.height}
                    rx={7}
                    fill={themeTokens.background}
                    stroke={isHovered ? statusColor : themeTokens.axisColor}
                    strokeOpacity={isHovered ? 1 : 0.55}
                    strokeWidth={isHovered ? 2 : 1.2}
                  />
                  {/* Left status accent bar */}
                  <rect
                    x={0}
                    y={4}
                    width={3.5}
                    height={Math.max(4, node.height - 8)}
                    rx={1.75}
                    fill={statusColor}
                  />
                  {/* Status dot */}
                  <circle
                    cx={11}
                    cy={durLabel && node.height >= 34 ? node.height * 0.36 : node.height / 2}
                    r={3.2}
                    fill={statusColor}
                  />
                  <text
                    x={18}
                    y={durLabel && node.height >= 34 ? node.height * 0.36 + 3.5 : node.height / 2 + 3.5}
                    fontSize={11}
                    fontWeight={600}
                    fill={themeTokens.foreground}
                  >
                    {displayLabel}
                  </text>
                  {durLabel && node.height >= 34 && (
                    <text
                      x={18}
                      y={node.height * 0.74 + 2}
                      fontSize={9.5}
                      fill={themeTokens.mutedForeground}
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {`${durLabel}${node.status ? ` · ${node.status}` : ""}`}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        </g>
      )}
    </ChartRoot>
  );
}

export const ExecutionGraph = DagChart;

/* ============================================================================
 * 2. Wave 65: RocPrChart (ROC + Precision-Recall Curves, AUC & Optimal F1)
 * ========================================================================== */
export interface RocPrChartProps<TDatum = Record<string, unknown>> extends MlAndDagCommonProps {
  readonly data: readonly TDatum[];
  readonly labelField?: string;
  readonly scoreField?: string;
  readonly mode?: "roc" | "pr" | "both";
  readonly showOptimalThreshold?: boolean;
}

export function RocPrChart<TDatum = Record<string, unknown>>(
  props: RocPrChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 700, height: props.height ?? 360 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const s0 = props._specOverride?.series[0];
  const labelField = props.labelField ?? s0?.categoryKey ?? props._specOverride?.x?.field ?? "label";
  const scoreField =
    props.scoreField ?? (typeof s0?.key === "string" ? s0.key : undefined) ?? "score";
  const mode: "roc" | "pr" | "both" = props.mode ?? props._specOverride?.rocMode ?? "both";
  const showOptimalThreshold = props.showOptimalThreshold ?? true;

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "rocPr",
        rocMode: mode,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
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
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      mode,
      rows,
      labelField,
      scoreField
    ]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        userMargin: { top: 28, right: 20, bottom: 38, left: 46 }
      }),
    [width, height]
  );

  const samples = useMemo<BinaryClassificationSample[]>(() => {
    const out: BinaryClassificationSample[] = [];
    for (const r of rows) {
      const sc = r[scoreField];
      const lb = r[labelField];
      if (isFiniteNumber(sc) && (typeof lb === "number" || typeof lb === "boolean")) {
        out.push({ label: lb, score: sc });
      }
    }
    return out;
  }, [rows, scoreField, labelField]);

  const metrics = useMemo(() => computeRocPrMetrics(samples), [samples]);

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const rocColor = themeTokens.palette[0] ?? "#2563eb";
  const prColor = themeTokens.palette[1] ?? "#0d9488";
  const optColor = "#f59e0b";

  const panels = useMemo(() => {
    if (mode === "roc") return [{ kind: "roc" as const, x0: 0, w: pw }];
    if (mode === "pr") return [{ kind: "pr" as const, x0: 0, w: pw }];
    const gap = Math.min(44, Math.max(24, pw * 0.08));
    const subW = Math.max(80, (pw - gap) / 2);
    return [
      { kind: "roc" as const, x0: 0, w: subW },
      { kind: "pr" as const, x0: subW + gap, w: subW }
    ];
  }, [mode, pw]);

  const prevalence =
    metrics.positiveCount + metrics.negativeCount > 0
      ? metrics.positiveCount / (metrics.positiveCount + metrics.negativeCount)
      : 0.5;

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="rocPr"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={samples.length}
      seriesCount={mode === "both" ? 2 : 1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Header Metrics Strip */}
          <text
            data-glimmer-role="ml-metrics-summary"
            x={pw}
            y={-10}
            textAnchor="end"
            fontSize={10.5}
            fill={themeTokens.mutedForeground}
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`ROC-AUC ${metrics.rocAuc.toFixed(3)} · PR-AUC ${metrics.prAuc.toFixed(3)} · Best F1 ${metrics.bestF1.toFixed(3)} @ τ=${metrics.bestThreshold.toFixed(2)}`}
          </text>

          {panels.map((panel) => {
            const xSc = scaleLinear({ domain: [0, 1], range: [panel.x0, panel.x0 + panel.w] });
            const ySc = scaleLinear({ domain: [0, 1], range: [ph, 0] });
            const isRoc = panel.kind === "roc";
            const color = isRoc ? rocColor : prColor;
            const curvePts = isRoc
              ? metrics.rocCurve.map((p) => ({
                  x: xSc(p.fpr),
                  y: ySc(p.tpr),
                  rawX: p.fpr,
                  rawY: p.tpr,
                  threshold: p.threshold
                }))
              : metrics.prCurve.map((p) => ({
                  x: xSc(p.recall),
                  y: ySc(p.precision),
                  rawX: p.recall,
                  rawY: p.precision,
                  threshold: p.threshold
                }));

            const lineD = curvePts
              .map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
              .join(" ");
            const firstPt = curvePts[0];
            const lastPt = curvePts[curvePts.length - 1];
            const areaD =
              firstPt && lastPt
                ? `${lineD} L${lastPt.x.toFixed(1)},${ph.toFixed(1)} L${firstPt.x.toFixed(1)},${ph.toFixed(1)} Z`
                : "";

            const optX = isRoc ? xSc(metrics.bestFpr) : xSc(metrics.bestRecall);
            const optY = isRoc ? ySc(metrics.bestRecall) : ySc(metrics.bestPrecision);

            return (
              <g key={panel.kind} data-glimmer-role={`panel-${panel.kind}`}>
                {/* Grid & Axes */}
                {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                  <g key={`${panel.kind}-tick-${t}`}>
                    <line
                      x1={xSc(t)}
                      y1={0}
                      x2={xSc(t)}
                      y2={ph}
                      stroke={themeTokens.gridColor}
                      strokeDasharray="3 3"
                    />
                    <line
                      x1={panel.x0}
                      y1={ySc(t)}
                      x2={panel.x0 + panel.w}
                      y2={ySc(t)}
                      stroke={themeTokens.gridColor}
                      strokeDasharray="3 3"
                    />
                    <text
                      x={xSc(t)}
                      y={ph + 15}
                      textAnchor="middle"
                      fontSize={9.5}
                      fill={themeTokens.mutedForeground}
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {t.toFixed(2)}
                    </text>
                    {panel.x0 === 0 && (
                      <text
                        x={-6}
                        y={ySc(t) + 3}
                        textAnchor="end"
                        fontSize={9.5}
                        fill={themeTokens.mutedForeground}
                        style={{ fontVariantNumeric: "tabular-nums" }}
                      >
                        {t.toFixed(2)}
                      </text>
                    )}
                  </g>
                ))}

                {/* Sub-panel caption & axis titles */}
                <text
                  x={panel.x0 + 6}
                  y={14}
                  fontSize={10.5}
                  fontWeight={600}
                  fill={color}
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {isRoc
                    ? `ROC Curve (AUC = ${metrics.rocAuc.toFixed(3)})`
                    : `PR Curve (AUC = ${metrics.prAuc.toFixed(3)})`}
                </text>
                <text
                  x={panel.x0 + panel.w / 2}
                  y={ph + 30}
                  textAnchor="middle"
                  fontSize={10}
                  fill={themeTokens.mutedForeground}
                >
                  {isRoc ? "False Positive Rate (FPR)" : "Recall (TPR)"}
                </text>

                {/* Chance baseline */}
                {isRoc ? (
                  <line
                    data-glimmer-role="roc-baseline"
                    x1={xSc(0)}
                    y1={ySc(0)}
                    x2={xSc(1)}
                    y2={ySc(1)}
                    stroke={themeTokens.mutedForeground}
                    strokeDasharray="4 4"
                    strokeOpacity={0.6}
                  />
                ) : (
                  <line
                    data-glimmer-role="pr-baseline"
                    x1={xSc(0)}
                    y1={ySc(prevalence)}
                    x2={xSc(1)}
                    y2={ySc(prevalence)}
                    stroke={themeTokens.mutedForeground}
                    strokeDasharray="4 4"
                    strokeOpacity={0.6}
                  />
                )}

                {/* Shaded AUC area + Curve */}
                {areaD && <path d={areaD} fill={color} fillOpacity={0.14} />}
                {lineD && (
                  <path
                    data-glimmer-role={isRoc ? "roc-curve" : "pr-curve"}
                    d={lineD}
                    fill="none"
                    stroke={color}
                    strokeWidth={2.3}
                    strokeLinejoin="round"
                  />
                )}

                {/* Threshold operating points */}
                {curvePts.map((pt, idx) => (
                  <circle
                    key={`${panel.kind}-pt-${idx}`}
                    data-glimmer-role="datum"
                    cx={pt.x}
                    cy={pt.y}
                    r={3.2}
                    fill={color}
                    stroke={themeTokens.background}
                    strokeWidth={1.2}
                    style={{ cursor: "pointer" }}
                    onPointerMove={() =>
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: idx,
                        focusedSeriesIndex: isRoc ? 0 : 1,
                        activeXLabel:
                          pt.threshold > 1
                            ? "Threshold τ > 1.0"
                            : `Threshold τ = ${pt.threshold.toFixed(3)}`,
                        pointerX: viewport.plotBox.x + pt.x,
                        pointerY: viewport.plotBox.y + pt.y,
                        items: [
                          {
                            seriesId: isRoc ? "fpr" : "recall",
                            label: isRoc ? "FPR" : "Recall",
                            color,
                            value: pt.rawX,
                            formattedValue: pt.rawX.toFixed(3)
                          },
                          {
                            seriesId: isRoc ? "tpr" : "precision",
                            label: isRoc ? "TPR" : "Precision",
                            color,
                            value: pt.rawY,
                            formattedValue: pt.rawY.toFixed(3)
                          }
                        ]
                      })
                    }
                  />
                ))}

                {/* Optimal F1 Operating Point Marker */}
                {showOptimalThreshold && samples.length > 0 && (
                  <g data-glimmer-role="optimal-f1-marker">
                    <circle
                      cx={optX}
                      cy={optY}
                      r={6.5}
                      fill="none"
                      stroke={optColor}
                      strokeWidth={2}
                    />
                    <circle cx={optX} cy={optY} r={3} fill={optColor} />
                  </g>
                )}
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 3. Wave 65: CalibrationChart (Reliability Diagram + Brier Score & ECE)
 * ========================================================================== */
export interface CalibrationChartProps<TDatum = Record<string, unknown>>
  extends MlAndDagCommonProps {
  readonly data: readonly TDatum[];
  readonly labelField?: string;
  readonly scoreField?: string;
  readonly bins?: number;
  readonly showHistogram?: boolean;
}

export function CalibrationChart<TDatum = Record<string, unknown>>(
  props: CalibrationChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 380 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const s0 = props._specOverride?.series[0];
  const labelField = props.labelField ?? s0?.categoryKey ?? props._specOverride?.x?.field ?? "label";
  const scoreField =
    props.scoreField ?? (typeof s0?.key === "string" ? s0.key : undefined) ?? "score";
  const binCount = Math.max(
    2,
    Math.min(25, Math.round(props.bins ?? props._specOverride?.calibrationBins ?? 10))
  );
  const showHistogram = props.showHistogram ?? true;

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "calibration",
        calibrationBins: binCount,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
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
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      binCount,
      rows,
      labelField,
      scoreField
    ]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        userMargin: { top: 28, right: 20, bottom: 36, left: 48 }
      }),
    [width, height]
  );

  const samples = useMemo<BinaryClassificationSample[]>(() => {
    const out: BinaryClassificationSample[] = [];
    for (const r of rows) {
      const sc = r[scoreField];
      const lb = r[labelField];
      if (isFiniteNumber(sc) && (typeof lb === "number" || typeof lb === "boolean")) {
        out.push({ label: lb, score: sc });
      }
    }
    return out;
  }, [rows, scoreField, labelField]);

  const cal = useMemo(() => computeCalibrationBins(samples, binCount), [samples, binCount]);

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const curveH = showHistogram ? ph * 0.74 : ph;
  const histTop = ph * 0.81;
  const histH = Math.max(16, ph - histTop);

  const xSc = useMemo(() => scaleLinear({ domain: [0, 1], range: [0, pw] }), [pw]);
  const ySc = useMemo(() => scaleLinear({ domain: [0, 1], range: [curveH, 0] }), [curveH]);

  const maxBinCount = Math.max(1, ...cal.bins.map((b) => b.count));
  const primaryColor = themeTokens.palette[0] ?? "#2563eb";
  const gapColor = "#f59e0b";

  const curvePath = cal.nonEmptyBins
    .map(
      (b, idx) =>
        `${idx === 0 ? "M" : "L"}${xSc(b.meanPredicted).toFixed(1)},${ySc(b.empiricalRate).toFixed(1)}`
    )
    .join(" ");

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="calibration"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={cal.nonEmptyBins.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Summary Badge */}
          <text
            data-glimmer-role="calibration-metrics-summary"
            x={pw}
            y={-10}
            textAnchor="end"
            fontSize={10.5}
            fill={themeTokens.mutedForeground}
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`Brier ${cal.brierScore.toFixed(4)} · ECE ${cal.ece.toFixed(4)} · ${cal.sampleCount} samples (${binCount} bins)`}
          </text>

          {/* Grid & Ticks */}
          {[0, 0.25, 0.5, 0.75, 1].map((t) => (
            <g key={`cal-tick-${t}`}>
              <line
                x1={xSc(t)}
                y1={0}
                x2={xSc(t)}
                y2={curveH}
                stroke={themeTokens.gridColor}
                strokeDasharray="3 3"
              />
              <line
                x1={0}
                y1={ySc(t)}
                x2={pw}
                y2={ySc(t)}
                stroke={themeTokens.gridColor}
                strokeDasharray="3 3"
              />
              <text
                x={-6}
                y={ySc(t) + 3}
                textAnchor="end"
                fontSize={9.5}
                fill={themeTokens.mutedForeground}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {t.toFixed(2)}
              </text>
              <text
                x={xSc(t)}
                y={ph + 14}
                textAnchor="middle"
                fontSize={9.5}
                fill={themeTokens.mutedForeground}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {t.toFixed(2)}
              </text>
            </g>
          ))}

          {/* 45° Perfect Calibration Reference Line */}
          <line
            data-glimmer-role="ideal-calibration-line"
            x1={xSc(0)}
            y1={ySc(0)}
            x2={xSc(1)}
            y2={ySc(1)}
            stroke={themeTokens.mutedForeground}
            strokeDasharray="5 4"
            strokeWidth={1.4}
            strokeOpacity={0.75}
          />

          {/* Calibration Gap Bars (between diagonal and empirical positive rate) */}
          <g data-glimmer-role="calibration-gaps">
            {cal.nonEmptyBins.map((b) => {
              const cx = xSc(b.meanPredicted);
              const yIdeal = ySc(b.meanPredicted);
              const yEmp = ySc(b.empiricalRate);
              const barW = Math.max(6, (pw / binCount) * 0.42);
              return (
                <rect
                  key={`cal-gap-${b.index}`}
                  x={cx - barW / 2}
                  y={Math.min(yIdeal, yEmp)}
                  width={barW}
                  height={Math.max(1.5, Math.abs(yEmp - yIdeal))}
                  rx={2}
                  fill={gapColor}
                  fillOpacity={0.25}
                  stroke={gapColor}
                  strokeOpacity={0.55}
                  strokeWidth={1}
                />
              );
            })}
          </g>

          {/* Empirical Reliability Curve */}
          {curvePath && (
            <path
              data-glimmer-role="calibration-curve"
              d={curvePath}
              fill="none"
              stroke={primaryColor}
              strokeWidth={2.3}
              strokeLinejoin="round"
            />
          )}

          {/* Bin Markers */}
          {cal.nonEmptyBins.map((b, idx) => {
            const cx = xSc(b.meanPredicted);
            const cy = ySc(b.empiricalRate);
            return (
              <circle
                key={`cal-pt-${b.index}`}
                data-glimmer-role="datum"
                cx={cx}
                cy={cy}
                r={4.2}
                fill={primaryColor}
                stroke={themeTokens.background}
                strokeWidth={1.5}
                style={{ cursor: "pointer" }}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: `Bin [${b.binStart.toFixed(2)}, ${b.binEnd.toFixed(2)}) · n=${b.count}`,
                    pointerX: viewport.plotBox.x + cx,
                    pointerY: viewport.plotBox.y + cy,
                    items: [
                      {
                        seriesId: "predicted",
                        label: "Mean Predicted",
                        color: themeTokens.mutedForeground,
                        value: b.meanPredicted,
                        formattedValue: `${(b.meanPredicted * 100).toFixed(1)}%`
                      },
                      {
                        seriesId: "empirical",
                        label: "Empirical Positive",
                        color: primaryColor,
                        value: b.empiricalRate,
                        formattedValue: `${(b.empiricalRate * 100).toFixed(1)}%`
                      },
                      {
                        seriesId: "gap",
                        label: "Calibration Gap",
                        color: gapColor,
                        value: b.gap,
                        formattedValue: `${(b.gap * 100).toFixed(1)} pp`
                      }
                    ]
                  })
                }
              />
            );
          })}

          {/* Confidence Density Histogram Strip */}
          {showHistogram && (
            <g data-glimmer-role="calibration-histogram">
              <line
                x1={0}
                y1={histTop + histH}
                x2={pw}
                y2={histTop + histH}
                stroke={themeTokens.axisColor}
                strokeOpacity={0.45}
              />
              {cal.bins.map((b) => {
                const x0 = xSc(b.binStart) + 1.5;
                const wBar = Math.max(2, xSc(b.binEnd) - xSc(b.binStart) - 3);
                const hBar = (b.count / maxBinCount) * histH;
                return (
                  <rect
                    key={`cal-hist-${b.index}`}
                    x={x0}
                    y={histTop + histH - hBar}
                    width={wBar}
                    height={Math.max(0, hBar)}
                    rx={1.5}
                    fill={primaryColor}
                    fillOpacity={0.42}
                  />
                );
              })}
            </g>
          )}

          <text
            x={pw / 2}
            y={ph + 29}
            textAnchor="middle"
            fontSize={10}
            fill={themeTokens.mutedForeground}
          >
            Mean Predicted Probability
          </text>
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 4. Wave 65: ConfusionMatrix (Multi-Class Confusion Heatmap + Macro-F1)
 * ========================================================================== */
export interface ConfusionMatrixProps<TDatum = Record<string, unknown>>
  extends MlAndDagCommonProps {
  readonly data: readonly TDatum[];
  readonly actualField?: string;
  readonly predictedField?: string;
  readonly countField?: string;
  readonly classLabels?: readonly string[];
  readonly normalize?: "none" | "row" | "total";
}

export function ConfusionMatrix<TDatum = Record<string, unknown>>(
  props: ConfusionMatrixProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 620, height: props.height ?? 400 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const s0 = props._specOverride?.series[0];
  const actualField = props.actualField ?? props._specOverride?.x?.field ?? "actual";
  const predictedField =
    props.predictedField ?? s0?.yField ?? s0?.categoryKey ?? "predicted";
  const countField =
    props.countField ?? (typeof s0?.key === "string" ? s0.key : undefined) ?? "count";
  const normalize: "none" | "row" | "total" =
    props.normalize ?? props._specOverride?.confusionNormalize ?? "row";
  const explicitLabels = props.classLabels ?? props._specOverride?.classLabels;

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "confusionMatrix",
        confusionNormalize: normalize,
        ...(explicitLabels ? { classLabels: explicitLabels } : {}),
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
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
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      normalize,
      explicitLabels,
      rows,
      actualField,
      predictedField,
      countField
    ]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        userMargin: { top: 44, right: 20, bottom: 24, left: 86 }
      }),
    [width, height]
  );

  const cellInputs = useMemo<ConfusionCellInput[]>(() => {
    const out: ConfusionCellInput[] = [];
    for (const r of rows) {
      const a = r[actualField];
      const p = r[predictedField];
      const c = r[countField];
      if (a !== undefined && p !== undefined && isFiniteNumber(c)) {
        out.push({ actual: String(a), predicted: String(p), count: c });
      }
    }
    return out;
  }, [rows, actualField, predictedField, countField]);

  const summary = useMemo(
    () => computeConfusionMatrixSummary(cellInputs, explicitLabels),
    [cellInputs, explicitLabels]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const nClasses = Math.max(1, summary.labels.length);
  const cellW = pw / nClasses;
  const cellH = ph / nClasses;

  const diagHigh = themeTokens.palette[0] ?? "#1d4ed8";
  const errHigh = "#e11d48";
  const baseBg = themeTokens.background.startsWith("#") ? themeTokens.background : "#f8fafc";
  const diagInterp = useMemo(() => interpolateOklch(baseBg, diagHigh, "hex"), [baseBg, diagHigh]);
  const errInterp = useMemo(() => interpolateOklch(baseBg, errHigh, "hex"), [baseBg, errHigh]);

  const maxCount = Math.max(1, ...summary.cells.map((c) => c.count));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="confusionMatrix"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={summary.cells.length}
      seriesCount={nClasses}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Telemetry Header */}
          <text
            data-glimmer-role="confusion-metrics-summary"
            x={pw}
            y={-26}
            textAnchor="end"
            fontSize={10.5}
            fill={themeTokens.mutedForeground}
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`Accuracy ${(summary.accuracy * 100).toFixed(1)}% · Macro-F1 ${summary.macroF1.toFixed(3)} · Total ${formatValue(summary.total, "compact")}`}
          </text>

          {/* Column Headers (Predicted) */}
          {summary.labels.map((lbl, cIdx) => (
            <text
              key={`cm-col-${lbl}`}
              data-glimmer-role="confusion-col-label"
              x={(cIdx + 0.5) * cellW}
              y={-8}
              textAnchor="middle"
              fontSize={10.5}
              fontWeight={600}
              fill={themeTokens.foreground}
            >
              {lbl}
            </text>
          ))}

          {/* Row Headers (Actual) */}
          {summary.labels.map((lbl, rIdx) => (
            <text
              key={`cm-row-${lbl}`}
              data-glimmer-role="confusion-row-label"
              x={-8}
              y={(rIdx + 0.5) * cellH + 3.5}
              textAnchor="end"
              fontSize={10.5}
              fontWeight={600}
              fill={themeTokens.foreground}
            >
              {lbl}
            </text>
          ))}

          {/* Matrix Cells */}
          {summary.cells.map((cell, idx) => {
            const rIdx = summary.labels.indexOf(cell.actual);
            const cIdx = summary.labels.indexOf(cell.predicted);
            if (rIdx < 0 || cIdx < 0) return null;

            const metricT =
              normalize === "row"
                ? cell.rowShare
                : normalize === "total"
                  ? cell.totalShare
                  : cell.count / maxCount;
            const fill =
              cell.count === 0
                ? baseBg
                : cell.isDiagonal
                  ? diagInterp(0.14 + 0.82 * Math.min(1, metricT))
                  : errInterp(0.1 + 0.82 * Math.min(1, metricT * (normalize === "row" ? 1.6 : 1.2)));
            const fg = accessibleForeground(fill);

            const primaryText =
              normalize === "row"
                ? `${(cell.rowShare * 100).toFixed(1)}%`
                : normalize === "total"
                  ? `${(cell.totalShare * 100).toFixed(1)}%`
                  : formatValue(cell.count, "integer");
            const secondaryText =
              normalize === "none"
                ? `${(cell.rowShare * 100).toFixed(0)}%`
                : `(${formatValue(cell.count, "integer")})`;

            const x = cIdx * cellW + 1.5;
            const y = rIdx * cellH + 1.5;
            const w = Math.max(4, cellW - 3);
            const h = Math.max(4, cellH - 3);

            return (
              <g
                key={`cm-cell-${cell.actual}-${cell.predicted}`}
                data-glimmer-role="datum"
                data-glimmer-actual={cell.actual}
                data-glimmer-predicted={cell.predicted}
                style={{ cursor: "pointer" }}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: rIdx,
                    activeXLabel: `Actual: ${cell.actual} → Predicted: ${cell.predicted}`,
                    pointerX: viewport.plotBox.x + x + w / 2,
                    pointerY: viewport.plotBox.y + y + h / 2,
                    items: [
                      {
                        seriesId: "count",
                        label: "Sample Count",
                        color: fill,
                        value: cell.count,
                        formattedValue: formatValue(cell.count, "integer")
                      },
                      {
                        seriesId: "rowShare",
                        label: "Row Recall %",
                        color: diagHigh,
                        value: cell.rowShare,
                        formattedValue: `${(cell.rowShare * 100).toFixed(1)}%`
                      },
                      {
                        seriesId: "totalShare",
                        label: "Total Share %",
                        color: themeTokens.mutedForeground,
                        value: cell.totalShare,
                        formattedValue: `${(cell.totalShare * 100).toFixed(1)}%`
                      }
                    ]
                  })
                }
              >
                <rect
                  x={x}
                  y={y}
                  width={w}
                  height={h}
                  rx={5}
                  fill={fill}
                  stroke={cell.isDiagonal ? diagHigh : themeTokens.gridColor}
                  strokeOpacity={cell.isDiagonal ? 0.45 : 0.6}
                  strokeWidth={cell.isDiagonal ? 1.3 : 1}
                />
                <text
                  x={x + w / 2}
                  y={h >= 38 ? y + h * 0.45 : y + h / 2 + 4}
                  textAnchor="middle"
                  fontSize={11.5}
                  fontWeight={700}
                  fill={fg}
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {primaryText}
                </text>
                {h >= 38 && (
                  <text
                    x={x + w / 2}
                    y={y + h * 0.76}
                    textAnchor="middle"
                    fontSize={9.5}
                    fill={fg}
                    fillOpacity={0.82}
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {secondaryText}
                  </text>
                )}
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

export const ConfusionMatrixChart = ConfusionMatrix;
