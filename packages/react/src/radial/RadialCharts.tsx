import React, { useMemo, useState } from "react";
import {
  accessibleForeground,
  arcCentroid,
  arcPath,
  formatValue,
  isFiniteNumber,
  pieLayout,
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
import { RenderLegendBar, RenderTooltipOverlay } from "../interaction/Overlays.js";
import { parseCartesianChildren } from "../cartesian/CartesianCharts.js";

export interface PieChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly categoryField?: (keyof TDatum & string) | string;
  readonly valueField?: (keyof TDatum & string) | string;
  readonly format?: ValueFormatPreset;
  readonly innerRadiusRatio?: number;
  readonly showLabels?: boolean;
  readonly centerLabel?: string;
  readonly centerValue?: string;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly children?: React.ReactNode;
  readonly _specOverride?: ChartSpec<TDatum>;
}

interface SpiderLabelItem {
  index: number;
  side: "left" | "right";
  anchorX: number;
  anchorY: number;
  elbowX: number;
  y: number;
  text: string;
  color: string;
}

function relaxSpiderLabels(
  items: SpiderLabelItem[],
  minY: number,
  maxY: number,
  minGap = 17
): SpiderLabelItem[] {
  const relaxColumn = (col: SpiderLabelItem[]) => {
    col.sort((a, b) => a.y - b.y);
    for (let i = 1; i < col.length; i++) {
      const prev = col[i - 1]!;
      const curr = col[i]!;
      if (curr.y < prev.y + minGap) {
        curr.y = prev.y + minGap;
      }
    }
    if (col.length > 0 && col[col.length - 1]!.y > maxY) {
      col[col.length - 1]!.y = maxY;
      for (let i = col.length - 2; i >= 0; i--) {
        const next = col[i + 1]!;
        const curr = col[i]!;
        if (curr.y > next.y - minGap) {
          curr.y = Math.max(minY, next.y - minGap);
        }
      }
    }
    return col;
  };

  const left = relaxColumn(items.filter((i) => i.side === "left"));
  const right = relaxColumn(items.filter((i) => i.side === "right"));
  return [...left, ...right];
}

function BasePieChart<TDatum = Record<string, unknown>>(
  props: PieChartProps<TDatum> & { readonly isDonut: boolean }
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const firstRow = props.data[0] as Record<string, unknown> | undefined;
  const inferredCat =
    props.categoryField ??
    props._specOverride?.series[0]?.categoryKey ??
    props._specOverride?.x?.field ??
    (firstRow
      ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "name"
      : "name");

  const inferredVal =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : firstRow
        ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "number") ?? "value"
        : "value");

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: props.isDonut ? "donut" : "pie",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: inferredCat },
        series: [
          {
            id: inferredVal,
            mark: "pie",
            key: inferredVal,
            categoryKey: inferredCat,
            label: humanizeKey(inferredVal),
            ...(props.format ? { format: props.format } : {})
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.isDonut,
      props.title,
      props.description,
      props.data,
      props.format,
      inferredCat,
      inferredVal
    ]
  );

  const digest = useMemo(
    () =>
      computeChartDigest(
        spec,
        typeof props.digest === "object" ? props.digest : undefined
      ),
    [spec, props.digest]
  );

  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);

  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        userMargin: { top: 18, right: 24, bottom: 18, left: 24 }
      }),
    [width, height]
  );

  const entries = useMemo(
    () =>
      props.data.map((d, idx) => {
        const rec = d as Record<string, unknown>;
        const cat = String(rec?.[inferredCat] ?? `Slice ${idx + 1}`);
        const raw = rec?.[inferredVal];
        const val = isFiniteNumber(raw) ? Math.max(0, raw) : 0;
        const color = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
        return { datum: d, index: idx, cat, val, color };
      }),
    [props.data, inferredCat, inferredVal, themeTokens.palette]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind={props.isDonut ? "donut" : "pie"}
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
      resolveKeyboardItems={(idx) => {
        const e = entries[idx];
        if (!e) return null;
        return {
          xLabel: e.cat,
          px: viewport.width / 2,
          py: viewport.height / 3,
          items: [
            {
              seriesId: inferredVal,
              label: e.cat,
              color: e.color,
              value: e.val,
              formattedValue: formatValue(e.val, props.format ?? "compact")
            }
          ]
        };
      }}
      footerSlot={(ctx) => (
        <RenderLegendBar
          items={entries.map((e) => ({ id: e.cat, label: e.cat, color: e.color }))}
          hiddenSeries={ctx.hiddenSeries}
          onToggle={ctx.toggleSeries}
          onHover={ctx.setHighlightedSeriesId}
          theme={themeTokens}
        />
      )}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const visibleEntries = entries.filter((e) => !ctx.hiddenSeries.has(e.cat));
        const arcs = pieLayout(visibleEntries, { value: (e) => e.val });

        const cx = viewport.plotBox.x + viewport.plotBox.width / 2;
        const cy = viewport.plotBox.y + viewport.plotBox.height / 2;
        const outerR = Math.max(24, Math.min(viewport.plotBox.width * 0.3, viewport.plotBox.height * 0.4));
        const innerR = props.isDonut
          ? outerR * (props.innerRadiusRatio ?? 0.58)
          : outerR * (props.innerRadiusRatio ?? 0);

        const rawLabels: SpiderLabelItem[] = [];
        if (props.showLabels !== false && outerR >= 40) {
          for (const arc of arcs) {
            if (arc.percentage < 2.5) continue;
            const midAngle = (arc.startAngle + arc.endAngle) / 2;
            const theta = midAngle - Math.PI / 2;
            const cos = Math.cos(theta);
            const sin = Math.sin(theta);
            const side: "left" | "right" = cos >= 0 ? "right" : "left";
            rawLabels.push({
              index: arc.data.index,
              side,
              anchorX: cos * outerR,
              anchorY: sin * outerR,
              elbowX: (side === "right" ? 1 : -1) * (outerR + 16),
              y: sin * (outerR + 14),
              text: `${arc.data.cat} (${Math.round(arc.percentage)}%)`,
              color: arc.data.color
            });
          }
        }

        const relaxedLabels = relaxSpiderLabels(
          rawLabels,
          -viewport.plotBox.height / 2 + 12,
          viewport.plotBox.height / 2 - 12
        );

        const centerVal = props.centerValue ?? props._specOverride?.centerValue;
        const centerLbl = props.centerLabel ?? props._specOverride?.centerLabel;

        return (
          <>
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${Number(cx.toFixed(2))},${Number(cy.toFixed(2))})`}
            >
              <g data-glimmer-role="series" data-glimmer-series={inferredVal} data-glimmer-mark="pie">
                {arcs.map((arc) => {
                  const isFocused = ctx.interaction.activeIndex === arc.data.index;
                  const rBoost = isFocused ? 4 : 0;
                  const d = arcPath({
                    innerRadius: innerR,
                    outerRadius: outerR + rBoost,
                    startAngle: arc.startAngle,
                    endAngle: arc.endAngle,
                    padAngle: arc.padAngle
                  });
                  const centroid = arcCentroid({
                    innerRadius: innerR,
                    outerRadius: outerR,
                    startAngle: arc.startAngle,
                    endAngle: arc.endAngle
                  });

                  return (
                    <path
                      key={arc.data.cat}
                      data-glimmer-role="datum"
                      data-glimmer-series={inferredVal}
                      data-glimmer-index={arc.data.index}
                      data-glimmer-x={arc.data.cat}
                      data-glimmer-y={arc.value}
                      d={d}
                      fill={arc.data.color}
                      style={{ cursor: "pointer" }}
                      onPointerMove={() =>
                        ctx.setInteraction({
                          mode: "hovering",
                          activeIndex: arc.data.index,
                          focusedSeriesIndex: 0,
                          activeXLabel: arc.data.cat,
                          pointerX: cx + centroid.x,
                          pointerY: cy + centroid.y,
                          items: [
                            {
                              seriesId: inferredVal,
                              label: `${arc.data.cat} (${arc.percentage}%)`,
                              color: arc.data.color,
                              value: arc.value,
                              formattedValue: formatValue(
                                arc.value,
                                props.format ?? "compact"
                              )
                            }
                          ]
                        })
                      }
                      onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                    />
                  );
                })}
              </g>

              {relaxedLabels.map((lbl) => (
                <g key={`lbl-${lbl.index}`} pointerEvents="none">
                  <polyline
                    points={`${lbl.anchorX.toFixed(1)},${lbl.anchorY.toFixed(1)} ${(lbl.anchorX * 1.07).toFixed(1)},${lbl.y.toFixed(1)} ${lbl.elbowX.toFixed(1)},${lbl.y.toFixed(1)}`}
                    fill="none"
                    stroke={lbl.color}
                    strokeWidth={1.1}
                    strokeOpacity={0.75}
                  />
                  <text
                    x={lbl.side === "right" ? lbl.elbowX + 5 : lbl.elbowX - 5}
                    y={lbl.y + 3.5}
                    textAnchor={lbl.side === "right" ? "start" : "end"}
                    fill={themeTokens.foreground}
                    fontSize={11}
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {lbl.text}
                  </text>
                </g>
              ))}

              {props.isDonut && (centerVal || centerLbl) ? (
                <g pointerEvents="none" textAnchor="middle">
                  {centerLbl ? (
                    <text
                      y={centerVal ? -6 : 4}
                      fill={themeTokens.mutedForeground}
                      fontSize={11}
                    >
                      {centerLbl}
                    </text>
                  ) : null}
                  {centerVal ? (
                    <text
                      y={centerLbl ? 13 : 5}
                      fill={themeTokens.foreground}
                      fontSize={16}
                      fontWeight={700}
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {centerVal}
                    </text>
                  ) : null}
                </g>
              ) : null}
            </g>
          </>
        );
      }}
    </ChartRoot>
  );
}

export function PieChart<TDatum = Record<string, unknown>>(
  props: PieChartProps<TDatum>
): React.ReactElement {
  return <BasePieChart {...props} isDonut={false} />;
}

export function DonutChart<TDatum = Record<string, unknown>>(
  props: PieChartProps<TDatum>
): React.ReactElement {
  return <BasePieChart {...props} isDonut={true} />;
}

export interface RadarChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly angleField?: (keyof TDatum & string) | string;
  readonly valueField?: (keyof TDatum & string) | string;
  readonly seriesFields?: readonly ((keyof TDatum & string) | string)[];
  readonly variant?: "area" | "line";
  readonly fillOpacity?: number;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly children?: React.ReactNode;
  readonly _specOverride?: ChartSpec<TDatum>;
}

export function RadarChart<TDatum = Record<string, unknown>>(
  props: RadarChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const parsed = useMemo(
    () => parseCartesianChildren(props.children, "radar", props.data),
    [props.children, props.data]
  );

  const angleField =
    props.angleField ??
    props._specOverride?.x?.field ??
    parsed.x?.field ??
    "axis";

  const radarVariant: "area" | "line" =
    props.variant ?? props._specOverride?.radarVariant ?? "area";

  const resolvedRadarSeries = useMemo(() => {
    if (parsed.series.length > 0) {
      return parsed.series.map((s) => ({ ...s, mark: "radar" as const }));
    }
    const fields =
      props.seriesFields && props.seriesFields.length > 0
        ? props.seriesFields
        : props.valueField
          ? [props.valueField]
          : [];
    return fields.map((f) => ({
      id: f,
      mark: "radar" as const,
      key: f as keyof TDatum & string,
      label: humanizeKey(f)
    }));
  }, [parsed.series, props.seriesFields, props.valueField]);

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "radar",
        ...(radarVariant !== "area" ? { radarVariant } : {}),
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: angleField },
        series: resolvedRadarSeries
      },
    [props._specOverride, props.id, radarVariant, props.title, props.description, props.data, angleField, resolvedRadarSeries]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 24, right: 32, bottom: 34, left: 32 } }),
    [width, height]
  );

  let maxVal = 0;
  for (const row of props.data) {
    const rec = row as Record<string, unknown>;
    for (const s of spec.series) {
      if (typeof s.key === "string") {
        const v = rec?.[s.key];
        if (isFiniteNumber(v) && v > maxVal) maxVal = v;
      }
    }
  }
  if (maxVal <= 0) maxVal = 100;

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="radar"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={props.data.length}
      seriesCount={spec.series.length}
      onContainerMeasure={setSize}
      footerSlot={(ctx) =>
        spec.series.length > 1 ? (
          <RenderLegendBar
            items={spec.series.map((s, idx) => {
              const id = s.id ?? (typeof s.key === "string" ? s.key : `radar-${idx}`);
              return {
                id,
                label: s.label ?? humanizeKey(id),
                color:
                  s.color ??
                  themeTokens.palette[idx % themeTokens.palette.length] ??
                  "#2563eb"
              };
            })}
            hiddenSeries={ctx.hiddenSeries}
            onToggle={ctx.toggleSeries}
            onHover={ctx.setHighlightedSeriesId}
            theme={themeTokens}
          />
        ) : null
      }
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const cx = viewport.plotBox.x + viewport.plotBox.width / 2;
        const cy = viewport.plotBox.y + viewport.plotBox.height / 2;
        const radius = Math.max(24, Math.min(viewport.plotBox.width, viewport.plotBox.height) * 0.39);
        const n = Math.max(1, props.data.length);
        const rings = [0.25, 0.5, 0.75, 1];

        const polar = (idx: number, normR: number) => {
          const angle = (idx / n) * Math.PI * 2 - Math.PI / 2;
          return {
            x: Math.cos(angle) * radius * normR,
            y: Math.sin(angle) * radius * normR
          };
        };

        return (
          <>
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${Number(cx.toFixed(2))},${Number(cy.toFixed(2))})`}
            >
              {/* Concentric radar grid polygons */}
              {rings.map((rFrac) => {
                const pts = props.data
                  .map((_, i) => {
                    const p = polar(i, rFrac);
                    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                  })
                  .join(" ");
                return (
                  <polygon
                    key={`ring-${rFrac}`}
                    points={pts}
                    fill="none"
                    stroke={themeTokens.gridColor}
                    strokeWidth={1}
                  />
                );
              })}

              {/* Radial spokes & axis labels */}
              {props.data.map((row, i) => {
                const rec = row as Record<string, unknown>;
                const lbl = String(rec?.[angleField] ?? `Axis ${i + 1}`);
                const outer = polar(i, 1);
                const lblPt = polar(i, 1.18);
                return (
                  <g key={`spoke-${i}`}>
                    <line
                      x1={0}
                      y1={0}
                      x2={Number(outer.x.toFixed(1))}
                      y2={Number(outer.y.toFixed(1))}
                      stroke={themeTokens.axisColor}
                      strokeWidth={1}
                    />
                    <text
                      x={Number(lblPt.x.toFixed(1))}
                      y={Number((lblPt.y + 4).toFixed(1))}
                      textAnchor={
                        Math.abs(lblPt.x) < 8 ? "middle" : lblPt.x > 0 ? "start" : "end"
                      }
                      fill={themeTokens.mutedForeground}
                      fontSize={11}
                    >
                      {lbl}
                    </text>
                  </g>
                );
              })}

              {/* Series polygons */}
              {spec.series.map((s, sIdx) => {
                const id = s.id ?? (typeof s.key === "string" ? s.key : `radar-${sIdx}`);
                if (ctx.hiddenSeries.has(id)) return null;
                const col =
                  s.color ?? themeTokens.palette[sIdx % themeTokens.palette.length] ?? "#2563eb";
                const coords = props.data.map((row, i) => {
                  const rec = row as Record<string, unknown>;
                  const raw = typeof s.key === "string" ? rec?.[s.key] : 0;
                  const val = isFiniteNumber(raw) ? Math.max(0, raw) : 0;
                  return { ...polar(i, val / maxVal), val, label: String(rec?.[angleField] ?? i) };
                });
                const polyPts = coords
                  .map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`)
                  .join(" ");

                return (
                  <g
                    key={id}
                    data-glimmer-role="series"
                    data-glimmer-series={id}
                    data-glimmer-mark="radar"
                  >
                    <polygon
                      points={polyPts}
                      fill={radarVariant === "line" ? "none" : col}
                      fillOpacity={
                        radarVariant === "line"
                          ? 0
                          : (props.fillOpacity ?? s.fillOpacity ?? 0.22)
                      }
                      stroke={col}
                      strokeWidth={s.strokeWidth ?? 2}
                    />
                    {coords.map((c, i) => (
                      <circle
                        key={`${id}-${i}`}
                        data-glimmer-role="datum"
                        data-glimmer-series={id}
                        data-glimmer-index={i}
                        data-glimmer-x={c.label}
                        data-glimmer-y={c.val}
                        cx={Number(c.x.toFixed(1))}
                        cy={Number(c.y.toFixed(1))}
                        r={3.5}
                        fill={col}
                        stroke="#ffffff"
                        strokeWidth={1.2}
                        onPointerMove={() =>
                          ctx.setInteraction({
                            mode: "hovering",
                            activeIndex: i,
                            focusedSeriesIndex: sIdx,
                            activeXLabel: c.label,
                            pointerX: cx + c.x,
                            pointerY: cy + c.y,
                            items: [
                              {
                                seriesId: id,
                                label: s.label ?? humanizeKey(id),
                                color: col,
                                value: c.val,
                                formattedValue: formatValue(c.val, s.format ?? "number")
                              }
                            ]
                          })
                        }
                        onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                      />
                    ))}
                  </g>
                );
              })}
            </g>
          </>
        );
      }}
    </ChartRoot>
  );
}

export function RadarLineChart<TDatum = Record<string, unknown>>(
  props: Omit<RadarChartProps<TDatum>, "variant">
): React.ReactElement {
  return <RadarChart {...props} variant="line" />;
}

export function RadarAreaChart<TDatum = Record<string, unknown>>(
  props: Omit<RadarChartProps<TDatum>, "variant">
): React.ReactElement {
  return <RadarChart {...props} variant="area" />;
}

export interface RadialBarChartProps<TDatum = Record<string, unknown>> extends PieChartProps<TDatum> {
  readonly seriesFields?: readonly ((keyof TDatum & string) | string)[];
  readonly stackMode?: "grouped" | "stacked" | "normalized";
  readonly maxAngle?: number;
}

export function RadialBarChart<TDatum = Record<string, unknown>>(
  props: RadialBarChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const parsed = useMemo(
    () => parseCartesianChildren(props.children, "radialBar", props.data),
    [props.children, props.data]
  );

  const firstRow = props.data[0] as Record<string, unknown> | undefined;
  const catField =
    props.categoryField ??
    props._specOverride?.series[0]?.categoryKey ??
    props._specOverride?.x?.field ??
    parsed.x?.field ??
    (firstRow ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "name" : "name");

  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : firstRow
        ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "number") ?? "value"
        : "value");

  const fmt = props.format ?? props._specOverride?.series[0]?.format ?? "compact";
  const maxSweep = props.maxAngle ?? Math.PI * 1.5;

  const resolvedSeries = useMemo(() => {
    if (props._specOverride?.series && props._specOverride.series.length > 0) {
      return props._specOverride.series;
    }
    if (props.seriesFields && props.seriesFields.length > 0) {
      return props.seriesFields.map((f) => ({
        id: f,
        mark: "radialBar" as const,
        key: f,
        categoryKey: catField,
        label: humanizeKey(f),
        format: fmt,
        ...(props.stackMode === "stacked" || props.stackMode === "normalized"
          ? { stackId: "radial" }
          : {}),
        ...(props.stackMode === "normalized" ? { stackOffset: "expand" as const } : {})
      }));
    }
    if (props.valueField === undefined && parsed.series.length > 1) {
      return parsed.series.map((s) => ({ ...s, mark: "radialBar" as const, categoryKey: catField }));
    }
    return [
      {
        id: valField,
        mark: "radialBar" as const,
        key: valField,
        categoryKey: catField,
        label: humanizeKey(valField),
        format: fmt
      }
    ];
  }, [
    props._specOverride?.series,
    props.seriesFields,
    props.valueField,
    props.stackMode,
    parsed.series,
    catField,
    valField,
    fmt
  ]);

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "radialBar",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: catField },
        series: resolvedSeries
      },
    [props._specOverride, props.id, props.title, props.description, props.data, catField, resolvedSeries]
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
    () => solveAutoMargins({ width, height, userMargin: { top: 16, right: 20, bottom: 24, left: 20 } }),
    [width, height]
  );

  const isMultiSeries = spec.series.length > 1;
  const effStackMode: "grouped" | "stacked" | "normalized" =
    props.stackMode ??
    (spec.series.some((s) => s.stackOffset === "expand")
      ? "normalized"
      : spec.series.some((s) => Boolean(s.stackId))
        ? "stacked"
        : "grouped");

  const seriesMeta = useMemo(
    () =>
      spec.series.map((s, sIdx) => {
        const key = typeof s.key === "string" ? s.key : valField;
        const id = s.id ?? key;
        return {
          id,
          key,
          label: s.label ?? humanizeKey(id),
          format: s.format ?? fmt,
          color: s.color ?? themeTokens.palette[sIdx % themeTokens.palette.length] ?? "#2563eb"
        };
      }),
    [spec.series, valField, fmt, themeTokens.palette]
  );

  const rows = useMemo(
    () =>
      props.data.map((row, idx) => {
        const rec = row as Record<string, unknown>;
        const cat = String(rec?.[catField] ?? `Ring ${idx + 1}`);
        const values = seriesMeta.map((sm) => {
          const raw = rec?.[sm.key];
          return isFiniteNumber(raw) ? Math.max(0, raw) : 0;
        });
        return {
          cat,
          values,
          catColor: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
        };
      }),
    [props.data, catField, seriesMeta, themeTokens.palette]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="radialBar"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={seriesMeta.length}
      onContainerMeasure={setSize}
      resolveKeyboardItems={(idx) => {
        const row = rows[idx];
        if (!row) return null;
        return {
          xLabel: row.cat,
          px: viewport.width / 2,
          py: viewport.height / 3,
          items: seriesMeta.map((sm, sIdx) => ({
            seriesId: sm.id,
            label: isMultiSeries ? sm.label : row.cat,
            color: isMultiSeries ? sm.color : row.catColor,
            value: row.values[sIdx] ?? 0,
            formattedValue: formatValue(row.values[sIdx] ?? 0, sm.format)
          }))
        };
      }}
      footerSlot={
        isMultiSeries
          ? (ctx) => (
              <RenderLegendBar
                items={seriesMeta.map((sm) => ({ id: sm.id, label: sm.label, color: sm.color }))}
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
        const cx = viewport.plotBox.x + viewport.plotBox.width / 2;
        const cy = viewport.plotBox.y + viewport.plotBox.height / 2;
        const maxR = Math.max(28, Math.min(viewport.plotBox.width, viewport.plotBox.height) * 0.44);
        const minR = maxR * (props.innerRadiusRatio ?? 0.25);
        const ringStep = (maxR - minR) / Math.max(1, rows.length);

        const visibleSeries = seriesMeta
          .map((sm, sIdx) => ({ ...sm, sIdx }))
          .filter((sm) => !ctx.hiddenSeries.has(sm.id));

        if (!isMultiSeries && effStackMode !== "normalized") {
          const singleSeries = seriesMeta[0]!;
          const maxVal = Math.max(1, ...rows.map((r) => r.values[0] ?? 0));
          return (
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${Number(cx.toFixed(1))},${Number(cy.toFixed(1))})`}
            >
              <g data-glimmer-role="series" data-glimmer-series={singleSeries.id} data-glimmer-mark="radialBar">
                {rows.map((item, idx) => {
                  const val = item.values[0] ?? 0;
                  const r1 = maxR - idx * ringStep;
                  const r0 = Math.max(4, r1 - ringStep * 0.72);
                  const sweep = (val / maxVal) * maxSweep;
                  const trackD = arcPath({ innerRadius: r0, outerRadius: r1, startAngle: 0, endAngle: maxSweep });
                  const barD = arcPath({ innerRadius: r0, outerRadius: r1, startAngle: 0, endAngle: Math.max(0.02, sweep) });
                  const midR = (r0 + r1) / 2;
                  const midAng = Math.max(0.02, sweep) / 2 - Math.PI / 2;

                  return (
                    <g key={item.cat}>
                      <path d={trackD} fill={themeTokens.gridColor} />
                      <path
                        data-glimmer-role="datum"
                        data-glimmer-series={singleSeries.id}
                        data-glimmer-index={idx}
                        data-glimmer-x={item.cat}
                        data-glimmer-y={val}
                        d={barD}
                        fill={item.catColor}
                        style={{ cursor: "pointer" }}
                        onPointerMove={() =>
                          ctx.setInteraction({
                            mode: "hovering",
                            activeIndex: idx,
                            focusedSeriesIndex: 0,
                            activeXLabel: item.cat,
                            pointerX: cx + Math.cos(midAng) * midR,
                            pointerY: cy + Math.sin(midAng) * midR,
                            items: [
                              {
                                seriesId: singleSeries.id,
                                label: item.cat,
                                color: item.catColor,
                                value: val,
                                formattedValue: formatValue(val, singleSeries.format)
                              }
                            ]
                          })
                        }
                        onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                      />
                      <text
                        x={-8}
                        y={-midR + 3.5}
                        textAnchor="end"
                        fill={themeTokens.mutedForeground}
                        fontSize={10.5}
                      >
                        {item.cat}
                      </text>
                    </g>
                  );
                })}
              </g>
            </g>
          );
        }

        const maxSingle = Math.max(
          1,
          ...rows.flatMap((r) => visibleSeries.map((vs) => r.values[vs.sIdx] ?? 0))
        );
        const maxCatSum = Math.max(
          1,
          ...rows.map((r) => visibleSeries.reduce((acc, vs) => acc + (r.values[vs.sIdx] ?? 0), 0))
        );

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
            transform={`translate(${Number(cx.toFixed(1))},${Number(cy.toFixed(1))})`}
          >
            {/* Background tracks & category labels */}
            {rows.map((row, idx) => {
              const bandOuter = maxR - idx * ringStep;
              const bandInner = Math.max(4, bandOuter - ringStep * 0.78);
              const midR = (bandInner + bandOuter) / 2;
              return (
                <g key={`track-${row.cat}`}>
                  {effStackMode !== "grouped" ? (
                    <path
                      d={arcPath({ innerRadius: bandInner, outerRadius: bandOuter, startAngle: 0, endAngle: maxSweep })}
                      fill={themeTokens.gridColor}
                    />
                  ) : null}
                  <text
                    x={-8}
                    y={-midR + 3.5}
                    textAnchor="end"
                    fill={themeTokens.mutedForeground}
                    fontSize={10.5}
                  >
                    {row.cat}
                  </text>
                </g>
              );
            })}

            {/* Multi-series arcs */}
            {visibleSeries.map((vs, vPos) => (
              <g key={vs.id} data-glimmer-role="series" data-glimmer-series={vs.id} data-glimmer-mark="radialBar">
                {rows.map((row, idx) => {
                  const val = row.values[vs.sIdx] ?? 0;
                  const bandOuter = maxR - idx * ringStep;
                  const bandInner = Math.max(4, bandOuter - ringStep * 0.78);

                  if (effStackMode === "grouped") {
                    const subStep = (bandOuter - bandInner) / Math.max(1, visibleSeries.length);
                    const r1 = bandOuter - vPos * subStep;
                    const r0 = Math.max(3, r1 - subStep * 0.84);
                    const sweep = (val / maxSingle) * maxSweep;
                    const trackD = arcPath({ innerRadius: r0, outerRadius: r1, startAngle: 0, endAngle: maxSweep });
                    const barD = arcPath({ innerRadius: r0, outerRadius: r1, startAngle: 0, endAngle: Math.max(0.02, sweep) });
                    const midR = (r0 + r1) / 2;
                    const midAng = Math.max(0.02, sweep) / 2 - Math.PI / 2;

                    return (
                      <g key={`${vs.id}-${row.cat}`}>
                        <path d={trackD} fill={themeTokens.gridColor} fillOpacity={0.55} />
                        <path
                          data-glimmer-role="datum"
                          data-glimmer-series={vs.id}
                          data-glimmer-index={idx}
                          data-glimmer-x={row.cat}
                          data-glimmer-y={val}
                          d={barD}
                          fill={vs.color}
                          style={{ cursor: "pointer" }}
                          onPointerMove={() =>
                            ctx.setInteraction({
                              mode: "hovering",
                              activeIndex: idx,
                              focusedSeriesIndex: vs.sIdx,
                              activeXLabel: row.cat,
                              pointerX: cx + Math.cos(midAng) * midR,
                              pointerY: cy + Math.sin(midAng) * midR,
                              items: visibleSeries.map((s) => ({
                                seriesId: s.id,
                                label: s.label,
                                color: s.color,
                                value: row.values[s.sIdx] ?? 0,
                                formattedValue: formatValue(row.values[s.sIdx] ?? 0, s.format)
                              }))
                            })
                          }
                          onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                        />
                      </g>
                    );
                  }

                  // Stacked or 100% normalized angular segments within [bandInner, bandOuter]
                  const catSum = visibleSeries.reduce((acc, s) => acc + (row.values[s.sIdx] ?? 0), 0);
                  const denom = effStackMode === "normalized" ? Math.max(1e-9, catSum) : maxCatSum;
                  let prevSum = 0;
                  for (let k = 0; k < vPos; k++) {
                    prevSum += row.values[visibleSeries[k]!.sIdx] ?? 0;
                  }
                  const a0 = (prevSum / denom) * maxSweep;
                  const a1 = ((prevSum + val) / denom) * maxSweep;
                  if (a1 <= a0 + 1e-4) return null;
                  const barD = arcPath({
                    innerRadius: bandInner,
                    outerRadius: bandOuter,
                    startAngle: a0,
                    endAngle: a1,
                    padAngle: 0.006
                  });
                  const midR = (bandInner + bandOuter) / 2;
                  const midAng = (a0 + a1) / 2 - Math.PI / 2;
                  const pct = catSum > 0 ? Math.round((val / catSum) * 100) : 0;

                  return (
                    <path
                      key={`${vs.id}-${row.cat}`}
                      data-glimmer-role="datum"
                      data-glimmer-series={vs.id}
                      data-glimmer-index={idx}
                      data-glimmer-x={row.cat}
                      data-glimmer-y={val}
                      d={barD}
                      fill={vs.color}
                      style={{ cursor: "pointer" }}
                      onPointerMove={() =>
                        ctx.setInteraction({
                          mode: "hovering",
                          activeIndex: idx,
                          focusedSeriesIndex: vs.sIdx,
                          activeXLabel: row.cat,
                          pointerX: cx + Math.cos(midAng) * midR,
                          pointerY: cy + Math.sin(midAng) * midR,
                          items: visibleSeries.map((s) => {
                            const sv = row.values[s.sIdx] ?? 0;
                            const spct = catSum > 0 ? Math.round((sv / catSum) * 100) : 0;
                            return {
                              seriesId: s.id,
                              label: effStackMode === "normalized" ? `${s.label} (${spct}%)` : s.label,
                              color: s.color,
                              value: sv,
                              formattedValue:
                                effStackMode === "normalized"
                                  ? `${formatValue(sv, s.format)} (${pct}%)`
                                  : formatValue(sv, s.format)
                            };
                          })
                        })
                      }
                      onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                    />
                  );
                })}
              </g>
            ))}
          </g>
        );
      }}
    </ChartRoot>
  );
}

export function FunnelChart<TDatum = Record<string, unknown>>(
  props: PieChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const firstRow = props.data[0] as Record<string, unknown> | undefined;
  const catField =
    props.categoryField ??
    props._specOverride?.series[0]?.categoryKey ??
    props._specOverride?.x?.field ??
    (firstRow ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "stage" : "stage");
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : firstRow
        ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "number") ?? "value"
        : "value");

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "funnel",
        ...(props.title ? { title: props.title } : {}),
        data: props.data,
        x: { field: catField },
        series: [{ id: valField, mark: "funnel", key: valField, categoryKey: catField }]
      },
    [props._specOverride, props.id, props.title, props.data, catField, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? "auto"), [props.theme]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 14, right: 28, bottom: 18, left: 28 } }),
    [width, height]
  );

  const stages = props.data.map((row, idx) => {
    const rec = row as Record<string, unknown>;
    const val = isFiniteNumber(rec?.[valField]) ? Math.max(0, rec[valField] as number) : 0;
    return {
      stage: String(rec?.[catField] ?? `Stage ${idx + 1}`),
      val,
      color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
    };
  });
  const topVal = Math.max(1, stages[0]?.val ?? 1);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="funnel"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={stages.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const n = Math.max(1, stages.length);
        const stageH = viewport.plotBox.height / n;
        const centerX = viewport.plotBox.width / 2;
        const maxW = viewport.plotBox.width * 0.86;

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
            transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          >
            <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="funnel">
              {stages.map((st, idx) => {
                const nextVal = stages[idx + 1]?.val ?? st.val * 0.82;
                const w0 = Math.max(36, (st.val / topVal) * maxW);
                const w1 = Math.max(28, (nextVal / topVal) * maxW);
                const y0 = idx * stageH + 1.5;
                const y1 = (idx + 1) * stageH - 1.5;
                const pts = [
                  `${(centerX - w0 / 2).toFixed(1)},${y0.toFixed(1)}`,
                  `${(centerX + w0 / 2).toFixed(1)},${y0.toFixed(1)}`,
                  `${(centerX + w1 / 2).toFixed(1)},${y1.toFixed(1)}`,
                  `${(centerX - w1 / 2).toFixed(1)},${y1.toFixed(1)}`
                ].join(" ");
                const pct = Math.round((st.val / topVal) * 100);
                const fg = accessibleForeground(st.color);

                return (
                  <g
                    key={st.stage}
                    onPointerMove={() =>
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: idx,
                        focusedSeriesIndex: 0,
                        activeXLabel: st.stage,
                        pointerX: viewport.plotBox.x + centerX,
                        pointerY: viewport.plotBox.y + (y0 + y1) / 2,
                        items: [
                          {
                            seriesId: valField,
                            label: `${st.stage} (${pct}%)`,
                            color: st.color,
                            value: st.val,
                            formattedValue: formatValue(st.val, props.format ?? "compact")
                          }
                        ]
                      })
                    }
                    onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                  >
                    <polygon
                      data-glimmer-role="datum"
                      data-glimmer-series={valField}
                      data-glimmer-index={idx}
                      data-glimmer-x={st.stage}
                      data-glimmer-y={st.val}
                      points={pts}
                      fill={st.color}
                    />
                    <text
                      x={centerX}
                      y={(y0 + y1) / 2 + 4}
                      textAnchor="middle"
                      fill={fg}
                      fontSize={11.5}
                      fontWeight={600}
                      pointerEvents="none"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {`${st.stage} · ${formatValue(st.val, props.format ?? "compact")} (${pct}%)`}
                    </text>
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

export interface GaugeChartProps<TDatum = Record<string, unknown>> {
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
  readonly format?: ValueFormatPreset;
  readonly label?: string;
  readonly color?: string;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

export function GaugeChart<TDatum = Record<string, unknown>>(
  props: GaugeChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 480, height: props.height ?? 260 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "value");

  const rows: readonly TDatum[] = useMemo(() => {
    if (props._specOverride?.data && props._specOverride.data.length > 0) {
      return props._specOverride.data;
    }
    if (props.data && props.data.length > 0) return props.data;
    if (props.value !== undefined) {
      return [{ label: props.label ?? props.title ?? "Gauge", [valField]: props.value } as unknown as TDatum];
    }
    return [];
  }, [props._specOverride?.data, props.data, props.value, props.label, props.title, valField]);

  const minVal = props.min ?? props._specOverride?.min ?? 0;
  const maxVal = Math.max(minVal + 1e-6, props.max ?? props._specOverride?.max ?? 100);
  const targetVal = props.target ?? props._specOverride?.target;
  const ranges = props.ranges ?? props._specOverride?.ranges;
  const fmt = props.format ?? props._specOverride?.series[0]?.format ?? "number";

  const firstRec = rows[0] as Record<string, unknown> | undefined;
  const rawVal = props.value ?? (firstRec ? firstRec[valField] : undefined);
  const actualVal = isFiniteNumber(rawVal) ? rawVal : 0;
  const clampedVal = Math.max(minVal, Math.min(maxVal, actualVal));

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "gauge",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        min: minVal,
        max: maxVal,
        ...(targetVal !== undefined ? { target: targetVal } : {}),
        ...(ranges ? { ranges } : {}),
        data: rows,
        series: [
          {
            id: valField,
            mark: "gauge",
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
      props.title,
      props.description,
      minVal,
      maxVal,
      targetVal,
      ranges,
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
    () => solveAutoMargins({ width, height, userMargin: { top: 14, right: 20, bottom: 16, left: 20 } }),
    [width, height]
  );

  const activeColor =
    props.color ??
    spec.series[0]?.color ??
    themeTokens.palette[0] ??
    "#2563eb";
  const subtitle =
    props.label ??
    spec.centerLabel ??
    (firstRec && typeof firstRec.label === "string" ? firstRec.label : spec.series[0]?.label ?? "");

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="gauge"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      resolveKeyboardItems={() => ({
        xLabel: subtitle || (spec.title ?? "Gauge"),
        px: viewport.width / 2,
        py: viewport.height * 0.45,
        items: [
          {
            seriesId: valField,
            label: subtitle || "Value",
            color: activeColor,
            value: actualVal,
            formattedValue: formatValue(actualVal, fmt)
          }
        ]
      })}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const startAng = -Math.PI * 0.72;
        const endAng = Math.PI * 0.72;
        const sweep = endAng - startAng;
        const valueToAngle = (v: number) => {
          const t = Math.max(0, Math.min(1, (v - minVal) / (maxVal - minVal)));
          return startAng + t * sweep;
        };

        const cx = viewport.plotBox.x + viewport.plotBox.width / 2;
        const cy = viewport.plotBox.y + viewport.plotBox.height * 0.62;
        const outerR = Math.max(
          36,
          Math.min(viewport.plotBox.width * 0.42, viewport.plotBox.height * 0.56)
        );
        const innerR = outerR * 0.75;
        const valAng = valueToAngle(clampedVal);

        const zoneStops =
          ranges && ranges.length > 0
            ? [minVal, ...ranges.filter((r) => r > minVal && r <= maxVal)]
            : [];
        const zoneColors = ["#ef4444", "#f59e0b", "#10b981", "#3b82f6"];

        const startPt = {
          x: Math.cos(startAng - Math.PI / 2) * ((innerR + outerR) / 2),
          y: Math.sin(startAng - Math.PI / 2) * ((innerR + outerR) / 2)
        };
        const endPt = {
          x: Math.cos(endAng - Math.PI / 2) * ((innerR + outerR) / 2),
          y: Math.sin(endAng - Math.PI / 2) * ((innerR + outerR) / 2)
        };

        const tgtAng = targetVal !== undefined ? valueToAngle(targetVal) - Math.PI / 2 : null;

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
            transform={`translate(${Number(cx.toFixed(2))},${Number(cy.toFixed(2))})`}
          >
            {/* Background track arc */}
            <path
              d={arcPath({
                innerRadius: innerR,
                outerRadius: outerR,
                startAngle: startAng,
                endAngle: endAng
              })}
              fill={themeTokens.gridColor}
            />

            {/* Optional threshold range bands along outer rim */}
            {zoneStops.length >= 2
              ? zoneStops.slice(0, -1).map((z0, idx) => {
                  const z1 = zoneStops[idx + 1]!;
                  return (
                    <path
                      key={`zone-${idx}`}
                      d={arcPath({
                        innerRadius: outerR + 3,
                        outerRadius: outerR + 6.5,
                        startAngle: valueToAngle(z0),
                        endAngle: valueToAngle(z1),
                        padAngle: 0.012
                      })}
                      fill={zoneColors[idx % zoneColors.length]!}
                      fillOpacity={0.72}
                    />
                  );
                })
              : null}

            {/* Active progress arc */}
            <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="gauge">
              <path
                data-glimmer-role="datum"
                data-glimmer-series={valField}
                data-glimmer-index={0}
                data-glimmer-x={subtitle || "Gauge"}
                data-glimmer-y={actualVal}
                d={arcPath({
                  innerRadius: innerR,
                  outerRadius: outerR,
                  startAngle: startAng,
                  endAngle: Math.max(startAng + 0.02, valAng)
                })}
                fill={activeColor}
                style={{ cursor: "pointer" }}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: 0,
                    focusedSeriesIndex: 0,
                    activeXLabel: subtitle || (spec.title ?? "Gauge"),
                    pointerX: cx,
                    pointerY: cy - outerR * 0.45,
                    items: [
                      {
                        seriesId: valField,
                        label: "Current",
                        color: activeColor,
                        value: actualVal,
                        formattedValue: formatValue(actualVal, fmt)
                      },
                      ...(targetVal !== undefined
                        ? [
                            {
                              seriesId: "target",
                              label: "Target",
                              color: themeTokens.foreground,
                              value: targetVal,
                              formattedValue: formatValue(targetVal, fmt)
                            }
                          ]
                        : [])
                    ]
                  })
                }
                onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
              />
            </g>

            {/* Target marker line */}
            {tgtAng !== null ? (
              <line
                x1={Number((Math.cos(tgtAng) * (innerR - 5)).toFixed(2))}
                y1={Number((Math.sin(tgtAng) * (innerR - 5)).toFixed(2))}
                x2={Number((Math.cos(tgtAng) * (outerR + 8)).toFixed(2))}
                y2={Number((Math.sin(tgtAng) * (outerR + 8)).toFixed(2))}
                stroke={themeTokens.foreground}
                strokeWidth={2.4}
                strokeLinecap="round"
              />
            ) : null}

            {/* Center KPI readout */}
            <text
              x={0}
              y={-6}
              textAnchor="middle"
              fill={themeTokens.foreground}
              fontSize={Math.max(18, Math.min(28, Math.round(outerR * 0.28)))}
              fontWeight={700}
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {spec.centerValue ?? formatValue(actualVal, fmt)}
            </text>
            {subtitle ? (
              <text
                x={0}
                y={14}
                textAnchor="middle"
                fill={themeTokens.mutedForeground}
                fontSize={11.5}
              >
                {subtitle}
              </text>
            ) : null}

            {/* Min / Max endpoint labels */}
            <text
              x={Number(startPt.x.toFixed(1))}
              y={Number((startPt.y + 18).toFixed(1))}
              textAnchor="middle"
              fill={themeTokens.mutedForeground}
              fontSize={10.5}
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {formatValue(minVal, fmt)}
            </text>
            <text
              x={Number(endPt.x.toFixed(1))}
              y={Number((endPt.y + 18).toFixed(1))}
              textAnchor="middle"
              fill={themeTokens.mutedForeground}
              fontSize={10.5}
              style={{ fontVariantNumeric: "tabular-nums" }}
            >
              {formatValue(maxVal, fmt)}
            </text>
          </g>
        );
      }}
    </ChartRoot>
  );
}

/* ============================================================================
 * 7. PolarAreaChart / NightingaleChart — Equal-Angle Radial Rose (Single, Grouped, Stacked, Reversed)
 * ========================================================================== */

export interface PolarAreaChartProps<TDatum = Record<string, unknown>> extends PieChartProps<TDatum> {
  readonly seriesFields?: readonly ((keyof TDatum & string) | string)[];
  readonly stackMode?: "grouped" | "stacked";
  readonly reversed?: boolean;
}

export function PolarAreaChart<TDatum = Record<string, unknown>>(
  props: PolarAreaChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const parsed = useMemo(
    () => parseCartesianChildren(props.children, "polarArea", props.data),
    [props.children, props.data]
  );

  const firstRow = props.data[0] as Record<string, unknown> | undefined;
  const catField =
    props.categoryField ??
    props._specOverride?.series[0]?.categoryKey ??
    props._specOverride?.x?.field ??
    parsed.x?.field ??
    (firstRow
      ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "name"
      : "name");

  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : firstRow
        ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "number") ?? "value"
        : "value");

  const fmt = props.format ?? props._specOverride?.series[0]?.format ?? "compact";
  const isReversed = props.reversed ?? props._specOverride?.reversed ?? false;

  const resolvedSeries = useMemo(() => {
    if (props._specOverride?.series && props._specOverride.series.length > 0) {
      return props._specOverride.series;
    }
    if (props.seriesFields && props.seriesFields.length > 0) {
      return props.seriesFields.map((f) => ({
        id: f,
        mark: "polarArea" as const,
        key: f,
        categoryKey: catField,
        label: humanizeKey(f),
        format: fmt,
        ...(props.stackMode === "stacked" ? { stackId: "polar" } : {})
      }));
    }
    if (props.valueField === undefined && parsed.series.length > 1) {
      return parsed.series.map((s) => ({ ...s, mark: "polarArea" as const, categoryKey: catField }));
    }
    return [
      {
        id: valField,
        mark: "polarArea" as const,
        key: valField,
        categoryKey: catField,
        label: humanizeKey(valField),
        format: fmt
      }
    ];
  }, [
    props._specOverride?.series,
    props.seriesFields,
    props.valueField,
    props.stackMode,
    parsed.series,
    catField,
    valField,
    fmt
  ]);

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "polarArea",
        ...(isReversed ? { reversed: true } : {}),
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: catField },
        series: resolvedSeries
      },
    [props._specOverride, props.id, isReversed, props.title, props.description, props.data, catField, resolvedSeries]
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
        userMargin: { top: 20, right: 24, bottom: 20, left: 24 }
      }),
    [width, height]
  );

  const isMultiSeries = spec.series.length > 1;
  const effStackMode: "grouped" | "stacked" =
    props.stackMode ?? (spec.series.some((s) => Boolean(s.stackId)) ? "stacked" : "grouped");

  const seriesMeta = useMemo(
    () =>
      spec.series.map((s, sIdx) => {
        const key = typeof s.key === "string" ? s.key : valField;
        const id = s.id ?? key;
        return {
          id,
          key,
          label: s.label ?? humanizeKey(id),
          format: s.format ?? fmt,
          color: s.color ?? themeTokens.palette[sIdx % themeTokens.palette.length] ?? "#2563eb"
        };
      }),
    [spec.series, valField, fmt, themeTokens.palette]
  );

  const entries = useMemo(
    () =>
      props.data.map((d, idx) => {
        const rec = d as Record<string, unknown>;
        const cat = String(rec?.[catField] ?? `Sector ${idx + 1}`);
        const values = seriesMeta.map((sm) => {
          const raw = rec?.[sm.key];
          return isFiniteNumber(raw) ? Math.max(0, raw) : 0;
        });
        const color = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
        return { datum: d, index: idx, cat, val: values[0] ?? 0, values, color };
      }),
    [props.data, catField, seriesMeta, themeTokens.palette]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="polarArea"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={entries.length}
      seriesCount={seriesMeta.length}
      onContainerMeasure={setSize}
      resolveKeyboardItems={(idx) => {
        const e = entries[idx];
        if (!e) return null;
        return {
          xLabel: e.cat,
          px: viewport.width / 2,
          py: viewport.height / 3,
          items: seriesMeta.map((sm, sIdx) => ({
            seriesId: sm.id,
            label: isMultiSeries ? sm.label : e.cat,
            color: isMultiSeries ? sm.color : e.color,
            value: e.values[sIdx] ?? 0,
            formattedValue: formatValue(e.values[sIdx] ?? 0, sm.format)
          }))
        };
      }}
      footerSlot={(ctx) => (
        <RenderLegendBar
          items={
            isMultiSeries
              ? seriesMeta.map((sm) => ({ id: sm.id, label: sm.label, color: sm.color }))
              : entries.map((e) => ({ id: e.cat, label: e.cat, color: e.color }))
          }
          hiddenSeries={ctx.hiddenSeries}
          onToggle={ctx.toggleSeries}
          onHover={ctx.setHighlightedSeriesId}
          theme={themeTokens}
        />
      )}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const cx = viewport.plotBox.x + viewport.plotBox.width / 2;
        const cy = viewport.plotBox.y + viewport.plotBox.height / 2;
        const outerR = Math.max(
          28,
          Math.min(viewport.plotBox.width * 0.36, viewport.plotBox.height * 0.42)
        );
        const innerRatio =
          props.innerRadiusRatio ??
          props._specOverride?.innerRadiusRatio ??
          (isReversed ? 0.16 : 0);
        const innerBase = outerR * Math.max(0, Math.min(0.75, innerRatio));
        const spanR = Math.max(8, outerR - innerBase);
        const ringFracs = [0.25, 0.5, 0.75, 1] as const;

        if (!isMultiSeries) {
          const singleSeries = seriesMeta[0]!;
          const visible = entries.filter((e) => !ctx.hiddenSeries.has(e.cat));
          const maxVal = Math.max(1e-9, ...visible.map((e) => e.val));
          const angleStep = visible.length > 0 ? (Math.PI * 2) / visible.length : Math.PI * 2;

          return (
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${Number(cx.toFixed(2))},${Number(cy.toFixed(2))})`}
            >
              {/* Concentric polar grid rings & value labels */}
              {ringFracs.map((f) => {
                const r = innerBase + spanR * f;
                const labelVal = isReversed ? maxVal * (1 - f) : maxVal * f;
                return (
                  <g key={`polar-ring-${f}`}>
                    <circle
                      cx={0}
                      cy={0}
                      r={Number(r.toFixed(2))}
                      fill="none"
                      stroke={themeTokens.gridColor}
                      strokeDasharray={f < 1 ? "3 3" : undefined}
                      strokeWidth={1}
                    />
                    <text
                      x={4}
                      y={Number((-r + 10).toFixed(1))}
                      fill={themeTokens.mutedForeground}
                      fontSize={9.5}
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {formatValue(labelVal, fmt)}
                    </text>
                  </g>
                );
              })}

              {/* Equal-angle wedges */}
              <g data-glimmer-role="series" data-glimmer-series={singleSeries.id} data-glimmer-mark="polarArea">
                {visible.map((item, vIdx) => {
                  const startAngle = vIdx * angleStep;
                  const endAngle = (vIdx + 1) * angleStep;
                  const frac = item.val / maxVal;
                  const r0 = isReversed ? Math.min(outerR - 3, outerR - frac * spanR) : innerBase;
                  const r1 = isReversed ? outerR : Math.max(innerBase + 4, innerBase + frac * spanR);
                  const d = arcPath({
                    innerRadius: r0,
                    outerRadius: r1,
                    startAngle,
                    endAngle,
                    padAngle: visible.length > 1 ? 0.015 : 0
                  });
                  const midAngle = (startAngle + endAngle) / 2 - Math.PI / 2;
                  const lblR = outerR + 14;
                  const lx = Math.cos(midAngle) * lblR;
                  const ly = Math.sin(midAngle) * lblR;
                  const isActive = ctx.highlightedSeriesId === item.cat;
                  const midR = (r0 + r1) / 2;

                  return (
                    <g key={item.cat}>
                      <path
                        data-glimmer-role="datum"
                        data-glimmer-series={singleSeries.id}
                        data-glimmer-index={item.index}
                        data-glimmer-x={item.cat}
                        data-glimmer-y={item.val}
                        d={d}
                        fill={item.color}
                        fillOpacity={isActive ? 0.96 : 0.8}
                        stroke={themeTokens.background}
                        strokeWidth={1.6}
                        style={{ cursor: "pointer" }}
                        onPointerMove={() =>
                          ctx.setInteraction({
                            mode: "hovering",
                            activeIndex: item.index,
                            focusedSeriesIndex: 0,
                            activeXLabel: item.cat,
                            pointerX: cx + Math.cos(midAngle) * midR,
                            pointerY: cy + Math.sin(midAngle) * midR,
                            items: [
                              {
                                seriesId: singleSeries.id,
                                label: item.cat,
                                color: item.color,
                                value: item.val,
                                formattedValue: formatValue(item.val, fmt)
                              }
                            ]
                          })
                        }
                        onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                      />
                      {props.showLabels !== false && outerR >= 44 ? (
                        <text
                          x={Number(lx.toFixed(1))}
                          y={Number((ly + 3.5).toFixed(1))}
                          textAnchor={Math.abs(lx) < 8 ? "middle" : lx > 0 ? "start" : "end"}
                          fill={themeTokens.mutedForeground}
                          fontSize={10.5}
                          fontWeight={500}
                        >
                          {item.cat}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </g>
            </g>
          );
        }

        // Multi-series Nightingale (grouped angular sub-wedges or stacked radial wedges)
        const visibleSeries = seriesMeta
          .map((sm, sIdx) => ({ ...sm, sIdx }))
          .filter((sm) => !ctx.hiddenSeries.has(sm.id));
        const maxVal =
          effStackMode === "stacked"
            ? Math.max(
                1e-9,
                ...entries.map((e) => visibleSeries.reduce((acc, vs) => acc + (e.values[vs.sIdx] ?? 0), 0))
              )
            : Math.max(
                1e-9,
                ...entries.flatMap((e) => visibleSeries.map((vs) => e.values[vs.sIdx] ?? 0))
              );
        const angleStep = entries.length > 0 ? (Math.PI * 2) / entries.length : Math.PI * 2;

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
            transform={`translate(${Number(cx.toFixed(2))},${Number(cy.toFixed(2))})`}
          >
            {/* Concentric polar grid rings */}
            {ringFracs.map((f) => {
              const r = innerBase + spanR * f;
              const labelVal = isReversed ? maxVal * (1 - f) : maxVal * f;
              return (
                <g key={`polar-ring-${f}`}>
                  <circle
                    cx={0}
                    cy={0}
                    r={Number(r.toFixed(2))}
                    fill="none"
                    stroke={themeTokens.gridColor}
                    strokeDasharray={f < 1 ? "3 3" : undefined}
                    strokeWidth={1}
                  />
                  <text
                    x={4}
                    y={Number((-r + 10).toFixed(1))}
                    fill={themeTokens.mutedForeground}
                    fontSize={9.5}
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {formatValue(labelVal, fmt)}
                  </text>
                </g>
              );
            })}

            {/* Category perimeter labels */}
            {props.showLabels !== false && outerR >= 44
              ? entries.map((entry, idx) => {
                  const midAngle = (idx + 0.5) * angleStep - Math.PI / 2;
                  const lblR = outerR + 14;
                  const lx = Math.cos(midAngle) * lblR;
                  const ly = Math.sin(midAngle) * lblR;
                  return (
                    <text
                      key={`lbl-${entry.cat}`}
                      x={Number(lx.toFixed(1))}
                      y={Number((ly + 3.5).toFixed(1))}
                      textAnchor={Math.abs(lx) < 8 ? "middle" : lx > 0 ? "start" : "end"}
                      fill={themeTokens.mutedForeground}
                      fontSize={10.5}
                      fontWeight={500}
                    >
                      {entry.cat}
                    </text>
                  );
                })
              : null}

            {/* Series wedges */}
            {visibleSeries.map((vs, vPos) => {
              const isHighlighted = ctx.highlightedSeriesId === vs.id;
              return (
                <g key={vs.id} data-glimmer-role="series" data-glimmer-series={vs.id} data-glimmer-mark="polarArea">
                  {entries.map((entry, idx) => {
                    const val = entry.values[vs.sIdx] ?? 0;
                    const catStart = idx * angleStep;
                    const catEnd = (idx + 1) * angleStep;
                    let startAngle = catStart;
                    let endAngle = catEnd;
                    let r0 = innerBase;
                    let r1 = outerR;

                    if (effStackMode === "grouped") {
                      const pad = entries.length > 1 ? angleStep * 0.06 : 0;
                      const usable = Math.max(0.01, angleStep - pad);
                      const subStep = usable / Math.max(1, visibleSeries.length);
                      startAngle = catStart + pad / 2 + vPos * subStep;
                      endAngle = startAngle + subStep;
                      const frac = val / maxVal;
                      r0 = isReversed ? Math.min(outerR - 2, outerR - frac * spanR) : innerBase;
                      r1 = isReversed ? outerR : Math.max(innerBase + 2, innerBase + frac * spanR);
                    } else {
                      let prevSum = 0;
                      for (let k = 0; k < vPos; k++) {
                        prevSum += entry.values[visibleSeries[k]!.sIdx] ?? 0;
                      }
                      const f0 = prevSum / maxVal;
                      const f1 = (prevSum + val) / maxVal;
                      if (f1 <= f0 + 1e-5) return null;
                      r0 = isReversed ? outerR - f1 * spanR : innerBase + f0 * spanR;
                      r1 = isReversed ? outerR - f0 * spanR : innerBase + f1 * spanR;
                    }

                    const d = arcPath({
                      innerRadius: Math.max(0, r0),
                      outerRadius: Math.max(r0 + 1, r1),
                      startAngle,
                      endAngle,
                      padAngle: effStackMode === "stacked" && entries.length > 1 ? 0.012 : 0.004
                    });
                    const midAngle = (startAngle + endAngle) / 2 - Math.PI / 2;
                    const midR = (r0 + r1) / 2;

                    return (
                      <path
                        key={`${vs.id}-${entry.cat}`}
                        data-glimmer-role="datum"
                        data-glimmer-series={vs.id}
                        data-glimmer-index={entry.index}
                        data-glimmer-x={entry.cat}
                        data-glimmer-y={val}
                        d={d}
                        fill={vs.color}
                        fillOpacity={isHighlighted ? 0.96 : 0.82}
                        stroke={themeTokens.background}
                        strokeWidth={1.2}
                        style={{ cursor: "pointer" }}
                        onPointerMove={() =>
                          ctx.setInteraction({
                            mode: "hovering",
                            activeIndex: entry.index,
                            focusedSeriesIndex: vs.sIdx,
                            activeXLabel: entry.cat,
                            pointerX: cx + Math.cos(midAngle) * midR,
                            pointerY: cy + Math.sin(midAngle) * midR,
                            items: visibleSeries.map((s) => ({
                              seriesId: s.id,
                              label: s.label,
                              color: s.color,
                              value: entry.values[s.sIdx] ?? 0,
                              formattedValue: formatValue(entry.values[s.sIdx] ?? 0, s.format)
                            }))
                          })
                        }
                        onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                      />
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

export function NightingaleChart<TDatum = Record<string, unknown>>(
  props: PolarAreaChartProps<TDatum>
): React.ReactElement {
  return <PolarAreaChart {...props} />;
}

/* ============================================================================
 * 8. RadialColumnChart — Discrete Angular Columns around a Polar Inner Ring
 * ========================================================================== */

export interface RadialColumnChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly categoryField?: (keyof TDatum & string) | string;
  readonly valueField?: (keyof TDatum & string) | string;
  readonly seriesFields?: readonly ((keyof TDatum & string) | string)[];
  readonly stackMode?: "grouped" | "stacked" | "normalized";
  readonly innerRadiusRatio?: number;
  readonly columnWidthRatio?: number;
  readonly reversed?: boolean;
  readonly showLabels?: boolean;
  readonly format?: ValueFormatPreset;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly children?: React.ReactNode;
  readonly _specOverride?: ChartSpec<TDatum>;
}

export function RadialColumnChart<TDatum = Record<string, unknown>>(
  props: RadialColumnChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const parsed = useMemo(
    () => parseCartesianChildren(props.children, "radialColumn", props.data),
    [props.children, props.data]
  );

  const firstRow = props.data[0] as Record<string, unknown> | undefined;
  const catField =
    props.categoryField ??
    props._specOverride?.series[0]?.categoryKey ??
    props._specOverride?.x?.field ??
    parsed.x?.field ??
    (firstRow
      ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "name"
      : "name");

  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : firstRow
        ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "number") ?? "value"
        : "value");

  const fmt = props.format ?? props._specOverride?.series[0]?.format ?? "compact";
  const isReversed = props.reversed ?? props._specOverride?.reversed ?? false;
  const innerRatio = Math.max(
    0.1,
    Math.min(0.75, props.innerRadiusRatio ?? props._specOverride?.innerRadiusRatio ?? 0.28)
  );
  const colWidthRatio = Math.max(0.15, Math.min(0.96, props.columnWidthRatio ?? 0.68));

  const resolvedSeries = useMemo(() => {
    if (props._specOverride?.series && props._specOverride.series.length > 0) {
      return props._specOverride.series;
    }
    if (props.seriesFields && props.seriesFields.length > 0) {
      return props.seriesFields.map((f) => ({
        id: f,
        mark: "radialColumn" as const,
        key: f,
        categoryKey: catField,
        label: humanizeKey(f),
        format: fmt,
        ...(props.stackMode === "stacked" || props.stackMode === "normalized"
          ? { stackId: "radialCol" }
          : {}),
        ...(props.stackMode === "normalized" ? { stackOffset: "expand" as const } : {})
      }));
    }
    if (props.valueField === undefined && parsed.series.length > 0 && React.Children.count(props.children) > 0) {
      return parsed.series.map((s) => ({ ...s, mark: "radialColumn" as const, categoryKey: catField }));
    }
    return [
      {
        id: valField,
        mark: "radialColumn" as const,
        key: valField,
        categoryKey: catField,
        label: humanizeKey(valField),
        format: fmt
      }
    ];
  }, [
    props._specOverride?.series,
    props.seriesFields,
    props.valueField,
    props.stackMode,
    props.children,
    parsed.series,
    catField,
    valField,
    fmt
  ]);

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "radialColumn",
        ...(isReversed ? { reversed: true } : {}),
        ...(props.innerRadiusRatio !== undefined ? { innerRadiusRatio: innerRatio } : {}),
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: catField },
        series: resolvedSeries
      },
    [
      props._specOverride,
      props.id,
      isReversed,
      props.innerRadiusRatio,
      innerRatio,
      props.title,
      props.description,
      props.data,
      catField,
      resolvedSeries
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
        userMargin: { top: 20, right: 24, bottom: 20, left: 24 }
      }),
    [width, height]
  );

  const isMultiSeries = spec.series.length > 1;
  const effStackMode: "grouped" | "stacked" | "normalized" =
    props.stackMode ??
    (spec.series.some((s) => s.stackOffset === "expand")
      ? "normalized"
      : spec.series.some((s) => Boolean(s.stackId))
        ? "stacked"
        : "grouped");

  const seriesMeta = useMemo(
    () =>
      spec.series.map((s, sIdx) => {
        const key = typeof s.key === "string" ? s.key : valField;
        const id = s.id ?? key;
        return {
          id,
          key,
          label: s.label ?? humanizeKey(id),
          format: s.format ?? fmt,
          color: s.color ?? themeTokens.palette[sIdx % themeTokens.palette.length] ?? "#2563eb"
        };
      }),
    [spec.series, valField, fmt, themeTokens.palette]
  );

  const entries = useMemo(
    () =>
      props.data.map((d, idx) => {
        const rec = d as Record<string, unknown>;
        const cat = String(rec?.[catField] ?? `Col ${idx + 1}`);
        const values = seriesMeta.map((sm) => {
          const raw = rec?.[sm.key];
          return isFiniteNumber(raw) ? Math.max(0, raw) : 0;
        });
        const catColor = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
        return { index: idx, cat, values, catColor };
      }),
    [props.data, catField, seriesMeta, themeTokens.palette]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="radialColumn"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={entries.length}
      seriesCount={seriesMeta.length}
      onContainerMeasure={setSize}
      resolveKeyboardItems={(idx) => {
        const e = entries[idx];
        if (!e) return null;
        return {
          xLabel: e.cat,
          px: viewport.width / 2,
          py: viewport.height / 3,
          items: seriesMeta.map((sm, sIdx) => ({
            seriesId: sm.id,
            label: isMultiSeries ? sm.label : e.cat,
            color: isMultiSeries ? sm.color : e.catColor,
            value: e.values[sIdx] ?? 0,
            formattedValue: formatValue(e.values[sIdx] ?? 0, sm.format)
          }))
        };
      }}
      footerSlot={(ctx) => (
        <RenderLegendBar
          items={
            isMultiSeries
              ? seriesMeta.map((sm) => ({ id: sm.id, label: sm.label, color: sm.color }))
              : entries.map((e) => ({ id: e.cat, label: e.cat, color: e.catColor }))
          }
          hiddenSeries={ctx.hiddenSeries}
          onToggle={ctx.toggleSeries}
          onHover={ctx.setHighlightedSeriesId}
          theme={themeTokens}
        />
      )}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const cx = viewport.plotBox.x + viewport.plotBox.width / 2;
        const cy = viewport.plotBox.y + viewport.plotBox.height / 2;
        const outerR = Math.max(
          32,
          Math.min(viewport.plotBox.width * 0.36, viewport.plotBox.height * 0.42)
        );
        const innerR = outerR * innerRatio;
        const spanR = Math.max(8, outerR - innerR);

        const visibleSeries = isMultiSeries
          ? seriesMeta
              .map((sm, sIdx) => ({ ...sm, sIdx }))
              .filter((sm) => !ctx.hiddenSeries.has(sm.id))
          : seriesMeta.map((sm, sIdx) => ({ ...sm, sIdx }));

        const visibleEntries = isMultiSeries
          ? entries
          : entries.filter((e) => !ctx.hiddenSeries.has(e.cat));

        const maxVal =
          effStackMode === "stacked"
            ? Math.max(
                1e-9,
                ...visibleEntries.map((e) =>
                  visibleSeries.reduce((acc, vs) => acc + (e.values[vs.sIdx] ?? 0), 0)
                )
              )
            : Math.max(
                1e-9,
                ...visibleEntries.flatMap((e) => visibleSeries.map((vs) => e.values[vs.sIdx] ?? 0))
              );

        const nCats = Math.max(1, visibleEntries.length);
        const catStep = (Math.PI * 2) / nCats;
        const ringFracs = [0, 0.33, 0.66, 1] as const;

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
            transform={`translate(${Number(cx.toFixed(2))},${Number(cy.toFixed(2))})`}
          >
            {/* Concentric rings including hollow inner base circle */}
            {ringFracs.map((f) => {
              const r = innerR + spanR * f;
              return (
                <circle
                  key={`rc-ring-${f}`}
                  cx={0}
                  cy={0}
                  r={Number(r.toFixed(2))}
                  fill="none"
                  stroke={f === 0 ? themeTokens.axisColor : themeTokens.gridColor}
                  strokeDasharray={f > 0 && f < 1 ? "3 3" : undefined}
                  strokeWidth={f === 0 ? 1.2 : 1}
                />
              );
            })}

            {/* Category spokes & perimeter labels */}
            {visibleEntries.map((entry, idx) => {
              const spokeAngle = idx * catStep - Math.PI / 2;
              const midAngle = (idx + 0.5) * catStep - Math.PI / 2;
              const lblR = outerR + 15;
              const lx = Math.cos(midAngle) * lblR;
              const ly = Math.sin(midAngle) * lblR;

              return (
                <g key={`spoke-${entry.cat}`}>
                  <line
                    x1={Number((Math.cos(spokeAngle) * innerR).toFixed(1))}
                    y1={Number((Math.sin(spokeAngle) * innerR).toFixed(1))}
                    x2={Number((Math.cos(spokeAngle) * outerR).toFixed(1))}
                    y2={Number((Math.sin(spokeAngle) * outerR).toFixed(1))}
                    stroke={themeTokens.gridColor}
                    strokeOpacity={0.65}
                    strokeWidth={0.9}
                  />
                  {props.showLabels !== false && outerR >= 42 ? (
                    <text
                      x={Number(lx.toFixed(1))}
                      y={Number((ly + 3.5).toFixed(1))}
                      textAnchor={Math.abs(lx) < 8 ? "middle" : lx > 0 ? "start" : "end"}
                      fill={themeTokens.mutedForeground}
                      fontSize={10.5}
                      fontWeight={500}
                    >
                      {entry.cat}
                    </text>
                  ) : null}
                </g>
              );
            })}

            {/* Discrete angular columns */}
            {visibleSeries.map((vs, vPos) => (
              <g
                key={vs.id}
                data-glimmer-role="series"
                data-glimmer-series={vs.id}
                data-glimmer-mark="radialColumn"
              >
                {visibleEntries.map((entry, cPos) => {
                  const val = entry.values[vs.sIdx] ?? 0;
                  const sectorCenter = (cPos + 0.5) * catStep;
                  const colSpan = catStep * colWidthRatio;
                  const colStart = sectorCenter - colSpan / 2;

                  let startAngle = colStart;
                  let endAngle = colStart + colSpan;
                  let r0 = innerR;
                  let r1 = outerR;

                  if (isMultiSeries && effStackMode === "grouped") {
                    const subSpan = colSpan / Math.max(1, visibleSeries.length);
                    startAngle = colStart + vPos * subSpan;
                    endAngle = startAngle + subSpan;
                    const frac = val / maxVal;
                    r0 = isReversed ? Math.min(outerR - 2, outerR - frac * spanR) : innerR;
                    r1 = isReversed ? outerR : Math.max(innerR + 2, innerR + frac * spanR);
                  } else if (isMultiSeries && (effStackMode === "stacked" || effStackMode === "normalized")) {
                    const catSum = visibleSeries.reduce((acc, s) => acc + (entry.values[s.sIdx] ?? 0), 0);
                    const denom = effStackMode === "normalized" ? Math.max(1e-9, catSum) : maxVal;
                    let prevSum = 0;
                    for (let k = 0; k < vPos; k++) {
                      prevSum += entry.values[visibleSeries[k]!.sIdx] ?? 0;
                    }
                    const f0 = prevSum / denom;
                    const f1 = (prevSum + val) / denom;
                    if (f1 <= f0 + 1e-5) return null;
                    r0 = isReversed ? outerR - f1 * spanR : innerR + f0 * spanR;
                    r1 = isReversed ? outerR - f0 * spanR : innerR + f1 * spanR;
                  } else {
                    const frac = effStackMode === "normalized" ? (val > 0 ? 1 : 0) : val / maxVal;
                    r0 = isReversed ? Math.min(outerR - 2, outerR - frac * spanR) : innerR;
                    r1 = isReversed ? outerR : Math.max(innerR + 2, innerR + frac * spanR);
                  }

                  const fillCol = isMultiSeries ? vs.color : entry.catColor;
                  const d = arcPath({
                    innerRadius: Math.max(0, r0),
                    outerRadius: Math.max(r0 + 1, r1),
                    startAngle,
                    endAngle,
                    padAngle: isMultiSeries && effStackMode === "grouped" ? 0.005 : 0
                  });
                  const midAngle = (startAngle + endAngle) / 2 - Math.PI / 2;
                  const midR = (r0 + r1) / 2;

                  return (
                    <path
                      key={`${vs.id}-${entry.cat}`}
                      data-glimmer-role="datum"
                      data-glimmer-series={vs.id}
                      data-glimmer-index={entry.index}
                      data-glimmer-x={entry.cat}
                      data-glimmer-y={val}
                      d={d}
                      fill={fillCol}
                      fillOpacity={0.88}
                      stroke={themeTokens.background}
                      strokeWidth={1}
                      style={{ cursor: "pointer" }}
                      onPointerMove={() =>
                        ctx.setInteraction({
                          mode: "hovering",
                          activeIndex: entry.index,
                          focusedSeriesIndex: vs.sIdx,
                          activeXLabel: entry.cat,
                          pointerX: cx + Math.cos(midAngle) * midR,
                          pointerY: cy + Math.sin(midAngle) * midR,
                          items: isMultiSeries
                            ? visibleSeries.map((s) => ({
                                seriesId: s.id,
                                label: s.label,
                                color: s.color,
                                value: entry.values[s.sIdx] ?? 0,
                                formattedValue: formatValue(entry.values[s.sIdx] ?? 0, s.format)
                              }))
                            : [
                                {
                                  seriesId: vs.id,
                                  label: entry.cat,
                                  color: fillCol,
                                  value: val,
                                  formattedValue: formatValue(val, vs.format)
                                }
                              ]
                        })
                      }
                      onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                    />
                  );
                })}
              </g>
            ))}
          </g>
        );
      }}
    </ChartRoot>
  );
}
