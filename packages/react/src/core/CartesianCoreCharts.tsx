import React, { useMemo, useState } from "react";
import {
  accessibleForeground,
  areaPath,
  computeStreamgraphStacks,
  computeTilemapCellPath,
  formatValue,
  isFiniteNumber,
  niceTicks,
  renderCurveCommands,
  scaleLinear,
  type ContinuousScale,
  type TilemapShape
} from "@glimmercn/primitives";
import {
  computeChartDigest,
  humanizeKey,
  type ChartKind,
  type ChartSpec,
  type DigestOptions
} from "@glimmercn/digest";
import {
  ChartRoot,
  resolveThemeTokens,
  solveAutoMargins
} from "../context/ChartContext.js";
import { RenderLegendBar, RenderTooltipOverlay } from "../interaction/Overlays.js";

export interface CoreCartesianExtraProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly xField?: string;
  readonly yField?: string;
  readonly lowField?: string;
  readonly highField?: string;
  readonly widthField?: string;
  readonly seriesFields?: readonly string[];
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}

function getNumeric(row: Record<string, unknown> | undefined, field: string): number {
  if (!row) return 0;
  const v = row[field];
  return isFiniteNumber(v) ? v : 0;
}

function inferXField(rows: readonly Record<string, unknown>[], fallback = "x"): string {
  const first = rows[0];
  if (!first) return fallback;
  return (
    Object.keys(first).find((k) => typeof first[k] === "string" || first[k] instanceof Date) ??
    Object.keys(first)[0] ??
    fallback
  );
}

function inferNumericFields(rows: readonly Record<string, unknown>[], exclude?: string): string[] {
  const first = rows[0];
  if (!first) return ["value"];
  const nums = Object.keys(first).filter((k) => k !== exclude && isFiniteNumber(first[k]));
  return nums.length > 0 ? nums : ["value"];
}

function renderSimpleAxes(
  plotW: number,
  plotH: number,
  xLabels: readonly string[],
  yScale: ContinuousScale,
  themeTokens: ReturnType<typeof resolveThemeTokens>,
  formatPreset: "compact" | "number" | "percent" = "compact"
): React.ReactElement {
  const ticks = niceTicks(yScale.domain()[0], yScale.domain()[1], 5);
  const maxXTicks = Math.max(2, Math.floor(plotW / 68));
  const xStep = Math.max(1, Math.ceil(xLabels.length / maxXTicks));

  return (
    <>
      <g data-glimmer-role="grid">
        {ticks.map((t) => {
          const y = yScale(t);
          return (
            <line
              key={`g-${t}`}
              x1={0}
              y1={y}
              x2={plotW}
              y2={y}
              stroke={themeTokens.gridColor}
              strokeDasharray="3 3"
            />
          );
        })}
      </g>
      <g data-glimmer-role="y-axis">
        <line x1={0} y1={0} x2={0} y2={plotH} stroke={themeTokens.axisColor} />
        {ticks.map((t) => {
          const y = yScale(t);
          return (
            <g key={`yt-${t}`} transform={`translate(0,${y})`}>
              <line x1={-4} y1={0} x2={0} y2={0} stroke={themeTokens.axisColor} />
              <text
                x={-8}
                y={3.5}
                textAnchor="end"
                fontSize={10.5}
                fill={themeTokens.mutedForeground}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {formatValue(t, formatPreset)}
              </text>
            </g>
          );
        })}
      </g>
      <g data-glimmer-role="x-axis" transform={`translate(0,${plotH})`}>
        <line x1={0} y1={0} x2={plotW} y2={0} stroke={themeTokens.axisColor} />
        {xLabels.map((lbl, idx) => {
          if (idx % xStep !== 0 && idx !== xLabels.length - 1) return null;
          const x =
            xLabels.length <= 1 ? plotW / 2 : (idx / Math.max(1, xLabels.length - 1)) * plotW;
          return (
            <text
              key={`xt-${idx}`}
              x={x}
              y={16}
              textAnchor="middle"
              fontSize={10.5}
              fill={themeTokens.mutedForeground}
            >
              {lbl}
            </text>
          );
        })}
      </g>
    </>
  );
}

/**
 * Highcharts Streamgraph parity: centered silhouette stacked area flow over time.
 */
export function StreamgraphChart<TDatum = Record<string, unknown>>(
  props: CoreCartesianExtraProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? inferXField(rows);
  const keys = useMemo(() => {
    if (props._specOverride?.series?.length) {
      return props._specOverride.series.map((s) => (typeof s.key === "string" ? s.key : "value"));
    }
    return props.seriesFields ? [...props.seriesFields] : inferNumericFields(rows, xField);
  }, [props._specOverride, props.seriesFields, rows, xField]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "streamgraph",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: xField },
        series: keys.map((k) => ({ id: k, mark: "streamgraph", key: k, label: humanizeKey(k) }))
      },
    [props._specOverride, props.id, props.title, rows, xField, keys]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, hasLeftAxis: true, hasBottomAxis: true }),
    [width, height]
  );

  const stacks = useMemo(() => computeStreamgraphStacks(rows, keys), [rows, keys]);
  let minY = 0;
  let maxY = 0;
  for (const layer of stacks) {
    for (const pt of layer.points) {
      if (pt.y0 < minY) minY = pt.y0;
      if (pt.y1 > maxY) maxY = pt.y1;
    }
  }
  if (maxY <= minY) {
    minY = -10;
    maxY = 10;
  }

  const yScale = scaleLinear({ domain: [minY * 1.08, maxY * 1.08], range: [viewport.plotBox.height, 0] });
  const xLabels = rows.map((r, i) => String(r[xField] ?? i + 1));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="streamgraph"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={keys.length}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
      footerSlot={(ctx) => (
        <RenderLegendBar
          items={keys.map((k, idx) => ({
            id: k,
            label: humanizeKey(k),
            color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
          }))}
          hiddenSeries={ctx.hiddenSeries}
          onToggle={ctx.toggleSeries}
          onHover={ctx.setHighlightedSeriesId}
          theme={themeTokens}
        />
      )}
    >
      {(ctx) => (
        <g
          data-glimmer-role="plot-area"
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
        >
          {renderSimpleAxes(viewport.plotBox.width, viewport.plotBox.height, xLabels, yScale, themeTokens)}
          {stacks.map((layer, lIdx) => {
            if (ctx.hiddenSeries.has(layer.key)) return null;
            const color = themeTokens.palette[lIdx % themeTokens.palette.length] ?? "#2563eb";
            const pts = layer.points.map((p, i) => ({
              x:
                rows.length <= 1
                  ? viewport.plotBox.width / 2
                  : (i / Math.max(1, rows.length - 1)) * viewport.plotBox.width,
              y0: yScale(p.y0),
              y1: yScale(p.y1)
            }));
            const d = areaPath(pts, {
              x: (p) => p.x,
              y0: (p) => p.y0,
              y1: (p) => p.y1,
              curve: "monotoneX"
            });
            return (
              <path
                key={layer.key}
                data-glimmer-role="datum"
                data-glimmer-series={layer.key}
                d={d}
                fill={color}
                fillOpacity={0.82}
                stroke={color}
                strokeWidth={1.2}
                onPointerMove={(e) => {
                  const rect = e.currentTarget.ownerSVGElement?.getBoundingClientRect();
                  const relX = rect ? e.clientX - rect.left - viewport.plotBox.x : viewport.plotBox.width / 2;
                  const idx = Math.max(
                    0,
                    Math.min(
                      rows.length - 1,
                      Math.round((relX / Math.max(1, viewport.plotBox.width)) * (rows.length - 1))
                    )
                  );
                  const row = rows[idx];
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: lIdx,
                    activeXLabel: xLabels[idx] ?? "",
                    pointerX: viewport.plotBox.x + (pts[idx]?.x ?? 0),
                    pointerY: viewport.plotBox.y + (pts[idx]?.y1 ?? 0),
                    items: keys.map((k, kIdx) => ({
                      seriesId: k,
                      label: humanizeKey(k),
                      color: themeTokens.palette[kIdx % themeTokens.palette.length] ?? "#2563eb",
                      value: getNumeric(row, k),
                      formattedValue: formatValue(getNumeric(row, k), "compact")
                    }))
                  });
                }}
              />
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts AreaRange parity: shaded min-max confidence/range band with optional midpoint line.
 */
export function RangeAreaChart<TDatum = Record<string, unknown>>(
  props: CoreCartesianExtraProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? inferXField(rows);
  const lowField = props.lowField ?? props._specOverride?.series[0]?.lowKey ?? props._specOverride?.series[0]?.y0Key ?? "low";
  const highField =
    props.highField ??
    props._specOverride?.series[0]?.highKey ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "high");
  const midField = props.yField ?? (rows[0] && "mid" in rows[0] ? "mid" : undefined);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "rangeArea",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: xField },
        series: [{ id: highField, mark: "rangeArea", key: highField, y0Key: lowField, lowKey: lowField, highKey: highField }]
      },
    [props._specOverride, props.id, props.title, rows, xField, highField, lowField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, hasLeftAxis: true, hasBottomAxis: true }),
    [width, height]
  );

  let minV = Infinity;
  let maxV = -Infinity;
  for (const r of rows) {
    const lo = getNumeric(r, lowField);
    const hi = getNumeric(r, highField);
    if (lo < minV) minV = lo;
    if (hi > maxV) maxV = hi;
  }
  if (!Number.isFinite(minV) || maxV <= minV) {
    minV = 0;
    maxV = 100;
  }
  const pad = (maxV - minV) * 0.1 || 1;
  const yScale = scaleLinear({ domain: [minV - pad, maxV + pad], range: [viewport.plotBox.height, 0] });
  const xLabels = rows.map((r, i) => String(r[xField] ?? i + 1));
  const color = themeTokens.palette[0] ?? "#2563eb";

  const pts = rows.map((r, i) => {
    const x = rows.length <= 1 ? viewport.plotBox.width / 2 : (i / Math.max(1, rows.length - 1)) * viewport.plotBox.width;
    const lo = getNumeric(r, lowField);
    const hi = getNumeric(r, highField);
    const mid = midField ? getNumeric(r, midField) : (lo + hi) / 2;
    return { x, y0: yScale(lo), y1: yScale(hi), yMid: yScale(mid), lo, hi, mid };
  });

  const areaD = areaPath(pts, {
    x: (p) => p.x,
    y0: (p) => p.y0,
    y1: (p) => p.y1,
    curve: "monotoneX"
  });
  const midD = renderCurveCommands(
    pts.map((p) => ({ x: p.x, y: p.yMid })),
    "monotoneX"
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="rangeArea"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {renderSimpleAxes(viewport.plotBox.width, viewport.plotBox.height, xLabels, yScale, themeTokens)}
          <path d={areaD} fill={color} fillOpacity={0.26} stroke="none" />
          <path d={midD} fill="none" stroke={color} strokeWidth={2} />
          {pts.map((p, idx) => (
            <circle
              key={`ra-${idx}`}
              data-glimmer-role="datum"
              cx={p.x}
              cy={p.yMid}
              r={4}
              fill={color}
              onPointerMove={() =>
                ctx.setInteraction({
                  mode: "hovering",
                  activeIndex: idx,
                  focusedSeriesIndex: 0,
                  activeXLabel: xLabels[idx] ?? "",
                  pointerX: viewport.plotBox.x + p.x,
                  pointerY: viewport.plotBox.y + p.yMid,
                  items: [
                    { seriesId: "high", label: humanizeKey(highField), color, value: p.hi, formattedValue: formatValue(p.hi, "compact") },
                    { seriesId: "low", label: humanizeKey(lowField), color, value: p.lo, formattedValue: formatValue(p.lo, "compact") }
                  ]
                })
              }
            />
          ))}
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts ColumnRange parity: floating min-max interval bars per category.
 */
export function ColumnRangeChart<TDatum = Record<string, unknown>>(
  props: CoreCartesianExtraProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? inferXField(rows);
  const lowField = props.lowField ?? props._specOverride?.series[0]?.lowKey ?? props._specOverride?.series[0]?.y0Key ?? "low";
  const highField =
    props.highField ??
    props._specOverride?.series[0]?.highKey ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "high");

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "columnRange",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: xField },
        series: [{ id: highField, mark: "columnRange", key: highField, y0Key: lowField, lowKey: lowField, highKey: highField }]
      },
    [props._specOverride, props.id, props.title, rows, xField, highField, lowField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, hasLeftAxis: true, hasBottomAxis: true }),
    [width, height]
  );

  let minV = Infinity;
  let maxV = -Infinity;
  for (const r of rows) {
    const lo = getNumeric(r, lowField);
    const hi = getNumeric(r, highField);
    if (lo < minV) minV = lo;
    if (hi > maxV) maxV = hi;
  }
  if (!Number.isFinite(minV) || maxV <= minV) {
    minV = 0;
    maxV = 100;
  }
  const pad = (maxV - minV) * 0.1 || 1;
  const yScale = scaleLinear({ domain: [minV - pad, maxV + pad], range: [viewport.plotBox.height, 0] });
  const xLabels = rows.map((r, i) => String(r[xField] ?? i + 1));
  const color = themeTokens.palette[0] ?? "#2563eb";
  const slotW = viewport.plotBox.width / Math.max(1, rows.length);
  const barW = Math.max(8, Math.min(42, slotW * 0.56));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="columnRange"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {renderSimpleAxes(viewport.plotBox.width, viewport.plotBox.height, xLabels, yScale, themeTokens)}
          {rows.map((r, idx) => {
            const lo = getNumeric(r, lowField);
            const hi = getNumeric(r, highField);
            const yTop = yScale(Math.max(lo, hi));
            const yBot = yScale(Math.min(lo, hi));
            const x = idx * slotW + (slotW - barW) / 2;
            const h = Math.max(3, yBot - yTop);
            return (
              <rect
                key={`cr-${idx}`}
                data-glimmer-role="datum"
                x={x}
                y={yTop}
                width={barW}
                height={h}
                rx={4}
                fill={color}
                fillOpacity={0.85}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: xLabels[idx] ?? "",
                    pointerX: viewport.plotBox.x + x + barW / 2,
                    pointerY: viewport.plotBox.y + yTop,
                    items: [
                      {
                        seriesId: "range",
                        label: `${humanizeKey(lowField)}–${humanizeKey(highField)}`,
                        color,
                        value: `${lo} – ${hi}`,
                        formattedValue: `${formatValue(lo, "compact")} – ${formatValue(hi, "compact")}`
                      }
                    ]
                  })
                }
              />
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts Pareto parity: descending frequency bars + cumulative percentage line on secondary right axis.
 */
export function ParetoChart<TDatum = Record<string, unknown>>(
  props: CoreCartesianExtraProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rawRows = (props._specOverride?.data ?? props.data) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? inferXField(rawRows, "category");
  const yField =
    props.yField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : inferNumericFields(rawRows, xField)[0] ?? "value");

  const sorted = useMemo(
    () => [...rawRows].sort((a, b) => getNumeric(b, yField) - getNumeric(a, yField)),
    [rawRows, yField]
  );

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "pareto",
        ...(props.title ? { title: props.title } : {}),
        data: sorted,
        x: { field: xField },
        series: [{ id: yField, mark: "pareto", key: yField, label: humanizeKey(yField) }]
      },
    [props._specOverride, props.id, props.title, sorted, xField, yField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, hasLeftAxis: true, hasRightAxis: true, hasBottomAxis: true }),
    [width, height]
  );

  const total = sorted.reduce((acc, r) => acc + Math.max(0, getNumeric(r, yField)), 0) || 1;
  const maxBar = Math.max(...sorted.map((r) => getNumeric(r, yField)), 1);
  const yScale = scaleLinear({ domain: [0, maxBar * 1.1], range: [viewport.plotBox.height, 0] });
  const pctScale = scaleLinear({ domain: [0, 100], range: [viewport.plotBox.height, 0] });
  const xLabels = sorted.map((r, i) => String(r[xField] ?? i + 1));

  let running = 0;
  const points = sorted.map((r, i) => {
    const val = Math.max(0, getNumeric(r, yField));
    running += val;
    const pct = (running / total) * 100;
    const slotW = viewport.plotBox.width / Math.max(1, sorted.length);
    const cx = i * slotW + slotW / 2;
    return { val, pct, cx, slotW, label: xLabels[i] ?? "" };
  });

  const barColor = themeTokens.palette[0] ?? "#2563eb";
  const lineColor = themeTokens.palette[1] ?? "#f97316";
  const lineD = renderCurveCommands(
    points.map((p) => ({ x: p.cx, y: pctScale(p.pct) })),
    "monotoneX"
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="pareto"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={sorted.length}
      seriesCount={2}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {renderSimpleAxes(viewport.plotBox.width, viewport.plotBox.height, xLabels, yScale, themeTokens)}
          <g data-glimmer-role="right-axis" transform={`translate(${viewport.plotBox.width},0)`}>
            <line x1={0} y1={0} x2={0} y2={viewport.plotBox.height} stroke={themeTokens.axisColor} />
            {[0, 25, 50, 75, 100].map((pct) => (
              <text
                key={`rp-${pct}`}
                x={8}
                y={pctScale(pct) + 3.5}
                fontSize={10.5}
                fill={themeTokens.mutedForeground}
              >
                {pct}%
              </text>
            ))}
          </g>
          {points.map((p, idx) => {
            const bw = Math.max(8, p.slotW * 0.62);
            const yTop = yScale(p.val);
            return (
              <rect
                key={`pb-${idx}`}
                data-glimmer-role="datum"
                x={p.cx - bw / 2}
                y={yTop}
                width={bw}
                height={Math.max(1, viewport.plotBox.height - yTop)}
                rx={3}
                fill={barColor}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: p.label,
                    pointerX: viewport.plotBox.x + p.cx,
                    pointerY: viewport.plotBox.y + yTop,
                    items: [
                      { seriesId: yField, label: humanizeKey(yField), color: barColor, value: p.val, formattedValue: formatValue(p.val, "compact") },
                      { seriesId: "cumPct", label: "Cumulative %", color: lineColor, value: p.pct, formattedValue: `${p.pct.toFixed(1)}%` }
                    ]
                  })
                }
              />
            );
          })}
          <path d={lineD} fill="none" stroke={lineColor} strokeWidth={2.2} />
          {points.map((p, idx) => (
            <circle key={`pd-${idx}`} cx={p.cx} cy={pctScale(p.pct)} r={3.5} fill={lineColor} />
          ))}
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts Variwide parity: column widths encode a second variable (e.g., volume/population).
 */
export function VariwideChart<TDatum = Record<string, unknown>>(
  props: CoreCartesianExtraProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? inferXField(rows, "category");
  const yField =
    props.yField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");
  const widthField = props.widthField ?? props._specOverride?.series[0]?.sizeKey ?? "weight";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "variwide",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: xField },
        series: [{ id: yField, mark: "variwide", key: yField, sizeKey: widthField }]
      },
    [props._specOverride, props.id, props.title, rows, xField, yField, widthField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, hasLeftAxis: true, hasBottomAxis: true }),
    [width, height]
  );

  const totalW = rows.reduce((acc, r) => acc + Math.max(1, getNumeric(r, widthField)), 0) || 1;
  const maxY = Math.max(...rows.map((r) => getNumeric(r, yField)), 1);
  const yScale = scaleLinear({ domain: [0, maxY * 1.12], range: [viewport.plotBox.height, 0] });

  let cursorX = 0;
  const rects = rows.map((r, idx) => {
    const wVal = Math.max(1, getNumeric(r, widthField));
    const yVal = Math.max(0, getNumeric(r, yField));
    const pxW = (wVal / totalW) * viewport.plotBox.width;
    const x = cursorX;
    cursorX += pxW;
    return {
      idx,
      label: String(r[xField] ?? idx + 1),
      x,
      w: Math.max(2, pxW - 2),
      yTop: yScale(yVal),
      yVal,
      wVal,
      color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
    };
  });

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="variwide"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {renderSimpleAxes(viewport.plotBox.width, viewport.plotBox.height, [], yScale, themeTokens)}
          {rects.map((rc) => (
            <g key={`vw-${rc.idx}`}>
              <rect
                data-glimmer-role="datum"
                x={rc.x + 1}
                y={rc.yTop}
                width={rc.w}
                height={Math.max(1, viewport.plotBox.height - rc.yTop)}
                rx={2}
                fill={rc.color}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: rc.idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: rc.label,
                    pointerX: viewport.plotBox.x + rc.x + rc.w / 2,
                    pointerY: viewport.plotBox.y + rc.yTop,
                    items: [
                      { seriesId: yField, label: humanizeKey(yField), color: rc.color, value: rc.yVal, formattedValue: formatValue(rc.yVal, "compact") },
                      { seriesId: widthField, label: humanizeKey(widthField), color: rc.color, value: rc.wVal, formattedValue: formatValue(rc.wVal, "compact") }
                    ]
                  })
                }
              />
              {rc.w > 28 && (
                <text
                  x={rc.x + rc.w / 2}
                  y={viewport.plotBox.height + 15}
                  textAnchor="middle"
                  fontSize={10}
                  fill={themeTokens.mutedForeground}
                >
                  {rc.label}
                </text>
              )}
            </g>
          ))}
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts Marimekko parity: 100%-stacked variable-width mosaic chart.
 */
export function MarimekkoChart<TDatum = Record<string, unknown>>(
  props: CoreCartesianExtraProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? inferXField(rows, "category");
  const keys = useMemo(() => {
    if (props._specOverride?.series?.length) {
      return props._specOverride.series.map((s) => (typeof s.key === "string" ? s.key : "value"));
    }
    return props.seriesFields ? [...props.seriesFields] : inferNumericFields(rows, xField);
  }, [props._specOverride, props.seriesFields, rows, xField]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "marimekko",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: xField },
        series: keys.map((k) => ({ id: k, mark: "marimekko", key: k, label: humanizeKey(k) }))
      },
    [props._specOverride, props.id, props.title, rows, xField, keys]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, hasLeftAxis: true, hasBottomAxis: true }),
    [width, height]
  );

  const colTotals = rows.map((r) => keys.reduce((acc, k) => acc + Math.max(0, getNumeric(r, k)), 0));
  const grandTotal = colTotals.reduce((a, b) => a + b, 0) || 1;
  const yScale = scaleLinear({ domain: [0, 100], range: [viewport.plotBox.height, 0] });

  let cursorX = 0;
  const cols = rows.map((r, rIdx) => {
    const colSum = colTotals[rIdx] || 1;
    const colW = (colSum / grandTotal) * viewport.plotBox.width;
    const x = cursorX;
    cursorX += colW;
    let yAcc = 0;
    const segs = keys.map((k, kIdx) => {
      const val = Math.max(0, getNumeric(r, k));
      const pct = (val / colSum) * 100;
      const y0 = yAcc;
      yAcc += pct;
      return {
        key: k,
        val,
        pct,
        yTop: yScale(yAcc),
        yBot: yScale(y0),
        color: themeTokens.palette[kIdx % themeTokens.palette.length] ?? "#2563eb"
      };
    });
    return { idx: rIdx, label: String(r[xField] ?? rIdx + 1), x, w: Math.max(2, colW - 2), segs };
  });

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="marimekko"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={keys.length}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
      footerSlot={(ctx) => (
        <RenderLegendBar
          items={keys.map((k, i) => ({
            id: k,
            label: humanizeKey(k),
            color: themeTokens.palette[i % themeTokens.palette.length] ?? "#2563eb"
          }))}
          hiddenSeries={ctx.hiddenSeries}
          onToggle={ctx.toggleSeries}
          onHover={ctx.setHighlightedSeriesId}
          theme={themeTokens}
        />
      )}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {renderSimpleAxes(viewport.plotBox.width, viewport.plotBox.height, [], yScale, themeTokens, "percent")}
          {cols.map((col) => (
            <g key={`mk-${col.idx}`}>
              {col.segs.map((seg) => {
                if (ctx.hiddenSeries.has(seg.key)) return null;
                return (
                  <rect
                    key={`mk-${col.idx}-${seg.key}`}
                    data-glimmer-role="datum"
                    x={col.x + 1}
                    y={seg.yTop}
                    width={col.w}
                    height={Math.max(1, seg.yBot - seg.yTop - 1)}
                    fill={seg.color}
                    onPointerMove={() =>
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: col.idx,
                        focusedSeriesIndex: 0,
                        activeXLabel: col.label,
                        pointerX: viewport.plotBox.x + col.x + col.w / 2,
                        pointerY: viewport.plotBox.y + seg.yTop,
                        items: [
                          {
                            seriesId: seg.key,
                            label: humanizeKey(seg.key),
                            color: seg.color,
                            value: seg.val,
                            formattedValue: `${formatValue(seg.val, "compact")} (${seg.pct.toFixed(1)}%)`
                          }
                        ]
                      })
                    }
                  />
                );
              })}
              {col.w > 28 && (
                <text
                  x={col.x + col.w / 2}
                  y={viewport.plotBox.height + 15}
                  textAnchor="middle"
                  fontSize={10}
                  fill={themeTokens.mutedForeground}
                >
                  {col.label}
                </text>
              )}
            </g>
          ))}
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts Windbarb parity: meteorological wind speed & direction feather barbs.
 */
export function WindbarbChart<TDatum = Record<string, unknown>>(
  props: CoreCartesianExtraProps<TDatum> & { readonly directionField?: string; readonly speedField?: string }
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 260 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? inferXField(rows, "time");
  const speedField =
    props.speedField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "speed");
  const dirField = props.directionField ?? props._specOverride?.series[0]?.y0Key ?? "direction";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "windbarb",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: xField },
        series: [{ id: speedField, mark: "windbarb", key: speedField, y0Key: dirField, unit: "kt" }]
      },
    [props._specOverride, props.id, props.title, rows, xField, speedField, dirField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, hasLeftAxis: true, hasBottomAxis: true }),
    [width, height]
  );

  const maxSpeed = Math.max(...rows.map((r) => getNumeric(r, speedField)), 20);
  const yScale = scaleLinear({ domain: [0, maxSpeed * 1.15], range: [viewport.plotBox.height, 0] });
  const xLabels = rows.map((r, i) => String(r[xField] ?? i + 1));
  const color = themeTokens.palette[0] ?? "#2563eb";
  const linePts = rows.map((r, i) => ({
    x: rows.length <= 1 ? viewport.plotBox.width / 2 : (i / Math.max(1, rows.length - 1)) * viewport.plotBox.width,
    y: yScale(getNumeric(r, speedField)),
    speed: getNumeric(r, speedField),
    dir: getNumeric(r, dirField)
  }));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="windbarb"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {renderSimpleAxes(viewport.plotBox.width, viewport.plotBox.height, xLabels, yScale, themeTokens)}
          <path d={renderCurveCommands(linePts, "monotoneX")} fill="none" stroke={color} strokeWidth={1.6} strokeOpacity={0.55} />
          {linePts.map((pt, idx) => {
            const fullBarbs = Math.floor((pt.speed % 50) / 10);
            const halfBarb = pt.speed % 10 >= 5;
            const pennants = Math.floor(pt.speed / 50);
            return (
              <g
                key={`wb-${idx}`}
                data-glimmer-role="datum"
                transform={`translate(${pt.x},${pt.y}) rotate(${pt.dir})`}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: xLabels[idx] ?? "",
                    pointerX: viewport.plotBox.x + pt.x,
                    pointerY: viewport.plotBox.y + pt.y,
                    items: [
                      {
                        seriesId: speedField,
                        label: "Wind",
                        color,
                        value: pt.speed,
                        formattedValue: `${pt.speed} kt @ ${pt.dir}°`
                      }
                    ]
                  })
                }
              >
                <circle cx={0} cy={0} r={2.5} fill={color} />
                <line x1={0} y1={0} x2={0} y2={-22} stroke={color} strokeWidth={1.6} />
                {Array.from({ length: pennants }).map((_, pIdx) => {
                  const yPos = -22 + pIdx * 5;
                  return <polygon key={`p-${pIdx}`} points={`0,${yPos} 8,${yPos + 2.5} 0,${yPos + 4}`} fill={color} />;
                })}
                {Array.from({ length: fullBarbs }).map((_, bIdx) => {
                  const yPos = -22 + pennants * 5 + bIdx * 4;
                  return <line key={`b-${bIdx}`} x1={0} y1={yPos} x2={8} y2={yPos - 3} stroke={color} strokeWidth={1.5} />;
                })}
                {halfBarb && (
                  <line
                    x1={0}
                    y1={-22 + (pennants * 5 + fullBarbs * 4)}
                    x2={4.5}
                    y2={-22 + (pennants * 5 + fullBarbs * 4) - 2}
                    stroke={color}
                    strokeWidth={1.5}
                  />
                )}
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts Vector parity: 2D vector field arrows with magnitude and direction.
 */
export function VectorChart<TDatum = Record<string, unknown>>(
  props: CoreCartesianExtraProps<TDatum> & { readonly lengthField?: string; readonly directionField?: string }
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? "x";
  const yField = props.yField ?? props._specOverride?.series[0]?.yField ?? "y";
  const lengthField =
    props.lengthField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : rows[0] && !("magnitude" in rows[0]) && "length" in rows[0]
        ? "length"
        : "magnitude");
  const directionField = props.directionField ?? props._specOverride?.series[0]?.y0Key ?? "direction";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "vector",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: xField },
        series: [{ id: lengthField, mark: "vector", key: lengthField, y0Key: directionField, yField }]
      },
    [props._specOverride, props.id, props.title, rows, xField, lengthField, directionField, yField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, hasLeftAxis: true, hasBottomAxis: true }),
    [width, height]
  );

  const xs = rows.map((r) => getNumeric(r, xField));
  const ys = rows.map((r) => getNumeric(r, yField));
  const mags = rows.map((r) => getNumeric(r, lengthField));
  const minX = Math.min(...xs, 0);
  const maxX = Math.max(...xs, 10);
  const minY = Math.min(...ys, 0);
  const maxY = Math.max(...ys, 10);
  const maxMag = Math.max(...mags, 1);

  const xScale = scaleLinear({ domain: [minX - 1, maxX + 1], range: [0, viewport.plotBox.width] });
  const yScale = scaleLinear({ domain: [minY - 1, maxY + 1], range: [viewport.plotBox.height, 0] });
  const color = themeTokens.palette[0] ?? "#2563eb";

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="vector"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {renderSimpleAxes(viewport.plotBox.width, viewport.plotBox.height, [], yScale, themeTokens)}
          {rows.map((r, idx) => {
            const px = xScale(getNumeric(r, xField));
            const py = yScale(getNumeric(r, yField));
            const mag = getNumeric(r, lengthField);
            const dir = getNumeric(r, directionField);
            const len = 10 + (mag / maxMag) * 20;
            return (
              <g
                key={`vec-${idx}`}
                data-glimmer-role="datum"
                transform={`translate(${px},${py}) rotate(${dir})`}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: `(${getNumeric(r, xField)}, ${getNumeric(r, yField)})`,
                    pointerX: viewport.plotBox.x + px,
                    pointerY: viewport.plotBox.y + py,
                    items: [
                      {
                        seriesId: lengthField,
                        label: "Vector",
                        color,
                        value: mag,
                        formattedValue: `${mag.toFixed(1)} @ ${dir}°`
                      }
                    ]
                  })
                }
              >
                <line x1={0} y1={0} x2={0} y2={-len} stroke={color} strokeWidth={1.8} />
                <polygon points={`0,${-len - 4} -3.5,${-len + 2} 3.5,${-len + 2}`} fill={color} />
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts Parallel Coordinates parity: multi-dimensional polyline comparison across vertical axes.
 */
export function ParallelCoordinatesChart<TDatum = Record<string, unknown>>(
  props: CoreCartesianExtraProps<TDatum> & { readonly categoryField?: string }
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 700, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data) as readonly Record<string, unknown>[];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? inferXField(rows, "name");
  const dimensions = useMemo(() => {
    if (props._specOverride?.series?.length) {
      return props._specOverride.series.map((s) => (typeof s.key === "string" ? s.key : "value"));
    }
    return props.seriesFields ? [...props.seriesFields] : inferNumericFields(rows, catField);
  }, [props._specOverride, props.seriesFields, rows, catField]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "parallelCoordinates",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: catField },
        series: dimensions.map((d) => ({ id: d, mark: "parallelCoordinates", key: d, label: humanizeKey(d) }))
      },
    [props._specOverride, props.id, props.title, rows, catField, dimensions]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 28, right: 28, bottom: 28, left: 28 } }),
    [width, height]
  );

  const dimScales = dimensions.map((dim) => {
    const vals = rows.map((r) => getNumeric(r, dim));
    const min = Math.min(...vals, 0);
    const max = Math.max(...vals, 1);
    return scaleLinear({ domain: [min, max === min ? min + 1 : max], range: [viewport.plotBox.height, 0] });
  });

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="parallelCoordinates"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={dimensions.length}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {dimensions.map((dim, dIdx) => {
            const x =
              dimensions.length <= 1
                ? viewport.plotBox.width / 2
                : (dIdx / Math.max(1, dimensions.length - 1)) * viewport.plotBox.width;
            return (
              <g key={`pa-${dim}`} transform={`translate(${x},0)`}>
                <line x1={0} y1={0} x2={0} y2={viewport.plotBox.height} stroke={themeTokens.axisColor} strokeWidth={1.2} />
                <text x={0} y={-10} textAnchor="middle" fontSize={11} fontWeight={600} fill={themeTokens.foreground}>
                  {humanizeKey(dim)}
                </text>
              </g>
            );
          })}
          {rows.map((row, rIdx) => {
            const color = themeTokens.palette[rIdx % themeTokens.palette.length] ?? "#2563eb";
            const pts = dimensions.map((dim, dIdx) => {
              const x =
                dimensions.length <= 1
                  ? viewport.plotBox.width / 2
                  : (dIdx / Math.max(1, dimensions.length - 1)) * viewport.plotBox.width;
              const y = dimScales[dIdx]!(getNumeric(row, dim));
              return { x, y };
            });
            const active = ctx.interaction.activeIndex === rIdx;
            const dimmed = ctx.interaction.activeIndex >= 0 && !active;
            return (
              <path
                key={`pl-${rIdx}`}
                data-glimmer-role="datum"
                d={renderCurveCommands(pts, "linear")}
                fill="none"
                stroke={color}
                strokeWidth={active ? 3 : 1.7}
                strokeOpacity={dimmed ? 0.22 : 0.85}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: rIdx,
                    focusedSeriesIndex: 0,
                    activeXLabel: String(row[catField] ?? `Row ${rIdx + 1}`),
                    pointerX: viewport.plotBox.x + (pts[0]?.x ?? 0),
                    pointerY: viewport.plotBox.y + (pts[0]?.y ?? 0),
                    items: dimensions.map((d) => ({
                      seriesId: d,
                      label: humanizeKey(d),
                      color,
                      value: getNumeric(row, d),
                      formattedValue: formatValue(getNumeric(row, d), "compact")
                    }))
                  })
                }
              />
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts Tilemap parity: honeycomb (hexagon), circle, diamond, or square tiled grid.
 */
export function TilemapChart<TDatum = Record<string, unknown>>(
  props: CoreCartesianExtraProps<TDatum> & {
    readonly shape?: TilemapShape;
    readonly colField?: string;
    readonly rowField?: string;
    readonly labelField?: string;
  }
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 360 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data) as readonly Record<string, unknown>[];
  const colField = props.colField ?? props._specOverride?.x?.field ?? "x";
  const rowField = props.rowField ?? props._specOverride?.series[0]?.yField ?? "y";
  const valField =
    props.yField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");
  const labelField = props.labelField ?? props._specOverride?.series[0]?.categoryKey ?? "name";
  const shape: TilemapShape = props.shape ?? props._specOverride?.tileShape ?? "hexagon";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "tilemap",
        ...(props.title ? { title: props.title } : {}),
        tileShape: shape,
        data: rows,
        x: { field: colField },
        series: [{ id: valField, mark: "tilemap", key: valField, yField: rowField, categoryKey: labelField }]
      },
    [props._specOverride, props.id, props.title, shape, rows, colField, valField, rowField, labelField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 16, right: 16, bottom: 16, left: 16 } }),
    [width, height]
  );

  const maxCol = Math.max(...rows.map((r) => getNumeric(r, colField)), 1);
  const maxRow = Math.max(...rows.map((r) => getNumeric(r, rowField)), 1);
  const minVal = Math.min(...rows.map((r) => getNumeric(r, valField)), 0);
  const maxVal = Math.max(...rows.map((r) => getNumeric(r, valField)), 1);
  const spanVal = Math.max(1e-6, maxVal - minVal);

  const colsCount = maxCol + 1.5;
  const rowsCount = maxRow + 1.5;
  const rx = Math.max(10, Math.min(viewport.plotBox.width / (colsCount * 2), viewport.plotBox.height / (rowsCount * 1.75)));
  const ry = rx;

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="tilemap"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {rows.map((r, idx) => {
            const c = getNumeric(r, colField);
            const rw = getNumeric(r, rowField);
            const val = getNumeric(r, valField);
            const norm = (val - minVal) / spanVal;
            const palIdx = Math.min(themeTokens.palette.length - 1, Math.floor(norm * themeTokens.palette.length));
            const fill = themeTokens.palette[palIdx] ?? "#2563eb";
            const fg = accessibleForeground(fill);
            const offset = shape === "hexagon" && rw % 2 === 1 ? rx * 0.92 : 0;
            const cx = rx + c * rx * 1.84 + offset;
            const cy = ry + rw * ry * 1.62;
            const lbl = String(r[labelField] ?? "");
            return (
              <g
                key={`tm-${idx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: lbl || `(${c}, ${rw})`,
                    pointerX: viewport.plotBox.x + cx,
                    pointerY: viewport.plotBox.y + cy,
                    items: [
                      { seriesId: valField, label: humanizeKey(valField), color: fill, value: val, formattedValue: formatValue(val, "compact") }
                    ]
                  })
                }
              >
                <path
                  d={computeTilemapCellPath(cx, cy, rx * 0.94, ry * 0.94, shape)}
                  fill={fill}
                  stroke={themeTokens.background}
                  strokeWidth={1.5}
                />
                {lbl && rx >= 14 && (
                  <text x={cx} y={cy + 3.5} textAnchor="middle" fontSize={10} fontWeight={600} fill={fg}>
                    {lbl.slice(0, 4)}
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

/**
 * Highcharts Timeline parity: alternating milestone & event flags along a chronological axis.
 */
export function TimelineChart<TDatum = Record<string, unknown>>(
  props: CoreCartesianExtraProps<TDatum> & { readonly labelField?: string; readonly detailField?: string }
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 700, height: props.height ?? 260 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? "date";
  const labelField = props.labelField ?? props._specOverride?.series[0]?.categoryKey ?? "name";
  const detailField = props.detailField ?? "description";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "timeline",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: xField },
        series: [{ id: "events", mark: "timeline", key: xField, categoryKey: labelField }]
      },
    [props._specOverride, props.id, props.title, rows, xField, labelField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 20, right: 32, bottom: 20, left: 32 } }),
    [width, height]
  );

  const midY = viewport.plotBox.height / 2;

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="timeline"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          <line x1={0} y1={midY} x2={viewport.plotBox.width} y2={midY} stroke={themeTokens.axisColor} strokeWidth={2.5} />
          {rows.map((r, idx) => {
            const x =
              rows.length <= 1
                ? viewport.plotBox.width / 2
                : (idx / Math.max(1, rows.length - 1)) * viewport.plotBox.width;
            const above = idx % 2 === 0;
            const stem = above ? -44 : 44;
            const color = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
            const dateStr = String(r[xField] ?? "");
            const titleStr = String(r[labelField] ?? `Event ${idx + 1}`);
            const detailStr = r[detailField] ? String(r[detailField]) : dateStr;

            return (
              <g
                key={`tl-${idx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: dateStr || titleStr,
                    pointerX: viewport.plotBox.x + x,
                    pointerY: viewport.plotBox.y + midY,
                    items: [{ seriesId: "timeline", label: titleStr, color, value: detailStr, formattedValue: detailStr }]
                  })
                }
              >
                <line x1={x} y1={midY} x2={x} y2={midY + stem} stroke={color} strokeWidth={1.6} strokeDasharray="3 2" />
                <circle cx={x} cy={midY} r={5.5} fill={color} stroke={themeTokens.background} strokeWidth={2} />
                <rect
                  x={x - 54}
                  y={above ? midY + stem - 34 : midY + stem}
                  width={108}
                  height={34}
                  rx={6}
                  fill={themeTokens.tooltipBg}
                  stroke={color}
                  strokeWidth={1.2}
                />
                <text
                  x={x}
                  y={(above ? midY + stem - 34 : midY + stem) + 14}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={600}
                  fill={themeTokens.foreground}
                >
                  {titleStr.slice(0, 15)}
                </text>
                <text
                  x={x}
                  y={(above ? midY + stem - 34 : midY + stem) + 27}
                  textAnchor="middle"
                  fontSize={9.5}
                  fill={themeTokens.mutedForeground}
                >
                  {dateStr}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts 3D Column parity: isometric extruded 3D bars with shaded top and side faces.
 */
export function Bar3DChart<TDatum = Record<string, unknown>>(
  props: CoreCartesianExtraProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 330 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? inferXField(rows, "category");
  const yField =
    props.yField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : inferNumericFields(rows, xField)[0] ?? "value");

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "bar3d",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: xField },
        series: [{ id: yField, mark: "bar3d", key: yField, label: humanizeKey(yField) }]
      },
    [props._specOverride, props.id, props.title, rows, xField, yField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, hasLeftAxis: true, hasBottomAxis: true }),
    [width, height]
  );

  const maxY = Math.max(...rows.map((r) => getNumeric(r, yField)), 1);
  const yScale = scaleLinear({ domain: [0, maxY * 1.15], range: [viewport.plotBox.height, 14] });
  const xLabels = rows.map((r, i) => String(r[xField] ?? i + 1));
  const slotW = viewport.plotBox.width / Math.max(1, rows.length);
  const barW = Math.max(12, Math.min(44, slotW * 0.56));
  const dx = 10;
  const dy = -8;

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="bar3d"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {renderSimpleAxes(viewport.plotBox.width, viewport.plotBox.height, xLabels, yScale, themeTokens)}
          {rows.map((r, idx) => {
            const val = Math.max(0, getNumeric(r, yField));
            const yTop = yScale(val);
            const h = Math.max(2, viewport.plotBox.height - yTop);
            const x = idx * slotW + (slotW - barW) / 2;
            const color = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
            return (
              <g
                key={`b3d-${idx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: xLabels[idx] ?? "",
                    pointerX: viewport.plotBox.x + x + barW / 2,
                    pointerY: viewport.plotBox.y + yTop,
                    items: [{ seriesId: yField, label: humanizeKey(yField), color, value: val, formattedValue: formatValue(val, "compact") }]
                  })
                }
              >
                <rect x={x} y={yTop} width={barW} height={h} fill={color} />
                <polygon
                  points={`${x},${yTop} ${x + dx},${yTop + dy} ${x + barW + dx},${yTop + dy} ${x + barW},${yTop}`}
                  fill={color}
                  fillOpacity={0.72}
                />
                <polygon
                  points={`${x + barW},${yTop} ${x + barW + dx},${yTop + dy} ${x + barW + dx},${yTop + h + dy} ${x + barW},${yTop + h}`}
                  fill={color}
                  fillOpacity={0.52}
                />
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

export function createHighchartsCartesianAlias(kind: ChartKind) {
  return kind;
}
