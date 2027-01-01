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

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "radar",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: angleField },
        series: parsed.series.map((s) => ({ ...s, mark: "radar" as const }))
      },
    [props._specOverride, props.id, props.title, props.description, props.data, angleField, parsed.series]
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
                      fill={col}
                      fillOpacity={0.22}
                      stroke={col}
                      strokeWidth={2}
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

export function RadialBarChart<TDatum = Record<string, unknown>>(
  props: PieChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const firstRow = props.data[0] as Record<string, unknown> | undefined;
  const catField =
    props.categoryField ??
    props._specOverride?.x?.field ??
    (firstRow ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "name" : "name");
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
        kind: "radialBar",
        ...(props.title ? { title: props.title } : {}),
        data: props.data,
        x: { field: catField },
        series: [{ id: valField, mark: "radialBar", key: valField, label: humanizeKey(valField) }]
      },
    [props._specOverride, props.id, props.title, props.data, catField, valField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? "auto"), [props.theme]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 16, right: 20, bottom: 24, left: 20 } }),
    [width, height]
  );

  const items = props.data.map((row, idx) => {
    const rec = row as Record<string, unknown>;
    const val = isFiniteNumber(rec?.[valField]) ? Math.max(0, rec[valField] as number) : 0;
    return {
      cat: String(rec?.[catField] ?? `Ring ${idx + 1}`),
      val,
      color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
    };
  });
  const maxVal = Math.max(1, ...items.map((i) => i.val));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="radialBar"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={items.length}
      seriesCount={1}
      onContainerMeasure={setSize}
    >
      {() => {
        const cx = viewport.plotBox.x + viewport.plotBox.width / 2;
        const cy = viewport.plotBox.y + viewport.plotBox.height / 2;
        const maxR = Math.max(28, Math.min(viewport.plotBox.width, viewport.plotBox.height) * 0.44);
        const minR = maxR * 0.25;
        const ringStep = (maxR - minR) / Math.max(1, items.length);

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
            transform={`translate(${Number(cx.toFixed(1))},${Number(cy.toFixed(1))})`}
          >
            <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="radialBar">
              {items.map((item, idx) => {
                const r1 = maxR - idx * ringStep;
                const r0 = Math.max(4, r1 - ringStep * 0.72);
                const sweep = (item.val / maxVal) * Math.PI * 1.5;
                const trackD = arcPath({ innerRadius: r0, outerRadius: r1, startAngle: 0, endAngle: Math.PI * 1.5 });
                const barD = arcPath({ innerRadius: r0, outerRadius: r1, startAngle: 0, endAngle: Math.max(0.02, sweep) });

                return (
                  <g key={item.cat}>
                    <path d={trackD} fill={themeTokens.gridColor} />
                    <path
                      data-glimmer-role="datum"
                      data-glimmer-series={valField}
                      data-glimmer-index={idx}
                      data-glimmer-x={item.cat}
                      data-glimmer-y={item.val}
                      d={barD}
                      fill={item.color}
                    />
                    <text
                      x={-8}
                      y={-((r0 + r1) / 2) + 3.5}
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
 * 7. PolarAreaChart — Equal-Angle / Value-Proportional Radius Nightingale Rose
 * ========================================================================== */

export function PolarAreaChart<TDatum = Record<string, unknown>>(
  props: PieChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const firstRow = props.data[0] as Record<string, unknown> | undefined;
  const catField =
    props.categoryField ??
    props._specOverride?.series[0]?.categoryKey ??
    props._specOverride?.x?.field ??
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

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "polarArea",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: catField },
        series: [
          {
            id: valField,
            mark: "polarArea",
            key: valField,
            categoryKey: catField,
            label: humanizeKey(valField),
            format: fmt
          }
        ]
      },
    [props._specOverride, props.id, props.title, props.description, props.data, catField, valField, fmt]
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

  const entries = useMemo(
    () =>
      props.data.map((d, idx) => {
        const rec = d as Record<string, unknown>;
        const cat = String(rec?.[catField] ?? `Sector ${idx + 1}`);
        const raw = rec?.[valField];
        const val = isFiniteNumber(raw) ? Math.max(0, raw) : 0;
        const color = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
        return { datum: d, index: idx, cat, val, color };
      }),
    [props.data, catField, valField, themeTokens.palette]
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
              seriesId: valField,
              label: e.cat,
              color: e.color,
              value: e.val,
              formattedValue: formatValue(e.val, fmt)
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
        const visible = entries.filter((e) => !ctx.hiddenSeries.has(e.cat));
        const maxVal = Math.max(1e-9, ...visible.map((e) => e.val));
        const cx = viewport.plotBox.x + viewport.plotBox.width / 2;
        const cy = viewport.plotBox.y + viewport.plotBox.height / 2;
        const outerR = Math.max(
          28,
          Math.min(viewport.plotBox.width * 0.36, viewport.plotBox.height * 0.42)
        );
        const angleStep = visible.length > 0 ? (Math.PI * 2) / visible.length : Math.PI * 2;
        const ringFracs = [0.25, 0.5, 0.75, 1] as const;

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
            transform={`translate(${Number(cx.toFixed(2))},${Number(cy.toFixed(2))})`}
          >
            {/* Concentric polar grid rings & value labels */}
            {ringFracs.map((f) => {
              const r = outerR * f;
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
                    {formatValue(maxVal * f, fmt)}
                  </text>
                </g>
              );
            })}

            {/* Equal-angle wedges */}
            <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="polarArea">
              {visible.map((item, vIdx) => {
                const startAngle = vIdx * angleStep;
                const endAngle = (vIdx + 1) * angleStep;
                const r = Math.max(4, (item.val / maxVal) * outerR);
                const d = arcPath({
                  innerRadius: 0,
                  outerRadius: r,
                  startAngle,
                  endAngle,
                  padAngle: visible.length > 1 ? 0.015 : 0
                });
                const midAngle = (startAngle + endAngle) / 2 - Math.PI / 2;
                const lblR = outerR + 14;
                const lx = Math.cos(midAngle) * lblR;
                const ly = Math.sin(midAngle) * lblR;
                const isActive = ctx.highlightedSeriesId === item.cat;

                return (
                  <g key={item.cat}>
                    <path
                      data-glimmer-role="datum"
                      data-glimmer-series={valField}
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
                          pointerX: cx + Math.cos(midAngle) * (r * 0.65),
                          pointerY: cy + Math.sin(midAngle) * (r * 0.65),
                          items: [
                            {
                              seriesId: valField,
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
      }}
    </ChartRoot>
  );
}
