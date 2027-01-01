import React, { useMemo, useState } from "react";
import {
  accessibleForeground,
  arcPath,
  computeForceGraphLayout,
  computeOrgChartLayout,
  computePackedBubblesLayout,
  computeVennLayout,
  computeWordCloudLayout,
  formatValue,
  isFiniteNumber,
  type GraphLinkInput,
  type GraphNodeInput,
  type OrgNodeInput,
  type ValueFormatPreset,
  type VennSetInput
} from "@glimmercn/primitives";
import {
  computeChartDigest,
  humanizeKey,
  type ChartSpec,
  type DigestOptions
} from "@glimmercn/digest";
import {
  ChartRoot,
  IDLE_INTERACTION,
  resolveThemeTokens,
  solveAutoMargins
} from "../context/ChartContext.js";
import { RenderLegendBar, RenderTooltipOverlay } from "../interaction/Overlays.js";
import { ChordChart } from "../hierarchy/HierarchyCharts.js";
import { Chart } from "../spec/Chart.js";

export interface ProportionalExtraProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data?: readonly TDatum[];
  readonly categoryField?: string;
  readonly valueField?: string;
  readonly sizeField?: string;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}

function getNum(r: Record<string, unknown> | undefined, field: string, fallback = 0): number {
  if (!r) return fallback;
  const v = r[field];
  return isFiniteNumber(v) ? v : fallback;
}

/**
 * Highcharts Pyramid parity: stacked trapezoidal pyramid tiers (narrow apex to wide base).
 */
export function PyramidChart<TDatum = Record<string, unknown>>(
  props: ProportionalExtraProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 560, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "name";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "pyramid",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: catField },
        series: [{ id: valField, mark: "pyramid", key: valField, categoryKey: catField }]
      },
    [props._specOverride, props.id, props.title, rows, catField, valField]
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

  const maxW = Math.min(viewport.plotBox.width * 0.72, 340);
  const cx = viewport.plotBox.width / 2;
  const tierH = viewport.plotBox.height / Math.max(1, rows.length);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="pyramid"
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
            const topRatio = idx / Math.max(1, rows.length);
            const botRatio = (idx + 1) / Math.max(1, rows.length);
            const topW = maxW * topRatio;
            const botW = maxW * botRatio;
            const y0 = idx * tierH;
            const y1 = y0 + tierH - 2;
            const color = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
            const fg = accessibleForeground(color);
            const label = String(r[catField] ?? `Tier ${idx + 1}`);
            const val = getNum(r, valField);

            return (
              <g
                key={`pyr-${idx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: label,
                    pointerX: viewport.plotBox.x + cx,
                    pointerY: viewport.plotBox.y + (y0 + y1) / 2,
                    items: [{ seriesId: valField, label, color, value: val, formattedValue: formatValue(val, "compact") }]
                  })
                }
              >
                <polygon
                  points={`${cx - topW / 2},${y0} ${cx + topW / 2},${y0} ${cx + botW / 2},${y1} ${cx - botW / 2},${y1}`}
                  fill={color}
                />
                {tierH >= 18 && (
                  <text x={cx} y={(y0 + y1) / 2 + 4} textAnchor="middle" fontSize={11} fontWeight={600} fill={fg}>
                    {label} ({formatValue(val, "compact")})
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
 * Highcharts Variable Pie parity: slice angle encodes value while outer radius encodes a second metric.
 */
export function VariablePieChart<TDatum = Record<string, unknown>>(
  props: ProportionalExtraProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 560, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "name";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");
  const sizeField = props.sizeField ?? props._specOverride?.series[0]?.sizeKey ?? "z";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "variablePie",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: catField },
        series: [{ id: valField, mark: "variablePie", key: valField, sizeKey: sizeField, categoryKey: catField }]
      },
    [props._specOverride, props.id, props.title, rows, catField, valField, sizeField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 14, right: 14, bottom: 14, left: 14 } }),
    [width, height]
  );

  const total = rows.reduce((acc, r) => acc + Math.max(0, getNum(r, valField)), 0) || 1;
  const maxZ = Math.max(...rows.map((r) => getNum(r, sizeField, 1)), 1);
  const cx = viewport.plotBox.width / 2;
  const cy = viewport.plotBox.height / 2;
  const maxR = Math.max(36, Math.min(cx, cy) - 10);
  const innerR = maxR * 0.24;

  let angleCursor = -Math.PI / 2;
  const slices = rows.map((r, idx) => {
    const val = Math.max(0, getNum(r, valField));
    const zVal = Math.max(1, getNum(r, sizeField, 1));
    const sweep = (val / total) * Math.PI * 2;
    const startAngle = angleCursor;
    const endAngle = angleCursor + sweep;
    angleCursor = endAngle;
    const outerR = innerR + (0.35 + 0.65 * Math.sqrt(zVal / maxZ)) * (maxR - innerR);
    return {
      idx,
      label: String(r[catField] ?? `Slice ${idx + 1}`),
      val,
      zVal,
      startAngle,
      endAngle,
      outerR,
      color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
    };
  });

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="variablePie"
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
      footerSlot={(ctx) => (
        <RenderLegendBar
          items={slices.map((s) => ({ id: s.label, label: s.label, color: s.color }))}
          hiddenSeries={ctx.hiddenSeries}
          onToggle={ctx.toggleSeries}
          onHover={ctx.setHighlightedSeriesId}
          theme={themeTokens}
        />
      )}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x + cx},${viewport.plotBox.y + cy})`}>
          {slices.map((s) => {
            if (ctx.hiddenSeries.has(s.label)) return null;
            const d = arcPath({
              innerRadius: innerR,
              outerRadius: s.outerR,
              startAngle: s.startAngle,
              endAngle: s.endAngle,
              padAngle: 0.02
            });
            const mid = (s.startAngle + s.endAngle) / 2 - Math.PI / 2;
            return (
              <path
                key={`vp-${s.idx}`}
                data-glimmer-role="datum"
                d={d}
                fill={s.color}
                stroke={themeTokens.background}
                strokeWidth={1.5}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: s.idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: s.label,
                    pointerX: viewport.plotBox.x + cx + Math.cos(mid) * (s.outerR * 0.65),
                    pointerY: viewport.plotBox.y + cy + Math.sin(mid) * (s.outerR * 0.65),
                    items: [
                      { seriesId: valField, label: humanizeKey(valField), color: s.color, value: s.val, formattedValue: formatValue(s.val, "compact") },
                      { seriesId: sizeField, label: humanizeKey(sizeField), color: s.color, value: s.zVal, formattedValue: formatValue(s.zVal, "compact") }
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
 * Highcharts 3D Pie parity: tilted isometric elliptical pie with extruded depth skirt.
 */
export function Pie3DChart<TDatum = Record<string, unknown>>(
  props: ProportionalExtraProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 560, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "name";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "pie3d",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: catField },
        series: [{ id: valField, mark: "pie3d", key: valField, categoryKey: catField }]
      },
    [props._specOverride, props.id, props.title, rows, catField, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 14, right: 14, bottom: 20, left: 14 } }),
    [width, height]
  );

  const total = rows.reduce((acc, r) => acc + Math.max(0, getNum(r, valField)), 0) || 1;
  const cx = viewport.plotBox.width / 2;
  const cy = viewport.plotBox.height * 0.48;
  const r = Math.max(40, Math.min(cx * 0.8, cy * 1.15));

  let angleCursor = -Math.PI / 2;
  const slices = rows.map((row, idx) => {
    const val = Math.max(0, getNum(row, valField));
    const sweep = (val / total) * Math.PI * 2;
    const startAngle = angleCursor;
    const endAngle = angleCursor + sweep;
    angleCursor = endAngle;
    return {
      idx,
      label: String(row[catField] ?? `Slice ${idx + 1}`),
      val,
      startAngle,
      endAngle,
      color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
    };
  });

  const depthLayers = [14, 10, 6, 3];

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="pie3d"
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
      footerSlot={(ctx) => (
        <RenderLegendBar
          items={slices.map((s) => ({ id: s.label, label: s.label, color: s.color }))}
          hiddenSeries={ctx.hiddenSeries}
          onToggle={ctx.toggleSeries}
          onHover={ctx.setHighlightedSeriesId}
          theme={themeTokens}
        />
      )}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {depthLayers.map((dy) => (
            <g key={`skirt-${dy}`} transform={`translate(${cx},${cy + dy}) scale(1, 0.58)`}>
              {slices.map((s) => (
                <path
                  key={`sk-${dy}-${s.idx}`}
                  d={arcPath({ innerRadius: 0, outerRadius: r, startAngle: s.startAngle, endAngle: s.endAngle })}
                  fill={s.color}
                  fillOpacity={0.35}
                />
              ))}
            </g>
          ))}
          <g transform={`translate(${cx},${cy}) scale(1, 0.58)`}>
            {slices.map((s) => {
              const mid = (s.startAngle + s.endAngle) / 2 - Math.PI / 2;
              return (
                <path
                  key={`p3d-${s.idx}`}
                  data-glimmer-role="datum"
                  d={arcPath({ innerRadius: 0, outerRadius: r, startAngle: s.startAngle, endAngle: s.endAngle })}
                  fill={s.color}
                  stroke={themeTokens.background}
                  strokeWidth={1.5}
                  onPointerMove={() =>
                    ctx.setInteraction({
                      mode: "hovering",
                      activeIndex: s.idx,
                      focusedSeriesIndex: 0,
                      activeXLabel: s.label,
                      pointerX: viewport.plotBox.x + cx + Math.cos(mid) * (r * 0.5),
                      pointerY: viewport.plotBox.y + cy + Math.sin(mid) * (r * 0.3),
                      items: [{ seriesId: valField, label: s.label, color: s.color, value: s.val, formattedValue: formatValue(s.val, "compact") }]
                    })
                  }
                />
              );
            })}
          </g>
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts Venn / Euler parity: proportional overlapping set circles.
 */
export function VennChart(props: {
  readonly id?: string;
  readonly title?: string;
  readonly sets?: readonly VennSetInput[];
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 560, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const entries = props.sets ?? props._specOverride?.vennSets ?? [];

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "venn",
        ...(props.title ? { title: props.title } : {}),
        data: [],
        vennSets: entries,
        series: [{ id: "venn", mark: "venn", key: "value" }]
      },
    [props._specOverride, props.id, props.title, entries]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 12, right: 12, bottom: 12, left: 12 } }),
    [width, height]
  );

  const layout = useMemo(
    () => computeVennLayout(entries, viewport.plotBox.width, viewport.plotBox.height),
    [entries, viewport.plotBox.width, viewport.plotBox.height]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="venn"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={layout.circles.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {layout.circles.map((c, idx) => {
            const color = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
            return (
              <g
                key={`venn-${c.id}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: c.label,
                    pointerX: viewport.plotBox.x + c.cx,
                    pointerY: viewport.plotBox.y + c.cy,
                    items: [{ seriesId: c.id, label: c.label, color, value: c.value, formattedValue: formatValue(c.value, "compact") }]
                  })
                }
              >
                <circle cx={c.cx} cy={c.cy} r={c.r} fill={color} fillOpacity={0.34} stroke={color} strokeWidth={2} />
                <text x={c.cx} y={c.cy - 4} textAnchor="middle" fontSize={12} fontWeight={700} fill={themeTokens.foreground}>
                  {c.label}
                </text>
                <text x={c.cx} y={c.cy + 12} textAnchor="middle" fontSize={11} fill={themeTokens.mutedForeground}>
                  {formatValue(c.value, "compact")}
                </text>
              </g>
            );
          })}
          {layout.overlaps.length > 0 && (
            <text
              x={viewport.plotBox.width / 2}
              y={viewport.plotBox.height - 8}
              textAnchor="middle"
              fontSize={11}
              fill={themeTokens.mutedForeground}
            >
              {layout.overlaps.map((o) => `${o.label ?? o.sets.join(" ∩ ")}: ${formatValue(o.value, "compact")}`).join(" · ")}
            </text>
          )}
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts Word Cloud parity: spiral text frequency cloud with deterministic collision avoidance.
 */
export function WordCloudChart<TDatum = Record<string, unknown>>(
  props: ProportionalExtraProps<TDatum> & { readonly textField?: string; readonly weightField?: string }
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const textField =
    props.textField ??
    props.categoryField ??
    props._specOverride?.x?.field ??
    (rows[0] && !("text" in rows[0]) && "name" in rows[0] ? "name" : "text");
  const weightField =
    props.weightField ??
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "weight");

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "wordCloud",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: textField },
        series: [{ id: weightField, mark: "wordCloud", key: weightField }]
      },
    [props._specOverride, props.id, props.title, rows, textField, weightField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 8, right: 8, bottom: 8, left: 8 } }),
    [width, height]
  );

  const placed = useMemo(
    () =>
      computeWordCloudLayout(
        rows.map((r, idx) => ({
          text: String(r[textField] ?? `Word ${idx + 1}`),
          weight: getNum(r, weightField, 1),
          ...(typeof r.color === "string" ? { color: r.color } : {})
        })),
        viewport.plotBox.width,
        viewport.plotBox.height
      ),
    [rows, textField, weightField, viewport.plotBox.width, viewport.plotBox.height]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="wordCloud"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={placed.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {placed.map((w, idx) => {
            const color = w.color ?? themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
            return (
              <text
                key={`wc-${w.text}-${idx}`}
                data-glimmer-role="datum"
                x={w.x}
                y={w.y + w.fontSize * 0.35}
                textAnchor="middle"
                fontSize={w.fontSize}
                fontWeight={700}
                fill={color}
                style={{ cursor: "default" }}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: w.text,
                    pointerX: viewport.plotBox.x + w.x,
                    pointerY: viewport.plotBox.y + w.y,
                    items: [{ seriesId: weightField, label: w.text, color, value: w.weight, formattedValue: formatValue(w.weight, "compact") }]
                  })
                }
              >
                {w.text}
              </text>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts Pictorial parity: proportional unit-icon matrix bars.
 */
export function PictorialChart<TDatum = Record<string, unknown>>(
  props: ProportionalExtraProps<TDatum> & { readonly maxUnits?: number }
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 620, height: props.height ?? 300 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "name";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");
  const maxUnits = props.maxUnits ?? 20;

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "pictorial",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: catField },
        series: [{ id: valField, mark: "pictorial", key: valField, categoryKey: catField }]
      },
    [props._specOverride, props.id, props.title, rows, catField, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 14, right: 20, bottom: 14, left: 120 } }),
    [width, height]
  );

  const maxV = Math.max(...rows.map((r) => getNum(r, valField)), 1);
  const rowH = viewport.plotBox.height / Math.max(1, rows.length);
  const unitW = Math.max(8, Math.min(18, viewport.plotBox.width / (maxUnits + 2)));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="pictorial"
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
          {rows.map((r, rIdx) => {
            const label = String(r[catField] ?? `Row ${rIdx + 1}`);
            const val = Math.max(0, getNum(r, valField));
            const filledUnits = (val / maxV) * maxUnits;
            const cy = rIdx * rowH + rowH / 2;
            const color = themeTokens.palette[rIdx % themeTokens.palette.length] ?? "#2563eb";
            const iconR = Math.min(7, rowH * 0.28);

            return (
              <g
                key={`pic-${rIdx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: rIdx,
                    focusedSeriesIndex: 0,
                    activeXLabel: label,
                    pointerX: viewport.plotBox.x + Math.min(viewport.plotBox.width, filledUnits * (unitW + 2)),
                    pointerY: viewport.plotBox.y + cy,
                    items: [{ seriesId: valField, label, color, value: val, formattedValue: formatValue(val, "compact") }]
                  })
                }
              >
                <text x={-10} y={cy + 4} textAnchor="end" fontSize={11.5} fontWeight={500} fill={themeTokens.foreground}>
                  {label}
                </text>
                {Array.from({ length: maxUnits }).map((_, uIdx) => {
                  const active = uIdx + 0.5 <= filledUnits;
                  const cx = uIdx * (unitW + 2) + iconR + 4;
                  return (
                    <circle
                      key={`u-${uIdx}`}
                      cx={cx}
                      cy={cy}
                      r={iconR}
                      fill={active ? color : themeTokens.gridColor}
                      fillOpacity={active ? 0.92 : 0.45}
                    />
                  );
                })}
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/**
 * Highcharts Packed Bubble parity: force-clustered bubbles without strict hierarchy tree.
 */
export function PackedBubbleChart<TDatum = Record<string, unknown>>(
  props: ProportionalExtraProps<TDatum> & { readonly groupField?: string }
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 620, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "name";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string" ? props._specOverride.series[0].key : "value");
  const groupField = props.groupField ?? props._specOverride?.series[0]?.categoryKey ?? "group";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "packedBubble",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: catField },
        series: [{ id: valField, mark: "packedBubble", key: valField, categoryKey: groupField }]
      },
    [props._specOverride, props.id, props.title, rows, catField, valField, groupField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 10, right: 10, bottom: 10, left: 10 } }),
    [width, height]
  );

  const bubbles = useMemo(
    () =>
      computePackedBubblesLayout(
        rows.map((r, idx) => ({
          id: `${idx}-${String(r[catField] ?? idx)}`,
          label: String(r[catField] ?? `Item ${idx + 1}`),
          value: Math.max(1, getNum(r, valField, 1)),
          ...(r[groupField] !== undefined ? { group: String(r[groupField]) } : {})
        })),
        viewport.plotBox.width,
        viewport.plotBox.height
      ),
    [rows, catField, valField, groupField, viewport.plotBox.width, viewport.plotBox.height]
  );

  const groups = [...new Set(bubbles.map((b) => b.group ?? "Default"))];

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="packedBubble"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={bubbles.length}
      seriesCount={groups.length}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
      footerSlot={(ctx) =>
        groups.length > 1 ? (
          <RenderLegendBar
            items={groups.map((g, idx) => ({
              id: g,
              label: g,
              color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
            }))}
            hiddenSeries={ctx.hiddenSeries}
            onToggle={ctx.toggleSeries}
            onHover={ctx.setHighlightedSeriesId}
            theme={themeTokens}
          />
        ) : null
      }
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {bubbles.map((b, idx) => {
            const gName = b.group ?? "Default";
            if (ctx.hiddenSeries.has(gName)) return null;
            const gIdx = Math.max(0, groups.indexOf(gName));
            const color = themeTokens.palette[gIdx % themeTokens.palette.length] ?? "#2563eb";
            const fg = accessibleForeground(color);
            return (
              <g
                key={b.id}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: gIdx,
                    activeXLabel: b.label,
                    pointerX: viewport.plotBox.x + b.x,
                    pointerY: viewport.plotBox.y + b.y,
                    items: [{ seriesId: gName, label: `${b.label} (${gName})`, color, value: b.value, formattedValue: formatValue(b.value, "compact") }]
                  })
                }
              >
                <circle cx={b.x} cy={b.y} r={b.r} fill={color} fillOpacity={0.86} stroke={themeTokens.background} strokeWidth={1.5} />
                {b.r >= 18 && (
                  <text x={b.x} y={b.y + 3.5} textAnchor="middle" fontSize={10.5} fontWeight={600} fill={fg}>
                    {b.label.slice(0, Math.max(3, Math.floor(b.r / 4)))}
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
 * Highcharts Network Graph parity: force-directed node-link relational topology.
 */
export function NetworkGraph(props: {
  readonly id?: string;
  readonly title?: string;
  readonly nodes?: readonly GraphNodeInput[];
  readonly links?: readonly GraphLinkInput[];
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 360 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const nodes = props.nodes ?? props._specOverride?.graph?.nodes ?? [];
  const links = props.links ?? props._specOverride?.graph?.links ?? [];

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "network",
        ...(props.title ? { title: props.title } : {}),
        data: [],
        graph: { nodes, links },
        series: [{ id: "network", mark: "network", key: "value" }]
      },
    [props._specOverride, props.id, props.title, nodes, links]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 12, right: 12, bottom: 12, left: 12 } }),
    [width, height]
  );

  const layout = useMemo(
    () => computeForceGraphLayout(nodes, links, viewport.plotBox.width, viewport.plotBox.height),
    [nodes, links, viewport.plotBox.width, viewport.plotBox.height]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="network"
      {...(spec.title ? { title: spec.title } : {})}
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
          {layout.links.map((l, idx) => (
            <line
              key={`nl-${idx}`}
              x1={l.x1}
              y1={l.y1}
              x2={l.x2}
              y2={l.y2}
              stroke={themeTokens.axisColor}
              strokeWidth={Math.max(1, Math.min(4, l.weight ?? 1.4))}
              strokeOpacity={0.65}
            />
          ))}
          {layout.nodes.map((n, idx) => {
            const color = n.color ?? themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
            return (
              <g
                key={`nn-${n.id}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: n.label ?? n.id,
                    pointerX: viewport.plotBox.x + n.x,
                    pointerY: viewport.plotBox.y + n.y,
                    items: [
                      {
                        seriesId: n.id,
                        label: n.group ? `${n.label ?? n.id} (${n.group})` : n.label ?? n.id,
                        color,
                        value: n.degree,
                        formattedValue: `${n.degree} link(s)`
                      }
                    ]
                  })
                }
              >
                <circle cx={n.x} cy={n.y} r={n.radius} fill={color} stroke={themeTokens.background} strokeWidth={2} />
                <text
                  x={n.x}
                  y={n.y + n.radius + 12}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={500}
                  fill={themeTokens.foreground}
                >
                  {n.label ?? n.id}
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
 * Highcharts Organization Chart parity: hierarchical reporting cards with orthogonal connectors.
 */
export function OrganizationChart(props: {
  readonly id?: string;
  readonly title?: string;
  readonly root?: OrgNodeInput;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const orgRoot = props.root ?? props._specOverride?.orgRoot;

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "organization",
        ...(props.title ? { title: props.title } : {}),
        data: [],
        ...(orgRoot ? { orgRoot } : {}),
        series: [{ id: "org", mark: "organization", key: "depth" }]
      },
    [props._specOverride, props.id, props.title, orgRoot]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 10, right: 10, bottom: 10, left: 10 } }),
    [width, height]
  );

  const boxes = useMemo(
    () => (orgRoot ? computeOrgChartLayout(orgRoot, viewport.plotBox.width, viewport.plotBox.height) : []),
    [orgRoot, viewport.plotBox.width, viewport.plotBox.height]
  );
  const byId = new Map(boxes.map((b) => [b.id, b]));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="organization"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={boxes.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {boxes.map((b) => {
            if (!b.parentId) return null;
            const p = byId.get(b.parentId);
            if (!p) return null;
            const x1 = p.x + p.width / 2;
            const y1 = p.y + p.height;
            const x2 = b.x + b.width / 2;
            const y2 = b.y;
            const midY = (y1 + y2) / 2;
            return (
              <path
                key={`org-edge-${p.id}-${b.id}`}
                d={`M${x1},${y1}V${midY}H${x2}V${y2}`}
                fill="none"
                stroke={themeTokens.axisColor}
                strokeWidth={1.6}
              />
            );
          })}
          {boxes.map((b, idx) => {
            const color = b.color ?? themeTokens.palette[b.depth % themeTokens.palette.length] ?? "#2563eb";
            const fg = accessibleForeground(color);
            return (
              <g
                key={`org-node-${b.id}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: b.name,
                    pointerX: viewport.plotBox.x + b.x + b.width / 2,
                    pointerY: viewport.plotBox.y + b.y,
                    items: [
                      {
                        seriesId: b.id,
                        label: b.name,
                        color,
                        value: b.title ?? `Level ${b.depth + 1}`,
                        formattedValue: b.title ?? `Level ${b.depth + 1}`
                      }
                    ]
                  })
                }
              >
                <rect x={b.x} y={b.y} width={b.width} height={b.height} rx={6} fill={color} />
                <text x={b.x + b.width / 2} y={b.y + (b.title ? 17 : b.height / 2 + 4)} textAnchor="middle" fontSize={11} fontWeight={700} fill={fg}>
                  {b.name.slice(0, 16)}
                </text>
                {b.title && (
                  <text x={b.x + b.width / 2} y={b.y + 32} textAnchor="middle" fontSize={9.5} fill={fg} fillOpacity={0.9}>
                    {b.title.slice(0, 18)}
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
 * Highcharts Arc Diagram parity: 1D linear node baseline with semicircular weighted flow arcs.
 */
export function ArcDiagramChart(props: {
  readonly id?: string;
  readonly title?: string;
  readonly nodes?: readonly GraphNodeInput[];
  readonly links?: readonly GraphLinkInput[];
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 660, height: props.height ?? 300 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const nodes = props.nodes ?? props._specOverride?.graph?.nodes ?? [];
  const links = props.links ?? props._specOverride?.graph?.links ?? [];

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "arcDiagram",
        ...(props.title ? { title: props.title } : {}),
        data: [],
        graph: { nodes, links },
        series: [{ id: "arc", mark: "arcDiagram", key: "value" }]
      },
    [props._specOverride, props.id, props.title, nodes, links]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 20, right: 28, bottom: 44, left: 28 } }),
    [width, height]
  );

  const baselineY = viewport.plotBox.height;
  const xMap = new Map<string, number>();
  nodes.forEach((n, idx) => {
    const x =
      nodes.length <= 1
        ? viewport.plotBox.width / 2
        : (idx / Math.max(1, nodes.length - 1)) * viewport.plotBox.width;
    xMap.set(n.id, x);
  });

  const maxW = Math.max(...links.map((l) => l.weight ?? 1), 1);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="arcDiagram"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={nodes.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {links.map((l, idx) => {
            const x1 = xMap.get(l.source);
            const x2 = xMap.get(l.target);
            if (x1 === undefined || x2 === undefined || x1 === x2) return null;
            const left = Math.min(x1, x2);
            const right = Math.max(x1, x2);
            const r = (right - left) / 2;
            const cappedR = Math.min(r, baselineY - 4);
            const color = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
            const sw = 1.5 + ((l.weight ?? 1) / maxW) * 5;
            return (
              <path
                key={`arc-${idx}`}
                d={`M${left},${baselineY} A${r},${cappedR} 0 0,1 ${right},${baselineY}`}
                fill="none"
                stroke={color}
                strokeWidth={sw}
                strokeOpacity={0.58}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: `${l.source} → ${l.target}`,
                    pointerX: viewport.plotBox.x + (left + right) / 2,
                    pointerY: viewport.plotBox.y + Math.max(8, baselineY - cappedR),
                    items: [{ seriesId: "flow", label: `${l.source} → ${l.target}`, color, value: l.weight ?? 1, formattedValue: formatValue(l.weight ?? 1, "compact") }]
                  })
                }
              />
            );
          })}
          {nodes.map((n, idx) => {
            const x = xMap.get(n.id) ?? 0;
            const color = n.color ?? themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
            return (
              <g key={`an-${n.id}`} data-glimmer-role="datum">
                <circle cx={x} cy={baselineY} r={6} fill={color} stroke={themeTokens.background} strokeWidth={1.5} />
                <text x={x} y={baselineY + 18} textAnchor="middle" fontSize={10.5} fill={themeTokens.foreground}>
                  {n.label ?? n.id}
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
 * Highcharts Dependency Wheel parity (delegates to ChordChart).
 */
export const DependencyWheelChart = ChordChart;

/**
 * Highcharts Drilldown parity: interactive click-to-drill-in chart with breadcrumb reset.
 */
export function DrilldownChart(props: {
  readonly spec: ChartSpec<Record<string, unknown>>;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
}): React.ReactElement {
  const [activeDrillKey, setActiveDrillKey] = useState<string | null>(null);
  const drillMap = props.spec.drilldown ?? {};
  const drillKeys = Object.keys(drillMap);
  const activeEntry = activeDrillKey ? drillMap[activeDrillKey] : undefined;

  const currentSpec: ChartSpec<Record<string, unknown>> = activeEntry
    ? {
        ...props.spec,
        title: activeEntry.title ?? `${props.spec.title ?? "Chart"} — ${activeDrillKey}`,
        data: activeEntry.data
      }
    : props.spec;

  return (
    <div data-glimmer-role="drilldown-container" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 12 }}>
        <button
          type="button"
          onClick={() => setActiveDrillKey(null)}
          style={{
            padding: "3px 10px",
            borderRadius: 6,
            border: "1px solid rgba(120,120,120,0.3)",
            background: activeDrillKey === null ? "#2563eb" : "transparent",
            color: activeDrillKey === null ? "#ffffff" : "inherit",
            cursor: "pointer"
          }}
        >
          Overview
        </button>
        {drillKeys.map((dk) => (
          <button
            key={dk}
            type="button"
            onClick={() => setActiveDrillKey(dk)}
            style={{
              padding: "3px 10px",
              borderRadius: 6,
              border: "1px solid rgba(120,120,120,0.3)",
              background: activeDrillKey === dk ? "#2563eb" : "transparent",
              color: activeDrillKey === dk ? "#ffffff" : "inherit",
              cursor: "pointer"
            }}
          >
            {dk}
          </button>
        ))}
      </div>
      <Chart
        spec={currentSpec}
        {...(props.width !== undefined ? { width: props.width } : {})}
        {...(props.height !== undefined ? { height: props.height } : {})}
        {...(props.theme ? { theme: props.theme } : {})}
      />
    </div>
  );
}

function apportionUnits(
  items: readonly { readonly label: string; readonly value: number; readonly color: string }[],
  totalUnits: number
): number[] {
  if (items.length === 0 || totalUnits <= 0) return items.map(() => 0);
  const sum = items.reduce((acc, it) => acc + Math.max(0, it.value), 0);
  if (sum <= 0) return items.map(() => 0);
  const exact = items.map((it) => (Math.max(0, it.value) / sum) * totalUnits);
  const floors = exact.map((e) => Math.floor(e));
  let remainder = totalUnits - floors.reduce((a, b) => a + b, 0);
  const order = exact
    .map((e, i) => ({ i, frac: e - floors[i]! }))
    .sort((a, b) => b.frac - a.frac);
  for (let k = 0; k < order.length && remainder > 0; k++) {
    floors[order[k]!.i]! += 1;
    remainder -= 1;
  }
  return floors;
}

export interface WaffleChartProps<TDatum = Record<string, unknown>>
  extends ProportionalExtraProps<TDatum> {
  readonly rows?: number;
  readonly cols?: number;
  readonly gap?: number;
  readonly format?: ValueFormatPreset;
}

/**
 * ApexCharts-style proportional WaffleChart: 10x10 (configurable) discrete unit matrix.
 */
export function WaffleChart<TDatum = Record<string, unknown>>(
  props: WaffleChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 560, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const rawRows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const firstRow = rawRows[0];
  const catField =
    props.categoryField ??
    props._specOverride?.series[0]?.categoryKey ??
    props._specOverride?.x?.field ??
    (firstRow ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "name" : "name");
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : firstRow
        ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "number") ?? "value"
        : "value");
  const fmt = props.format ?? props._specOverride?.series[0]?.format ?? "compact";
  const gridRows = Math.max(2, Math.min(25, props.rows ?? 10));
  const gridCols = Math.max(2, Math.min(25, props.cols ?? 10));
  const gap = Math.max(1, props.gap ?? 3);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "waffle",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rawRows,
        x: { field: catField },
        series: [{ id: valField, mark: "waffle", key: valField, categoryKey: catField, label: humanizeKey(valField), format: fmt }]
      },
    [props._specOverride, props.id, props.title, props.description, rawRows, catField, valField, fmt]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 14, right: 20, bottom: 14, left: 20 } }),
    [width, height]
  );

  const entries = useMemo(
    () =>
      rawRows.map((r, idx) => ({
        label: String(r[catField] ?? `Category ${idx + 1}`),
        value: Math.max(0, getNum(r, valField)),
        color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
      })),
    [rawRows, catField, valField, themeTokens.palette]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="waffle"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={entries.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      footerSlot={(ctx) => (
        <RenderLegendBar
          items={entries.map((e) => ({ id: e.label, label: e.label, color: e.color }))}
          hiddenSeries={ctx.hiddenSeries}
          onToggle={ctx.toggleSeries}
          onHover={ctx.setHighlightedSeriesId}
          theme={themeTokens}
        />
      )}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const visible = entries.filter((e) => !ctx.hiddenSeries.has(e.label));
        const totalCells = gridRows * gridCols;
        const counts = apportionUnits(visible, totalCells);
        const totalVal = Math.max(1e-9, visible.reduce((a, b) => a + b.value, 0));

        const cells: {
          catIdx: number;
          label: string;
          value: number;
          pct: string;
          color: string;
        }[] = [];
        visible.forEach((item, cIdx) => {
          const n = counts[cIdx] ?? 0;
          const pct = ((item.value / totalVal) * 100).toFixed(1);
          for (let k = 0; k < n; k++) {
            cells.push({ catIdx: cIdx, label: item.label, value: item.value, pct, color: item.color });
          }
        });

        const cellSize = Math.max(
          6,
          Math.min(
            (viewport.plotBox.width - gap * (gridCols - 1)) / gridCols,
            (viewport.plotBox.height - gap * (gridRows - 1)) / gridRows
          )
        );
        const totalGridW = gridCols * cellSize + (gridCols - 1) * gap;
        const totalGridH = gridRows * cellSize + (gridRows - 1) * gap;
        const startX = (viewport.plotBox.width - totalGridW) / 2;
        const startY = (viewport.plotBox.height - totalGridH) / 2;

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
            transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          >
            <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="waffle">
              {Array.from({ length: totalCells }).map((_, idx) => {
                const r = Math.floor(idx / gridCols);
                const c = idx % gridCols;
                const x = startX + c * (cellSize + gap);
                const y = startY + r * (cellSize + gap);
                const cell = cells[idx];
                const fill = cell ? cell.color : themeTokens.gridColor;
                const dimmed =
                  ctx.highlightedSeriesId !== null && cell && ctx.highlightedSeriesId !== cell.label;

                return (
                  <rect
                    key={`wf-${idx}`}
                    {...(cell
                      ? {
                          "data-glimmer-role": "datum",
                          "data-glimmer-series": valField,
                          "data-glimmer-index": idx,
                          "data-glimmer-x": cell.label,
                          "data-glimmer-y": cell.value
                        }
                      : {})}
                    x={Number(x.toFixed(2))}
                    y={Number(y.toFixed(2))}
                    width={Number(cellSize.toFixed(2))}
                    height={Number(cellSize.toFixed(2))}
                    rx={Math.max(2, Math.min(5, cellSize * 0.18))}
                    fill={fill}
                    fillOpacity={cell ? (dimmed ? 0.3 : 0.92) : 0.35}
                    style={{ cursor: cell ? "pointer" : "default" }}
                    onPointerMove={() => {
                      if (!cell) return;
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: cell.catIdx,
                        focusedSeriesIndex: 0,
                        activeXLabel: cell.label,
                        pointerX: viewport.plotBox.x + x + cellSize / 2,
                        pointerY: viewport.plotBox.y + y + cellSize / 2,
                        items: [
                          {
                            seriesId: valField,
                            label: cell.label,
                            color: cell.color,
                            value: cell.value,
                            formattedValue: `${formatValue(cell.value, fmt)} (${cell.pct}%)`
                          }
                        ]
                      });
                    }}
                    onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                  />
                );
              })}
            </g>
          </g>
        );
      }}
    </ChartRoot>
  );
}

export interface UnitChartProps<TDatum = Record<string, unknown>>
  extends ProportionalExtraProps<TDatum> {
  readonly variant?: "pictogram" | "parliament";
  readonly unitValue?: number;
  readonly maxUnits?: number;
  readonly columns?: number;
  readonly format?: ValueFormatPreset;
}

/**
 * Discrete UnitChart supporting both Isotype `pictogram` grids and semicircular `parliament` hemicycles.
 */
export function UnitChart<TDatum = Record<string, unknown>>(
  props: UnitChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 620, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const variant = props.variant ?? props._specOverride?.unitVariant ?? "pictogram";
  const rawRows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const firstRow = rawRows[0];
  const catField =
    props.categoryField ??
    props._specOverride?.series[0]?.categoryKey ??
    props._specOverride?.x?.field ??
    (firstRow ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "name" : "name");
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : firstRow
        ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "number") ?? "value"
        : "value");
  const fmt = props.format ?? props._specOverride?.series[0]?.format ?? "compact";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "unit",
        unitVariant: variant,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rawRows,
        x: { field: catField },
        series: [{ id: valField, mark: "unit", key: valField, categoryKey: catField, label: humanizeKey(valField), format: fmt }]
      },
    [props._specOverride, props.id, variant, props.title, props.description, rawRows, catField, valField, fmt]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 14, right: 20, bottom: 14, left: 20 } }),
    [width, height]
  );

  const entries = useMemo(
    () =>
      rawRows.map((r, idx) => ({
        label: String(r[catField] ?? `Group ${idx + 1}`),
        value: Math.max(0, getNum(r, valField)),
        color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
      })),
    [rawRows, catField, valField, themeTokens.palette]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="unit"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={entries.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      footerSlot={(ctx) => (
        <RenderLegendBar
          items={entries.map((e) => ({ id: e.label, label: e.label, color: e.color }))}
          hiddenSeries={ctx.hiddenSeries}
          onToggle={ctx.toggleSeries}
          onHover={ctx.setHighlightedSeriesId}
          theme={themeTokens}
        />
      )}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const visible = entries.filter((e) => !ctx.hiddenSeries.has(e.label));
        const rawTotal = visible.reduce((a, b) => a + b.value, 0);
        const defaultCap = variant === "parliament" ? 120 : 50;
        const unitCount = props.unitValue && props.unitValue > 0
          ? Math.max(1, Math.min(400, Math.round(rawTotal / props.unitValue)))
          : rawTotal > 0 && rawTotal <= (props.maxUnits ?? 240) && visible.every((v) => Number.isInteger(v.value))
            ? Math.round(rawTotal)
            : Math.min(props.maxUnits ?? defaultCap, Math.max(visible.length, props.maxUnits ?? defaultCap));

        const counts = apportionUnits(visible, unitCount);
        const units: {
          catIdx: number;
          label: string;
          value: number;
          pct: string;
          color: string;
        }[] = [];
        visible.forEach((item, cIdx) => {
          const n = counts[cIdx] ?? 0;
          const pct = rawTotal > 0 ? ((item.value / rawTotal) * 100).toFixed(1) : "0.0";
          for (let k = 0; k < n; k++) {
            units.push({ catIdx: cIdx, label: item.label, value: item.value, pct, color: item.color });
          }
        });

        if (variant === "parliament") {
          const cx = viewport.plotBox.width / 2;
          const cy = viewport.plotBox.height * 0.86;
          const outerR = Math.max(48, Math.min(viewport.plotBox.width * 0.45, viewport.plotBox.height * 0.78));
          const innerR = outerR * 0.36;
          const numArcs = Math.max(3, Math.min(8, Math.ceil(Math.sqrt(Math.max(1, units.length) / 5))));
          const arcRadii = Array.from({ length: numArcs }, (_, rIdx) =>
            innerR + ((outerR - innerR) * rIdx) / Math.max(1, numArcs - 1)
          );
          const totalArcLen = arcRadii.reduce((a, b) => a + b, 0);

          // Allocate seats per concentric row proportional to radius, then sort seats by angle
          const seats: { x: number; y: number; angle: number; r: number }[] = [];
          let assigned = 0;
          arcRadii.forEach((rad, rIdx) => {
            const count =
              rIdx === arcRadii.length - 1
                ? Math.max(0, units.length - assigned)
                : Math.round((rad / totalArcLen) * units.length);
            assigned += count;
            for (let s = 0; s < count; s++) {
              const frac = count === 1 ? 0.5 : s / (count - 1);
              const angle = Math.PI * (1 - frac); // left (PI) to right (0)
              seats.push({
                x: cx + Math.cos(angle) * rad,
                y: cy - Math.sin(angle) * rad,
                angle,
                r: rad
              });
            }
          });
          // Sort seats left-to-right by angle descending (PI -> 0) so each party forms a wedge
          seats.sort((a, b) => b.angle - a.angle);
          const seatRadius = Math.max(
            2.4,
            Math.min(7.5, ((outerR - innerR) / Math.max(1, numArcs)) * 0.36)
          );

          return (
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
            >
              <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="unit">
                {seats.map((seat, idx) => {
                  const u = units[idx];
                  if (!u) return null;
                  const dimmed = ctx.highlightedSeriesId !== null && ctx.highlightedSeriesId !== u.label;
                  return (
                    <circle
                      key={`seat-${idx}`}
                      data-glimmer-role="datum"
                      data-glimmer-series={valField}
                      data-glimmer-index={idx}
                      data-glimmer-x={u.label}
                      data-glimmer-y={u.value}
                      cx={Number(seat.x.toFixed(2))}
                      cy={Number(seat.y.toFixed(2))}
                      r={seatRadius}
                      fill={u.color}
                      fillOpacity={dimmed ? 0.25 : 0.92}
                      style={{ cursor: "pointer" }}
                      onPointerMove={() =>
                        ctx.setInteraction({
                          mode: "hovering",
                          activeIndex: u.catIdx,
                          focusedSeriesIndex: 0,
                          activeXLabel: u.label,
                          pointerX: viewport.plotBox.x + seat.x,
                          pointerY: viewport.plotBox.y + seat.y,
                          items: [
                            {
                              seriesId: valField,
                              label: u.label,
                              color: u.color,
                              value: u.value,
                              formattedValue: `${formatValue(u.value, fmt)} (${u.pct}%)`
                            }
                          ]
                        })
                      }
                      onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                    />
                  );
                })}
              </g>
              <text
                x={cx}
                y={cy - 14}
                textAnchor="middle"
                fill={themeTokens.foreground}
                fontSize={Math.max(16, Math.min(24, outerR * 0.16))}
                fontWeight={700}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {formatValue(rawTotal, fmt)}
              </text>
              <text
                x={cx}
                y={cy + 2}
                textAnchor="middle"
                fill={themeTokens.mutedForeground}
                fontSize={10.5}
              >
                Total Units
              </text>
            </g>
          );
        }

        // Pictogram unit-grid variant
        const cols = Math.max(4, Math.min(25, props.columns ?? 10));
        const numRows = Math.max(1, Math.ceil(units.length / cols));
        const gapX = 6;
        const gapY = 6;
        const cellW = Math.max(
          10,
          Math.min(
            (viewport.plotBox.width - gapX * (cols - 1)) / cols,
            (viewport.plotBox.height - gapY * (numRows - 1)) / numRows
          )
        );
        const totalW = cols * cellW + (cols - 1) * gapX;
        const totalH = numRows * cellW + (numRows - 1) * gapY;
        const startX = (viewport.plotBox.width - totalW) / 2;
        const startY = (viewport.plotBox.height - totalH) / 2;

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
            transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          >
            <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="unit">
              {units.map((u, idx) => {
                const r = Math.floor(idx / cols);
                const c = idx % cols;
                const cx = startX + c * (cellW + gapX) + cellW / 2;
                const cy = startY + r * (cellW + gapY) + cellW / 2;
                const headR = Math.max(2, cellW * 0.17);
                const bodyW = Math.max(4, cellW * 0.48);
                const bodyH = Math.max(5, cellW * 0.42);
                const dimmed = ctx.highlightedSeriesId !== null && ctx.highlightedSeriesId !== u.label;

                return (
                  <g
                    key={`pic-u-${idx}`}
                    data-glimmer-role="datum"
                    data-glimmer-series={valField}
                    data-glimmer-index={idx}
                    data-glimmer-x={u.label}
                    data-glimmer-y={u.value}
                    opacity={dimmed ? 0.25 : 0.92}
                    style={{ cursor: "pointer" }}
                    onPointerMove={() =>
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: u.catIdx,
                        focusedSeriesIndex: 0,
                        activeXLabel: u.label,
                        pointerX: viewport.plotBox.x + cx,
                        pointerY: viewport.plotBox.y + cy,
                        items: [
                          {
                            seriesId: valField,
                            label: u.label,
                            color: u.color,
                            value: u.value,
                            formattedValue: `${formatValue(u.value, fmt)} (${u.pct}%)`
                          }
                        ]
                      })
                    }
                    onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                  >
                    <circle
                      cx={Number(cx.toFixed(2))}
                      cy={Number((cy - cellW * 0.22).toFixed(2))}
                      r={Number(headR.toFixed(2))}
                      fill={u.color}
                    />
                    <rect
                      x={Number((cx - bodyW / 2).toFixed(2))}
                      y={Number((cy - cellW * 0.02).toFixed(2))}
                      width={Number(bodyW.toFixed(2))}
                      height={Number(bodyH.toFixed(2))}
                      rx={Number((bodyW * 0.35).toFixed(2))}
                      fill={u.color}
                    />
                  </g>
                );
              })}
            </g>
          </g>
        );
      }}
    </ChartRoot>
  );
}
