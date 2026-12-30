import React, { useMemo, useState } from "react";
import {
  areaPath,
  formatValue,
  isFiniteNumber,
  linePath,
  scaleLinear,
  type CurveType
} from "@glimmercn/primitives";
import {
  computeChartDigest,
  humanizeKey,
  type ChartSpec,
  type DigestOptions
} from "@glimmercn/digest";
import {
  ChartRoot,
  resolveThemeTokens,
  solveAutoMargins
} from "../context/ChartContext.js";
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
