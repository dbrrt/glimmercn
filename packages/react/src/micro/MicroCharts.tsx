import React, { useMemo, useState } from "react";
import {
  areaPath,
  formatValue,
  isFiniteNumber,
  linePath,
  scaleLinear,
  type CurveType,
  type ValueFormatPreset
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
import { RenderTooltipOverlay } from "../interaction/Overlays.js";
import { LineChart, type CartesianChartProps } from "../cartesian/CartesianCharts.js";

export interface SparklineProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly data: readonly TDatum[];
  readonly field?: (keyof TDatum & string) | string;
  readonly color?: string;
  readonly curve?: CurveType;
  readonly showArea?: boolean;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

export function Sparkline<TDatum = Record<string, unknown>>(
  props: SparklineProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 220, height: props.height ?? 56 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const firstRow = props.data[0] as Record<string, unknown> | undefined;
  const valField =
    props.field ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : firstRow
        ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "number") ?? "value"
        : "value");

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "sparkline",
        ...(props.title ? { title: props.title } : {}),
        data: props.data,
        series: [{ id: valField, mark: "sparkline", key: valField, label: humanizeKey(valField) }]
      },
    [props._specOverride, props.id, props.title, props.data, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? "auto"), [props.theme]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 6, right: 8, bottom: 6, left: 8 } }),
    [width, height]
  );

  const values = props.data.map((r) => {
    if (typeof r === "number") return r;
    const raw = (r as Record<string, unknown>)?.[valField];
    return isFiniteNumber(raw) ? raw : null;
  });

  const validNums = values.filter((v): v is number => v !== null);
  const minY = validNums.length > 0 ? Math.min(...validNums) : 0;
  const maxY = validNums.length > 0 ? Math.max(...validNums) : 1;

  const xSc = scaleLinear({
    domain: [0, Math.max(1, values.length - 1)],
    range: [0, viewport.plotBox.width]
  });
  const ySc = scaleLinear({
    domain: minY === maxY ? [minY - 1, maxY + 1] : [minY, maxY],
    range: [viewport.plotBox.height, 0]
  });

  const color = props.color ?? props._specOverride?.series[0]?.color ?? themeTokens.palette[0] ?? "#2563eb";
  const curve = props.curve ?? "monotoneX";
  const indices = values.map((_, i) => i);

  const dLine = linePath(indices, {
    x: (i) => xSc(i),
    y: (i) => (values[i] !== null ? ySc(values[i]!) : null),
    curve
  });
  const dArea =
    props.showArea !== false
      ? areaPath(indices, {
          x: (i) => xSc(i),
          y0: viewport.plotBox.height,
          y1: (i) => (values[i] !== null ? ySc(values[i]!) : null),
          curve
        })
      : "";

  const lastValidIdx = (() => {
    for (let i = values.length - 1; i >= 0; i--) {
      if (values[i] !== null) return i;
    }
    return -1;
  })();

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="sparkline"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={values.length}
      seriesCount={1}
      onContainerMeasure={setSize}
    >
      {() => (
        <g
          data-glimmer-role="plot-area"
          data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
        >
          <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="sparkline">
            {dArea ? <path d={dArea} fill={color} fillOpacity={0.16} /> : null}
            {dLine ? <path d={dLine} fill="none" stroke={color} strokeWidth={2} /> : null}
            {lastValidIdx >= 0 ? (
              <circle
                data-glimmer-role="datum"
                data-glimmer-series={valField}
                data-glimmer-index={lastValidIdx}
                data-glimmer-x={lastValidIdx}
                data-glimmer-y={values[lastValidIdx]!}
                cx={Number(xSc(lastValidIdx).toFixed(2))}
                cy={Number(ySc(values[lastValidIdx]!).toFixed(2))}
                r={3}
                fill={color}
              />
            ) : null}
          </g>
        </g>
      )}
    </ChartRoot>
  );
}

export interface BulletChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly data: readonly TDatum[];
  readonly field?: (keyof TDatum & string) | string;
  readonly target?: number;
  readonly ranges?: readonly number[];
  readonly color?: string;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

export function BulletChart<TDatum = Record<string, unknown>>(
  props: BulletChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 100 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const firstRow = props.data[0] as Record<string, unknown> | undefined;
  const valField =
    props.field ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : firstRow
        ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "number") ?? "value"
        : "value");

  const actualValue =
    firstRow && isFiniteNumber(firstRow[valField]) ? (firstRow[valField] as number) : 0;
  const targetVal = props.target ?? props._specOverride?.target ?? 100;
  const ranges = props.ranges ?? props._specOverride?.ranges ?? [60, 85, Math.max(100, actualValue, targetVal)];
  const maxDomain = Math.max(1, ...ranges, actualValue, targetVal);

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "bullet",
        ...(props.title ? { title: props.title } : {}),
        target: targetVal,
        ranges,
        data: props.data,
        series: [{ id: valField, mark: "bullet", key: valField, label: humanizeKey(valField) }]
      },
    [props._specOverride, props.id, props.title, targetVal, ranges, props.data, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? "auto"), [props.theme]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 14, right: 20, bottom: 22, left: 20 } }),
    [width, height]
  );

  const xSc = scaleLinear({ domain: [0, maxDomain], range: [0, viewport.plotBox.width] });
  const sortedRanges = [...ranges].sort((a, b) => b - a);
  const color = props.color ?? themeTokens.palette[0] ?? "#2563eb";

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="bullet"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={1}
      seriesCount={1}
      onContainerMeasure={setSize}
    >
      {() => {
        const trackH = Math.max(18, Math.min(34, viewport.plotBox.height * 0.72));
        const trackY = (viewport.plotBox.height - trackH) / 2;
        const barH = trackH * 0.44;
        const barY = (viewport.plotBox.height - barH) / 2;

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
            transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          >
            {sortedRanges.map((rVal, idx) => (
              <rect
                key={`band-${idx}`}
                x={0}
                y={Number(trackY.toFixed(1))}
                width={Number(xSc(rVal).toFixed(1))}
                height={Number(trackH.toFixed(1))}
                rx={4}
                fill={themeTokens.foreground}
                fillOpacity={0.06 + idx * 0.05}
              />
            ))}

            <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="bullet">
              <rect
                data-glimmer-role="datum"
                data-glimmer-series={valField}
                data-glimmer-index={0}
                data-glimmer-x="actual"
                data-glimmer-y={actualValue}
                x={0}
                y={Number(barY.toFixed(1))}
                width={Number(Math.max(2, xSc(actualValue)).toFixed(1))}
                height={Number(barH.toFixed(1))}
                rx={3}
                fill={color}
              />
            </g>

            <line
              data-glimmer-role="bullet-target"
              x1={Number(xSc(targetVal).toFixed(1))}
              x2={Number(xSc(targetVal).toFixed(1))}
              y1={Number((trackY - 3).toFixed(1))}
              y2={Number((trackY + trackH + 3).toFixed(1))}
              stroke="#e11d48"
              strokeWidth={2.5}
            />

            <text
              x={viewport.plotBox.width}
              y={trackY + trackH + 14}
              textAnchor="end"
              fill={themeTokens.mutedForeground}
              fontSize={11}
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {`Actual: ${formatValue(actualValue, "number")} · Target: ${formatValue(targetVal, "number")}`}
            </text>
          </g>
        );
      }}
    </ChartRoot>
  );
}

export interface FacetGridProps<TDatum = Record<string, unknown>> {
  readonly data: readonly TDatum[];
  readonly facetField: (keyof TDatum & string) | string;
  readonly columns?: number;
  readonly panelHeight?: number;
  readonly renderPanel?: (facetValue: string, rows: readonly TDatum[]) => React.ReactNode;
  readonly children?: CartesianChartProps<TDatum>["children"];
}

export function FacetGrid<TDatum = Record<string, unknown>>(
  props: FacetGridProps<TDatum>
): React.ReactElement {
  const groups = useMemo(() => {
    const map = new Map<string, TDatum[]>();
    for (const row of props.data) {
      const key = String((row as Record<string, unknown>)?.[props.facetField] ?? "All");
      const arr = map.get(key) ?? [];
      arr.push(row);
      map.set(key, arr);
    }
    return [...map.entries()];
  }, [props.data, props.facetField]);

  const cols = Math.max(1, props.columns ?? Math.min(3, Math.max(1, groups.length)));

  return (
    <div
      data-glimmer-role="facet-grid"
      style={{
        display: "grid",
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gap: 12,
        width: "100%"
      }}
    >
      {groups.map(([facetVal, rows]) => (
        <div key={facetVal}>
          {props.renderPanel ? (
            props.renderPanel(facetVal, rows)
          ) : (
            <LineChart data={rows} title={facetVal} height={props.panelHeight ?? 220}>
              {props.children}
            </LineChart>
          )}
        </div>
      ))}
    </div>
  );
}

export interface LinearGaugeSegment {
  readonly stop: number;
  readonly color?: string;
  readonly label?: string;
}

export interface LinearGaugeChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data?: readonly TDatum[];
  readonly value?: number;
  readonly valueField?: (keyof TDatum & string) | string;
  readonly min?: number;
  readonly max?: number;
  readonly target?: number;
  readonly ranges?: readonly number[];
  readonly segments?: readonly LinearGaugeSegment[];
  readonly layout?: "horizontal" | "vertical";
  readonly format?: ValueFormatPreset;
  readonly label?: string;
  readonly color?: string;
  readonly showLabels?: boolean;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

export function LinearGaugeChart<TDatum = Record<string, unknown>>(
  props: LinearGaugeChartProps<TDatum>
): React.ReactElement {
  const layout: "horizontal" | "vertical" =
    props.layout ?? props._specOverride?.layout ?? "horizontal";
  const [size, setSize] = useState({
    width: props.width ?? (layout === "vertical" ? 200 : 560),
    height: props.height ?? (layout === "vertical" ? 300 : 120)
  });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const candidateRows = props._specOverride?.data ?? props.data;
  const sampleRow = candidateRows?.[0] as Record<string, unknown> | undefined;
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : sampleRow
        ? Object.keys(sampleRow).find((k) => typeof sampleRow[k] === "number") ?? "value"
        : "value");

  const rows: readonly TDatum[] = useMemo(() => {
    if (props._specOverride?.data && props._specOverride.data.length > 0) {
      return props._specOverride.data;
    }
    if (props.data && props.data.length > 0) return props.data;
    if (props.value !== undefined) {
      return [
        {
          label: props.label ?? props.title ?? "Linear Gauge",
          [valField]: props.value
        } as unknown as TDatum
      ];
    }
    return [];
  }, [props._specOverride?.data, props.data, props.value, props.label, props.title, valField]);

  const firstRec = rows[0] as Record<string, unknown> | undefined;
  const rawVal = props.value ?? (firstRec ? firstRec[valField] : undefined);
  const actualVal = isFiniteNumber(rawVal) ? rawVal : 0;

  const minVal = props.min ?? props._specOverride?.min ?? 0;
  const derivedStops = useMemo(() => {
    if (props.segments && props.segments.length > 0) {
      return props.segments.map((s) => s.stop);
    }
    return props.ranges ?? props._specOverride?.ranges;
  }, [props.segments, props.ranges, props._specOverride?.ranges]);

  const maxVal = Math.max(
    minVal + 1e-6,
    props.max ??
      props._specOverride?.max ??
      (derivedStops && derivedStops.length > 0 ? Math.max(...derivedStops) : 100)
  );
  const targetVal = props.target ?? props._specOverride?.target;
  const clampedVal = Math.max(minVal, Math.min(maxVal, actualVal));
  const fmt = props.format ?? props._specOverride?.series[0]?.format ?? "number";
  const showLabels = props.showLabels ?? props._specOverride?.showLabels ?? true;

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "linearGauge",
        layout,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        min: minVal,
        max: maxVal,
        ...(targetVal !== undefined ? { target: targetVal } : {}),
        ...(derivedStops ? { ranges: derivedStops } : {}),
        data: rows,
        series: [
          {
            id: valField,
            mark: "linearGauge",
            key: valField,
            label: props.label ?? humanizeKey(valField),
            format: fmt,
            ...(props.color ? { color: props.color } : {})
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      layout,
      props.title,
      props.description,
      minVal,
      maxVal,
      targetVal,
      derivedStops,
      rows,
      valField,
      props.label,
      fmt,
      props.color
    ]
  );

  const digest = useMemo(
    () => computeChartDigest(spec, typeof props.digest === "object" ? props.digest : undefined),
    [spec, props.digest]
  );
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );
  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        userMargin:
          layout === "vertical"
            ? { top: 20, right: 28, bottom: 20, left: 28 }
            : { top: 18, right: 24, bottom: 26, left: 24 }
      }),
    [width, height, layout]
  );

  const activeColor =
    props.color ?? spec.series[0]?.color ?? themeTokens.palette[0] ?? "#2563eb";
  const subtitle =
    props.label ??
    (firstRec && typeof firstRec.label === "string"
      ? firstRec.label
      : spec.series[0]?.label ?? humanizeKey(valField));

  const resolvedBands = useMemo(() => {
    const defaultBandColors = ["#10b981", "#f59e0b", "#ef4444", "#6366f1"];
    if (props.segments && props.segments.length > 0) {
      const sorted = [...props.segments]
        .filter((s) => s.stop > minVal)
        .sort((a, b) => a.stop - b.stop);
      let cursor = minVal;
      return sorted.map((seg, i) => {
        const b = {
          from: cursor,
          to: Math.min(maxVal, seg.stop),
          color: seg.color ?? defaultBandColors[i % defaultBandColors.length]!,
          ...(seg.label ? { label: seg.label } : {})
        };
        cursor = b.to;
        return b;
      });
    }
    if (derivedStops && derivedStops.length > 0) {
      const sorted = [...derivedStops]
        .filter((s) => s > minVal && s <= maxVal)
        .sort((a, b) => a - b);
      if (sorted[sorted.length - 1]! < maxVal) sorted.push(maxVal);
      let cursor = minVal;
      return sorted.map((stop, i) => {
        const b = {
          from: cursor,
          to: stop,
          color: defaultBandColors[i % defaultBandColors.length]!
        };
        cursor = stop;
        return b;
      });
    }
    return [];
  }, [props.segments, derivedStops, minVal, maxVal]);

  const ticks = useMemo(() => {
    const count = 5;
    return Array.from({ length: count }, (_, i) => minVal + ((maxVal - minVal) * i) / (count - 1));
  }, [minVal, maxVal]);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="linearGauge"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={Math.max(1, rows.length)}
      seriesCount={1}
      onContainerMeasure={setSize}
      resolveKeyboardItems={() => ({
        xLabel: subtitle || (spec.title ?? "Linear Gauge"),
        px: viewport.width / 2,
        py: viewport.height / 2,
        items: [
          {
            seriesId: valField,
            label: subtitle || "Current",
            color: activeColor,
            value: actualVal,
            formattedValue: formatValue(actualVal, fmt)
          },
          ...(targetVal !== undefined
            ? [
                {
                  seriesId: "target",
                  label: "Target",
                  color: "#e11d48",
                  value: targetVal,
                  formattedValue: formatValue(targetVal, fmt)
                }
              ]
            : [])
        ]
      })}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const plotW = viewport.plotBox.width;
        const plotH = viewport.plotBox.height;

        const fireHover = (px: number, py: number) =>
          ctx.setInteraction({
            mode: "hovering",
            activeIndex: 0,
            focusedSeriesIndex: 0,
            activeXLabel: subtitle || (spec.title ?? "Linear Gauge"),
            pointerX: viewport.plotBox.x + px,
            pointerY: viewport.plotBox.y + py,
            items: [
              {
                seriesId: valField,
                label: subtitle || "Current",
                color: activeColor,
                value: actualVal,
                formattedValue: formatValue(actualVal, fmt)
              },
              ...(targetVal !== undefined
                ? [
                    {
                      seriesId: "target",
                      label: "Target",
                      color: "#e11d48",
                      value: targetVal,
                      formattedValue: formatValue(targetVal, fmt)
                    }
                  ]
                : [])
            ]
          });

        if (layout === "vertical") {
          const ySc = scaleLinear({ domain: [minVal, maxVal], range: [plotH, 0] });
          const trackW = Math.max(20, Math.min(36, plotW * 0.28));
          const trackX = plotW * 0.36 - trackW / 2;
          const barW = trackW * 0.56;
          const barX = trackX + (trackW - barW) / 2;
          const valY = ySc(clampedVal);
          const minY = ySc(minVal);

          return (
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${plotW},${plotH}`}
              transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
            >
              {/* Background track */}
              <rect
                x={Number(trackX.toFixed(1))}
                y={0}
                width={Number(trackW.toFixed(1))}
                height={Number(plotH.toFixed(1))}
                rx={5}
                fill={themeTokens.gridColor}
              />

              {/* Threshold segment bands */}
              {resolvedBands.map((band, idx) => {
                const yTop = ySc(band.to);
                const yBot = ySc(band.from);
                return (
                  <rect
                    key={`vband-${idx}`}
                    data-glimmer-role="linear-gauge-segment"
                    x={Number(trackX.toFixed(1))}
                    y={Number(yTop.toFixed(1))}
                    width={Number(trackW.toFixed(1))}
                    height={Number(Math.max(0, yBot - yTop).toFixed(1))}
                    fill={band.color}
                    fillOpacity={0.22}
                  />
                );
              })}

              {/* Active value fill bar */}
              <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="linearGauge">
                <rect
                  data-glimmer-role="datum"
                  data-glimmer-series={valField}
                  data-glimmer-index={0}
                  data-glimmer-x={subtitle || "Gauge"}
                  data-glimmer-y={actualVal}
                  x={Number(barX.toFixed(1))}
                  y={Number(valY.toFixed(1))}
                  width={Number(barW.toFixed(1))}
                  height={Number(Math.max(2, minY - valY).toFixed(1))}
                  rx={3}
                  fill={activeColor}
                  style={{ cursor: "pointer" }}
                  onPointerMove={() => fireHover(barX + barW / 2, valY)}
                  onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                />
              </g>

              {/* Target line */}
              {targetVal !== undefined ? (
                <line
                  data-glimmer-role="linear-gauge-target"
                  x1={Number((trackX - 5).toFixed(1))}
                  x2={Number((trackX + trackW + 5).toFixed(1))}
                  y1={Number(ySc(Math.max(minVal, Math.min(maxVal, targetVal))).toFixed(1))}
                  y2={Number(ySc(Math.max(minVal, Math.min(maxVal, targetVal))).toFixed(1))}
                  stroke="#e11d48"
                  strokeWidth={2.5}
                />
              ) : null}

              {/* Scale ticks & readout */}
              {showLabels
                ? ticks.map((t, idx) => {
                    const ty = ySc(t);
                    return (
                      <g key={`vtick-${idx}`}>
                        <line
                          x1={Number((trackX + trackW + 2).toFixed(1))}
                          x2={Number((trackX + trackW + 7).toFixed(1))}
                          y1={Number(ty.toFixed(1))}
                          y2={Number(ty.toFixed(1))}
                          stroke={themeTokens.axisColor}
                          strokeWidth={1}
                        />
                        <text
                          x={Number((trackX + trackW + 11).toFixed(1))}
                          y={Number((ty + 3.5).toFixed(1))}
                          textAnchor="start"
                          fill={themeTokens.mutedForeground}
                          fontSize={10}
                          style={{ fontVariantNumeric: "tabular-nums" }}
                        >
                          {formatValue(t, fmt)}
                        </text>
                      </g>
                    );
                  })
                : null}

              {showLabels ? (
                <text
                  x={Number((trackX + trackW / 2).toFixed(1))}
                  y={-6}
                  textAnchor="middle"
                  fill={themeTokens.foreground}
                  fontSize={12}
                  fontWeight={700}
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {formatValue(actualVal, fmt)}
                </text>
              ) : null}
            </g>
          );
        }

        // Horizontal linear gauge
        const xSc = scaleLinear({ domain: [minVal, maxVal], range: [0, plotW] });
        const trackH = Math.max(18, Math.min(32, plotH * 0.44));
        const trackY = plotH * 0.44 - trackH / 2;
        const barH = trackH * 0.56;
        const barY = trackY + (trackH - barH) / 2;
        const valX = xSc(clampedVal);

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${plotW},${plotH}`}
            transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          >
            {/* Header label + current KPI value */}
            {showLabels ? (
              <>
                <text
                  x={0}
                  y={Number(Math.max(10, trackY - 7).toFixed(1))}
                  textAnchor="start"
                  fill={themeTokens.mutedForeground}
                  fontSize={11}
                  fontWeight={500}
                >
                  {subtitle}
                </text>
                <text
                  x={Number(plotW.toFixed(1))}
                  y={Number(Math.max(10, trackY - 7).toFixed(1))}
                  textAnchor="end"
                  fill={themeTokens.foreground}
                  fontSize={12.5}
                  fontWeight={700}
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {targetVal !== undefined
                    ? `${formatValue(actualVal, fmt)} / ${formatValue(targetVal, fmt)}`
                    : formatValue(actualVal, fmt)}
                </text>
              </>
            ) : null}

            {/* Background track */}
            <rect
              x={0}
              y={Number(trackY.toFixed(1))}
              width={Number(plotW.toFixed(1))}
              height={Number(trackH.toFixed(1))}
              rx={5}
              fill={themeTokens.gridColor}
            />

            {/* Threshold segment bands */}
            {resolvedBands.map((band, idx) => {
              const x0 = xSc(band.from);
              const x1 = xSc(band.to);
              return (
                <rect
                  key={`hband-${idx}`}
                  data-glimmer-role="linear-gauge-segment"
                  x={Number(x0.toFixed(1))}
                  y={Number(trackY.toFixed(1))}
                  width={Number(Math.max(0, x1 - x0).toFixed(1))}
                  height={Number(trackH.toFixed(1))}
                  fill={band.color}
                  fillOpacity={0.22}
                />
              );
            })}

            {/* Active value fill bar */}
            <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="linearGauge">
              <rect
                data-glimmer-role="datum"
                data-glimmer-series={valField}
                data-glimmer-index={0}
                data-glimmer-x={subtitle || "Gauge"}
                data-glimmer-y={actualVal}
                x={0}
                y={Number(barY.toFixed(1))}
                width={Number(Math.max(2, valX).toFixed(1))}
                height={Number(barH.toFixed(1))}
                rx={3}
                fill={activeColor}
                style={{ cursor: "pointer" }}
                onPointerMove={() => fireHover(valX, barY + barH / 2)}
                onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
              />
            </g>

            {/* Target marker */}
            {targetVal !== undefined ? (
              <line
                data-glimmer-role="linear-gauge-target"
                x1={Number(xSc(Math.max(minVal, Math.min(maxVal, targetVal))).toFixed(1))}
                x2={Number(xSc(Math.max(minVal, Math.min(maxVal, targetVal))).toFixed(1))}
                y1={Number((trackY - 4).toFixed(1))}
                y2={Number((trackY + trackH + 4).toFixed(1))}
                stroke="#e11d48"
                strokeWidth={2.5}
              />
            ) : null}

            {/* Scale ticks */}
            {showLabels
              ? ticks.map((t, idx) => {
                  const tx = xSc(t);
                  const anchor = idx === 0 ? "start" : idx === ticks.length - 1 ? "end" : "middle";
                  return (
                    <g key={`htick-${idx}`}>
                      <line
                        x1={Number(tx.toFixed(1))}
                        x2={Number(tx.toFixed(1))}
                        y1={Number((trackY + trackH + 2).toFixed(1))}
                        y2={Number((trackY + trackH + 6).toFixed(1))}
                        stroke={themeTokens.axisColor}
                        strokeWidth={1}
                      />
                      <text
                        x={Number(tx.toFixed(1))}
                        y={Number((trackY + trackH + 17).toFixed(1))}
                        textAnchor={anchor}
                        fill={themeTokens.mutedForeground}
                        fontSize={10}
                        style={{ fontVariantNumeric: "tabular-nums" }}
                      >
                        {formatValue(t, fmt)}
                      </text>
                    </g>
                  );
                })
              : null}
          </g>
        );
      }}
    </ChartRoot>
  );
}
