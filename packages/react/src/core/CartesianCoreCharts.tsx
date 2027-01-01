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

export interface RangeBarSeriesInput {
  readonly id?: string;
  readonly label?: string;
  readonly lowField: string;
  readonly highField: string;
  readonly color?: string;
}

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
  readonly rangeSeries?: readonly RangeBarSeriesInput[];
  readonly layout?: "vertical" | "horizontal";
  readonly showLabels?: boolean;
  readonly invertedDifference?: boolean;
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
  const invertedDiff = Boolean(props.invertedDifference ?? props._specOverride?.invertedDifference);
  const showLabels = Boolean(props.showLabels ?? props._specOverride?.showLabels);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "rangeArea",
        ...(props.title ? { title: props.title } : {}),
        ...(invertedDiff ? { invertedDifference: true } : {}),
        ...(showLabels ? { showLabels: true } : {}),
        data: rows,
        x: { field: xField },
        series: [{ id: highField, mark: "rangeArea", key: highField, y0Key: lowField, lowKey: lowField, highKey: highField }]
      },
    [props._specOverride, props.id, props.title, invertedDiff, showLabels, rows, xField, highField, lowField]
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
    minV = Math.min(minV, lo, hi);
    maxV = Math.max(maxV, lo, hi);
  }
  if (!Number.isFinite(minV) || maxV <= minV) {
    minV = 0;
    maxV = 100;
  }
  const pad = (maxV - minV) * 0.1 || 1;
  const yScale = scaleLinear({ domain: [minV - pad, maxV + pad], range: [viewport.plotBox.height, 0] });
  const xLabels = rows.map((r, i) => String(r[xField] ?? i + 1));
  const color = themeTokens.palette[0] ?? "#2563eb";
  const invertedColor = "#e11d48";

  const pts = rows.map((r, i) => {
    const x = rows.length <= 1 ? viewport.plotBox.width / 2 : (i / Math.max(1, rows.length - 1)) * viewport.plotBox.width;
    const lo = getNumeric(r, lowField);
    const hi = getNumeric(r, highField);
    const mid = midField ? getNumeric(r, midField) : (lo + hi) / 2;
    return { x, y0: yScale(lo), y1: yScale(hi), yMid: yScale(mid), lo, hi, mid };
  });

  // For invertedDifference mode, split intervals at exact crossing points so hi >= lo vs hi < lo render distinct fills
  const diffPolygons: { points: string; inverted: boolean }[] = [];
  if (invertedDiff && pts.length >= 2) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i]!;
      const b = pts[i + 1]!;
      const dA = a.hi - a.lo;
      const dB = b.hi - b.lo;
      if ((dA >= 0 && dB >= 0) || (dA < 0 && dB < 0)) {
        diffPolygons.push({
          inverted: dA < 0 || dB < 0,
          points: `${a.x.toFixed(1)},${a.y1.toFixed(1)} ${b.x.toFixed(1)},${b.y1.toFixed(1)} ${b.x.toFixed(1)},${b.y0.toFixed(1)} ${a.x.toFixed(1)},${a.y0.toFixed(1)}`
        });
      } else {
        const t = Math.abs(dA) / (Math.abs(dA) + Math.abs(dB) || 1);
        const cx = a.x + (b.x - a.x) * t;
        const cy = a.y0 + (b.y0 - a.y0) * t;
        diffPolygons.push({
          inverted: dA < 0,
          points: `${a.x.toFixed(1)},${a.y1.toFixed(1)} ${cx.toFixed(1)},${cy.toFixed(1)} ${a.x.toFixed(1)},${a.y0.toFixed(1)}`
        });
        diffPolygons.push({
          inverted: dB < 0,
          points: `${cx.toFixed(1)},${cy.toFixed(1)} ${b.x.toFixed(1)},${b.y1.toFixed(1)} ${b.x.toFixed(1)},${b.y0.toFixed(1)}`
        });
      }
    }
  }

  const areaD = areaPath(pts, {
    x: (p) => p.x,
    y0: (p) => p.y0,
    y1: (p) => p.y1,
    curve: "monotoneX"
  });
  const hiD = renderCurveCommands(
    pts.map((p) => ({ x: p.x, y: p.y1 })),
    "monotoneX"
  );
  const loD = renderCurveCommands(
    pts.map((p) => ({ x: p.x, y: p.y0 })),
    "monotoneX"
  );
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
          {invertedDiff && diffPolygons.length > 0 ? (
            <>
              {diffPolygons.map((poly, pIdx) => (
                <polygon
                  key={`ra-diff-${pIdx}`}
                  data-glimmer-range-diff={poly.inverted ? "inverted" : "positive"}
                  points={poly.points}
                  fill={poly.inverted ? invertedColor : "#0d9488"}
                  fillOpacity={0.28}
                />
              ))}
              <path d={hiD} fill="none" stroke="#0d9488" strokeWidth={2} />
              <path d={loD} fill="none" stroke={invertedColor} strokeWidth={1.8} strokeDasharray="4 3" />
            </>
          ) : (
            <>
              <path d={areaD} fill={color} fillOpacity={0.26} stroke="none" />
              <path d={midD} fill="none" stroke={color} strokeWidth={2} />
            </>
          )}
          {pts.map((p, idx) => (
            <g key={`ra-${idx}`}>
              <circle
                data-glimmer-role="datum"
                cx={p.x}
                cy={invertedDiff ? p.y1 : p.yMid}
                r={4}
                fill={invertedDiff ? (p.hi >= p.lo ? "#0d9488" : invertedColor) : color}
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
                      { seriesId: "low", label: humanizeKey(lowField), color: invertedDiff ? invertedColor : color, value: p.lo, formattedValue: formatValue(p.lo, "compact") }
                    ]
                  })
                }
              />
              {showLabels ? (
                <>
                  <text
                    x={Number(p.x.toFixed(1))}
                    y={Number((Math.min(p.y0, p.y1) - 6).toFixed(1))}
                    textAnchor="middle"
                    fontSize={9.5}
                    fill={themeTokens.foreground}
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {formatValue(Math.max(p.lo, p.hi), "compact")}
                  </text>
                  <text
                    x={Number(p.x.toFixed(1))}
                    y={Number((Math.max(p.y0, p.y1) + 12).toFixed(1))}
                    textAnchor="middle"
                    fontSize={9.5}
                    fill={themeTokens.mutedForeground}
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {formatValue(Math.min(p.lo, p.hi), "compact")}
                  </text>
                </>
              ) : null}
            </g>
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

/**
 * AG Charts RangeBarChart parity: vertical or horizontal min–max interval bars
 * supporting single or multiple grouped range series and optional min/max endpoint labels.
 */
export type RangeBarChartProps<TDatum = Record<string, unknown>> = CoreCartesianExtraProps<TDatum>;

export function RangeBarChart<TDatum = Record<string, unknown>>(
  props: RangeBarChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? inferXField(rows);
  const layout = props.layout ?? props._specOverride?.layout ?? "vertical";
  const isHorizontal = layout === "horizontal";
  const showLabels = Boolean(props.showLabels ?? props._specOverride?.showLabels);

  const resolvedRangeSeries = useMemo<readonly RangeBarSeriesInput[]>(() => {
    if (props.rangeSeries && props.rangeSeries.length > 0) {
      return props.rangeSeries;
    }
    if (props._specOverride?.series && props._specOverride.series.length > 0) {
      return props._specOverride.series.map((s, idx) => {
        const hi = s.highKey ?? (typeof s.key === "string" ? s.key : "high");
        const lo = s.lowKey ?? s.y0Key ?? "low";
        return {
          id: s.id ?? `${lo}-${hi}-${idx}`,
          ...(s.label ? { label: s.label } : {}),
          lowField: lo,
          highField: hi,
          ...(s.color ? { color: s.color } : {})
        };
      });
    }
    const nums = inferNumericFields(rows, xField);
    const lo = props.lowField ?? nums[0] ?? "low";
    const hi = props.highField ?? nums[1] ?? nums[0] ?? "high";
    return [{ id: `${lo}-${hi}`, lowField: lo, highField: hi }];
  }, [props.rangeSeries, props._specOverride?.series, props.lowField, props.highField, rows, xField]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "rangeBar",
        layout,
        ...(showLabels ? { showLabels: true } : {}),
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        x: { field: xField },
        series: resolvedRangeSeries.map((rs, idx) => ({
          id: rs.id ?? `${rs.lowField}-${rs.highField}-${idx}`,
          mark: "rangeBar" as const,
          key: rs.highField,
          y0Key: rs.lowField,
          lowKey: rs.lowField,
          highKey: rs.highField,
          ...(rs.label ? { label: rs.label } : {}),
          ...(rs.color ? { color: rs.color } : {})
        }))
      },
    [props._specOverride, props.id, props.title, props.description, layout, showLabels, rows, xField, resolvedRangeSeries]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const xLabels = useMemo(() => rows.map((r, i) => String(r[xField] ?? i + 1)), [rows, xField]);
  const maxCatChars = useMemo(
    () => xLabels.reduce((m, s) => Math.max(m, s.length), 4),
    [xLabels]
  );

  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        hasLeftAxis: true,
        hasBottomAxis: true,
        maxLeftTickChars: isHorizontal ? Math.min(16, maxCatChars) : 7
      }),
    [width, height, isHorizontal, maxCatChars]
  );

  let minV = Infinity;
  let maxV = -Infinity;
  for (const r of rows) {
    for (const rs of resolvedRangeSeries) {
      const lo = getNumeric(r, rs.lowField);
      const hi = getNumeric(r, rs.highField);
      minV = Math.min(minV, lo, hi);
      maxV = Math.max(maxV, lo, hi);
    }
  }
  if (!Number.isFinite(minV) || maxV <= minV) {
    minV = 0;
    maxV = 100;
  }
  const pad = (maxV - minV) * (showLabels ? 0.16 : 0.1) || 1;
  const plotW = viewport.plotBox.width;
  const plotH = viewport.plotBox.height;

  const valScale = scaleLinear({
    domain: [minV - pad, maxV + pad],
    range: isHorizontal ? [0, plotW] : [plotH, 0],
    nice: true
  });
  const valTicks = niceTicks(valScale.domain()[0], valScale.domain()[1], 5);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="rangeBar"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={resolvedRangeSeries.length}
      onContainerMeasure={setSize}
      resolveKeyboardItems={(idx) => {
        const r = rows[idx];
        if (!r) return null;
        return {
          xLabel: xLabels[idx] ?? String(idx + 1),
          px: viewport.plotBox.x + plotW / 2,
          py: viewport.plotBox.y + plotH / 2,
          items: resolvedRangeSeries.map((rs, sIdx) => {
            const lo = getNumeric(r, rs.lowField);
            const hi = getNumeric(r, rs.highField);
            const col = rs.color ?? themeTokens.palette[sIdx % themeTokens.palette.length] ?? "#2563eb";
            const id = rs.id ?? `${rs.lowField}-${rs.highField}-${sIdx}`;
            return {
              seriesId: id,
              label: rs.label ?? `${humanizeKey(rs.lowField)}–${humanizeKey(rs.highField)}`,
              color: col,
              value: `${lo} – ${hi}`,
              formattedValue: `${formatValue(lo, "compact")} – ${formatValue(hi, "compact")}`
            };
          })
        };
      }}
      footerSlot={
        resolvedRangeSeries.length > 1
          ? (ctx) => (
              <RenderLegendBar
                items={resolvedRangeSeries.map((rs, sIdx) => {
                  const id = rs.id ?? `${rs.lowField}-${rs.highField}-${sIdx}`;
                  return {
                    id,
                    label: rs.label ?? `${humanizeKey(rs.lowField)}–${humanizeKey(rs.highField)}`,
                    color: rs.color ?? themeTokens.palette[sIdx % themeTokens.palette.length] ?? "#2563eb"
                  };
                })}
                hiddenSeries={ctx.hiddenSeries}
                onToggle={ctx.toggleSeries}
                onHover={ctx.setHighlightedSeriesId}
                theme={themeTokens}
              />
            )
          : undefined
      }
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const visibleSeries = resolvedRangeSeries.filter((rs, sIdx) => {
          const id = rs.id ?? `${rs.lowField}-${rs.highField}-${sIdx}`;
          return !ctx.hiddenSeries.has(id);
        });
        const sCount = Math.max(1, visibleSeries.length);
        const n = Math.max(1, rows.length);

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${plotW},${plotH}`}
            transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          >
            {isHorizontal ? (
              <>
                <g data-glimmer-role="grid">
                  {valTicks.map((t) => {
                    const px = valScale(t);
                    return (
                      <g key={`hrb-g-${t}`}>
                        <line
                          x1={px}
                          y1={0}
                          x2={px}
                          y2={plotH}
                          stroke={themeTokens.gridColor}
                          strokeDasharray="3 3"
                        />
                        <text
                          x={px}
                          y={plotH + 16}
                          textAnchor="middle"
                          fontSize={10.5}
                          fill={themeTokens.mutedForeground}
                          style={{ fontVariantNumeric: "tabular-nums" }}
                        >
                          {formatValue(t, "compact")}
                        </text>
                      </g>
                    );
                  })}
                </g>
                <line x1={0} y1={0} x2={0} y2={plotH} stroke={themeTokens.axisColor} />
                <line x1={0} y1={plotH} x2={plotW} y2={plotH} stroke={themeTokens.axisColor} />
                {xLabels.map((lbl, i) => {
                  const slotH = plotH / n;
                  return (
                    <text
                      key={`hrb-cat-${i}`}
                      x={-8}
                      y={i * slotH + slotH / 2 + 4}
                      textAnchor="end"
                      fontSize={11}
                      fill={themeTokens.mutedForeground}
                    >
                      {lbl}
                    </text>
                  );
                })}
              </>
            ) : (
              renderSimpleAxes(plotW, plotH, xLabels, valScale, themeTokens)
            )}

            {visibleSeries.map((rs, vIdx) => {
              const origIdx = resolvedRangeSeries.indexOf(rs);
              const sId = rs.id ?? `${rs.lowField}-${rs.highField}-${origIdx}`;
              const color =
                rs.color ??
                themeTokens.palette[origIdx % themeTokens.palette.length] ??
                "#2563eb";
              const dimmed =
                ctx.highlightedSeriesId !== null && ctx.highlightedSeriesId !== sId;

              return (
                <g
                  key={sId}
                  data-glimmer-role="series"
                  data-glimmer-series={sId}
                  data-glimmer-mark="rangeBar"
                  opacity={dimmed ? 0.25 : 1}
                >
                  {rows.map((r, idx) => {
                    const loRaw = getNumeric(r, rs.lowField);
                    const hiRaw = getNumeric(r, rs.highField);
                    const lo = Math.min(loRaw, hiRaw);
                    const hi = Math.max(loRaw, hiRaw);

                    if (isHorizontal) {
                      const slotH = plotH / n;
                      const groupH = slotH * 0.68;
                      const singleH = Math.max(4, Math.min(28, groupH / sCount - (sCount > 1 ? 2 : 0)));
                      const yStart =
                        idx * slotH +
                        (slotH - (singleH * sCount + Math.max(0, sCount - 1) * 2)) / 2 +
                        vIdx * (singleH + 2);
                      const xLeft = valScale(lo);
                      const xRight = valScale(hi);
                      const bw = Math.max(3, xRight - xLeft);

                      return (
                        <g key={`${sId}-${idx}`}>
                          <rect
                            data-glimmer-role="datum"
                            data-glimmer-series={sId}
                            data-glimmer-index={idx}
                            data-glimmer-x={xLabels[idx]}
                            data-glimmer-y={hi}
                            x={Number(xLeft.toFixed(2))}
                            y={Number(yStart.toFixed(2))}
                            width={Number(bw.toFixed(2))}
                            height={Number(singleH.toFixed(2))}
                            rx={4}
                            fill={color}
                            fillOpacity={0.86}
                            style={{ cursor: "pointer" }}
                            onPointerMove={() =>
                              ctx.setInteraction({
                                mode: "hovering",
                                activeIndex: idx,
                                focusedSeriesIndex: origIdx,
                                activeXLabel: xLabels[idx] ?? "",
                                pointerX: viewport.plotBox.x + xLeft + bw / 2,
                                pointerY: viewport.plotBox.y + yStart + singleH / 2,
                                items: [
                                  {
                                    seriesId: sId,
                                    label: rs.label ?? `${humanizeKey(rs.lowField)}–${humanizeKey(rs.highField)}`,
                                    color,
                                    value: `${lo} – ${hi}`,
                                    formattedValue: `${formatValue(lo, "compact")} – ${formatValue(hi, "compact")}`
                                  }
                                ]
                              })
                            }
                          />
                          {showLabels ? (
                            <>
                              <text
                                x={Number((xLeft - 4).toFixed(1))}
                                y={Number((yStart + singleH / 2 + 3.5).toFixed(1))}
                                textAnchor="end"
                                fontSize={9.5}
                                fill={themeTokens.mutedForeground}
                                style={{ fontVariantNumeric: "tabular-nums" }}
                              >
                                {formatValue(lo, "compact")}
                              </text>
                              <text
                                x={Number((xRight + 4).toFixed(1))}
                                y={Number((yStart + singleH / 2 + 3.5).toFixed(1))}
                                textAnchor="start"
                                fontSize={9.5}
                                fontWeight={600}
                                fill={themeTokens.foreground}
                                style={{ fontVariantNumeric: "tabular-nums" }}
                              >
                                {formatValue(hi, "compact")}
                              </text>
                            </>
                          ) : null}
                        </g>
                      );
                    }

                    const slotW = plotW / n;
                    const groupW = slotW * 0.68;
                    const singleW = Math.max(5, Math.min(38, groupW / sCount - (sCount > 1 ? 2 : 0)));
                    const xStart =
                      idx * slotW +
                      (slotW - (singleW * sCount + Math.max(0, sCount - 1) * 2)) / 2 +
                      vIdx * (singleW + 2);
                    const yTop = valScale(hi);
                    const yBot = valScale(lo);
                    const bh = Math.max(3, yBot - yTop);

                    return (
                      <g key={`${sId}-${idx}`}>
                        <rect
                          data-glimmer-role="datum"
                          data-glimmer-series={sId}
                          data-glimmer-index={idx}
                          data-glimmer-x={xLabels[idx]}
                          data-glimmer-y={hi}
                          x={Number(xStart.toFixed(2))}
                          y={Number(yTop.toFixed(2))}
                          width={Number(singleW.toFixed(2))}
                          height={Number(bh.toFixed(2))}
                          rx={4}
                          fill={color}
                          fillOpacity={0.86}
                          style={{ cursor: "pointer" }}
                          onPointerMove={() =>
                            ctx.setInteraction({
                              mode: "hovering",
                              activeIndex: idx,
                              focusedSeriesIndex: origIdx,
                              activeXLabel: xLabels[idx] ?? "",
                              pointerX: viewport.plotBox.x + xStart + singleW / 2,
                              pointerY: viewport.plotBox.y + yTop,
                              items: [
                                {
                                  seriesId: sId,
                                  label: rs.label ?? `${humanizeKey(rs.lowField)}–${humanizeKey(rs.highField)}`,
                                  color,
                                  value: `${lo} – ${hi}`,
                                  formattedValue: `${formatValue(lo, "compact")} – ${formatValue(hi, "compact")}`
                                }
                              ]
                            })
                          }
                        />
                        {showLabels ? (
                          <>
                            <text
                              x={Number((xStart + singleW / 2).toFixed(1))}
                              y={Number((yTop - 5).toFixed(1))}
                              textAnchor="middle"
                              fontSize={9.5}
                              fontWeight={600}
                              fill={themeTokens.foreground}
                              style={{ fontVariantNumeric: "tabular-nums" }}
                            >
                              {formatValue(hi, "compact")}
                            </text>
                            <text
                              x={Number((xStart + singleW / 2).toFixed(1))}
                              y={Number((yBot + 11).toFixed(1))}
                              textAnchor="middle"
                              fontSize={9.5}
                              fill={themeTokens.mutedForeground}
                              style={{ fontVariantNumeric: "tabular-nums" }}
                            >
                              {formatValue(lo, "compact")}
                            </text>
                          </>
                        ) : null}
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </g>
        );
      }}
    </ChartRoot>
  );
}

export function HorizontalRangeBarChart<TDatum = Record<string, unknown>>(
  props: Omit<RangeBarChartProps<TDatum>, "layout">
): React.ReactElement {
  return <RangeBarChart {...props} layout="horizontal" />;
}
