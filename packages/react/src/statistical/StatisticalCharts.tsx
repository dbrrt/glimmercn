import React, { useMemo, useState } from "react";
import {
  areaPath,
  extent,
  formatValue,
  interpolateOklch,
  isFiniteNumber,
  kernelDensityEstimate,
  linePath,
  quantile,
  scaleBand,
  scaleLinear,
  scaleSqrt,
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
import {
  RenderGrid,
  RenderXAxis,
  RenderYAxis,
  type ComputedTick
} from "../axes/Axes.js";
import { RenderLegendBar, RenderTooltipOverlay } from "../interaction/Overlays.js";

function relaxVerticalPositions(
  items: { id: string; targetY: number }[],
  minY: number,
  maxY: number,
  minGap = 16
): Map<string, number> {
  const clone = items.map((it) => ({
    id: it.id,
    y: Math.max(minY, Math.min(maxY, it.targetY))
  }));
  clone.sort((a, b) => a.y - b.y);

  for (let i = 1; i < clone.length; i++) {
    const prev = clone[i - 1]!;
    const curr = clone[i]!;
    if (curr.y < prev.y + minGap) {
      curr.y = prev.y + minGap;
    }
  }
  if (clone.length > 0 && clone[clone.length - 1]!.y > maxY) {
    clone[clone.length - 1]!.y = maxY;
    for (let i = clone.length - 2; i >= 0; i--) {
      const next = clone[i + 1]!;
      const curr = clone[i]!;
      if (curr.y > next.y - minGap) {
        curr.y = Math.max(minY, next.y - minGap);
      }
    }
  }
  return new Map(clone.map((c) => [c.id, c.y]));
}

/* ============================================================================
 * 1. BubbleChart — Multivariate X / Y / Area-Proportional Size + Category
 * ========================================================================== */

export interface BubbleChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly xField?: (keyof TDatum & string) | string;
  readonly yField?: (keyof TDatum & string) | string;
  readonly sizeField?: (keyof TDatum & string) | string;
  readonly categoryField?: (keyof TDatum & string) | string;
  readonly labelField?: (keyof TDatum & string) | string;
  readonly xLabel?: string;
  readonly yLabel?: string;
  readonly xFormat?: ValueFormatPreset;
  readonly yFormat?: ValueFormatPreset;
  readonly sizeFormat?: ValueFormatPreset;
  readonly minRadius?: number;
  readonly maxRadius?: number;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

export function BubbleChart<TDatum = Record<string, unknown>>(
  props: BubbleChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 350 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const s0 = props._specOverride?.series[0];
  const xField = props.xField ?? props._specOverride?.x?.field ?? "x";
  const yField =
    props.yField ?? (typeof s0?.key === "string" ? s0.key : "y");
  const sizeField = props.sizeField ?? s0?.sizeKey ?? "size";
  const catField = props.categoryField ?? s0?.categoryKey;
  const lblField = props.labelField ?? "name";

  const xFmt = props.xFormat ?? props._specOverride?.x?.format ?? "compact";
  const rawY = props._specOverride?.y;
  const yAxisFmt = rawY
    ? Array.isArray(rawY)
      ? (rawY as readonly { readonly format?: ValueFormatPreset }[])[0]?.format
      : (rawY as { readonly format?: ValueFormatPreset }).format
    : undefined;
  const yFmt = props.yFormat ?? s0?.format ?? yAxisFmt ?? "compact";
  const sizeFmt = props.sizeFormat ?? "compact";
  const minR = props.minRadius ?? s0?.minRadius ?? 5;
  const maxR = props.maxRadius ?? s0?.maxRadius ?? 26;

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "bubble",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: {
          field: xField,
          ...(props.xLabel ? { label: props.xLabel } : {}),
          format: xFmt
        },
        ...(props.yLabel ? { y: { label: props.yLabel, format: yFmt } } : {}),
        series: [
          {
            id: yField,
            mark: "bubble",
            key: yField,
            sizeKey: sizeField,
            ...(catField ? { categoryKey: catField } : {}),
            label: humanizeKey(yField),
            format: yFmt,
            minRadius: minR,
            maxRadius: maxR
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      props.data,
      xField,
      props.xLabel,
      xFmt,
      props.yLabel,
      yFmt,
      yField,
      sizeField,
      catField,
      minR,
      maxR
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

  const points = useMemo(() => {
    const groups: string[] = [];
    const parsed = props.data
      .map((row, idx) => {
        const rec = row as Record<string, unknown>;
        const xv = rec?.[xField];
        const yv = rec?.[yField];
        const zv = rec?.[sizeField];
        if (!isFiniteNumber(xv) || !isFiniteNumber(yv)) return null;
        const sv = isFiniteNumber(zv) ? Math.max(0, zv) : 1;
        const grp = catField && rec?.[catField] !== undefined ? String(rec[catField]) : humanizeKey(yField);
        if (!groups.includes(grp)) groups.push(grp);
        const name =
          rec?.[lblField] !== undefined
            ? String(rec[lblField])
            : catField && rec?.[catField] !== undefined
              ? `${String(rec[catField])} #${idx + 1}`
              : `Point ${idx + 1}`;
        return { index: idx, x: xv, y: yv, size: sv, group: grp, name };
      })
      .filter((p): p is NonNullable<typeof p> => p !== null);

    return { parsed, groups };
  }, [props.data, xField, yField, sizeField, catField, lblField]);

  const xLabelResolved = props.xLabel ?? spec.x?.label;
  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        hasLeftAxis: true,
        hasBottomAxis: true,
        hasBottomAxisLabel: Boolean(xLabelResolved),
        maxLeftTickChars: 6
      }),
    [width, height, xLabelResolved]
  );

  const groupColors = useMemo(
    () =>
      new Map(
        points.groups.map((g, i) => [
          g,
          themeTokens.palette[i % themeTokens.palette.length] ?? "#2563eb"
        ])
      ),
    [points.groups, themeTokens.palette]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="bubble"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={points.parsed.length}
      seriesCount={Math.max(1, points.groups.length)}
      onContainerMeasure={setSize}
      footerSlot={(ctx) =>
        points.groups.length > 1 ? (
          <RenderLegendBar
            items={points.groups.map((g) => ({
              id: g,
              label: g,
              color: groupColors.get(g) ?? "#2563eb"
            }))}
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
        const visiblePts = points.parsed.filter((p) => !ctx.hiddenSeries.has(p.group));
        const xExt = extent(visiblePts, (p) => p.x) ?? [0, 100];
        const yExt = extent(visiblePts, (p) => p.y) ?? [0, 100];
        const zExt = extent(visiblePts, (p) => p.size) ?? [0, 100];

        const padX = (xExt[1] - xExt[0]) * 0.08 || 1;
        const padY = (yExt[1] - yExt[0]) * 0.1 || 1;

        const xScale = scaleLinear({
          domain: [xExt[0] - padX, xExt[1] + padX],
          range: [0, viewport.plotBox.width],
          nice: true
        });
        const yScale = scaleLinear({
          domain: [yExt[0] - padY, yExt[1] + padY],
          range: [viewport.plotBox.height, 0],
          nice: true
        });
        const rScale = scaleSqrt({
          domain: [0, Math.max(1e-6, zExt[1])],
          range: [minR, maxR],
          clamp: true
        });

        const xTicks: ComputedTick[] = xScale.ticks(6).map((v) => ({
          key: String(v),
          coord: xScale(v),
          label: formatValue(v, xFmt)
        }));
        const yTicks: ComputedTick[] = yScale.ticks(5).map((v) => ({
          key: String(v),
          coord: yScale(v),
          label: formatValue(v, yFmt)
        }));

        // Paint larger bubbles first so smaller bubbles remain hoverable on top
        const paintOrder = [...visiblePts].sort((a, b) => b.size - a.size);

        return (
          <>
            <RenderGrid
              plotBox={viewport.plotBox}
              xTicks={xTicks}
              yTicks={yTicks}
              horizontal={true}
              vertical={true}
              theme={themeTokens}
            />
            <RenderXAxis
              plotBox={viewport.plotBox}
              ticks={xTicks}
              domainLabel={`${xScale.domain()[0]}..${xScale.domain()[1]}`}
              {...(xLabelResolved ? { axisLabel: xLabelResolved } : {})}
              theme={themeTokens}
            />
            <RenderYAxis
              plotBox={viewport.plotBox}
              orientation="left"
              ticks={yTicks}
              domainLabel={`${yScale.domain()[0]}..${yScale.domain()[1]}`}
              theme={themeTokens}
            />
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
            >
              <g data-glimmer-role="series" data-glimmer-series={yField} data-glimmer-mark="bubble">
                {paintOrder.map((pt) => {
                  const cx = xScale(pt.x);
                  const cy = yScale(pt.y);
                  const r = rScale(pt.size);
                  const col = groupColors.get(pt.group) ?? "#2563eb";
                  const dimmed =
                    ctx.highlightedSeriesId !== null && ctx.highlightedSeriesId !== pt.group;

                  return (
                    <circle
                      key={`bub-${pt.index}`}
                      data-glimmer-role="datum"
                      data-glimmer-series={pt.group}
                      data-glimmer-index={pt.index}
                      data-glimmer-x={pt.x}
                      data-glimmer-y={pt.y}
                      cx={Number(cx.toFixed(2))}
                      cy={Number(cy.toFixed(2))}
                      r={Number(r.toFixed(2))}
                      fill={col}
                      fillOpacity={dimmed ? 0.14 : 0.45}
                      stroke={col}
                      strokeOpacity={dimmed ? 0.3 : 0.95}
                      strokeWidth={1.6}
                      style={{ cursor: "pointer" }}
                      onPointerMove={() =>
                        ctx.setInteraction({
                          mode: "hovering",
                          activeIndex: pt.index,
                          focusedSeriesIndex: 0,
                          activeXLabel: pt.name,
                          pointerX: viewport.plotBox.x + cx,
                          pointerY: viewport.plotBox.y + cy,
                          items: [
                            {
                              seriesId: "x",
                              label: humanizeKey(xField),
                              color: col,
                              value: pt.x,
                              formattedValue: formatValue(pt.x, xFmt)
                            },
                            {
                              seriesId: "y",
                              label: humanizeKey(yField),
                              color: col,
                              value: pt.y,
                              formattedValue: formatValue(pt.y, yFmt)
                            },
                            {
                              seriesId: "size",
                              label: humanizeKey(sizeField),
                              color: col,
                              value: pt.size,
                              formattedValue: formatValue(pt.size, sizeFmt)
                            }
                          ]
                        })
                      }
                      onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                    />
                  );
                })}
              </g>
            </g>
          </>
        );
      }}
    </ChartRoot>
  );
}

/* ============================================================================
 * 2. LollipopChart — High-Data-Ink Ranked Stem & Dot Comparison
 * ========================================================================== */

export interface LollipopChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly categoryField?: (keyof TDatum & string) | string;
  readonly valueField?: (keyof TDatum & string) | string;
  readonly layout?: "vertical" | "horizontal";
  readonly format?: ValueFormatPreset;
  readonly color?: string;
  readonly dotRadius?: number;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

export function LollipopChart<TDatum = Record<string, unknown>>(
  props: LollipopChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const firstRow = props.data[0] as Record<string, unknown> | undefined;
  const catField =
    props.categoryField ??
    props._specOverride?.x?.field ??
    (firstRow ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "category" : "category");
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : firstRow
        ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "number") ?? "value"
        : "value");
  const layout = props.layout ?? props._specOverride?.layout ?? "horizontal";
  const fmt = props.format ?? props._specOverride?.series[0]?.format ?? "compact";
  const dotR = props.dotRadius ?? props._specOverride?.series[0]?.radius ?? 5.5;

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "lollipop",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        layout,
        data: props.data,
        x: { field: catField },
        series: [
          {
            id: valField,
            mark: "lollipop",
            key: valField,
            label: humanizeKey(valField),
            format: fmt,
            ...(props.color ? { color: props.color } : {})
          }
        ]
      },
    [props._specOverride, props.id, props.title, props.description, layout, props.data, catField, valField, fmt, props.color]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const items = useMemo(
    () =>
      props.data.map((row, idx) => {
        const rec = row as Record<string, unknown>;
        const cat = String(rec?.[catField] ?? `Item ${idx + 1}`);
        const raw = rec?.[valField];
        const val = isFiniteNumber(raw) ? raw : 0;
        return { index: idx, cat, val };
      }),
    [props.data, catField, valField]
  );

  const maxCatChars = items.reduce((m, it) => Math.max(m, it.cat.length), 4);
  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        hasLeftAxis: true,
        hasBottomAxis: true,
        maxLeftTickChars: layout === "horizontal" ? Math.min(16, maxCatChars) : 6,
        maxBottomTickChars: layout === "vertical" ? maxCatChars : 6
      }),
    [width, height, layout, maxCatChars]
  );

  const color = props.color ?? spec.series[0]?.color ?? themeTokens.palette[0] ?? "#2563eb";

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="lollipop"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={items.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const vals = items.map((i) => i.val);
        const minV = Math.min(0, ...vals);
        const maxV = Math.max(0, ...vals, 1);

        if (layout === "horizontal") {
          const yBand = scaleBand({
            domain: items.map((i) => `${i.cat}__${i.index}`),
            range: [0, viewport.plotBox.height],
            paddingInner: 0.35,
            paddingOuter: 0.2
          });
          const xScale = scaleLinear({
            domain: [minV, maxV * 1.06],
            range: [0, viewport.plotBox.width],
            nice: true
          });
          const xTicks: ComputedTick[] = xScale.ticks(5).map((v) => ({
            key: String(v),
            coord: xScale(v),
            label: formatValue(v, fmt)
          }));
          const yTicks: ComputedTick[] = items.map((it) => ({
            key: `${it.cat}__${it.index}`,
            coord: yBand.center(`${it.cat}__${it.index}`) ?? 0,
            label: it.cat
          }));
          const zeroX = xScale(0);

          return (
            <>
              <RenderGrid
                plotBox={viewport.plotBox}
                xTicks={xTicks}
                yTicks={yTicks}
                horizontal={false}
                vertical={true}
                theme={themeTokens}
              />
              <RenderXAxis
                plotBox={viewport.plotBox}
                ticks={xTicks}
                domainLabel={`${xScale.domain()[0]}..${xScale.domain()[1]}`}
                theme={themeTokens}
              />
              <RenderYAxis
                plotBox={viewport.plotBox}
                orientation="left"
                ticks={yTicks}
                domainLabel={`${items[0]?.cat ?? ""}..${items[items.length - 1]?.cat ?? ""}`}
                theme={themeTokens}
              />
              <g
                data-glimmer-role="plot-area"
                data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
                transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
              >
                <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="lollipop">
                  {items.map((it) => {
                    const cy = yBand.center(`${it.cat}__${it.index}`) ?? 0;
                    const cx = xScale(it.val);
                    return (
                      <g
                        key={`lol-${it.index}`}
                        style={{ cursor: "pointer" }}
                        onPointerMove={() =>
                          ctx.setInteraction({
                            mode: "hovering",
                            activeIndex: it.index,
                            focusedSeriesIndex: 0,
                            activeXLabel: it.cat,
                            pointerX: viewport.plotBox.x + cx,
                            pointerY: viewport.plotBox.y + cy,
                            items: [
                              {
                                seriesId: valField,
                                label: humanizeKey(valField),
                                color,
                                value: it.val,
                                formattedValue: formatValue(it.val, fmt)
                              }
                            ]
                          })
                        }
                        onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                      >
                        <line
                          x1={Number(zeroX.toFixed(2))}
                          y1={Number(cy.toFixed(2))}
                          x2={Number(cx.toFixed(2))}
                          y2={Number(cy.toFixed(2))}
                          stroke={color}
                          strokeOpacity={0.75}
                          strokeWidth={2.2}
                        />
                        <circle
                          data-glimmer-role="datum"
                          data-glimmer-series={valField}
                          data-glimmer-index={it.index}
                          data-glimmer-x={it.cat}
                          data-glimmer-y={it.val}
                          cx={Number(cx.toFixed(2))}
                          cy={Number(cy.toFixed(2))}
                          r={dotR}
                          fill={color}
                          stroke={themeTokens.background}
                          strokeWidth={1.6}
                        />
                      </g>
                    );
                  })}
                </g>
              </g>
            </>
          );
        }

        const xBand = scaleBand({
          domain: items.map((i) => `${i.cat}__${i.index}`),
          range: [0, viewport.plotBox.width],
          paddingInner: 0.35,
          paddingOuter: 0.2
        });
        const yScale = scaleLinear({
          domain: [minV, maxV * 1.08],
          range: [viewport.plotBox.height, 0],
          nice: true
        });
        const xTicks: ComputedTick[] = items.map((it) => ({
          key: `${it.cat}__${it.index}`,
          coord: xBand.center(`${it.cat}__${it.index}`) ?? 0,
          label: it.cat
        }));
        const yTicks: ComputedTick[] = yScale.ticks(5).map((v) => ({
          key: String(v),
          coord: yScale(v),
          label: formatValue(v, fmt)
        }));
        const zeroY = yScale(0);

        return (
          <>
            <RenderGrid
              plotBox={viewport.plotBox}
              xTicks={xTicks}
              yTicks={yTicks}
              horizontal={true}
              vertical={false}
              theme={themeTokens}
            />
            <RenderXAxis
              plotBox={viewport.plotBox}
              ticks={xTicks}
              domainLabel={`${items[0]?.cat ?? ""}..${items[items.length - 1]?.cat ?? ""}`}
              theme={themeTokens}
            />
            <RenderYAxis
              plotBox={viewport.plotBox}
              orientation="left"
              ticks={yTicks}
              domainLabel={`${yScale.domain()[0]}..${yScale.domain()[1]}`}
              theme={themeTokens}
            />
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
            >
              <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="lollipop">
                {items.map((it) => {
                  const cx = xBand.center(`${it.cat}__${it.index}`) ?? 0;
                  const cy = yScale(it.val);
                  return (
                    <g
                      key={`lol-${it.index}`}
                      style={{ cursor: "pointer" }}
                      onPointerMove={() =>
                        ctx.setInteraction({
                          mode: "hovering",
                          activeIndex: it.index,
                          focusedSeriesIndex: 0,
                          activeXLabel: it.cat,
                          pointerX: viewport.plotBox.x + cx,
                          pointerY: viewport.plotBox.y + cy,
                          items: [
                            {
                              seriesId: valField,
                              label: humanizeKey(valField),
                              color,
                              value: it.val,
                              formattedValue: formatValue(it.val, fmt)
                            }
                          ]
                        })
                      }
                      onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                    >
                      <line
                        x1={Number(cx.toFixed(2))}
                        y1={Number(zeroY.toFixed(2))}
                        x2={Number(cx.toFixed(2))}
                        y2={Number(cy.toFixed(2))}
                        stroke={color}
                        strokeOpacity={0.75}
                        strokeWidth={2.2}
                      />
                      <circle
                        data-glimmer-role="datum"
                        data-glimmer-series={valField}
                        data-glimmer-index={it.index}
                        data-glimmer-x={it.cat}
                        data-glimmer-y={it.val}
                        cx={Number(cx.toFixed(2))}
                        cy={Number(cy.toFixed(2))}
                        r={dotR}
                        fill={color}
                        stroke={themeTokens.background}
                        strokeWidth={1.6}
                      />
                    </g>
                  );
                })}
              </g>
            </g>
          </>
        );
      }}
    </ChartRoot>
  );
}

/* ============================================================================
 * 3. DumbbellChart — Paired Before/After Range & Delta Comparison
 * ========================================================================== */

export interface DumbbellChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly categoryField?: (keyof TDatum & string) | string;
  readonly startField?: (keyof TDatum & string) | string;
  readonly endField?: (keyof TDatum & string) | string;
  readonly startLabel?: string;
  readonly endLabel?: string;
  readonly format?: ValueFormatPreset;
  readonly startColor?: string;
  readonly endColor?: string;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

export function DumbbellChart<TDatum = Record<string, unknown>>(
  props: DumbbellChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 660, height: props.height ?? 330 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const s0 = props._specOverride?.series[0];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "category";
  const startField = props.startField ?? s0?.y0Key ?? "start";
  const endField = props.endField ?? (typeof s0?.key === "string" ? s0.key : "end");
  const startLbl = props.startLabel ?? s0?.startLabel ?? humanizeKey(startField);
  const endLbl = props.endLabel ?? s0?.endLabel ?? humanizeKey(endField);
  const fmt = props.format ?? s0?.format ?? "compact";

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "dumbbell",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: catField },
        series: [
          {
            id: endField,
            mark: "dumbbell",
            key: endField,
            y0Key: startField,
            startLabel: startLbl,
            endLabel: endLbl,
            label: `${startLbl} → ${endLbl}`,
            format: fmt
          }
        ]
      },
    [props._specOverride, props.id, props.title, props.description, props.data, catField, endField, startField, startLbl, endLbl, fmt]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const rows = useMemo(
    () =>
      props.data.map((row, idx) => {
        const rec = row as Record<string, unknown>;
        const cat = String(rec?.[catField] ?? `Row ${idx + 1}`);
        const v0 = isFiniteNumber(rec?.[startField]) ? (rec[startField] as number) : 0;
        const v1 = isFiniteNumber(rec?.[endField]) ? (rec[endField] as number) : 0;
        return { index: idx, cat, start: v0, end: v1, delta: v1 - v0 };
      }),
    [props.data, catField, startField, endField]
  );

  const maxCatChars = rows.reduce((m, r) => Math.max(m, r.cat.length), 4);
  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        hasLeftAxis: true,
        hasBottomAxis: true,
        maxLeftTickChars: Math.min(18, maxCatChars)
      }),
    [width, height, maxCatChars]
  );

  const colStart = props.startColor ?? themeTokens.palette[3] ?? "#94a3b8";
  const colEnd = props.endColor ?? themeTokens.palette[0] ?? "#2563eb";

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="dumbbell"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={2}
      onContainerMeasure={setSize}
      footerSlot={(ctx) => (
        <RenderLegendBar
          items={[
            { id: "start", label: startLbl, color: colStart },
            { id: "end", label: endLbl, color: colEnd }
          ]}
          hiddenSeries={ctx.hiddenSeries}
          onToggle={ctx.toggleSeries}
          onHover={ctx.setHighlightedSeriesId}
          theme={themeTokens}
        />
      )}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const allVals = rows.flatMap((r) => [r.start, r.end]);
        const minV = allVals.length > 0 ? Math.min(...allVals) : 0;
        const maxV = allVals.length > 0 ? Math.max(...allVals) : 100;
        const pad = (maxV - minV) * 0.08 || 5;

        const xScale = scaleLinear({
          domain: [Math.min(0, minV - pad), maxV + pad],
          range: [0, viewport.plotBox.width],
          nice: true
        });
        const yBand = scaleBand({
          domain: rows.map((r) => `${r.cat}__${r.index}`),
          range: [0, viewport.plotBox.height],
          paddingInner: 0.35,
          paddingOuter: 0.2
        });

        const xTicks: ComputedTick[] = xScale.ticks(5).map((v) => ({
          key: String(v),
          coord: xScale(v),
          label: formatValue(v, fmt)
        }));
        const yTicks: ComputedTick[] = rows.map((r) => ({
          key: `${r.cat}__${r.index}`,
          coord: yBand.center(`${r.cat}__${r.index}`) ?? 0,
          label: r.cat
        }));

        const hideStart = ctx.hiddenSeries.has("start");
        const hideEnd = ctx.hiddenSeries.has("end");

        return (
          <>
            <RenderGrid
              plotBox={viewport.plotBox}
              xTicks={xTicks}
              yTicks={yTicks}
              horizontal={true}
              vertical={true}
              theme={themeTokens}
            />
            <RenderXAxis
              plotBox={viewport.plotBox}
              ticks={xTicks}
              domainLabel={`${xScale.domain()[0]}..${xScale.domain()[1]}`}
              theme={themeTokens}
            />
            <RenderYAxis
              plotBox={viewport.plotBox}
              orientation="left"
              ticks={yTicks}
              domainLabel={`${rows[0]?.cat ?? ""}..${rows[rows.length - 1]?.cat ?? ""}`}
              theme={themeTokens}
            />
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
            >
              <g data-glimmer-role="series" data-glimmer-series={endField} data-glimmer-mark="dumbbell">
                {rows.map((r) => {
                  const cy = yBand.center(`${r.cat}__${r.index}`) ?? 0;
                  const x0 = xScale(r.start);
                  const x1 = xScale(r.end);
                  const signPrefix = r.delta > 0 ? "+" : "";

                  return (
                    <g
                      key={`db-${r.index}`}
                      style={{ cursor: "pointer" }}
                      onPointerMove={() =>
                        ctx.setInteraction({
                          mode: "hovering",
                          activeIndex: r.index,
                          focusedSeriesIndex: 0,
                          activeXLabel: r.cat,
                          pointerX: viewport.plotBox.x + (x0 + x1) / 2,
                          pointerY: viewport.plotBox.y + cy,
                          items: [
                            {
                              seriesId: "start",
                              label: startLbl,
                              color: colStart,
                              value: r.start,
                              formattedValue: formatValue(r.start, fmt)
                            },
                            {
                              seriesId: "end",
                              label: endLbl,
                              color: colEnd,
                              value: r.end,
                              formattedValue: formatValue(r.end, fmt)
                            },
                            {
                              seriesId: "delta",
                              label: "Change",
                              color: r.delta >= 0 ? "#10b981" : "#ef4444",
                              value: r.delta,
                              formattedValue: `${signPrefix}${formatValue(r.delta, fmt)}`
                            }
                          ]
                        })
                      }
                      onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                    >
                      {!hideStart && !hideEnd ? (
                        <line
                          x1={Number(x0.toFixed(2))}
                          y1={Number(cy.toFixed(2))}
                          x2={Number(x1.toFixed(2))}
                          y2={Number(cy.toFixed(2))}
                          stroke={r.delta >= 0 ? colEnd : "#ef4444"}
                          strokeOpacity={0.55}
                          strokeWidth={3.2}
                          strokeLinecap="round"
                        />
                      ) : null}
                      {!hideStart ? (
                        <circle
                          cx={Number(x0.toFixed(2))}
                          cy={Number(cy.toFixed(2))}
                          r={5}
                          fill={colStart}
                          stroke={themeTokens.background}
                          strokeWidth={1.5}
                        />
                      ) : null}
                      {!hideEnd ? (
                        <circle
                          data-glimmer-role="datum"
                          data-glimmer-series={endField}
                          data-glimmer-index={r.index}
                          data-glimmer-x={r.cat}
                          data-glimmer-y={r.end}
                          cx={Number(x1.toFixed(2))}
                          cy={Number(cy.toFixed(2))}
                          r={5.8}
                          fill={colEnd}
                          stroke={themeTokens.background}
                          strokeWidth={1.6}
                        />
                      ) : null}
                    </g>
                  );
                })}
              </g>
            </g>
          </>
        );
      }}
    </ChartRoot>
  );
}

/* ============================================================================
 * 4. SlopeChart — Tufte Two-Period Transition Slopegraph with Relaxed Labels
 * ========================================================================== */

export interface SlopeChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly categoryField?: (keyof TDatum & string) | string;
  readonly startField?: (keyof TDatum & string) | string;
  readonly endField?: (keyof TDatum & string) | string;
  readonly startLabel?: string;
  readonly endLabel?: string;
  readonly format?: ValueFormatPreset;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

export function SlopeChart<TDatum = Record<string, unknown>>(
  props: SlopeChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const s0 = props._specOverride?.series[0];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "category";
  const startField = props.startField ?? s0?.y0Key ?? "start";
  const endField = props.endField ?? (typeof s0?.key === "string" ? s0.key : "end");
  const startLbl = props.startLabel ?? s0?.startLabel ?? humanizeKey(startField);
  const endLbl = props.endLabel ?? s0?.endLabel ?? humanizeKey(endField);
  const fmt = props.format ?? s0?.format ?? "compact";

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "slope",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: catField },
        series: [
          {
            id: endField,
            mark: "slope",
            key: endField,
            y0Key: startField,
            startLabel: startLbl,
            endLabel: endLbl,
            label: `${startLbl} → ${endLbl}`,
            format: fmt
          }
        ]
      },
    [props._specOverride, props.id, props.title, props.description, props.data, catField, endField, startField, startLbl, endLbl, fmt]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const items = useMemo(
    () =>
      props.data.map((row, idx) => {
        const rec = row as Record<string, unknown>;
        const cat = String(rec?.[catField] ?? `Item ${idx + 1}`);
        const v0 = isFiniteNumber(rec?.[startField]) ? (rec[startField] as number) : 0;
        const v1 = isFiniteNumber(rec?.[endField]) ? (rec[endField] as number) : 0;
        return {
          index: idx,
          id: `${cat}__${idx}`,
          cat,
          start: v0,
          end: v1,
          color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
        };
      }),
    [props.data, catField, startField, endField, themeTokens.palette]
  );

  const sideMargin = Math.min(
    148,
    Math.max(96, items.reduce((m, it) => Math.max(m, it.cat.length), 6) * 6.8 + 44)
  );
  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        userMargin: { top: 28, right: sideMargin, bottom: 18, left: sideMargin }
      }),
    [width, height, sideMargin]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="slope"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={items.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const visible = items.filter((it) => !ctx.hiddenSeries.has(it.cat));
        const allVals = visible.flatMap((it) => [it.start, it.end]);
        const minV = allVals.length > 0 ? Math.min(...allVals) : 0;
        const maxV = allVals.length > 0 ? Math.max(...allVals) : 100;
        const pad = (maxV - minV) * 0.1 || 5;

        const yScale = scaleLinear({
          domain: [minV - pad, maxV + pad],
          range: [viewport.plotBox.height, 0],
          nice: true
        });

        const leftRelaxed = relaxVerticalPositions(
          visible.map((it) => ({ id: it.id, targetY: yScale(it.start) })),
          6,
          viewport.plotBox.height - 6,
          16
        );
        const rightRelaxed = relaxVerticalPositions(
          visible.map((it) => ({ id: it.id, targetY: yScale(it.end) })),
          6,
          viewport.plotBox.height - 6,
          16
        );

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
            transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          >
            {/* Left & Right Period Guides */}
            <line
              x1={0}
              y1={0}
              x2={0}
              y2={viewport.plotBox.height}
              stroke={themeTokens.axisColor}
              strokeDasharray="3 3"
            />
            <line
              x1={viewport.plotBox.width}
              y1={0}
              x2={viewport.plotBox.width}
              y2={viewport.plotBox.height}
              stroke={themeTokens.axisColor}
              strokeDasharray="3 3"
            />
            <text
              x={0}
              y={-10}
              textAnchor="middle"
              fill={themeTokens.mutedForeground}
              fontSize={11.5}
              fontWeight={600}
            >
              {startLbl}
            </text>
            <text
              x={viewport.plotBox.width}
              y={-10}
              textAnchor="middle"
              fill={themeTokens.mutedForeground}
              fontSize={11.5}
              fontWeight={600}
            >
              {endLbl}
            </text>

            <g data-glimmer-role="series" data-glimmer-series={endField} data-glimmer-mark="slope">
              {visible.map((it) => {
                const y0 = yScale(it.start);
                const y1 = yScale(it.end);
                const ly = leftRelaxed.get(it.id) ?? y0;
                const ry = rightRelaxed.get(it.id) ?? y1;
                const active = ctx.interaction.activeIndex === it.index;
                const dimmed = ctx.interaction.mode !== "idle" && !active;
                const delta = it.end - it.start;
                const pct =
                  it.start !== 0 ? `${delta >= 0 ? "+" : ""}${((delta / Math.abs(it.start)) * 100).toFixed(1)}%` : "—";

                return (
                  <g
                    key={it.id}
                    opacity={dimmed ? 0.25 : 1}
                    style={{ cursor: "pointer", fontVariantNumeric: "tabular-nums" }}
                    onPointerMove={() =>
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: it.index,
                        focusedSeriesIndex: 0,
                        activeXLabel: it.cat,
                        pointerX: viewport.plotBox.x + viewport.plotBox.width / 2,
                        pointerY: viewport.plotBox.y + (y0 + y1) / 2,
                        items: [
                          {
                            seriesId: "start",
                            label: startLbl,
                            color: it.color,
                            value: it.start,
                            formattedValue: formatValue(it.start, fmt)
                          },
                          {
                            seriesId: "end",
                            label: endLbl,
                            color: it.color,
                            value: it.end,
                            formattedValue: `${formatValue(it.end, fmt)} (${pct})`
                          }
                        ]
                      })
                    }
                    onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                  >
                    <line
                      data-glimmer-role="datum"
                      data-glimmer-series={endField}
                      data-glimmer-index={it.index}
                      data-glimmer-x={it.cat}
                      data-glimmer-y={it.end}
                      x1={0}
                      y1={Number(y0.toFixed(2))}
                      x2={viewport.plotBox.width}
                      y2={Number(y1.toFixed(2))}
                      stroke={it.color}
                      strokeWidth={active ? 3 : 2.1}
                    />
                    <circle cx={0} cy={Number(y0.toFixed(2))} r={4.2} fill={it.color} />
                    <circle
                      cx={viewport.plotBox.width}
                      cy={Number(y1.toFixed(2))}
                      r={4.2}
                      fill={it.color}
                    />
                    <text
                      x={-10}
                      y={Number((ly + 3.8).toFixed(1))}
                      textAnchor="end"
                      fill={themeTokens.foreground}
                      fontSize={11}
                      fontWeight={active ? 700 : 500}
                    >
                      {`${it.cat} · ${formatValue(it.start, fmt)}`}
                    </text>
                    <text
                      x={viewport.plotBox.width + 10}
                      y={Number((ry + 3.8).toFixed(1))}
                      textAnchor="start"
                      fill={themeTokens.foreground}
                      fontSize={11}
                      fontWeight={active ? 700 : 500}
                    >
                      {`${formatValue(it.end, fmt)} · ${it.cat}`}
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

/* ============================================================================
 * 5. ViolinChart — Mirrored Gaussian KDE Distribution + IQR & Median Capsule
 * ========================================================================== */

export interface ViolinChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly categoryField?: (keyof TDatum & string) | string;
  readonly valueField?: (keyof TDatum & string) | string;
  readonly format?: ValueFormatPreset;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

function extractGroupedDistributions<TDatum>(
  data: readonly TDatum[],
  catField: string,
  valField: string
): { readonly category: string; readonly values: number[] }[] {
  const map = new Map<string, number[]>();
  for (let i = 0; i < data.length; i++) {
    const rec = data[i] as Record<string, unknown>;
    const cat = String(rec?.[catField] ?? `Group ${i + 1}`);
    const bucket = map.get(cat) ?? [];
    const raw = rec?.[valField];
    if (Array.isArray(raw)) {
      for (const v of raw) {
        if (isFiniteNumber(v)) bucket.push(v);
      }
    } else if (isFiniteNumber(raw)) {
      bucket.push(raw);
    }
    if (!map.has(cat)) map.set(cat, bucket);
  }
  return [...map.entries()]
    .filter(([, vals]) => vals.length > 0)
    .map(([category, values]) => ({ category, values }));
}

export function ViolinChart<TDatum = Record<string, unknown>>(
  props: ViolinChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 660, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const s0 = props._specOverride?.series[0];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "category";
  const valField =
    props.valueField ?? (typeof s0?.key === "string" ? s0.key : "values");
  const fmt = props.format ?? s0?.format ?? "compact";

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "violin",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: catField },
        series: [{ id: valField, mark: "violin", key: valField, label: humanizeKey(valField), format: fmt }]
      },
    [props._specOverride, props.id, props.title, props.description, props.data, catField, valField, fmt]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const groups = useMemo(
    () => extractGroupedDistributions(props.data, catField, valField),
    [props.data, catField, valField]
  );

  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        hasLeftAxis: true,
        hasBottomAxis: true,
        maxLeftTickChars: 6
      }),
    [width, height]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="violin"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={groups.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const allNums = groups.flatMap((g) => g.values);
        const minV = allNums.length > 0 ? Math.min(...allNums) : 0;
        const maxV = allNums.length > 0 ? Math.max(...allNums) : 100;
        const pad = (maxV - minV) * 0.12 || 5;

        const yScale = scaleLinear({
          domain: [minV - pad, maxV + pad],
          range: [viewport.plotBox.height, 0],
          nice: true
        });
        const xBand = scaleBand({
          domain: groups.map((g) => g.category),
          range: [0, viewport.plotBox.width],
          paddingInner: 0.22,
          paddingOuter: 0.14
        });

        const xTicks: ComputedTick[] = groups.map((g) => ({
          key: g.category,
          coord: xBand.center(g.category) ?? 0,
          label: g.category
        }));
        const yTicks: ComputedTick[] = yScale.ticks(5).map((v) => ({
          key: String(v),
          coord: yScale(v),
          label: formatValue(v, fmt)
        }));

        const halfWidth = Math.max(10, xBand.bandwidth() * 0.46);
        const yDom = yScale.domain();

        return (
          <>
            <RenderGrid
              plotBox={viewport.plotBox}
              xTicks={xTicks}
              yTicks={yTicks}
              horizontal={true}
              vertical={false}
              theme={themeTokens}
            />
            <RenderXAxis
              plotBox={viewport.plotBox}
              ticks={xTicks}
              domainLabel={`${groups[0]?.category ?? ""}..${groups[groups.length - 1]?.category ?? ""}`}
              theme={themeTokens}
            />
            <RenderYAxis
              plotBox={viewport.plotBox}
              orientation="left"
              ticks={yTicks}
              domainLabel={`${yDom[0]}..${yDom[1]}`}
              theme={themeTokens}
            />
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
            >
              <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="violin">
                {groups.map((grp, idx) => {
                  const cx = xBand.center(grp.category) ?? 0;
                  const col = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
                  const kde = kernelDensityEstimate(grp.values, {
                    samples: 36,
                    domain: [Math.min(...grp.values) - pad * 0.4, Math.max(...grp.values) + pad * 0.4]
                  });
                  const maxD = Math.max(1e-9, ...kde.map((k) => k.density));
                  const rightEdge = kde.map((k) => ({
                    x: cx + (k.density / maxD) * halfWidth,
                    y: yScale(k.x)
                  }));
                  const leftEdge = [...kde].reverse().map((k) => ({
                    x: cx - (k.density / maxD) * halfWidth,
                    y: yScale(k.x)
                  }));
                  const closedPts = [...rightEdge, ...leftEdge];
                  const violinD =
                    closedPts.length > 2
                      ? `${linePath(closedPts, { x: (p) => p.x, y: (p) => p.y, curve: "monotoneY" })}Z`
                      : "";

                  const q1 = quantile(grp.values, 0.25) ?? minV;
                  const med = quantile(grp.values, 0.5) ?? minV;
                  const q3 = quantile(grp.values, 0.75) ?? maxV;
                  const yQ1 = yScale(q1);
                  const yQ3 = yScale(q3);
                  const yMed = yScale(med);

                  return (
                    <g
                      key={grp.category}
                      style={{ cursor: "pointer" }}
                      onPointerMove={() =>
                        ctx.setInteraction({
                          mode: "hovering",
                          activeIndex: idx,
                          focusedSeriesIndex: 0,
                          activeXLabel: `${grp.category} (n=${grp.values.length})`,
                          pointerX: viewport.plotBox.x + cx,
                          pointerY: viewport.plotBox.y + yMed,
                          items: [
                            {
                              seriesId: "median",
                              label: "Median",
                              color: col,
                              value: med,
                              formattedValue: formatValue(med, fmt)
                            },
                            {
                              seriesId: "iqr",
                              label: "IQR (Q1–Q3)",
                              color: col,
                              value: q3 - q1,
                              formattedValue: `${formatValue(q1, fmt)} – ${formatValue(q3, fmt)}`
                            }
                          ]
                        })
                      }
                      onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                    >
                      <path
                        data-glimmer-role="datum"
                        data-glimmer-series={valField}
                        data-glimmer-index={idx}
                        data-glimmer-x={grp.category}
                        data-glimmer-y={med}
                        d={violinD}
                        fill={col}
                        fillOpacity={0.32}
                        stroke={col}
                        strokeWidth={1.6}
                      />
                      {/* Inner IQR bar & white median dot */}
                      <rect
                        x={Number((cx - 3).toFixed(2))}
                        y={Number(Math.min(yQ1, yQ3).toFixed(2))}
                        width={6}
                        height={Number(Math.max(2, Math.abs(yQ1 - yQ3)).toFixed(2))}
                        rx={3}
                        fill={col}
                        fillOpacity={0.85}
                      />
                      <circle
                        cx={Number(cx.toFixed(2))}
                        cy={Number(yMed.toFixed(2))}
                        r={2.8}
                        fill="#ffffff"
                        stroke={col}
                        strokeWidth={1.2}
                      />
                    </g>
                  );
                })}
              </g>
            </g>
          </>
        );
      }}
    </ChartRoot>
  );
}

/* ============================================================================
 * 6. RidgelineChart — Overlapping Joyplot Density Waveforms Across Cohorts
 * ========================================================================== */

export interface RidgelineChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly categoryField?: (keyof TDatum & string) | string;
  readonly valueField?: (keyof TDatum & string) | string;
  readonly format?: ValueFormatPreset;
  readonly overlap?: number;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

export function RidgelineChart<TDatum = Record<string, unknown>>(
  props: RidgelineChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const s0 = props._specOverride?.series[0];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "category";
  const valField =
    props.valueField ?? (typeof s0?.key === "string" ? s0.key : "values");
  const fmt = props.format ?? s0?.format ?? "compact";
  const overlap = Math.max(0, Math.min(1.5, props.overlap ?? 0.65));

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "ridgeline",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: catField },
        series: [
          {
            id: valField,
            mark: "ridgeline",
            key: valField,
            label: humanizeKey(valField),
            format: fmt
          }
        ]
      },
    [props._specOverride, props.id, props.title, props.description, props.data, catField, valField, fmt]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const groups = useMemo(
    () => extractGroupedDistributions(props.data, catField, valField),
    [props.data, catField, valField]
  );

  const maxCatChars = groups.reduce((m, g) => Math.max(m, g.category.length), 5);
  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        hasLeftAxis: true,
        hasBottomAxis: true,
        maxLeftTickChars: Math.min(16, maxCatChars),
        userMargin: { top: 26 }
      }),
    [width, height, maxCatChars]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="ridgeline"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={groups.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const allNums = groups.flatMap((g) => g.values);
        const minV = allNums.length > 0 ? Math.min(...allNums) : 0;
        const maxV = allNums.length > 0 ? Math.max(...allNums) : 100;
        const pad = (maxV - minV) * 0.1 || 5;

        const xScale = scaleLinear({
          domain: [minV - pad, maxV + pad],
          range: [0, viewport.plotBox.width],
          nice: true
        });
        const yBand = scaleBand({
          domain: groups.map((g) => g.category),
          range: [0, viewport.plotBox.height],
          paddingInner: 0.15,
          paddingOuter: 0.08
        });

        const xDom = xScale.domain();
        const xTicks: ComputedTick[] = xScale.ticks(6).map((v) => ({
          key: String(v),
          coord: xScale(v),
          label: formatValue(v, fmt)
        }));
        const yTicks: ComputedTick[] = groups.map((g) => ({
          key: g.category,
          coord: (yBand(g.category) ?? 0) + yBand.bandwidth(),
          label: g.category
        }));

        const maxWaveH = yBand.bandwidth() * (1 + overlap);

        return (
          <>
            <RenderGrid
              plotBox={viewport.plotBox}
              xTicks={xTicks}
              yTicks={yTicks}
              horizontal={false}
              vertical={true}
              theme={themeTokens}
            />
            <RenderXAxis
              plotBox={viewport.plotBox}
              ticks={xTicks}
              domainLabel={`${xDom[0]}..${xDom[1]}`}
              theme={themeTokens}
            />
            <RenderYAxis
              plotBox={viewport.plotBox}
              orientation="left"
              ticks={yTicks}
              domainLabel={`${groups[0]?.category ?? ""}..${groups[groups.length - 1]?.category ?? ""}`}
              theme={themeTokens}
            />
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
            >
              <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="ridgeline">
                {groups.map((grp, idx) => {
                  const baseY = (yBand(grp.category) ?? 0) + yBand.bandwidth();
                  const col = themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
                  const kde = kernelDensityEstimate(grp.values, {
                    samples: 48,
                    domain: [xDom[0], xDom[1]]
                  });
                  const maxD = Math.max(1e-9, ...kde.map((k) => k.density));
                  const wavePts = kde.map((k) => ({
                    px: xScale(k.x),
                    py: baseY - (k.density / maxD) * maxWaveH
                  }));
                  const fillD = areaPath(wavePts, {
                    x: (p) => p.px,
                    y0: baseY,
                    y1: (p) => p.py,
                    curve: "monotoneX"
                  });
                  const crestD = linePath(wavePts, {
                    x: (p) => p.px,
                    y: (p) => p.py,
                    curve: "monotoneX"
                  });
                  const med = quantile(grp.values, 0.5) ?? 0;
                  const p90 = quantile(grp.values, 0.9) ?? med;

                  return (
                    <g
                      key={grp.category}
                      style={{ cursor: "pointer" }}
                      onPointerMove={() =>
                        ctx.setInteraction({
                          mode: "hovering",
                          activeIndex: idx,
                          focusedSeriesIndex: 0,
                          activeXLabel: grp.category,
                          pointerX: viewport.plotBox.x + xScale(med),
                          pointerY: viewport.plotBox.y + baseY - maxWaveH * 0.5,
                          items: [
                            {
                              seriesId: "median",
                              label: "Median",
                              color: col,
                              value: med,
                              formattedValue: formatValue(med, fmt)
                            },
                            {
                              seriesId: "p90",
                              label: "P90",
                              color: col,
                              value: p90,
                              formattedValue: formatValue(p90, fmt)
                            }
                          ]
                        })
                      }
                      onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                    >
                      <path
                        data-glimmer-role="datum"
                        data-glimmer-series={valField}
                        data-glimmer-index={idx}
                        data-glimmer-x={grp.category}
                        data-glimmer-y={med}
                        d={fillD}
                        fill={col}
                        fillOpacity={0.38}
                      />
                      <path d={crestD} fill="none" stroke={col} strokeWidth={1.8} />
                    </g>
                  );
                })}
              </g>
            </g>
          </>
        );
      }}
    </ChartRoot>
  );
}

/* ============================================================================
 * 7. CalendarChart — Temporal Week x Day-of-Week Activity Heatmap Matrix
 * ========================================================================== */

export interface CalendarChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly dateField?: (keyof TDatum & string) | string;
  readonly valueField?: (keyof TDatum & string) | string;
  readonly format?: ValueFormatPreset;
  readonly color?: string;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

const MONTH_NAMES = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAY_LABELS: readonly (readonly [number, string])[] = [
  [1, "Mon"],
  [3, "Wed"],
  [5, "Fri"]
];
const DAY_MS = 86_400_000;

function parseUtcDayMs(raw: unknown): number | null {
  if (raw instanceof Date && Number.isFinite(raw.getTime())) {
    return Date.UTC(raw.getUTCFullYear(), raw.getUTCMonth(), raw.getUTCDate());
  }
  if (typeof raw === "string") {
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})/.exec(raw.trim());
    if (isoMatch) {
      return Date.UTC(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    }
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) {
      const dt = new Date(parsed);
      return Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
    }
  }
  if (typeof raw === "number" && Number.isFinite(raw)) {
    const dt = new Date(raw);
    return Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate());
  }
  return null;
}

export function CalendarChart<TDatum = Record<string, unknown>>(
  props: CalendarChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 720, height: props.height ?? 185 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const s0 = props._specOverride?.series[0];
  const dateField = props.dateField ?? props._specOverride?.x?.field ?? "date";
  const valField =
    props.valueField ?? (typeof s0?.key === "string" ? s0.key : "value");
  const fmt = props.format ?? s0?.format ?? "integer";

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "calendar",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: dateField },
        series: [
          {
            id: valField,
            mark: "calendar",
            key: valField,
            label: humanizeKey(valField),
            format: fmt,
            ...(props.color ? { color: props.color } : {})
          }
        ]
      },
    [props._specOverride, props.id, props.title, props.description, props.data, dateField, valField, fmt, props.color]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 24, right: 16, bottom: 10, left: 38 } }),
    [width, height]
  );

  const baseColor = props.color ?? s0?.color ?? themeTokens.palette[2] ?? "#10b981";
  const colorRamp = useMemo(() => interpolateOklch("#dcfce7", baseColor), [baseColor]);

  const grid = useMemo(() => {
    const dayValues = new Map<number, number>();
    let minDay = Infinity;
    let maxDay = -Infinity;
    let maxVal = 0;

    for (const row of props.data) {
      const rec = row as Record<string, unknown>;
      const dayMs = parseUtcDayMs(rec?.[dateField]);
      const rawV = rec?.[valField];
      if (dayMs === null || !isFiniteNumber(rawV)) continue;
      const next = (dayValues.get(dayMs) ?? 0) + Math.max(0, rawV);
      dayValues.set(dayMs, next);
      if (dayMs < minDay) minDay = dayMs;
      if (dayMs > maxDay) maxDay = dayMs;
      if (next > maxVal) maxVal = next;
    }

    if (!Number.isFinite(minDay) || !Number.isFinite(maxDay)) {
      return { cells: [], numWeeks: 0, monthHeaders: [], maxVal: 1 };
    }

    const startDow = new Date(minDay).getUTCDay();
    const firstSunday = minDay - startDow * DAY_MS;
    const endDow = new Date(maxDay).getUTCDay();
    const lastSaturday = maxDay + (6 - endDow) * DAY_MS;
    const totalDays = Math.min(420, Math.round((lastSaturday - firstSunday) / DAY_MS) + 1);
    const numWeeks = Math.max(1, Math.ceil(totalDays / 7));

    const cells: {
      dayMs: number;
      iso: string;
      weekIdx: number;
      dow: number;
      val: number;
    }[] = [];
    const monthHeaders: { weekIdx: number; label: string }[] = [];
    let lastMonth = -1;
    let lastHeaderWeek = -4;

    for (let d = 0; d < totalDays; d++) {
      const dayMs = firstSunday + d * DAY_MS;
      const dt = new Date(dayMs);
      const weekIdx = Math.floor(d / 7);
      const dow = dt.getUTCDay();
      const iso = dt.toISOString().slice(0, 10);
      const val = dayValues.get(dayMs) ?? 0;

      if (dow === 0) {
        const m = dt.getUTCMonth();
        if (m !== lastMonth && weekIdx - lastHeaderWeek >= 3) {
          monthHeaders.push({ weekIdx, label: MONTH_NAMES[m] ?? "" });
          lastMonth = m;
          lastHeaderWeek = weekIdx;
        }
      }
      cells.push({ dayMs, iso, weekIdx, dow, val });
    }

    return { cells, numWeeks, monthHeaders, maxVal: Math.max(1, maxVal) };
  }, [props.data, dateField, valField]);

  const legendStops = [0.15, 0.38, 0.65, 1].map((t) => colorRamp(t));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="calendar"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={grid.cells.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      footerSlot={
        <div
          data-glimmer-role="calendar-scale"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "flex-end",
            gap: 4,
            padding: "2px 16px 8px 16px",
            fontSize: 11,
            color: themeTokens.mutedForeground
          }}
        >
          <span>Less</span>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 2,
              background: themeTokens.gridColor,
              display: "inline-block"
            }}
          />
          {legendStops.map((c, i) => (
            <span
              key={i}
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                background: c,
                display: "inline-block"
              }}
            />
          ))}
          <span>More</span>
        </div>
      }
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const weeks = Math.max(1, grid.numWeeks);
        const stepX = viewport.plotBox.width / weeks;
        const stepY = viewport.plotBox.height / 7;
        const cellSize = Math.max(4, Math.min(stepX, stepY) - 2.4);

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
            transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          >
            {/* Month column headers */}
            {grid.monthHeaders.map((mh) => (
              <text
                key={`mh-${mh.weekIdx}`}
                x={Number((mh.weekIdx * stepX).toFixed(1))}
                y={-7}
                fill={themeTokens.mutedForeground}
                fontSize={10.5}
              >
                {mh.label}
              </text>
            ))}

            {/* Mon / Wed / Fri weekday labels */}
            {DAY_LABELS.map(([dow, lbl]) => (
              <text
                key={lbl}
                x={-7}
                y={Number((dow * stepY + cellSize * 0.78).toFixed(1))}
                textAnchor="end"
                fill={themeTokens.mutedForeground}
                fontSize={10}
              >
                {lbl}
              </text>
            ))}

            <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="calendar">
              {grid.cells.map((cell, idx) => {
                const x = cell.weekIdx * stepX;
                const y = cell.dow * stepY;
                const norm = cell.val > 0 ? Math.min(1, 0.18 + 0.82 * (cell.val / grid.maxVal)) : 0;
                const fill = cell.val > 0 ? colorRamp(norm) : themeTokens.gridColor;

                return (
                  <rect
                    key={cell.iso}
                    data-glimmer-role="datum"
                    data-glimmer-series={valField}
                    data-glimmer-index={idx}
                    data-glimmer-x={cell.iso}
                    data-glimmer-y={cell.val}
                    x={Number(x.toFixed(2))}
                    y={Number(y.toFixed(2))}
                    width={Number(cellSize.toFixed(2))}
                    height={Number(cellSize.toFixed(2))}
                    rx={2.5}
                    fill={fill}
                    style={{ cursor: "pointer" }}
                    onPointerMove={() =>
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: idx,
                        focusedSeriesIndex: 0,
                        activeXLabel: cell.iso,
                        pointerX: viewport.plotBox.x + x + cellSize / 2,
                        pointerY: viewport.plotBox.y + y,
                        items: [
                          {
                            seriesId: valField,
                            label: humanizeKey(valField),
                            color: cell.val > 0 ? fill : baseColor,
                            value: cell.val,
                            formattedValue: formatValue(cell.val, fmt)
                          }
                        ]
                      })
                    }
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

export const CalendarHeatmapChart = CalendarChart;

/* ============================================================================
 * 8. BeeswarmChart — Non-Overlapping Categorical Swarm Distribution
 * ========================================================================== */

export interface BeeswarmChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly categoryField?: (keyof TDatum & string) | string;
  readonly valueField?: (keyof TDatum & string) | string;
  readonly layout?: "vertical" | "horizontal";
  readonly radius?: number;
  readonly format?: ValueFormatPreset;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

function inferDistributionFields<TDatum>(
  data: readonly TDatum[],
  categoryField?: string,
  valueField?: string,
  specOverride?: ChartSpec<TDatum>
): { catField: string; valField: string } {
  const firstRow = data[0] as Record<string, unknown> | undefined;
  const catField =
    categoryField ??
    specOverride?.x?.field ??
    (firstRow
      ? Object.keys(firstRow).find((k) => typeof firstRow[k] === "string") ?? "category"
      : "category");

  const valField =
    valueField ??
    (typeof specOverride?.series[0]?.key === "string"
      ? specOverride.series[0].key
      : firstRow
        ? Object.keys(firstRow).find(
            (k) =>
              k !== catField &&
              (isFiniteNumber(firstRow[k]) ||
                (Array.isArray(firstRow[k]) && firstRow[k].some((v) => isFiniteNumber(v))))
          ) ?? "values"
        : "values");

  return { catField, valField };
}

interface SwarmPoint {
  readonly v: number;
  readonly vCoord: number;
  readonly offset: number;
}

function computeBeeswarmOffsets(
  values: readonly number[],
  mapValueToCoord: (v: number) => number,
  radius: number,
  maxOffset: number
): SwarmPoint[] {
  const sorted = [...values].sort((a, b) => a - b);
  const placed: SwarmPoint[] = [];
  const minDist = radius * 2 + 1.4;
  const minDistSq = minDist * minDist;
  const step = Math.max(1.5, radius * 0.75);

  for (const v of sorted) {
    const vCoord = mapValueToCoord(v);
    let bestOffset = 0;
    let found = false;

    const candidates: number[] = [0];
    for (let d = step; d <= maxOffset + 1e-6; d += step) {
      candidates.push(d, -d);
    }

    let minOverlapPenalty = Infinity;
    for (const cand of candidates) {
      let overlaps = false;
      let penalty = 0;
      for (let i = placed.length - 1; i >= 0; i--) {
        const p = placed[i]!;
        const dv = vCoord - p.vCoord;
        if (Math.abs(dv) > minDist) continue;
        const doff = cand - p.offset;
        const distSq = dv * dv + doff * doff;
        if (distSq < minDistSq) {
          overlaps = true;
          penalty += minDistSq - distSq;
        }
      }
      if (!overlaps) {
        bestOffset = cand;
        found = true;
        break;
      }
      if (penalty < minOverlapPenalty) {
        minOverlapPenalty = penalty;
        bestOffset = cand;
      }
    }

    placed.push({ v, vCoord, offset: found ? bestOffset : Math.max(-maxOffset, Math.min(maxOffset, bestOffset)) });
  }
  return placed;
}

export function BeeswarmChart<TDatum = Record<string, unknown>>(
  props: BeeswarmChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 360 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const { catField, valField } = inferDistributionFields(
    props.data,
    props.categoryField,
    props.valueField,
    props._specOverride
  );
  const layout = props.layout ?? props._specOverride?.layout ?? "vertical";
  const isHorizontal = layout === "horizontal";
  const fmt = props.format ?? props._specOverride?.series[0]?.format ?? "compact";
  const dotRadius = Math.max(2.5, Math.min(8, props.radius ?? 4));

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "beeswarm",
        layout,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: catField },
        series: [{ id: valField, mark: "beeswarm", key: valField, label: humanizeKey(valField), format: fmt }]
      },
    [props._specOverride, props.id, layout, props.title, props.description, props.data, catField, valField, fmt]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const groups = useMemo(
    () => extractGroupedDistributions(props.data, catField, valField),
    [props.data, catField, valField]
  );

  const maxCatLen = Math.max(4, ...groups.map((g) => g.category.length));
  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        hasLeftAxis: true,
        hasBottomAxis: true,
        maxLeftTickChars: isHorizontal ? Math.min(18, maxCatLen) : 6
      }),
    [width, height, isHorizontal, maxCatLen]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="beeswarm"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={groups.reduce((acc, g) => acc + g.values.length, 0)}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const allNums = groups.flatMap((g) => g.values);
        const minV = allNums.length > 0 ? Math.min(...allNums) : 0;
        const maxV = allNums.length > 0 ? Math.max(...allNums) : 100;
        const pad = (maxV - minV) * 0.1 || 5;

        const valScale = scaleLinear({
          domain: [minV - pad, maxV + pad],
          range: isHorizontal ? [0, viewport.plotBox.width] : [viewport.plotBox.height, 0],
          nice: true
        });
        const catBand = scaleBand({
          domain: groups.map((g) => g.category),
          range: isHorizontal ? [0, viewport.plotBox.height] : [0, viewport.plotBox.width],
          paddingInner: 0.2,
          paddingOuter: 0.14
        });

        const valTicks: ComputedTick[] = valScale.ticks(5).map((v) => ({
          key: String(v),
          coord: valScale(v),
          label: formatValue(v, fmt)
        }));
        const catTicks: ComputedTick[] = groups.map((g) => ({
          key: g.category,
          coord: catBand.center(g.category) ?? 0,
          label: g.category
        }));

        const xTicks = isHorizontal ? valTicks : catTicks;
        const yTicks = isHorizontal ? catTicks : valTicks;
        const valDom = valScale.domain();
        const maxSpread = Math.max(8, catBand.bandwidth() * 0.44 - dotRadius);

        return (
          <>
            <RenderGrid
              plotBox={viewport.plotBox}
              xTicks={xTicks}
              yTicks={yTicks}
              horizontal={!isHorizontal}
              vertical={isHorizontal}
              theme={themeTokens}
            />
            <RenderXAxis
              plotBox={viewport.plotBox}
              ticks={xTicks}
              domainLabel={
                isHorizontal
                  ? `${valDom[0]}..${valDom[1]}`
                  : `${groups[0]?.category ?? ""}..${groups[groups.length - 1]?.category ?? ""}`
              }
              theme={themeTokens}
            />
            <RenderYAxis
              plotBox={viewport.plotBox}
              orientation="left"
              ticks={yTicks}
              domainLabel={
                isHorizontal
                  ? `${groups[0]?.category ?? ""}..${groups[groups.length - 1]?.category ?? ""}`
                  : `${valDom[0]}..${valDom[1]}`
              }
              theme={themeTokens}
            />
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
            >
              <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="beeswarm">
                {groups.map((grp, gIdx) => {
                  const bandCenter = catBand.center(grp.category) ?? 0;
                  const col = themeTokens.palette[gIdx % themeTokens.palette.length] ?? "#2563eb";
                  const med = quantile(grp.values, 0.5) ?? minV;
                  const medCoord = valScale(med);
                  const swarm = computeBeeswarmOffsets(grp.values, valScale, dotRadius, maxSpread);
                  const halfBar = Math.min(22, catBand.bandwidth() * 0.36);

                  return (
                    <g key={grp.category}>
                      {/* Median reference tick */}
                      <line
                        x1={isHorizontal ? medCoord : bandCenter - halfBar}
                        y1={isHorizontal ? bandCenter - halfBar : medCoord}
                        x2={isHorizontal ? medCoord : bandCenter + halfBar}
                        y2={isHorizontal ? bandCenter + halfBar : medCoord}
                        stroke={themeTokens.foreground}
                        strokeOpacity={0.45}
                        strokeWidth={1.6}
                        strokeDasharray="3 2"
                      />
                      {swarm.map((pt, pIdx) => {
                        const px = isHorizontal ? pt.vCoord : bandCenter + pt.offset;
                        const py = isHorizontal ? bandCenter + pt.offset : pt.vCoord;
                        return (
                          <circle
                            key={`${grp.category}-${pIdx}`}
                            data-glimmer-role="datum"
                            data-glimmer-series={valField}
                            data-glimmer-index={pIdx}
                            data-glimmer-x={grp.category}
                            data-glimmer-y={pt.v}
                            cx={Number(px.toFixed(2))}
                            cy={Number(py.toFixed(2))}
                            r={dotRadius}
                            fill={col}
                            fillOpacity={0.86}
                            stroke={themeTokens.background}
                            strokeWidth={1}
                            style={{ cursor: "pointer" }}
                            onPointerMove={() =>
                              ctx.setInteraction({
                                mode: "hovering",
                                activeIndex: pIdx,
                                focusedSeriesIndex: gIdx,
                                activeXLabel: `${grp.category} (n=${grp.values.length})`,
                                pointerX: viewport.plotBox.x + px,
                                pointerY: viewport.plotBox.y + py,
                                items: [
                                  {
                                    seriesId: valField,
                                    label: "Value",
                                    color: col,
                                    value: pt.v,
                                    formattedValue: formatValue(pt.v, fmt)
                                  },
                                  {
                                    seriesId: "median",
                                    label: "Group Median",
                                    color: themeTokens.foreground,
                                    value: med,
                                    formattedValue: formatValue(med, fmt)
                                  }
                                ]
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
            </g>
          </>
        );
      }}
    </ChartRoot>
  );
}

/* ============================================================================
 * 9. RaincloudChart — Half-Violin KDE Cloud + IQR Box + Jittered Rain Dots
 * ========================================================================== */

export interface RaincloudChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly categoryField?: (keyof TDatum & string) | string;
  readonly valueField?: (keyof TDatum & string) | string;
  readonly layout?: "horizontal" | "vertical";
  readonly format?: ValueFormatPreset;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

function deterministicHash01(groupIdx: number, pointIdx: number): number {
  const x = Math.sin((groupIdx + 1) * 12.9898 + (pointIdx + 1) * 78.233) * 43758.5453;
  return x - Math.floor(x);
}

export function RaincloudChart<TDatum = Record<string, unknown>>(
  props: RaincloudChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 380 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const { catField, valField } = inferDistributionFields(
    props.data,
    props.categoryField,
    props.valueField,
    props._specOverride
  );
  const layout = props.layout ?? props._specOverride?.layout ?? "horizontal";
  const isHorizontal = layout === "horizontal";
  const fmt = props.format ?? props._specOverride?.series[0]?.format ?? "compact";

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "raincloud",
        layout,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: props.data,
        x: { field: catField },
        series: [{ id: valField, mark: "raincloud", key: valField, label: humanizeKey(valField), format: fmt }]
      },
    [props._specOverride, props.id, layout, props.title, props.description, props.data, catField, valField, fmt]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const groups = useMemo(
    () => extractGroupedDistributions(props.data, catField, valField),
    [props.data, catField, valField]
  );

  const maxCatLen = Math.max(4, ...groups.map((g) => g.category.length));
  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        hasLeftAxis: true,
        hasBottomAxis: true,
        maxLeftTickChars: isHorizontal ? Math.min(18, maxCatLen) : 6
      }),
    [width, height, isHorizontal, maxCatLen]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="raincloud"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={groups.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const allNums = groups.flatMap((g) => g.values);
        const minV = allNums.length > 0 ? Math.min(...allNums) : 0;
        const maxV = allNums.length > 0 ? Math.max(...allNums) : 100;
        const pad = (maxV - minV) * 0.12 || 5;

        const valScale = scaleLinear({
          domain: [minV - pad, maxV + pad],
          range: isHorizontal ? [0, viewport.plotBox.width] : [viewport.plotBox.height, 0],
          nice: true
        });
        const catBand = scaleBand({
          domain: groups.map((g) => g.category),
          range: isHorizontal ? [0, viewport.plotBox.height] : [0, viewport.plotBox.width],
          paddingInner: 0.18,
          paddingOuter: 0.1
        });

        const valTicks: ComputedTick[] = valScale.ticks(5).map((v) => ({
          key: String(v),
          coord: valScale(v),
          label: formatValue(v, fmt)
        }));
        const catTicks: ComputedTick[] = groups.map((g) => ({
          key: g.category,
          coord: catBand.center(g.category) ?? 0,
          label: g.category
        }));

        const xTicks = isHorizontal ? valTicks : catTicks;
        const yTicks = isHorizontal ? catTicks : valTicks;
        const valDom = valScale.domain();
        const bandW = catBand.bandwidth();
        const cloudHeight = Math.max(14, bandW * 0.48);

        return (
          <>
            <RenderGrid
              plotBox={viewport.plotBox}
              xTicks={xTicks}
              yTicks={yTicks}
              horizontal={!isHorizontal}
              vertical={isHorizontal}
              theme={themeTokens}
            />
            <RenderXAxis
              plotBox={viewport.plotBox}
              ticks={xTicks}
              domainLabel={
                isHorizontal
                  ? `${valDom[0]}..${valDom[1]}`
                  : `${groups[0]?.category ?? ""}..${groups[groups.length - 1]?.category ?? ""}`
              }
              theme={themeTokens}
            />
            <RenderYAxis
              plotBox={viewport.plotBox}
              orientation="left"
              ticks={yTicks}
              domainLabel={
                isHorizontal
                  ? `${groups[0]?.category ?? ""}..${groups[groups.length - 1]?.category ?? ""}`
                  : `${valDom[0]}..${valDom[1]}`
              }
              theme={themeTokens}
            />
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
              transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
            >
              <g data-glimmer-role="series" data-glimmer-series={valField} data-glimmer-mark="raincloud">
                {groups.map((grp, gIdx) => {
                  const baseCoord = catBand.center(grp.category) ?? 0;
                  const col = themeTokens.palette[gIdx % themeTokens.palette.length] ?? "#2563eb";
                  const gMin = Math.min(...grp.values);
                  const gMax = Math.max(...grp.values);
                  const kde = kernelDensityEstimate(grp.values, {
                    samples: 36,
                    domain: [gMin - pad * 0.35, gMax + pad * 0.35]
                  });
                  const maxD = Math.max(1e-9, ...kde.map((k) => k.density));

                  let cloudD = "";
                  if (isHorizontal) {
                    const topPts = kde.map((k) => ({
                      x: valScale(k.x),
                      y: baseCoord - (k.density / maxD) * cloudHeight
                    }));
                    const first = topPts[0];
                    const last = topPts[topPts.length - 1];
                    if (first && last) {
                      cloudD =
                        linePath(topPts, { x: (p) => p.x, y: (p) => p.y, curve: "monotoneX" }) +
                        `L${last.x.toFixed(2)},${baseCoord.toFixed(2)}L${first.x.toFixed(2)},${baseCoord.toFixed(2)}Z`;
                    }
                  } else {
                    const rightPts = kde.map((k) => ({
                      x: baseCoord + (k.density / maxD) * cloudHeight,
                      y: valScale(k.x)
                    }));
                    const first = rightPts[0];
                    const last = rightPts[rightPts.length - 1];
                    if (first && last) {
                      cloudD =
                        linePath(rightPts, { x: (p) => p.x, y: (p) => p.y, curve: "monotoneY" }) +
                        `L${baseCoord.toFixed(2)},${last.y.toFixed(2)}L${baseCoord.toFixed(2)},${first.y.toFixed(2)}Z`;
                    }
                  }

                  const q1 = quantile(grp.values, 0.25) ?? gMin;
                  const med = quantile(grp.values, 0.5) ?? gMin;
                  const q3 = quantile(grp.values, 0.75) ?? gMax;
                  const p10 = quantile(grp.values, 0.1) ?? gMin;
                  const p90 = quantile(grp.values, 0.9) ?? gMax;
                  const boxThickness = Math.max(6, Math.min(11, bandW * 0.14));

                  const showGroupTooltip = () =>
                    ctx.setInteraction({
                      mode: "hovering",
                      activeIndex: gIdx,
                      focusedSeriesIndex: 0,
                      activeXLabel: `${grp.category} (n=${grp.values.length})`,
                      pointerX: viewport.plotBox.x + (isHorizontal ? valScale(med) : baseCoord),
                      pointerY: viewport.plotBox.y + (isHorizontal ? baseCoord : valScale(med)),
                      items: [
                        {
                          seriesId: "median",
                          label: "Median",
                          color: col,
                          value: med,
                          formattedValue: formatValue(med, fmt)
                        },
                        {
                          seriesId: "iqr",
                          label: "IQR (Q1–Q3)",
                          color: col,
                          value: q3 - q1,
                          formattedValue: `${formatValue(q1, fmt)} – ${formatValue(q3, fmt)}`
                        },
                        {
                          seriesId: "range",
                          label: "Range",
                          color: themeTokens.mutedForeground,
                          value: gMax - gMin,
                          formattedValue: `${formatValue(gMin, fmt)} – ${formatValue(gMax, fmt)}`
                        }
                      ]
                    });

                  return (
                    <g
                      key={grp.category}
                      style={{ cursor: "pointer" }}
                      onPointerMove={showGroupTooltip}
                      onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                    >
                      {/* Half-violin cloud */}
                      {cloudD ? (
                        <path
                          data-glimmer-role="datum"
                          data-glimmer-series={valField}
                          data-glimmer-index={gIdx}
                          data-glimmer-x={grp.category}
                          data-glimmer-y={med}
                          d={cloudD}
                          fill={col}
                          fillOpacity={0.34}
                          stroke={col}
                          strokeWidth={1.6}
                        />
                      ) : null}

                      {/* Whisker + IQR box along baseline */}
                      {isHorizontal ? (
                        <>
                          <line
                            x1={valScale(p10)}
                            y1={baseCoord + 4}
                            x2={valScale(p90)}
                            y2={baseCoord + 4}
                            stroke={col}
                            strokeWidth={1.5}
                          />
                          <rect
                            x={Math.min(valScale(q1), valScale(q3))}
                            y={baseCoord + 4 - boxThickness / 2}
                            width={Math.max(2, Math.abs(valScale(q3) - valScale(q1)))}
                            height={boxThickness}
                            rx={2}
                            fill={col}
                            fillOpacity={0.78}
                            stroke={themeTokens.background}
                            strokeWidth={1}
                          />
                          <line
                            x1={valScale(med)}
                            y1={baseCoord + 4 - boxThickness / 2}
                            x2={valScale(med)}
                            y2={baseCoord + 4 + boxThickness / 2}
                            stroke={themeTokens.background}
                            strokeWidth={2}
                          />
                        </>
                      ) : (
                        <>
                          <line
                            x1={baseCoord - 4}
                            y1={valScale(p10)}
                            x2={baseCoord - 4}
                            y2={valScale(p90)}
                            stroke={col}
                            strokeWidth={1.5}
                          />
                          <rect
                            x={baseCoord - 4 - boxThickness / 2}
                            y={Math.min(valScale(q1), valScale(q3))}
                            width={boxThickness}
                            height={Math.max(2, Math.abs(valScale(q3) - valScale(q1)))}
                            rx={2}
                            fill={col}
                            fillOpacity={0.78}
                            stroke={themeTokens.background}
                            strokeWidth={1}
                          />
                          <line
                            x1={baseCoord - 4 - boxThickness / 2}
                            y1={valScale(med)}
                            x2={baseCoord - 4 + boxThickness / 2}
                            y2={valScale(med)}
                            stroke={themeTokens.background}
                            strokeWidth={2}
                          />
                        </>
                      )}

                      {/* Jittered rain droplets */}
                      {grp.values.map((v, pIdx) => {
                        const jitter = 10 + deterministicHash01(gIdx, pIdx) * Math.max(8, bandW * 0.28);
                        const px = isHorizontal ? valScale(v) : baseCoord - jitter;
                        const py = isHorizontal ? baseCoord + jitter : valScale(v);
                        return (
                          <circle
                            key={`${grp.category}-rain-${pIdx}`}
                            cx={Number(px.toFixed(2))}
                            cy={Number(py.toFixed(2))}
                            r={2.6}
                            fill={col}
                            fillOpacity={0.75}
                          />
                        );
                      })}
                    </g>
                  );
                })}
              </g>
            </g>
          </>
        );
      }}
    </ChartRoot>
  );
}

/* ============================================================================
 * 10. QuadrantChart — 4-Quadrant Strategic Matrix (X / Y / Optional Size & Category)
 * ========================================================================== */

export interface QuadrantCornerLabels {
  readonly topRight?: string;
  readonly topLeft?: string;
  readonly bottomLeft?: string;
  readonly bottomRight?: string;
}

export interface QuadrantChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly xField?: (keyof TDatum & string) | string;
  readonly yField?: (keyof TDatum & string) | string;
  readonly sizeField?: (keyof TDatum & string) | string;
  readonly categoryField?: (keyof TDatum & string) | string;
  readonly labelField?: (keyof TDatum & string) | string;
  readonly xThreshold?: number;
  readonly yThreshold?: number;
  readonly quadrantLabels?: QuadrantCornerLabels;
  readonly showLabels?: boolean;
  readonly xLabel?: string;
  readonly yLabel?: string;
  readonly xFormat?: ValueFormatPreset;
  readonly yFormat?: ValueFormatPreset;
  readonly sizeFormat?: ValueFormatPreset;
  readonly minRadius?: number;
  readonly maxRadius?: number;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<TDatum>;
}

export function QuadrantChart<TDatum = Record<string, unknown>>(
  props: QuadrantChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 400 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const sample = (props.data[0] ?? {}) as Record<string, unknown>;
  const numericCols = Object.keys(sample).filter((k) => typeof sample[k] === "number");
  const stringCols = Object.keys(sample).filter((k) => typeof sample[k] === "string");

  const xField =
    props.xField ??
    props._specOverride?.x?.field ??
    numericCols[0] ??
    "x";
  const yField =
    props.yField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : numericCols[1] ?? numericCols[0] ?? "y");
  const sizeField = props.sizeField ?? props._specOverride?.series[0]?.sizeKey;
  const catField = props.categoryField ?? props._specOverride?.series[0]?.categoryKey;
  const labelField = props.labelField ?? stringCols.find((k) => k !== catField) ?? stringCols[0];

  const xFmt = props.xFormat ?? props._specOverride?.x?.format ?? "compact";
  const yAxisOverride = Array.isArray(props._specOverride?.y)
    ? props._specOverride?.y[0]
    : props._specOverride?.y;
  const yFmt = props.yFormat ?? yAxisOverride?.format ?? "compact";
  const sizeFmt = props.sizeFormat ?? "compact";

  const qLabels: Required<QuadrantCornerLabels> = {
    topRight: props.quadrantLabels?.topRight ?? props._specOverride?.quadrantLabels?.topRight ?? "Leaders",
    topLeft: props.quadrantLabels?.topLeft ?? props._specOverride?.quadrantLabels?.topLeft ?? "Challengers",
    bottomRight: props.quadrantLabels?.bottomRight ?? props._specOverride?.quadrantLabels?.bottomRight ?? "Visionaries",
    bottomLeft: props.quadrantLabels?.bottomLeft ?? props._specOverride?.quadrantLabels?.bottomLeft ?? "Niche Players"
  };

  const spec = useMemo<ChartSpec<TDatum>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "quadrant",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        ...(props.xThreshold !== undefined ? { xThreshold: props.xThreshold } : {}),
        ...(props.yThreshold !== undefined ? { yThreshold: props.yThreshold } : {}),
        quadrantLabels: qLabels,
        data: props.data,
        x: {
          field: xField,
          ...(props.xLabel ? { label: props.xLabel } : {}),
          format: xFmt
        },
        y: {
          field: yField,
          ...(props.yLabel ? { label: props.yLabel } : {}),
          format: yFmt
        },
        series: [
          {
            id: yField,
            mark: "quadrant",
            key: yField,
            ...(sizeField ? { sizeKey: sizeField } : {}),
            ...(catField ? { categoryKey: catField } : {}),
            label: props.yLabel ?? humanizeKey(yField),
            format: yFmt
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      props.xThreshold,
      props.yThreshold,
      props.data,
      props.xLabel,
      props.yLabel,
      xField,
      yField,
      sizeField,
      catField,
      xFmt,
      yFmt,
      qLabels.topRight,
      qLabels.topLeft,
      qLabels.bottomRight,
      qLabels.bottomLeft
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
        hasLeftAxis: true,
        hasBottomAxis: true,
        hasBottomAxisLabel: Boolean(props.xLabel ?? spec.x?.label)
      }),
    [width, height, props.xLabel, spec.x?.label]
  );

  const points = useMemo(() => {
    const out: {
      index: number;
      x: number;
      y: number;
      s: number;
      cat: string;
      name: string;
    }[] = [];
    props.data.forEach((row, idx) => {
      const rec = row as Record<string, unknown>;
      const xv = rec?.[xField];
      const yv = rec?.[yField];
      if (!isFiniteNumber(xv) || !isFiniteNumber(yv)) return;
      const sv = sizeField && isFiniteNumber(rec?.[sizeField]) ? Math.max(0, rec[sizeField] as number) : 1;
      const cat = catField ? String(rec?.[catField] ?? "All") : "All";
      const name = labelField ? String(rec?.[labelField] ?? `#${idx + 1}`) : `#${idx + 1}`;
      out.push({ index: idx, x: xv, y: yv, s: sv, cat, name });
    });
    return out;
  }, [props.data, xField, yField, sizeField, catField, labelField]);

  const categories = useMemo(() => {
    const seen: string[] = [];
    for (const p of points) {
      if (!seen.includes(p.cat)) seen.push(p.cat);
    }
    return seen.length > 0 ? seen : ["All"];
  }, [points]);

  const xExt = extent(points, (p) => p.x) ?? [0, 100];
  const yExt = extent(points, (p) => p.y) ?? [0, 100];
  const sExt = extent(points, (p) => p.s) ?? [1, 1];

  const xMid =
    props.xThreshold ??
    props._specOverride?.xThreshold ??
    (xExt[0] + xExt[1]) / 2;
  const yMid =
    props.yThreshold ??
    props._specOverride?.yThreshold ??
    (yExt[0] + yExt[1]) / 2;

  const xSpan = Math.max(1e-6, Math.max(xExt[1], xMid) - Math.min(xExt[0], xMid));
  const ySpan = Math.max(1e-6, Math.max(yExt[1], yMid) - Math.min(yExt[0], yMid));
  const xDomMin = Math.min(xExt[0], xMid) - xSpan * 0.1;
  const xDomMax = Math.max(xExt[1], xMid) + xSpan * 0.1;
  const yDomMin = Math.min(yExt[0], yMid) - ySpan * 0.12;
  const yDomMax = Math.max(yExt[1], yMid) + ySpan * 0.12;

  const xScale = scaleLinear({
    domain: [xDomMin, xDomMax],
    range: [0, viewport.plotBox.width],
    nice: true
  });
  const yScale = scaleLinear({
    domain: [yDomMin, yDomMax],
    range: [viewport.plotBox.height, 0],
    nice: true
  });
  const rScale = scaleSqrt({
    domain: [Math.max(0, sExt[0]), Math.max(sExt[0] + 1e-6, sExt[1])],
    range: [props.minRadius ?? 6, props.maxRadius ?? (sizeField ? 20 : 6)]
  });

  const xTicks: ComputedTick[] = xScale.ticks(5).map((v) => ({
    key: String(v),
    coord: xScale(v),
    label: formatValue(v, xFmt)
  }));
  const yTicks: ComputedTick[] = yScale.ticks(5).map((v) => ({
    key: String(v),
    coord: yScale(v),
    label: formatValue(v, yFmt)
  }));

  const classifyQuadrant = (x: number, y: number): string => {
    if (x >= xMid && y >= yMid) return qLabels.topRight;
    if (x < xMid && y >= yMid) return qLabels.topLeft;
    if (x >= xMid && y < yMid) return qLabels.bottomRight;
    return qLabels.bottomLeft;
  };

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="quadrant"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={points.length}
      seriesCount={categories.length}
      onContainerMeasure={setSize}
      resolveKeyboardItems={(idx) => {
        const pt = points[idx];
        if (!pt) return null;
        const cIdx = Math.max(0, categories.indexOf(pt.cat));
        const col = themeTokens.palette[cIdx % themeTokens.palette.length] ?? "#2563eb";
        return {
          xLabel: `${pt.name} · ${classifyQuadrant(pt.x, pt.y)}`,
          px: viewport.plotBox.x + xScale(pt.x),
          py: viewport.plotBox.y + yScale(pt.y),
          items: [
            {
              seriesId: xField,
              label: props.xLabel ?? humanizeKey(xField),
              color: col,
              value: pt.x,
              formattedValue: formatValue(pt.x, xFmt)
            },
            {
              seriesId: yField,
              label: props.yLabel ?? humanizeKey(yField),
              color: col,
              value: pt.y,
              formattedValue: formatValue(pt.y, yFmt)
            },
            ...(sizeField
              ? [
                  {
                    seriesId: sizeField,
                    label: humanizeKey(sizeField),
                    color: col,
                    value: pt.s,
                    formattedValue: formatValue(pt.s, sizeFmt)
                  }
                ]
              : [])
          ]
        };
      }}
      footerSlot={
        catField
          ? (ctx) => (
              <RenderLegendBar
                items={categories.map((c, idx) => ({
                  id: c,
                  label: c,
                  color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
                }))}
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
        const pw = viewport.plotBox.width;
        const ph = viewport.plotBox.height;
        const splitX = Math.max(0, Math.min(pw, xScale(xMid)));
        const splitY = Math.max(0, Math.min(ph, yScale(yMid)));

        return (
          <>
            <RenderGrid
              plotBox={viewport.plotBox}
              xTicks={xTicks}
              yTicks={yTicks}
              horizontal
              vertical
              theme={themeTokens}
            />
            <RenderXAxis
              plotBox={viewport.plotBox}
              ticks={xTicks}
              {...(props.xLabel ?? spec.x?.label ? { label: props.xLabel ?? spec.x?.label } : {})}
              domainLabel={`${formatValue(xScale.domain()[0], xFmt)}..${formatValue(xScale.domain()[1], xFmt)}`}
              theme={themeTokens}
            />
            <RenderYAxis
              plotBox={viewport.plotBox}
              orientation="left"
              ticks={yTicks}
              {...(props.yLabel ? { label: props.yLabel } : {})}
              domainLabel={`${formatValue(yScale.domain()[0], yFmt)}..${formatValue(yScale.domain()[1], yFmt)}`}
              theme={themeTokens}
            />
            <g
              data-glimmer-role="plot-area"
              data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${pw},${ph}`}
              transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
            >
              {/* 4 Quadrant Shaded Zones */}
              <rect
                data-glimmer-quadrant="top-left"
                x={0}
                y={0}
                width={splitX}
                height={splitY}
                fill={themeTokens.palette[1] ?? "#7c3aed"}
                fillOpacity={0.05}
              />
              <rect
                data-glimmer-quadrant="top-right"
                x={splitX}
                y={0}
                width={Math.max(0, pw - splitX)}
                height={splitY}
                fill={themeTokens.palette[0] ?? "#2563eb"}
                fillOpacity={0.08}
              />
              <rect
                data-glimmer-quadrant="bottom-left"
                x={0}
                y={splitY}
                width={splitX}
                height={Math.max(0, ph - splitY)}
                fill={themeTokens.mutedForeground}
                fillOpacity={0.04}
              />
              <rect
                data-glimmer-quadrant="bottom-right"
                x={splitX}
                y={splitY}
                width={Math.max(0, pw - splitX)}
                height={Math.max(0, ph - splitY)}
                fill={themeTokens.palette[2] ?? "#0d9488"}
                fillOpacity={0.05}
              />

              {/* Threshold Split Crosshairs */}
              <line
                data-glimmer-role="quadrant-x-threshold"
                x1={Number(splitX.toFixed(2))}
                y1={0}
                x2={Number(splitX.toFixed(2))}
                y2={ph}
                stroke={themeTokens.axisColor}
                strokeWidth={1.4}
                strokeDasharray="5 4"
              />
              <line
                data-glimmer-role="quadrant-y-threshold"
                x1={0}
                y1={Number(splitY.toFixed(2))}
                x2={pw}
                y2={Number(splitY.toFixed(2))}
                stroke={themeTokens.axisColor}
                strokeWidth={1.4}
                strokeDasharray="5 4"
              />

              {/* Quadrant Corner Labels */}
              <text
                x={8}
                y={16}
                fill={themeTokens.mutedForeground}
                fontSize={10.5}
                fontWeight={600}
                pointerEvents="none"
              >
                {qLabels.topLeft}
              </text>
              <text
                x={pw - 8}
                y={16}
                textAnchor="end"
                fill={themeTokens.palette[0] ?? "#2563eb"}
                fontSize={10.5}
                fontWeight={700}
                pointerEvents="none"
              >
                {qLabels.topRight}
              </text>
              <text
                x={8}
                y={ph - 8}
                fill={themeTokens.mutedForeground}
                fontSize={10.5}
                fontWeight={600}
                pointerEvents="none"
              >
                {qLabels.bottomLeft}
              </text>
              <text
                x={pw - 8}
                y={ph - 8}
                textAnchor="end"
                fill={themeTokens.mutedForeground}
                fontSize={10.5}
                fontWeight={600}
                pointerEvents="none"
              >
                {qLabels.bottomRight}
              </text>

              {/* Points */}
              <g data-glimmer-role="series" data-glimmer-series={yField} data-glimmer-mark="quadrant">
                {points.map((pt) => {
                  if (ctx.hiddenSeries.has(pt.cat)) return null;
                  const cIdx = Math.max(0, categories.indexOf(pt.cat));
                  const col = themeTokens.palette[cIdx % themeTokens.palette.length] ?? "#2563eb";
                  const cx = xScale(pt.x);
                  const cy = yScale(pt.y);
                  const r = sizeField ? rScale(pt.s) : props.minRadius ?? 6;
                  const dimmed =
                    ctx.highlightedSeriesId !== null && ctx.highlightedSeriesId !== pt.cat;
                  const qName = classifyQuadrant(pt.x, pt.y);

                  return (
                    <g key={`quad-${pt.index}`} opacity={dimmed ? 0.25 : 1}>
                      <circle
                        data-glimmer-role="datum"
                        data-glimmer-series={pt.cat}
                        data-glimmer-index={pt.index}
                        data-glimmer-x={pt.x}
                        data-glimmer-y={pt.y}
                        data-glimmer-quadrant-label={qName}
                        cx={Number(cx.toFixed(2))}
                        cy={Number(cy.toFixed(2))}
                        r={Number(r.toFixed(2))}
                        fill={col}
                        fillOpacity={0.72}
                        stroke={col}
                        strokeWidth={1.6}
                        style={{ cursor: "pointer" }}
                        onPointerMove={() =>
                          ctx.setInteraction({
                            mode: "hovering",
                            activeIndex: pt.index,
                            focusedSeriesIndex: cIdx,
                            activeXLabel: `${pt.name} · ${qName}`,
                            pointerX: viewport.plotBox.x + cx,
                            pointerY: viewport.plotBox.y + cy,
                            items: [
                              {
                                seriesId: xField,
                                label: props.xLabel ?? humanizeKey(xField),
                                color: col,
                                value: pt.x,
                                formattedValue: formatValue(pt.x, xFmt)
                              },
                              {
                                seriesId: yField,
                                label: props.yLabel ?? humanizeKey(yField),
                                color: col,
                                value: pt.y,
                                formattedValue: formatValue(pt.y, yFmt)
                              },
                              ...(sizeField
                                ? [
                                    {
                                      seriesId: sizeField,
                                      label: humanizeKey(sizeField),
                                      color: col,
                                      value: pt.s,
                                      formattedValue: formatValue(pt.s, sizeFmt)
                                    }
                                  ]
                                : [])
                            ]
                          })
                        }
                        onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                      />
                      {(props.showLabels ?? points.length <= 24) && labelField ? (
                        <text
                          x={Number(cx.toFixed(2))}
                          y={Number((cy - r - 4).toFixed(2))}
                          textAnchor="middle"
                          fill={themeTokens.foreground}
                          fontSize={10}
                          fontWeight={500}
                          pointerEvents="none"
                        >
                          {pt.name}
                        </text>
                      ) : null}
                    </g>
                  );
                })}
              </g>
            </g>
          </>
        );
      }}
    </ChartRoot>
  );
}
