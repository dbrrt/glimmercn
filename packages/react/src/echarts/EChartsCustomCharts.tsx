import React, { useId, useMemo, useState } from "react";
import {
  WORLD_REGIONS_GEOJSON,
  accessibleForeground,
  arcPath,
  computeContourIsolines,
  createGeoProjection,
  formatValue,
  geoPath,
  hierarchy,
  interpolateOklch,
  isFiniteNumber,
  pieLayout,
  scaleLinear,
  treeLayout,
  type GeoFeature,
  type GraphLinkInput,
  type GraphNodeInput,
  type ValueFormatPreset
} from "@glimmercn/primitives";
import {
  computeChartDigest,
  humanizeKey,
  type ChartSpec,
  type GradeBandSpec,
  type HierarchyDatum
} from "@glimmercn/digest";
import {
  ChartRoot,
  resolveThemeTokens,
  solveAutoMargins
} from "../context/ChartContext.js";
import { RenderTooltipOverlay } from "../interaction/Overlays.js";
import type { EChartsCommonProps } from "./ECharts2DCharts.js";

function numAt(r: Record<string, unknown> | undefined, field: string, fallback = 0): number {
  if (!r) return fallback;
  const v = r[field];
  if (isFiniteNumber(v)) return v;
  const parsed = Number(v);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function multiStopOklch(stops: readonly string[], tRaw: number): string {
  const t = Math.max(0, Math.min(1, Number.isFinite(tRaw) ? tRaw : 0));
  if (stops.length === 0) return "#2563eb";
  if (stops.length === 1) return stops[0]!;
  const scaled = t * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  return interpolateOklch(stops[idx]!, stops[idx + 1]!)(scaled - idx);
}

/* ============================================================================
 * 1. LinesChart — ECharts `lines` series (`geo-lines`, `lines-airline`, `lines-bus`)
 * ========================================================================== */
export interface LinesChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly mode?: "geo" | "cartesian";
  readonly fromXField?: string;
  readonly fromYField?: string;
  readonly toXField?: string;
  readonly toYField?: string;
  readonly coordsField?: string;
  readonly valueField?: string;
  readonly labelField?: string;
  readonly categoryField?: string;
  readonly curvature?: number;
  readonly features?: readonly GeoFeature[];
}

export function LinesChart<TDatum = Record<string, unknown>>(
  props: LinesChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 380 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];

  const sample = rows[0] ?? {};
  const inferredGeo =
    "fromLon" in sample ||
    "toLon" in sample ||
    "lon1" in sample ||
    Boolean(props.features) ||
    Boolean(props._specOverride?.geoFeatures);
  const mode = props.mode ?? props._specOverride?.linesMode ?? (inferredGeo ? "geo" : "cartesian");

  const fromXField = props.fromXField ?? (mode === "geo" ? "fromLon" : "x1");
  const fromYField = props.fromYField ?? (mode === "geo" ? "fromLat" : "y1");
  const toXField = props.toXField ?? (mode === "geo" ? "toLon" : "x2");
  const toYField = props.toYField ?? (mode === "geo" ? "toLat" : "y2");
  const coordsField = props.coordsField ?? "coords";
  const labelField = props.labelField ?? props._specOverride?.x?.field ?? "route";
  const valueField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "value");
  const categoryField = props.categoryField ?? props._specOverride?.series[0]?.categoryKey;
  const curvature = props.curvature ?? 0.24;
  const features =
    props._specOverride?.geoFeatures ?? props.features ?? WORLD_REGIONS_GEOJSON.features;

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "lines",
        linesMode: mode,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        x: { field: labelField },
        series: [
          {
            id: valueField,
            mark: "lines",
            key: valueField,
            label: humanizeKey(valueField),
            ...(categoryField ? { categoryKey: categoryField } : {})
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
      valueField,
      categoryField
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
        userMargin:
          mode === "geo"
            ? { top: 18, right: 20, bottom: 18, left: 20 }
            : { top: 18, right: 24, bottom: 34, left: 46 }
      }),
    [width, height, mode]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  // Parse polylines / OD pairs
  const rawRoutes = useMemo(() => {
    return rows.map((r, idx) => {
      const rawCoords = r[coordsField];
      let pts: [number, number][];
      if (Array.isArray(rawCoords) && rawCoords.length >= 2) {
        pts = rawCoords
          .filter((c): c is readonly [number, number] => Array.isArray(c) && c.length >= 2)
          .map((c) => [Number(c[0]) || 0, Number(c[1]) || 0]);
      } else {
        const fx = numAt(r, fromXField, numAt(r, "lon1", idx * 10));
        const fy = numAt(r, fromYField, numAt(r, "lat1", 10));
        const tx = numAt(r, toXField, numAt(r, "lon2", fx + 25));
        const ty = numAt(r, toYField, numAt(r, "lat2", fy + 15));
        pts = [
          [fx, fy],
          [tx, ty]
        ];
      }
      const val = numAt(r, valueField, 1);
      const label = String(r[labelField] ?? `Route ${idx + 1}`);
      const cat = categoryField ? String(r[categoryField] ?? "default") : undefined;
      return { idx, pts, val, label, cat };
    });
  }, [rows, coordsField, fromXField, fromYField, toXField, toYField, valueField, labelField, categoryField]);

  const categories = useMemo(() => {
    const set = new Set<string>();
    for (const rt of rawRoutes) if (rt.cat) set.add(rt.cat);
    return [...set];
  }, [rawRoutes]);

  const geoProj = useMemo(() => {
    if (mode !== "geo") return null;
    return createGeoProjection(features, pw, ph, {
      type: "naturalEarth"
    });
  }, [mode, pw, ph, features]);

  const cartBounds = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    for (const rt of rawRoutes) {
      for (const [x, y] of rt.pts) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    if (!Number.isFinite(minX) || minX === maxX) {
      minX = 0;
      maxX = 100;
    }
    if (!Number.isFinite(minY) || minY === maxY) {
      minY = 0;
      maxY = 100;
    }
    const padX = (maxX - minX) * 0.08;
    const padY = (maxY - minY) * 0.08;
    return {
      minX: minX - padX,
      maxX: maxX + padX,
      minY: minY - padY,
      maxY: maxY + padY
    };
  }, [rawRoutes]);

  const maxVal = Math.max(1, ...rawRoutes.map((r) => r.val));

  const projectedRoutes = useMemo(() => {
    const xSc = scaleLinear({ domain: [cartBounds.minX, cartBounds.maxX], range: [0, pw] });
    const ySc = scaleLinear({ domain: [cartBounds.minY, cartBounds.maxY], range: [ph, 0] });

    return rawRoutes.map((rt) => {
      const screenPts = rt.pts.map(([x, y]): [number, number] => {
        if (geoProj) {
          const p = geoProj.project(x, y);
          if (p) return [p[0], p[1]];
        }
        return [xSc(x), ySc(y)];
      });

      let pathD = "";
      let cometPos: [number, number] = screenPts[screenPts.length - 1] ?? [0, 0];
      let cometAngleDeg = 0;

      if (screenPts.length === 2) {
        const [p0, p1] = screenPts as [[number, number], [number, number]];
        const dx = p1[0] - p0[0];
        const dy = p1[1] - p0[1];
        const mx = (p0[0] + p1[0]) * 0.5 - dy * curvature;
        const my = (p0[1] + p1[1]) * 0.5 + dx * curvature;
        pathD = `M${p0[0].toFixed(1)},${p0[1].toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${p1[0].toFixed(1)},${p1[1].toFixed(1)}`;
        // Evaluate quadratic Bezier at t = 0.78 for comet trail head
        const t = 0.78;
        const omt = 1 - t;
        const cx = omt * omt * p0[0] + 2 * omt * t * mx + t * t * p1[0];
        const cy = omt * omt * p0[1] + 2 * omt * t * my + t * t * p1[1];
        const tx = 2 * omt * (mx - p0[0]) + 2 * t * (p1[0] - mx);
        const ty = 2 * omt * (my - p0[1]) + 2 * t * (p1[1] - my);
        cometPos = [cx, cy];
        cometAngleDeg = (Math.atan2(ty, tx) * 180) / Math.PI;
      } else if (screenPts.length > 2) {
        pathD = screenPts
          .map((p, i) => `${i === 0 ? "M" : "L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`)
          .join(" ");
        const last = screenPts[screenPts.length - 1]!;
        const prev = screenPts[screenPts.length - 2]!;
        cometPos = [(prev[0] + last[0]) * 0.5, (prev[1] + last[1]) * 0.5];
        cometAngleDeg = (Math.atan2(last[1] - prev[1], last[0] - prev[0]) * 180) / Math.PI;
      }

      const colorIdx = rt.cat ? Math.max(0, categories.indexOf(rt.cat)) : rt.idx;
      const color = themeTokens.palette[colorIdx % themeTokens.palette.length] ?? "#2563eb";
      const strokeW = 1.4 + (rt.val / maxVal) * 2.8;

      return {
        ...rt,
        screenPts,
        pathD,
        cometPos,
        cometAngleDeg,
        color,
        strokeW
      };
    });
  }, [rawRoutes, geoProj, cartBounds, pw, ph, curvature, categories, themeTokens.palette, maxVal]);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="lines"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={projectedRoutes.length}
      seriesCount={Math.max(1, categories.length)}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Backdrop: Geo continents OR 2D Cartesian coordinate grid */}
          {mode === "geo" && geoProj ? (
            <g data-glimmer-role="lines-geo-backdrop">
              <rect
                x={0}
                y={0}
                width={pw}
                height={ph}
                rx={8}
                fill={themeTokens.gridColor}
                fillOpacity={0.14}
              />
              {features.map((feat, fIdx) => (
                <path
                  key={`geo-bg-${fIdx}`}
                  d={geoPath(feat.geometry, geoProj)}
                  fill={themeTokens.gridColor}
                  fillOpacity={0.38}
                  stroke={themeTokens.axisColor}
                  strokeOpacity={0.32}
                  strokeWidth={0.8}
                />
              ))}
            </g>
          ) : (
            <g data-glimmer-role="lines-cartesian-grid">
              {[0, 0.25, 0.5, 0.75, 1].map((t) => (
                <g key={`cg-${t}`}>
                  <line
                    x1={pw * t}
                    y1={0}
                    x2={pw * t}
                    y2={ph}
                    stroke={themeTokens.gridColor}
                    strokeDasharray="3 3"
                  />
                  <line
                    x1={0}
                    y1={ph * t}
                    x2={pw}
                    y2={ph * t}
                    stroke={themeTokens.gridColor}
                    strokeDasharray="3 3"
                  />
                </g>
              ))}
            </g>
          )}

          {/* Trajectory lines + glowing trail + directional comet head */}
          {projectedRoutes.map((rt) => {
            const isActive = ctx.interaction.activeIndex === rt.idx;
            const startPt = rt.screenPts[0];
            const endPt = rt.screenPts[rt.screenPts.length - 1];
            return (
              <g
                key={`line-route-${rt.idx}`}
                data-glimmer-role="datum"
                style={{ cursor: "pointer" }}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: rt.idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: rt.label,
                    pointerX: viewport.plotBox.x + rt.cometPos[0],
                    pointerY: viewport.plotBox.y + rt.cometPos[1],
                    items: [
                      {
                        seriesId: valueField,
                        label: rt.cat ?? humanizeKey(valueField),
                        color: rt.color,
                        value: rt.val,
                        formattedValue: formatValue(rt.val, "compact")
                      }
                    ]
                  })
                }
              >
                {/* Soft outer halo */}
                <path
                  d={rt.pathD}
                  fill="none"
                  stroke={rt.color}
                  strokeOpacity={isActive ? 0.34 : 0.16}
                  strokeWidth={rt.strokeW + 4}
                  strokeLinecap="round"
                />
                {/* Main trajectory curve */}
                <path
                  d={rt.pathD}
                  fill="none"
                  stroke={rt.color}
                  strokeOpacity={isActive ? 1 : 0.82}
                  strokeWidth={isActive ? rt.strokeW + 1 : rt.strokeW}
                  strokeLinecap="round"
                />
                {/* Origin & destination anchor dots */}
                {startPt && (
                  <circle
                    cx={startPt[0]}
                    cy={startPt[1]}
                    r={2.8}
                    fill={themeTokens.background}
                    stroke={rt.color}
                    strokeWidth={1.6}
                  />
                )}
                {endPt && (
                  <circle cx={endPt[0]} cy={endPt[1]} r={3.6} fill={rt.color} />
                )}
                {/* Directional comet arrow glyph */}
                <polygon
                  points="-5,-2.8 4.5,0 -5,2.8 -2.5,0"
                  fill={rt.color}
                  transform={`translate(${rt.cometPos[0].toFixed(1)},${rt.cometPos[1].toFixed(1)}) rotate(${rt.cometAngleDeg.toFixed(1)})`}
                />
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 2. ProfileChart — ECharts `custom-profile` (CPU / Execution Swimlane Profile)
 * ========================================================================== */
export interface ProfileChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly categoryField?: string;
  readonly startField?: string;
  readonly endField?: string;
  readonly labelField?: string;
  readonly groupField?: string;
  readonly unit?: string;
}

export function ProfileChart<TDatum = Record<string, unknown>>(
  props: ProfileChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];

  const categoryField = props.categoryField ?? props._specOverride?.x?.field ?? "category";
  const startField = props.startField ?? props._specOverride?.series[0]?.lowKey ?? "start";
  const endField =
    props.endField ??
    props._specOverride?.series[0]?.highKey ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "end");
  const labelField = props.labelField ?? "name";
  const groupField = props.groupField ?? props._specOverride?.series[0]?.categoryKey ?? "group";
  const unit = props.unit ?? props._specOverride?.series[0]?.unit ?? "ms";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "profile",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        x: { field: categoryField },
        series: [
          {
            id: endField,
            mark: "profile",
            key: endField,
            lowKey: startField,
            highKey: endField,
            categoryKey: groupField,
            unit,
            label: "Execution Span"
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      rows,
      categoryField,
      startField,
      endField,
      groupField,
      unit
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
        userMargin: { top: 20, right: 24, bottom: 36, left: 112 }
      }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  const { categories, groups, minT, maxT, spans } = useMemo(() => {
    const catSet: string[] = [];
    const grpSet: string[] = [];
    let lo = Infinity;
    let hi = -Infinity;

    const parsed = rows.map((r, idx) => {
      const cat = String(r[categoryField] ?? `Lane ${idx + 1}`);
      if (!catSet.includes(cat)) catSet.push(cat);
      const grp = String(r[groupField] ?? r[labelField] ?? cat);
      if (!grpSet.includes(grp)) grpSet.push(grp);
      const s = numAt(r, startField, 0);
      const e = Math.max(s, numAt(r, endField, s + 1));
      if (s < lo) lo = s;
      if (e > hi) hi = e;
      const spanName = String(r[labelField] ?? grp);
      return { idx, cat, grp, start: s, end: e, duration: e - s, spanName };
    });

    if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) {
      lo = 0;
      hi = 100;
    }

    return { categories: catSet, groups: grpSet, minT: lo, maxT: hi, spans: parsed };
  }, [rows, categoryField, groupField, labelField, startField, endField]);

  const xScale = useMemo(
    () => scaleLinear({ domain: [minT, maxT], range: [0, pw] }),
    [minT, maxT, pw]
  );
  const laneH = ph / Math.max(1, categories.length);
  const barH = Math.max(10, Math.min(28, laneH * 0.62));
  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => minT + t * (maxT - minT));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="profile"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={spans.length}
      seriesCount={Math.max(1, groups.length)}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Swimlane alternating bands & category labels */}
          {categories.map((cat, cIdx) => {
            const y0 = cIdx * laneH;
            return (
              <g key={`lane-${cat}`}>
                <rect
                  x={0}
                  y={y0 + 2}
                  width={pw}
                  height={Math.max(2, laneH - 4)}
                  rx={4}
                  fill={themeTokens.gridColor}
                  fillOpacity={cIdx % 2 === 0 ? 0.22 : 0.1}
                />
                <text
                  x={-10}
                  y={y0 + laneH / 2 + 4}
                  textAnchor="end"
                  fontSize={11.5}
                  fontWeight={500}
                  fill={themeTokens.foreground}
                >
                  {cat}
                </text>
              </g>
            );
          })}

          {/* Vertical time grid & bottom ticks */}
          {xTicks.map((tv, tIdx) => {
            const px = xScale(tv);
            return (
              <g key={`xt-${tIdx}`}>
                <line
                  x1={px}
                  y1={0}
                  x2={px}
                  y2={ph}
                  stroke={themeTokens.gridColor}
                  strokeDasharray="2 3"
                />
                <text
                  x={px}
                  y={ph + 18}
                  textAnchor="middle"
                  fontSize={10.5}
                  fill={themeTokens.mutedForeground}
                >
                  {`${Number(tv.toFixed(1))}${unit}`}
                </text>
              </g>
            );
          })}

          {/* Profile span blocks */}
          {spans.map((sp) => {
            const laneIdx = Math.max(0, categories.indexOf(sp.cat));
            const grpIdx = Math.max(0, groups.indexOf(sp.grp));
            const color = themeTokens.palette[grpIdx % themeTokens.palette.length] ?? "#2563eb";
            const x0 = xScale(sp.start);
            const x1 = xScale(sp.end);
            const w = Math.max(3, x1 - x0);
            const y = laneIdx * laneH + (laneH - barH) / 2;
            const isActive = ctx.interaction.activeIndex === sp.idx;
            const fg = accessibleForeground(color);

            return (
              <g
                key={`prof-span-${sp.idx}`}
                data-glimmer-role="datum"
                style={{ cursor: "pointer" }}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: sp.idx,
                    focusedSeriesIndex: grpIdx,
                    activeXLabel: `${sp.cat} · ${sp.spanName}`,
                    pointerX: viewport.plotBox.x + x0 + w / 2,
                    pointerY: viewport.plotBox.y + y,
                    items: [
                      {
                        seriesId: sp.grp,
                        label: `${sp.start}${unit} → ${sp.end}${unit}`,
                        color,
                        value: sp.duration,
                        formattedValue: `${Number(sp.duration.toFixed(2))}${unit}`
                      }
                    ]
                  })
                }
              >
                <rect
                  x={x0}
                  y={y}
                  width={w}
                  height={barH}
                  rx={3.5}
                  fill={color}
                  fillOpacity={isActive ? 1 : 0.88}
                  stroke={isActive ? themeTokens.foreground : themeTokens.background}
                  strokeWidth={isActive ? 1.6 : 0.8}
                />
                {w >= 44 && (
                  <text
                    x={x0 + w / 2}
                    y={y + barH / 2 + 3.5}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={600}
                    fill={fg}
                    pointerEvents="none"
                  >
                    {sp.spanName.length > Math.floor(w / 6.5)
                      ? `${sp.spanName.slice(0, Math.max(2, Math.floor(w / 6.5) - 1))}…`
                      : sp.spanName}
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

/* ============================================================================
 * 3. ErrorBarChart — ECharts `custom-error-bar` & `custom-error-scatter`
 * ========================================================================== */
export interface ErrorBarChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly xField?: string;
  readonly valueField?: string;
  readonly lowField?: string;
  readonly highField?: string;
  readonly errorField?: string;
  readonly xLowField?: string;
  readonly xHighField?: string;
  readonly primaryMark?: "bar" | "scatter";
  readonly format?: ValueFormatPreset;
}

export function ErrorBarChart<TDatum = Record<string, unknown>>(
  props: ErrorBarChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 660, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];

  const xField = props.xField ?? props._specOverride?.x?.field ?? "category";
  const valueField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "value");
  const lowField = props.lowField ?? props._specOverride?.series[0]?.lowKey ?? "low";
  const highField = props.highField ?? props._specOverride?.series[0]?.highKey ?? "high";
  const errorField = props.errorField ?? "error";
  const primaryMark = props.primaryMark ?? props._specOverride?.errorPrimaryMark ?? "bar";
  const fmt = props.format ?? props._specOverride?.series[0]?.format ?? "compact";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "errorBar",
        errorPrimaryMark: primaryMark,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        x: { field: xField },
        series: [
          {
            id: valueField,
            mark: "errorBar",
            key: valueField,
            lowKey: lowField,
            highKey: highField,
            format: fmt,
            label: humanizeKey(valueField)
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      primaryMark,
      rows,
      xField,
      valueField,
      lowField,
      highField,
      fmt
    ]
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

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  const items = useMemo(() => {
    return rows.map((r, idx) => {
      const val = numAt(r, valueField, 0);
      const errRaw = r[errorField];
      const symErr = isFiniteNumber(errRaw) ? Math.abs(errRaw) : null;
      const loRaw = r[lowField];
      const lo = isFiniteNumber(loRaw)
        ? loRaw
        : symErr !== null
          ? val - symErr
          : val * 0.9;
      const hiRaw = r[highField];
      const hi = isFiniteNumber(hiRaw)
        ? hiRaw
        : symErr !== null
          ? val + symErr
          : val * 1.1;
      const rawX = r[xField];
      const numX = isFiniteNumber(rawX) ? rawX : null;
      const xLoRaw = props.xLowField ? r[props.xLowField] : undefined;
      const xHiRaw = props.xHighField ? r[props.xHighField] : undefined;
      const xLo = isFiniteNumber(xLoRaw) ? xLoRaw : null;
      const xHi = isFiniteNumber(xHiRaw) ? xHiRaw : null;
      return {
        idx,
        label: String(rawX ?? `Item ${idx + 1}`),
        numX,
        val,
        lo: Math.min(lo, hi),
        hi: Math.max(lo, hi),
        xLo,
        xHi
      };
    });
  }, [rows, xField, valueField, lowField, highField, errorField, props.xLowField, props.xHighField]);

  const isContinuousX =
    primaryMark === "scatter" && items.length > 0 && items.every((it) => it.numX !== null);

  const { minY, maxY, minX, maxX } = useMemo(() => {
    let loY = primaryMark === "bar" ? 0 : Infinity;
    let hiY = primaryMark === "bar" ? 0 : -Infinity;
    let loX = Infinity;
    let hiX = -Infinity;
    for (const it of items) {
      if (it.lo < loY) loY = it.lo;
      if (it.hi > hiY) hiY = it.hi;
      if (it.val < loY) loY = it.val;
      if (it.val > hiY) hiY = it.val;
      if (it.numX !== null) {
        const xMinCand = it.xLo ?? it.numX;
        const xMaxCand = it.xHi ?? it.numX;
        if (xMinCand < loX) loX = xMinCand;
        if (xMaxCand > hiX) hiX = xMaxCand;
      }
    }
    if (!Number.isFinite(loY) || !Number.isFinite(hiY) || loY === hiY) {
      loY = 0;
      hiY = 100;
    }
    const padY = (hiY - loY) * 0.1;
    if (!Number.isFinite(loX) || !Number.isFinite(hiX) || loX === hiX) {
      loX = 0;
      hiX = 100;
    }
    const padX = (hiX - loX) * 0.08;
    return {
      minY: primaryMark === "bar" && loY >= 0 ? 0 : loY - padY,
      maxY: hiY + padY,
      minX: loX - padX,
      maxX: hiX + padX
    };
  }, [items, primaryMark]);

  const yScale = useMemo(
    () => scaleLinear({ domain: [minY, maxY], range: [ph, 0] }),
    [minY, maxY, ph]
  );
  const xContScale = useMemo(
    () => scaleLinear({ domain: [minX, maxX], range: [0, pw] }),
    [minX, maxX, pw]
  );

  const zeroY = yScale(Math.max(minY, Math.min(maxY, 0)));
  const bandW = pw / Math.max(1, items.length);
  const barW = Math.max(8, Math.min(46, bandW * 0.56));
  const primaryColor = themeTokens.palette[0] ?? "#2563eb";
  const whiskerColor = themeTokens.foreground;
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => minY + t * (maxY - minY));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="errorBar"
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
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Y-axis horizontal grid & labels */}
          {yTicks.map((tv, idx) => {
            const py = yScale(tv);
            return (
              <g key={`eb-yt-${idx}`}>
                <line
                  x1={0}
                  y1={py}
                  x2={pw}
                  y2={py}
                  stroke={themeTokens.gridColor}
                  strokeDasharray="3 3"
                />
                <text
                  x={-8}
                  y={py + 3.5}
                  textAnchor="end"
                  fontSize={10.5}
                  fill={themeTokens.mutedForeground}
                >
                  {formatValue(tv, fmt)}
                </text>
              </g>
            );
          })}

          {items.map((it) => {
            const cx = isContinuousX && it.numX !== null ? xContScale(it.numX) : (it.idx + 0.5) * bandW;
            const pyVal = yScale(it.val);
            const pyLo = yScale(it.lo);
            const pyHi = yScale(it.hi);
            const capHalf = primaryMark === "bar" ? Math.min(8, barW * 0.3) : 5.5;
            const isActive = ctx.interaction.activeIndex === it.idx;

            return (
              <g
                key={`eb-item-${it.idx}`}
                data-glimmer-role="datum"
                style={{ cursor: "pointer" }}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: it.idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: it.label,
                    pointerX: viewport.plotBox.x + cx,
                    pointerY: viewport.plotBox.y + pyHi,
                    items: [
                      {
                        seriesId: valueField,
                        label: `${humanizeKey(valueField)} [${formatValue(it.lo, fmt)}..${formatValue(it.hi, fmt)}]`,
                        color: primaryColor,
                        value: it.val,
                        formattedValue: formatValue(it.val, fmt)
                      }
                    ]
                  })
                }
              >
                {primaryMark === "bar" ? (
                  <rect
                    x={cx - barW / 2}
                    y={Math.min(zeroY, pyVal)}
                    width={barW}
                    height={Math.max(2, Math.abs(zeroY - pyVal))}
                    rx={3}
                    fill={primaryColor}
                    fillOpacity={isActive ? 0.96 : 0.78}
                  />
                ) : (
                  <circle
                    cx={cx}
                    cy={pyVal}
                    r={isActive ? 6.5 : 5}
                    fill={primaryColor}
                    stroke={themeTokens.background}
                    strokeWidth={1.5}
                  />
                )}

                {/* Vertical Y error stem + top/bottom T-caps */}
                <line
                  x1={cx}
                  y1={pyHi}
                  x2={cx}
                  y2={pyLo}
                  stroke={whiskerColor}
                  strokeWidth={1.6}
                />
                <line
                  x1={cx - capHalf}
                  y1={pyHi}
                  x2={cx + capHalf}
                  y2={pyHi}
                  stroke={whiskerColor}
                  strokeWidth={1.6}
                />
                <line
                  x1={cx - capHalf}
                  y1={pyLo}
                  x2={cx + capHalf}
                  y2={pyLo}
                  stroke={whiskerColor}
                  strokeWidth={1.6}
                />

                {/* Optional horizontal X error whisker for custom-error-scatter */}
                {isContinuousX && it.xLo !== null && it.xHi !== null && (
                  <g>
                    <line
                      x1={xContScale(it.xLo)}
                      y1={pyVal}
                      x2={xContScale(it.xHi)}
                      y2={pyVal}
                      stroke={whiskerColor}
                      strokeWidth={1.4}
                    />
                    <line
                      x1={xContScale(it.xLo)}
                      y1={pyVal - 4.5}
                      x2={xContScale(it.xLo)}
                      y2={pyVal + 4.5}
                      stroke={whiskerColor}
                      strokeWidth={1.4}
                    />
                    <line
                      x1={xContScale(it.xHi)}
                      y1={pyVal - 4.5}
                      x2={xContScale(it.xHi)}
                      y2={pyVal + 4.5}
                      stroke={whiskerColor}
                      strokeWidth={1.4}
                    />
                  </g>
                )}

                {!isContinuousX && (
                  <text
                    x={cx}
                    y={ph + 18}
                    textAnchor="middle"
                    fontSize={11}
                    fill={themeTokens.mutedForeground}
                  >
                    {it.label}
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

/* ============================================================================
 * 4. ProfitChart — ECharts `custom-profit` (Variable-Width Signed Profit/Loss)
 * ========================================================================== */
export interface ProfitChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly categoryField?: string;
  readonly profitField?: string;
  readonly widthField?: string;
  readonly format?: ValueFormatPreset;
}

export function ProfitChart<TDatum = Record<string, unknown>>(
  props: ProfitChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];

  const categoryField = props.categoryField ?? props._specOverride?.x?.field ?? "name";
  const profitField =
    props.profitField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "profit");
  const widthField = props.widthField ?? props._specOverride?.series[0]?.sizeKey ?? "volume";
  const fmt = props.format ?? props._specOverride?.series[0]?.format ?? "compact";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "profit",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        x: { field: categoryField },
        series: [
          {
            id: profitField,
            mark: "profit",
            key: profitField,
            sizeKey: widthField,
            format: fmt,
            label: humanizeKey(profitField)
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      rows,
      categoryField,
      profitField,
      widthField,
      fmt
    ]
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

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  const { bars, minP, maxP } = useMemo(() => {
    const parsed = rows.map((r, idx) => ({
      idx,
      label: String(r[categoryField] ?? `Segment ${idx + 1}`),
      profit: numAt(r, profitField, 0),
      vol: Math.max(0.1, numAt(r, widthField, 1))
    }));
    const totalVol = parsed.reduce((acc, b) => acc + b.vol, 0) || 1;
    let lo = 0;
    let hi = 0;
    for (const b of parsed) {
      if (b.profit < lo) lo = b.profit;
      if (b.profit > hi) hi = b.profit;
    }
    if (lo === 0 && hi === 0) {
      lo = -10;
      hi = 10;
    }
    const span = hi - lo || 1;
    const padLo = lo < 0 ? lo - span * 0.1 : 0;
    const padHi = hi > 0 ? hi + span * 0.12 : 0;

    let cursorX = 0;
    const placed = parsed.map((b) => {
      const segW = (b.vol / totalVol) * pw;
      const x0 = cursorX;
      cursorX += segW;
      return { ...b, x0, segW };
    });

    return { bars: placed, minP: padLo, maxP: padHi };
  }, [rows, categoryField, profitField, widthField, pw]);

  const yScale = useMemo(
    () => scaleLinear({ domain: [minP, maxP], range: [ph, 0] }),
    [minP, maxP, ph]
  );
  const zeroY = yScale(0);
  const posPalette = themeTokens.palette;
  const negColor = "#e11d48";
  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => minP + t * (maxP - minP));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="profit"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={bars.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {yTicks.map((tv, i) => {
            const py = yScale(tv);
            return (
              <g key={`pf-yt-${i}`}>
                <line
                  x1={0}
                  y1={py}
                  x2={pw}
                  y2={py}
                  stroke={themeTokens.gridColor}
                  strokeDasharray="3 3"
                />
                <text
                  x={-8}
                  y={py + 3.5}
                  textAnchor="end"
                  fontSize={10.5}
                  fill={themeTokens.mutedForeground}
                >
                  {formatValue(tv, fmt)}
                </text>
              </g>
            );
          })}

          {bars.map((b) => {
            const py = yScale(b.profit);
            const topY = Math.min(zeroY, py);
            const barH = Math.max(2, Math.abs(zeroY - py));
            const color =
              b.profit < 0
                ? negColor
                : (posPalette[b.idx % posPalette.length] ?? "#10b981");
            const isActive = ctx.interaction.activeIndex === b.idx;

            return (
              <g
                key={`pf-bar-${b.idx}`}
                data-glimmer-role="datum"
                style={{ cursor: "pointer" }}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: b.idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: b.label,
                    pointerX: viewport.plotBox.x + b.x0 + b.segW / 2,
                    pointerY: viewport.plotBox.y + topY,
                    items: [
                      {
                        seriesId: profitField,
                        label: `${humanizeKey(profitField)} (Width: ${formatValue(b.vol, "compact")})`,
                        color,
                        value: b.profit,
                        formattedValue: `${b.profit >= 0 ? "+" : ""}${formatValue(b.profit, fmt)}`
                      }
                    ]
                  })
                }
              >
                <rect
                  x={b.x0 + 1}
                  y={topY}
                  width={Math.max(2, b.segW - 2)}
                  height={barH}
                  rx={2.5}
                  fill={color}
                  fillOpacity={isActive ? 0.96 : 0.84}
                  stroke={themeTokens.background}
                  strokeWidth={1.2}
                />
                {b.segW >= 36 && (
                  <>
                    <text
                      x={b.x0 + b.segW / 2}
                      y={b.profit >= 0 ? topY - 5 : topY + barH + 12}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={600}
                      fill={color}
                    >
                      {`${b.profit >= 0 ? "+" : ""}${formatValue(b.profit, fmt)}`}
                    </text>
                    <text
                      x={b.x0 + b.segW / 2}
                      y={ph + 18}
                      textAnchor="middle"
                      fontSize={10.5}
                      fill={themeTokens.mutedForeground}
                    >
                      {b.label}
                    </text>
                  </>
                )}
              </g>
            );
          })}

          {/* Crisp zero baseline */}
          <line
            x1={0}
            y1={zeroY}
            x2={pw}
            y2={zeroY}
            stroke={themeTokens.axisColor}
            strokeWidth={1.4}
          />
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 5. ContourChart — ECharts v6 `contour` (2D Marching-Squares Isolines & KDE)
 * ========================================================================== */
export interface ContourChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly xField?: string;
  readonly yField?: string;
  readonly zField?: string;
  readonly levels?: number;
  readonly showPoints?: boolean;
}

export function ContourChart<TDatum = Record<string, unknown>>(
  props: ContourChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 380 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];

  const xField = props.xField ?? props._specOverride?.x?.field ?? "x";
  const yField =
    props.yField ??
    props._specOverride?.series[0]?.yField ??
    (typeof props._specOverride?.series[0]?.key === "string" && !props._specOverride?.zField
      ? props._specOverride.series[0].key
      : "y");
  const zField = props.zField ?? props._specOverride?.zField;
  const levels = props.levels ?? props._specOverride?.contourLevels ?? 6;
  const showPoints = props.showPoints ?? props._specOverride?.contourShowPoints ?? true;

  const specKey = zField ?? yField;

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "contour",
        contourLevels: levels,
        contourShowPoints: showPoints,
        ...(zField ? { zField } : {}),
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        x: { field: xField },
        series: [
          {
            id: specKey,
            mark: "contour",
            key: specKey,
            yField,
            label: humanizeKey(specKey)
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      levels,
      showPoints,
      zField,
      rows,
      xField,
      specKey,
      yField
    ]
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

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  const { mappedPts, minX, maxX, minY, maxY } = useMemo(() => {
    let loX = Infinity;
    let hiX = -Infinity;
    let loY = Infinity;
    let hiY = -Infinity;
    const raw = rows.map((r, idx) => {
      const x = numAt(r, xField, idx);
      const y = numAt(r, yField, 0);
      const z = zField && isFiniteNumber(r[zField]) ? r[zField] : undefined;
      if (x < loX) loX = x;
      if (x > hiX) hiX = x;
      if (y < loY) loY = y;
      if (y > hiY) hiY = y;
      return { idx, x, y, z };
    });
    if (!Number.isFinite(loX) || loX === hiX) {
      loX = 0;
      hiX = 10;
    }
    if (!Number.isFinite(loY) || loY === hiY) {
      loY = 0;
      hiY = 10;
    }
    const padX = (hiX - loX) * 0.08;
    const padY = (hiY - loY) * 0.08;
    const domX: [number, number] = [loX - padX, hiX + padX];
    const domY: [number, number] = [loY - padY, hiY + padY];
    const sx = scaleLinear({ domain: domX, range: [0, pw] });
    const sy = scaleLinear({ domain: domY, range: [ph, 0] });

    return {
      minX: domX[0],
      maxX: domX[1],
      minY: domY[0],
      maxY: domY[1],
      mappedPts: raw.map((p) => ({
        ...p,
        px: sx(p.x),
        py: sy(p.y)
      }))
    };
  }, [rows, xField, yField, zField, pw, ph]);

  const contour = useMemo(
    () =>
      computeContourIsolines({
        points: mappedPts.map((p) => ({
          x: p.px,
          y: p.py,
          ...(p.z !== undefined ? { z: p.z } : {})
        })),
        width: pw,
        height: ph,
        cols: 28,
        rows: 22,
        levelCount: levels
      }),
    [mappedPts, pw, ph, levels]
  );

  const ramp = [
    themeTokens.background,
    themeTokens.palette[2] ?? "#06b6d4",
    themeTokens.palette[0] ?? "#2563eb",
    themeTokens.palette[4] ?? "#7c3aed",
    themeTokens.palette[1] ?? "#f59e0b"
  ];

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="contour"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={Math.max(contour.levels.length, mappedPts.length)}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Isoband smooth field cells */}
          <g data-glimmer-role="contour-field" pointerEvents="none">
            {contour.cells.map((cell, cIdx) => {
              // Quantize slightly into contour bands for crisp topographic look
              const banded = Math.floor(cell.normalizedValue * (levels + 1)) / (levels + 1);
              return (
                <rect
                  key={`cf-${cIdx}`}
                  x={cell.x}
                  y={cell.y}
                  width={cell.width + 0.6}
                  height={cell.height + 0.6}
                  fill={multiStopOklch(ramp, banded)}
                  fillOpacity={0.34 + banded * 0.42}
                />
              );
            })}
          </g>

          {/* Marching-Squares contour isolines */}
          {contour.levels.map((lv, lIdx) => {
            const strokeCol = multiStopOklch(ramp.slice(1), lv.normalizedLevel);
            const pathCmd = lv.segments
              .map(
                (s) =>
                  `M${s.x1.toFixed(1)},${s.y1.toFixed(1)}L${s.x2.toFixed(1)},${s.y2.toFixed(1)}`
              )
              .join("");
            if (!pathCmd) return null;
            return (
              <path
                key={`iso-${lIdx}`}
                d={pathCmd}
                fill="none"
                stroke={strokeCol}
                strokeWidth={1.35 + lv.normalizedLevel * 0.8}
                strokeOpacity={0.92}
                {...(!showPoints ? { "data-glimmer-role": "datum" } : {})}
              />
            );
          })}

          {/* Sample points */}
          {showPoints &&
            mappedPts.map((pt) => {
              const isActive = ctx.interaction.activeIndex === pt.idx;
              const col = themeTokens.palette[0] ?? "#2563eb";
              return (
                <circle
                  key={`cpt-${pt.idx}`}
                  data-glimmer-role="datum"
                  cx={pt.px}
                  cy={pt.py}
                  r={isActive ? 5 : 3.2}
                  fill={themeTokens.foreground}
                  fillOpacity={isActive ? 1 : 0.72}
                  stroke={themeTokens.background}
                  strokeWidth={1}
                  style={{ cursor: "pointer" }}
                  onPointerMove={() =>
                    ctx.setInteraction({
                      mode: "hovering",
                      activeIndex: pt.idx,
                      focusedSeriesIndex: 0,
                      activeXLabel: `(${Number(pt.x.toFixed(2))}, ${Number(pt.y.toFixed(2))})`,
                      pointerX: viewport.plotBox.x + pt.px,
                      pointerY: viewport.plotBox.y + pt.py,
                      items: [
                        {
                          seriesId: specKey,
                          label: zField ? humanizeKey(zField) : humanizeKey(yField),
                          color: col,
                          value: pt.z ?? pt.y,
                          formattedValue: formatValue(pt.z ?? pt.y, "compact")
                        }
                      ]
                    })
                  }
                />
              );
            })}

          {/* Axis domain bounds */}
          <text x={0} y={ph + 18} fontSize={10.5} fill={themeTokens.mutedForeground}>
            {formatValue(minX, "compact")}
          </text>
          <text
            x={pw}
            y={ph + 18}
            textAnchor="end"
            fontSize={10.5}
            fill={themeTokens.mutedForeground}
          >
            {formatValue(maxX, "compact")}
          </text>
          <text
            x={-8}
            y={ph}
            textAnchor="end"
            fontSize={10.5}
            fill={themeTokens.mutedForeground}
          >
            {formatValue(minY, "compact")}
          </text>
          <text
            x={-8}
            y={10}
            textAnchor="end"
            fontSize={10.5}
            fill={themeTokens.mutedForeground}
          >
            {formatValue(maxY, "compact")}
          </text>
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 6. StageChart — ECharts v6 `stage` (Multi-Tier State / Sleep Stage Timeline)
 * ========================================================================== */
export interface StageChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly stageField?: string;
  readonly startField?: string;
  readonly endField?: string;
  readonly stagesOrder?: readonly string[];
}

export function StageChart<TDatum = Record<string, unknown>>(
  props: StageChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 300 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];

  const stageField = props.stageField ?? props._specOverride?.x?.field ?? "stage";
  const startField = props.startField ?? props._specOverride?.series[0]?.lowKey ?? "start";
  const endField =
    props.endField ??
    props._specOverride?.series[0]?.highKey ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "end");

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "stage",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        x: { field: stageField },
        series: [
          {
            id: endField,
            mark: "stage",
            key: endField,
            lowKey: startField,
            highKey: endField,
            label: "Stage Interval"
          }
        ]
      },
    [props._specOverride, props.id, props.title, props.description, rows, stageField, startField, endField]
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
        userMargin: { top: 20, right: 24, bottom: 34, left: 100 }
      }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  const { stages, intervals, minT, maxT } = useMemo(() => {
    const stageList: string[] = props.stagesOrder ? [...props.stagesOrder] : [];
    let lo = Infinity;
    let hi = -Infinity;

    const parsed = rows.map((r, idx) => {
      const st = String(r[stageField] ?? `Stage ${idx + 1}`);
      if (!stageList.includes(st)) stageList.push(st);
      const s = numAt(r, startField, idx);
      const e = Math.max(s, numAt(r, endField, s + 1));
      if (s < lo) lo = s;
      if (e > hi) hi = e;
      return { idx, stage: st, start: s, end: e };
    });

    parsed.sort((a, b) => a.start - b.start);
    if (!Number.isFinite(lo) || !Number.isFinite(hi) || hi <= lo) {
      lo = 0;
      hi = 24;
    }
    return { stages: stageList, intervals: parsed, minT: lo, maxT: hi };
  }, [rows, stageField, startField, endField, props.stagesOrder]);

  const xScale = useMemo(
    () => scaleLinear({ domain: [minT, maxT], range: [0, pw] }),
    [minT, maxT, pw]
  );
  const tierH = ph / Math.max(1, stages.length);
  const pillH = Math.max(12, Math.min(26, tierH * 0.56));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="stage"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={intervals.length}
      seriesCount={Math.max(1, stages.length)}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Stage horizontal tier tracks */}
          {stages.map((st, sIdx) => {
            const cy = sIdx * tierH + tierH / 2;
            const color = themeTokens.palette[sIdx % themeTokens.palette.length] ?? "#2563eb";
            return (
              <g key={`st-track-${st}`}>
                <line
                  x1={0}
                  y1={cy}
                  x2={pw}
                  y2={cy}
                  stroke={themeTokens.gridColor}
                  strokeWidth={1}
                  strokeDasharray="3 3"
                />
                <circle cx={-16} cy={cy} r={3.5} fill={color} />
                <text
                  x={-24}
                  y={cy + 4}
                  textAnchor="end"
                  fontSize={11.5}
                  fontWeight={600}
                  fill={themeTokens.foreground}
                >
                  {st}
                </text>
              </g>
            );
          })}

          {/* Vertical transition connectors between consecutive stage capsules */}
          <g data-glimmer-role="stage-transitions" pointerEvents="none">
            {intervals.slice(0, -1).map((curr, i) => {
              const next = intervals[i + 1]!;
              const sIdxA = Math.max(0, stages.indexOf(curr.stage));
              const sIdxB = Math.max(0, stages.indexOf(next.stage));
              if (sIdxA === sIdxB && Math.abs(next.start - curr.end) > (maxT - minT) * 0.05) {
                return null;
              }
              const xA = xScale(curr.end);
              const yA = sIdxA * tierH + tierH / 2;
              const xB = xScale(next.start);
              const yB = sIdxB * tierH + tierH / 2;
              const mx = (xA + xB) * 0.5;
              return (
                <path
                  key={`st-conn-${i}`}
                  d={`M${xA.toFixed(1)},${yA.toFixed(1)} C${mx.toFixed(1)},${yA.toFixed(1)} ${mx.toFixed(1)},${yB.toFixed(1)} ${xB.toFixed(1)},${yB.toFixed(1)}`}
                  fill="none"
                  stroke={themeTokens.mutedForeground}
                  strokeOpacity={0.55}
                  strokeWidth={1.5}
                />
              );
            })}
          </g>

          {/* Rounded stage capsules */}
          {intervals.map((iv) => {
            const sIdx = Math.max(0, stages.indexOf(iv.stage));
            const color = themeTokens.palette[sIdx % themeTokens.palette.length] ?? "#2563eb";
            const x0 = xScale(iv.start);
            const x1 = xScale(iv.end);
            const w = Math.max(4, x1 - x0);
            const cy = sIdx * tierH + tierH / 2;
            const isActive = ctx.interaction.activeIndex === iv.idx;

            return (
              <rect
                key={`st-pill-${iv.idx}`}
                data-glimmer-role="datum"
                x={x0}
                y={cy - pillH / 2}
                width={w}
                height={pillH}
                rx={pillH / 2}
                fill={color}
                fillOpacity={isActive ? 1 : 0.9}
                stroke={isActive ? themeTokens.foreground : themeTokens.background}
                strokeWidth={isActive ? 1.6 : 1}
                style={{ cursor: "pointer" }}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: iv.idx,
                    focusedSeriesIndex: sIdx,
                    activeXLabel: iv.stage,
                    pointerX: viewport.plotBox.x + x0 + w / 2,
                    pointerY: viewport.plotBox.y + cy - pillH / 2,
                    items: [
                      {
                        seriesId: iv.stage,
                        label: `${Number(iv.start.toFixed(2))} → ${Number(iv.end.toFixed(2))}`,
                        color,
                        value: iv.end - iv.start,
                        formattedValue: `${Number((iv.end - iv.start).toFixed(2))}`
                      }
                    ]
                  })
                }
              />
            );
          })}

          {/* Bottom time ticks */}
          {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
            const tv = minT + t * (maxT - minT);
            return (
              <text
                key={`st-xt-${i}`}
                x={xScale(tv)}
                y={ph + 18}
                textAnchor="middle"
                fontSize={10.5}
                fill={themeTokens.mutedForeground}
              >
                {Number(tv.toFixed(1))}
              </text>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 7. SegmentedDonutChart — ECharts v6 `segmented-doughnut` / `pie-padAngle`
 * ========================================================================== */
export interface SegmentedDonutChartProps<TDatum = Record<string, unknown>>
  extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly value?: number;
  readonly max?: number;
  readonly categoryField?: string;
  readonly valueField?: string;
  readonly segmentCount?: number;
  readonly centerLabel?: string;
}

export function SegmentedDonutChart<TDatum = Record<string, unknown>>(
  props: SegmentedDonutChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 420, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const categoryField = props.categoryField ?? props._specOverride?.x?.field ?? "name";
  const valueField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "value");
  const segmentCount = Math.max(
    6,
    Math.min(72, props.segmentCount ?? props._specOverride?.segmentCount ?? 24)
  );
  const maxVal = props.max ?? props._specOverride?.max ?? 100;

  const rows = useMemo<readonly Record<string, unknown>[]>(() => {
    if (props._specOverride?.data && props._specOverride.data.length > 0) {
      return props._specOverride.data;
    }
    if (props.data && props.data.length > 0) {
      return props.data as readonly Record<string, unknown>[];
    }
    return [{ [categoryField]: props.centerLabel ?? "Progress", [valueField]: props.value ?? 72 }];
  }, [props._specOverride, props.data, categoryField, valueField, props.centerLabel, props.value]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "segmentedDonut",
        segmentCount,
        max: maxVal,
        ...(props.centerLabel ? { centerLabel: props.centerLabel } : {}),
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        x: { field: categoryField },
        series: [
          {
            id: valueField,
            mark: "segmentedDonut",
            key: valueField,
            categoryKey: categoryField,
            label: humanizeKey(valueField)
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      segmentCount,
      maxVal,
      props.centerLabel,
      rows,
      categoryField,
      valueField
    ]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 18, right: 18, bottom: 18, left: 18 } }),
    [width, height]
  );

  const cx = viewport.plotBox.width / 2;
  const cy = viewport.plotBox.height / 2;
  const outerR = Math.max(44, Math.min(cx, cy) * 0.84);
  const innerR = outerR * 0.64;

  const { pills, centerValueText, centerSubText } = useMemo(() => {
    const stepAngle = (Math.PI * 2) / segmentCount;
    const gapAngle = Math.min(stepAngle * 0.34, 0.075);

    if (rows.length === 1) {
      const val = Math.max(0, numAt(rows[0], valueField, 0));
      const ratio = Math.max(0, Math.min(1, val / Math.max(1e-6, maxVal)));
      const activeSegs = Math.round(ratio * segmentCount);
      const col = themeTokens.palette[0] ?? "#2563eb";
      const label = String(rows[0]?.[categoryField] ?? props.centerLabel ?? "Score");

      const list = Array.from({ length: segmentCount }, (_, i) => {
        const startAngle = i * stepAngle + gapAngle / 2;
        const endAngle = (i + 1) * stepAngle - gapAngle / 2;
        const filled = i < activeSegs;
        return {
          idx: i,
          datumIdx: 0,
          filled,
          label,
          value: val,
          color: filled ? col : themeTokens.gridColor,
          d: arcPath({ innerRadius: innerR, outerRadius: outerR, startAngle, endAngle })
        };
      });

      return {
        pills: list,
        centerValueText: `${Math.round(ratio * 100)}%`,
        centerSubText: props.centerLabel ?? spec.centerLabel ?? label
      };
    }

    const total = rows.reduce((acc, r) => acc + Math.max(0, numAt(r, valueField, 0)), 0) || 1;
    // Assign each discrete pill block to a category proportionally
    const catBlocks: { datumIdx: number; label: string; val: number; color: string }[] = [];
    rows.forEach((r, rIdx) => {
      const val = Math.max(0, numAt(r, valueField, 0));
      const count =
        rIdx === rows.length - 1
          ? Math.max(1, segmentCount - catBlocks.length)
          : Math.max(1, Math.round((val / total) * segmentCount));
      const color = themeTokens.palette[rIdx % themeTokens.palette.length] ?? "#2563eb";
      const label = String(r[categoryField] ?? `Slice ${rIdx + 1}`);
      for (let k = 0; k < count && catBlocks.length < segmentCount; k++) {
        catBlocks.push({ datumIdx: rIdx, label, val, color });
      }
    });
    while (catBlocks.length < segmentCount && catBlocks.length > 0) {
      catBlocks.push(catBlocks[catBlocks.length - 1]!);
    }

    const list = catBlocks.map((cb, i) => {
      const startAngle = i * stepAngle + gapAngle / 2;
      const endAngle = (i + 1) * stepAngle - gapAngle / 2;
      return {
        idx: i,
        datumIdx: cb.datumIdx,
        filled: true,
        label: cb.label,
        value: cb.val,
        color: cb.color,
        d: arcPath({ innerRadius: innerR, outerRadius: outerR, startAngle, endAngle })
      };
    });

    return {
      pills: list,
      centerValueText: formatValue(total, "compact"),
      centerSubText: props.centerLabel ?? spec.centerLabel ?? "Total"
    };
  }, [
    rows,
    segmentCount,
    valueField,
    categoryField,
    maxVal,
    innerR,
    outerR,
    themeTokens.palette,
    themeTokens.gridColor,
    props.centerLabel,
    spec.centerLabel
  ]);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="segmentedDonut"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={pills.length}
      seriesCount={rows.length}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x + cx},${viewport.plotBox.y + cy})`}>
          {pills.map((pill) => {
            const isActive = ctx.interaction.activeIndex === pill.idx;
            return (
              <path
                key={`seg-pill-${pill.idx}`}
                data-glimmer-role="datum"
                d={pill.d}
                fill={pill.color}
                fillOpacity={pill.filled ? (isActive ? 1 : 0.88) : 0.35}
                stroke={isActive ? themeTokens.foreground : "none"}
                strokeWidth={isActive ? 1.4 : 0}
                style={{ cursor: "pointer" }}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: pill.idx,
                    focusedSeriesIndex: pill.datumIdx,
                    activeXLabel: `${pill.label} (Segment ${pill.idx + 1}/${segmentCount})`,
                    pointerX: viewport.plotBox.x + cx,
                    pointerY: viewport.plotBox.y + cy - innerR * 0.4,
                    items: [
                      {
                        seriesId: valueField,
                        label: pill.label,
                        color: pill.color,
                        value: pill.value,
                        formattedValue: formatValue(pill.value, "compact")
                      }
                    ]
                  })
                }
              />
            );
          })}
          <text
            x={0}
            y={4}
            textAnchor="middle"
            fontSize={Math.max(18, Math.round(innerR * 0.38))}
            fontWeight={700}
            fill={themeTokens.foreground}
          >
            {centerValueText}
          </text>
          <text
            x={0}
            y={22}
            textAnchor="middle"
            fontSize={11.5}
            fill={themeTokens.mutedForeground}
          >
            {centerSubText}
          </text>
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 8. LiquidFillChart — ECharts `echarts-liquidfill` (Multi-Wave Liquid Gauge)
 * ========================================================================== */
export interface LiquidFillChartProps<TDatum = Record<string, unknown>>
  extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly value?: number; // 0..1 or 0..100
  readonly max?: number;
  readonly valueField?: string;
  readonly label?: string;
  readonly shape?: "circle" | "rect" | "diamond";
  readonly color?: string;
}

export function LiquidFillChart<TDatum = Record<string, unknown>>(
  props: LiquidFillChartProps<TDatum>
): React.ReactElement {
  const uid = useId().replace(/:/g, "");
  const [size, setSize] = useState({ width: props.width ?? 360, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const valueField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "value");
  const shape = props.shape ?? props._specOverride?.liquidShape ?? "circle";

  const rows = useMemo<readonly Record<string, unknown>[]>(() => {
    if (props._specOverride?.data && props._specOverride.data.length > 0) {
      return props._specOverride.data;
    }
    if (props.data && props.data.length > 0) {
      return props.data as readonly Record<string, unknown>[];
    }
    return [{ label: props.label ?? "Level", [valueField]: props.value ?? 0.64 }];
  }, [props._specOverride, props.data, props.label, valueField, props.value]);

  const rawPrimary = props.value ?? numAt(rows[0], valueField, 0.64);
  const inferredMax =
    props.max ??
    props._specOverride?.max ??
    (rawPrimary > 1.0001 || rows.some((r) => numAt(r, valueField, 0) > 1.0001) ? 100 : 1);
  const ratio = Math.max(0, Math.min(1, rawPrimary / Math.max(1e-6, inferredMax)));

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "liquidFill",
        liquidShape: shape,
        max: inferredMax,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        series: [
          {
            id: valueField,
            mark: "liquidFill",
            key: valueField,
            label: props.label ?? humanizeKey(valueField)
          }
        ]
      },
    [props._specOverride, props.id, props.title, props.description, shape, inferredMax, rows, valueField, props.label]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 16, right: 16, bottom: 16, left: 16 } }),
    [width, height]
  );

  const cx = viewport.plotBox.width / 2;
  const cy = viewport.plotBox.height / 2;
  const r = Math.max(44, Math.min(cx, cy) * 0.82);
  const primaryColor = props.color ?? themeTokens.palette[0] ?? "#0ea5e9";

  // Build sinusoidal wave paths inside [cx - r .. cx + r]
  const waveLevels = useMemo(() => {
    const baseValues =
      rows.length > 1
        ? rows.slice(0, 3).map((row) =>
            Math.max(0, Math.min(1, numAt(row, valueField, rawPrimary) / Math.max(1e-6, inferredMax)))
          )
        : [ratio, Math.max(0.02, ratio - 0.045)];

    return baseValues.map((lvl, wIdx) => {
      const waterY = cy + r - lvl * (2 * r);
      const amp = Math.max(3, r * (0.075 - wIdx * 0.015)) * (lvl <= 0.01 || lvl >= 0.99 ? 0.15 : 1);
      const freq = (Math.PI * 2) / (r * 1.35);
      const phase = wIdx * 1.85;
      const leftX = cx - r - 12;
      const rightX = cx + r + 12;
      const bottomY = cy + r + 16;
      const steps = 36;
      const pts: string[] = [];
      for (let i = 0; i <= steps; i++) {
        const px = leftX + (i / steps) * (rightX - leftX);
        const py = waterY + Math.sin((px - leftX) * freq + phase) * amp;
        pts.push(`${i === 0 ? "M" : "L"}${px.toFixed(1)},${py.toFixed(1)}`);
      }
      pts.push(`L${rightX.toFixed(1)},${bottomY.toFixed(1)} L${leftX.toFixed(1)},${bottomY.toFixed(1)} Z`);
      return {
        idx: wIdx,
        lvl,
        d: pts.join(" "),
        opacity: wIdx === 0 ? 0.86 : 0.44
      };
    });
  }, [rows, valueField, rawPrimary, inferredMax, ratio, cx, cy, r]);

  const vesselElement = (inset: number, extraProps: React.SVGProps<SVGElement>) => {
    const ri = Math.max(4, r - inset);
    if (shape === "rect") {
      return (
        <rect
          x={cx - ri}
          y={cy - ri}
          width={ri * 2}
          height={ri * 2}
          rx={ri * 0.24}
          {...(extraProps as React.SVGProps<SVGRectElement>)}
        />
      );
    }
    if (shape === "diamond") {
      const pts = `${cx},${cy - ri} ${cx + ri},${cy} ${cx},${cy + ri} ${cx - ri},${cy}`;
      return <polygon points={pts} {...(extraProps as React.SVGProps<SVGPolygonElement>)} />;
    }
    return <circle cx={cx} cy={cy} r={ri} {...(extraProps as React.SVGProps<SVGCircleElement>)} />;
  };

  const pctText = `${Math.round(ratio * 100)}%`;
  const subLabel = props.label ?? spec.series[0]?.label ?? "";
  const vesselClipId = `glimmer-liquid-vessel-${uid}`;
  const waveClipId = `glimmer-liquid-wave-${uid}`;
  const submergedFg = accessibleForeground(primaryColor);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="liquidFill"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={waveLevels.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          <defs>
            <clipPath id={vesselClipId}>{vesselElement(6, {})}</clipPath>
            {waveLevels[0] && (
              <clipPath id={waveClipId}>
                <path d={waveLevels[0].d} />
              </clipPath>
            )}
          </defs>

          {/* Outer bezel ring */}
          {vesselElement(0, {
            fill: themeTokens.background,
            stroke: primaryColor,
            strokeWidth: 3.5,
            strokeOpacity: 0.85
          })}

          {/* Interior background + clipped liquid waves */}
          <g
            clipPath={`url(#${vesselClipId})`}
            style={{ cursor: "pointer" }}
            onPointerMove={() =>
              ctx.setInteraction({
                mode: "hovering",
                activeIndex: 0,
                focusedSeriesIndex: 0,
                activeXLabel: subLabel || "Liquid Level",
                pointerX: viewport.plotBox.x + cx,
                pointerY: viewport.plotBox.y + cy,
                items: [
                  {
                    seriesId: valueField,
                    label: subLabel || "Completion",
                    color: primaryColor,
                    value: Number((ratio * 100).toFixed(1)),
                    formattedValue: pctText
                  }
                ]
              })
            }
          >
            {vesselElement(6, {
              fill: primaryColor,
              fillOpacity: 0.08
            })}
            {/* Render back waves first, primary front wave last */}
            {[...waveLevels].reverse().map((wv) => (
              <path
                key={`liq-wave-${wv.idx}`}
                data-glimmer-role="datum"
                d={wv.d}
                fill={primaryColor}
                fillOpacity={wv.opacity}
              />
            ))}

            {/* Above-water text layer */}
            <text
              x={cx}
              y={cy + 6}
              textAnchor="middle"
              fontSize={Math.max(22, Math.round(r * 0.38))}
              fontWeight={700}
              fill={primaryColor}
            >
              {pctText}
            </text>
            {subLabel && (
              <text
                x={cx}
                y={cy + 26}
                textAnchor="middle"
                fontSize={11.5}
                fontWeight={500}
                fill={themeTokens.mutedForeground}
              >
                {subLabel}
              </text>
            )}

            {/* Submerged contrast-inverted text layer clipped to primary wave! */}
            {waveLevels[0] && (
              <g clipPath={`url(#${waveClipId})`} pointerEvents="none">
                <text
                  x={cx}
                  y={cy + 6}
                  textAnchor="middle"
                  fontSize={Math.max(22, Math.round(r * 0.38))}
                  fontWeight={700}
                  fill={submergedFg}
                >
                  {pctText}
                </text>
                {subLabel && (
                  <text
                    x={cx}
                    y={cy + 26}
                    textAnchor="middle"
                    fontSize={11.5}
                    fontWeight={500}
                    fill={submergedFg}
                    fillOpacity={0.9}
                  >
                    {subLabel}
                  </text>
                )}
              </g>
            )}
          </g>
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 9. CalendarPieChart — ECharts `calendar-pie` (Calendar Matrix with Mini Pies)
 * ========================================================================== */
export interface CalendarPieChartProps<TDatum = Record<string, unknown>>
  extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly dateField?: string;
  readonly sliceFields?: readonly string[];
}

const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function CalendarPieChart<TDatum = Record<string, unknown>>(
  props: CalendarPieChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 380 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const dateField = props.dateField ?? props._specOverride?.x?.field ?? "date";

  const sliceKeys = useMemo<readonly string[]>(() => {
    if (props.sliceFields && props.sliceFields.length > 0) return props.sliceFields;
    if (props._specOverride && props._specOverride.series.length > 0) {
      return props._specOverride.series.map((s, i) =>
        typeof s.key === "string" ? s.key : `s${i}`
      );
    }
    const sample = rows[0] ?? {};
    return Object.keys(sample).filter((k) => k !== dateField && isFiniteNumber(sample[k]));
  }, [props.sliceFields, props._specOverride, rows, dateField]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "calendarPie",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        x: { field: dateField },
        series: sliceKeys.map((k) => ({
          id: k,
          mark: "calendarPie",
          key: k,
          label: humanizeKey(k)
        }))
      },
    [props._specOverride, props.id, props.title, props.description, rows, dateField, sliceKeys]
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
        userMargin: { top: 28, right: 20, bottom: 28, left: 20 }
      }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  const { dayCells, weekCount } = useMemo(() => {
    const parsed = rows.map((r, idx) => {
      const dateStr = String(r[dateField] ?? `2026-03-${String(idx + 1).padStart(2, "0")}`);
      const ts = Date.parse(dateStr);
      const dt = Number.isFinite(ts) ? new Date(ts) : new Date(Date.UTC(2026, 2, idx + 1));
      const dow = dt.getUTCDay();
      const dayNum = dt.getUTCDate();
      const slices = sliceKeys.map((k) => Math.max(0, numAt(r, k, 0)));
      const total = slices.reduce((a, b) => a + b, 0);
      return { idx, dateStr, dt, dow, dayNum, slices, total };
    });

    if (parsed.length === 0) return { dayCells: [], weekCount: 1 };

    // Anchor first cell's week at row 0
    const firstDt = parsed[0]!.dt;
    const firstSundayMs =
      Date.UTC(firstDt.getUTCFullYear(), firstDt.getUTCMonth(), firstDt.getUTCDate()) -
      firstDt.getUTCDay() * 86_400_000;

    let maxWeek = 0;
    const withGrid = parsed.map((cell) => {
      const dayMs = Date.UTC(
        cell.dt.getUTCFullYear(),
        cell.dt.getUTCMonth(),
        cell.dt.getUTCDate()
      );
      const weekRow = Math.max(0, Math.floor((dayMs - firstSundayMs) / (7 * 86_400_000)));
      if (weekRow > maxWeek) maxWeek = weekRow;
      return { ...cell, weekRow };
    });

    return { dayCells: withGrid, weekCount: maxWeek + 1 };
  }, [rows, dateField, sliceKeys]);

  const colW = pw / 7;
  const rowH = (ph - 18) / Math.max(1, weekCount);
  const pieR = Math.max(6, Math.min(colW, rowH) * 0.31);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="calendarPie"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={dayCells.length}
      seriesCount={Math.max(1, sliceKeys.length)}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Weekday header row */}
          {WEEKDAY_SHORT.map((wd, i) => (
            <text
              key={`wd-${wd}`}
              x={(i + 0.5) * colW}
              y={10}
              textAnchor="middle"
              fontSize={11}
              fontWeight={600}
              fill={themeTokens.mutedForeground}
            >
              {wd}
            </text>
          ))}

          {/* Calendar day cells with embedded mini pies */}
          {dayCells.map((cell) => {
            const x0 = cell.dow * colW;
            const y0 = 18 + cell.weekRow * rowH;
            const cx = x0 + colW / 2;
            const cy = y0 + rowH * 0.56;
            const isActive = ctx.interaction.activeIndex === cell.idx;
            const arcs = pieLayout(
              cell.slices.map((v, kIdx) => ({ v, kIdx })),
              { value: (d) => d.v, sortValues: "none", padAngle: 0 }
            );

            return (
              <g
                key={`cal-pie-${cell.idx}`}
                data-glimmer-role="datum"
                style={{ cursor: "pointer" }}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: cell.idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: cell.dateStr,
                    pointerX: viewport.plotBox.x + cx,
                    pointerY: viewport.plotBox.y + cy,
                    items: sliceKeys.map((k, kIdx) => ({
                      seriesId: k,
                      label: humanizeKey(k),
                      color: themeTokens.palette[kIdx % themeTokens.palette.length] ?? "#2563eb",
                      value: cell.slices[kIdx] ?? 0,
                      formattedValue: formatValue(cell.slices[kIdx] ?? 0, "compact")
                    }))
                  })
                }
              >
                <rect
                  x={x0 + 1.5}
                  y={y0 + 1.5}
                  width={Math.max(4, colW - 3)}
                  height={Math.max(4, rowH - 3)}
                  rx={5}
                  fill={themeTokens.gridColor}
                  fillOpacity={isActive ? 0.34 : 0.14}
                  stroke={isActive ? themeTokens.foreground : themeTokens.gridColor}
                  strokeWidth={isActive ? 1.4 : 0.9}
                />
                <text
                  x={x0 + 6}
                  y={y0 + 13}
                  fontSize={9.5}
                  fontWeight={600}
                  fill={themeTokens.mutedForeground}
                >
                  {cell.dayNum}
                </text>

                {cell.total > 0 && (
                  <g transform={`translate(${cx},${cy})`}>
                    {arcs.map((arc) => {
                      if (arc.value <= 0) return null;
                      const col =
                        themeTokens.palette[arc.data.kIdx % themeTokens.palette.length] ??
                        "#2563eb";
                      return (
                        <path
                          key={`cp-slice-${arc.data.kIdx}`}
                          d={arcPath({
                            innerRadius: 0,
                            outerRadius: isActive ? pieR + 1.5 : pieR,
                            startAngle: arc.startAngle,
                            endAngle: arc.endAngle
                          })}
                          fill={col}
                          stroke={themeTokens.background}
                          strokeWidth={0.7}
                        />
                      );
                    })}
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
 * 10. CartesianGraphChart — ECharts `graph-cartesian-layout` (Graph on X/Y Axes)
 * ========================================================================== */
export interface CartesianGraphChartProps extends EChartsCommonProps {
  readonly nodes?: readonly GraphNodeInput[];
  readonly links?: readonly GraphLinkInput[];
}

export function CartesianGraphChart(props: CartesianGraphChartProps): React.ReactElement {
  const uid = useId().replace(/:/g, "");
  const [size, setSize] = useState({ width: props.width ?? 660, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const nodes = props._specOverride?.graph?.nodes ?? props.nodes ?? [];
  const links = props._specOverride?.graph?.links ?? props.links ?? [];

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "cartesianGraph",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: [],
        graph: { nodes, links },
        series: [{ id: "degree", mark: "cartesianGraph", key: "value", label: "Node Value" }]
      },
    [props._specOverride, props.id, props.title, props.description, nodes, links]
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

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  const { placedNodes, xLabels, yLabels } = useMemo(() => {
    const allNumX = nodes.length > 0 && nodes.every((n) => typeof n.x === "number");
    const allNumY = nodes.length > 0 && nodes.every((n) => typeof n.y === "number");

    const xCats: string[] = [];
    const yCats: string[] = [];
    if (!allNumX) {
      nodes.forEach((n, idx) => {
        const lbl = String(n.x ?? idx + 1);
        if (!xCats.includes(lbl)) xCats.push(lbl);
      });
    }
    if (!allNumY) {
      nodes.forEach((n, idx) => {
        const lbl = String(n.y ?? n.group ?? idx + 1);
        if (!yCats.includes(lbl)) yCats.push(lbl);
      });
    }

    const numXs = nodes.map((n, i) => (typeof n.x === "number" ? n.x : i));
    const numYs = nodes.map((n, i) => (typeof n.y === "number" ? n.y : (n.value ?? i)));
    let minX = Math.min(...numXs, 0);
    let maxX = Math.max(...numXs, 1);
    if (minX === maxX) maxX = minX + 1;
    let minY = Math.min(...numYs, 0);
    let maxY = Math.max(...numYs, 1);
    if (minY === maxY) maxY = minY + 1;

    const groups: string[] = [];
    for (const n of nodes) {
      const g = String(n.group ?? "default");
      if (!groups.includes(g)) groups.push(g);
    }

    const placed = nodes.map((n, idx) => {
      const px = allNumX
        ? (((typeof n.x === "number" ? n.x : idx) - minX) / (maxX - minX)) * (pw - 40) + 20
        : ((Math.max(0, xCats.indexOf(String(n.x ?? idx + 1))) + 0.5) / Math.max(1, xCats.length)) *
          pw;
      const py = allNumY
        ? ph -
          (((typeof n.y === "number" ? n.y : (n.value ?? idx)) - minY) / (maxY - minY)) *
            (ph - 36) -
          18
        : ((Math.max(0, yCats.indexOf(String(n.y ?? n.group ?? idx + 1))) + 0.5) /
            Math.max(1, yCats.length)) *
          ph;

      const deg = links.filter((l) => l.source === n.id || l.target === n.id).length;
      const val = n.value ?? deg;
      const gIdx = Math.max(0, groups.indexOf(String(n.group ?? "default")));
      const color = n.color ?? themeTokens.palette[gIdx % themeTokens.palette.length] ?? "#2563eb";
      const r = Math.max(7, Math.min(18, 7 + Math.sqrt(Math.max(1, val)) * 2.2));
      return {
        ...n,
        idx,
        px,
        py,
        deg,
        val,
        r,
        color
      };
    });

    const xTickLabels = allNumX
      ? [0, 0.5, 1].map((t) => ({
          px: 20 + t * (pw - 40),
          text: formatValue(minX + t * (maxX - minX), "compact")
        }))
      : xCats.map((c, i) => ({
          px: ((i + 0.5) / Math.max(1, xCats.length)) * pw,
          text: c
        }));

    const yTickLabels = allNumY
      ? [0, 0.5, 1].map((t) => ({
          py: ph - 18 - t * (ph - 36),
          text: formatValue(minY + t * (maxY - minY), "compact")
        }))
      : yCats.map((c, i) => ({
          py: ((i + 0.5) / Math.max(1, yCats.length)) * ph,
          text: c
        }));

    return { placedNodes: placed, xLabels: xTickLabels, yLabels: yTickLabels };
  }, [nodes, links, pw, ph, themeTokens.palette]);

  const byId = useMemo(() => new Map(placedNodes.map((n) => [n.id, n])), [placedNodes]);
  const arrowId = `glimmer-cg-arrow-${uid}`;

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="cartesianGraph"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={placedNodes.length}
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
              refX={9}
              refY={5}
              markerWidth={6}
              markerHeight={6}
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 10 5 L 0 8.5 z" fill={themeTokens.mutedForeground} />
            </marker>
          </defs>

          {/* Cartesian grid & axis labels */}
          {xLabels.map((xt, i) => (
            <g key={`cg-x-${i}`}>
              <line
                x1={xt.px}
                y1={0}
                x2={xt.px}
                y2={ph}
                stroke={themeTokens.gridColor}
                strokeDasharray="3 3"
              />
              <text
                x={xt.px}
                y={ph + 18}
                textAnchor="middle"
                fontSize={10.5}
                fill={themeTokens.mutedForeground}
              >
                {xt.text}
              </text>
            </g>
          ))}
          {yLabels.map((yt, i) => (
            <g key={`cg-y-${i}`}>
              <line
                x1={0}
                y1={yt.py}
                x2={pw}
                y2={yt.py}
                stroke={themeTokens.gridColor}
                strokeDasharray="3 3"
              />
              <text
                x={-8}
                y={yt.py + 3.5}
                textAnchor="end"
                fontSize={10.5}
                fill={themeTokens.mutedForeground}
              >
                {yt.text}
              </text>
            </g>
          ))}

          {/* Directed curved graph edges */}
          <g data-glimmer-role="cartesian-graph-links" pointerEvents="none">
            {links.map((lk, idx) => {
              const s = byId.get(lk.source);
              const t = byId.get(lk.target);
              if (!s || !t) return null;
              const dx = t.px - s.px;
              const dy = t.py - s.py;
              const dist = Math.hypot(dx, dy) || 1;
              // Trim endpoint back to target node perimeter so arrowhead lands cleanly
              const ux = dx / dist;
              const uy = dy / dist;
              const sx = s.px + ux * s.r;
              const sy = s.py + uy * s.r;
              const tx = t.px - ux * (t.r + 3);
              const ty = t.py - uy * (t.r + 3);
              const mx = (sx + tx) * 0.5 - uy * Math.min(28, dist * 0.16);
              const my = (sy + ty) * 0.5 + ux * Math.min(28, dist * 0.16);

              return (
                <path
                  key={`cg-lk-${idx}`}
                  d={`M${sx.toFixed(1)},${sy.toFixed(1)} Q${mx.toFixed(1)},${my.toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`}
                  fill="none"
                  stroke={themeTokens.mutedForeground}
                  strokeOpacity={0.62}
                  strokeWidth={1.4 + Math.min(2.2, (lk.weight ?? 1) * 0.3)}
                  markerEnd={`url(#${arrowId})`}
                />
              );
            })}
          </g>

          {/* Positioned graph nodes */}
          {placedNodes.map((n) => {
            const isActive = ctx.interaction.activeIndex === n.idx;
            return (
              <g
                key={`cg-node-${n.id}`}
                data-glimmer-role="datum"
                style={{ cursor: "pointer" }}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: n.idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: n.label ?? n.id,
                    pointerX: viewport.plotBox.x + n.px,
                    pointerY: viewport.plotBox.y + n.py,
                    items: [
                      {
                        seriesId: "degree",
                        label: n.group ?? "Connections",
                        color: n.color,
                        value: n.val,
                        formattedValue: formatValue(n.val, "compact")
                      }
                    ]
                  })
                }
              >
                <circle
                  cx={n.px}
                  cy={n.py}
                  r={isActive ? n.r + 2.5 : n.r}
                  fill={n.color}
                  stroke={themeTokens.background}
                  strokeWidth={2}
                />
                <text
                  x={n.px}
                  y={n.py - n.r - 5}
                  textAnchor="middle"
                  fontSize={10.5}
                  fontWeight={600}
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

/* ============================================================================
 * 11. OrthogonalTreeChart — ECharts `tree-basic` / `tree-polyline`
 * ========================================================================== */
export interface OrthogonalTreeChartProps extends EChartsCommonProps {
  readonly root?: HierarchyDatum;
  readonly orientation?: "horizontal" | "vertical";
}

export function OrthogonalTreeChart(props: OrthogonalTreeChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 360 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const orientation =
    props.orientation ??
    (props._specOverride?.layout === "vertical" ? "vertical" : "horizontal");
  const rootDatum = useMemo<HierarchyDatum>(
    () =>
      props._specOverride?.hierarchyRoot ??
      props.root ?? {
        name: "Root",
        children: []
      },
    [props._specOverride, props.root]
  );

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "orthogonalTree",
        layout: orientation,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: [],
        hierarchyRoot: rootDatum,
        series: [{ id: "value", mark: "orthogonalTree", key: "value", label: "Nodes" }]
      },
    [props._specOverride, props.id, props.title, props.description, orientation, rootDatum]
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
        userMargin:
          orientation === "horizontal"
            ? { top: 20, right: 112, bottom: 20, left: 96 }
            : { top: 28, right: 36, bottom: 36, left: 36 }
      }),
    [width, height, orientation]
  );

  const laidOut = useMemo(() => {
    const hRoot = hierarchy(rootDatum).sum((d) =>
      d.children && d.children.length > 0 ? 0 : (d.value ?? 1)
    );
    return treeLayout(hRoot, {
      width: viewport.plotBox.width,
      height: viewport.plotBox.height,
      orientation
    });
  }, [rootDatum, viewport.plotBox.width, viewport.plotBox.height, orientation]);

  const nodes = laidOut.descendants();
  const links = laidOut.links();

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="orthogonalTree"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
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
          {/* Orthogonal right-angle elbow connectors */}
          <g data-glimmer-role="orthogonal-tree-links" pointerEvents="none">
            {links.map((lk, idx) => {
              const sx = lk.source.x;
              const sy = lk.source.y;
              const tx = lk.target.x;
              const ty = lk.target.y;
              const d =
                orientation === "horizontal"
                  ? `M${sx.toFixed(1)},${sy.toFixed(1)} H${((sx + tx) * 0.5).toFixed(1)} V${ty.toFixed(1)} H${tx.toFixed(1)}`
                  : `M${sx.toFixed(1)},${sy.toFixed(1)} V${((sy + ty) * 0.5).toFixed(1)} H${tx.toFixed(1)} V${ty.toFixed(1)}`;
              return (
                <path
                  key={`ot-lk-${idx}`}
                  d={d}
                  fill="none"
                  stroke={themeTokens.mutedForeground}
                  strokeOpacity={0.58}
                  strokeWidth={1.45}
                />
              );
            })}
          </g>

          {/* Tree nodes with ECharts-style branch/leaf indicator */}
          {nodes.map((node, idx) => {
            const hasChildren = Boolean(node.children && node.children.length > 0);
            const color =
              node.data.color ??
              themeTokens.palette[node.depth % themeTokens.palette.length] ??
              "#2563eb";
            const isActive = ctx.interaction.activeIndex === idx;
            const r = hasChildren ? 6.5 : 5;

            return (
              <g
                key={`ot-node-${idx}`}
                data-glimmer-role="datum"
                transform={`translate(${node.x.toFixed(1)},${node.y.toFixed(1)})`}
                style={{ cursor: "pointer" }}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: node.data.name,
                    pointerX: viewport.plotBox.x + node.x,
                    pointerY: viewport.plotBox.y + node.y,
                    items: [
                      {
                        seriesId: "value",
                        label: hasChildren ? "Subtree Total" : "Leaf Value",
                        color,
                        value: node.value,
                        formattedValue: formatValue(node.value, "compact")
                      }
                    ]
                  })
                }
              >
                <rect
                  x={-r}
                  y={-r}
                  width={r * 2}
                  height={r * 2}
                  rx={hasChildren ? 3 : r}
                  fill={hasChildren ? themeTokens.background : color}
                  stroke={color}
                  strokeWidth={isActive ? 2.4 : 1.8}
                />
                {hasChildren && (
                  <line
                    x1={-2.8}
                    y1={0}
                    x2={2.8}
                    y2={0}
                    stroke={color}
                    strokeWidth={1.6}
                  />
                )}
                <text
                  x={orientation === "horizontal" ? (hasChildren ? -10 : 10) : 0}
                  y={orientation === "horizontal" ? 3.5 : hasChildren ? -11 : 15}
                  textAnchor={
                    orientation === "horizontal" ? (hasChildren ? "end" : "start") : "middle"
                  }
                  fontSize={11}
                  fontWeight={hasChildren ? 600 : 400}
                  fill={themeTokens.foreground}
                >
                  {node.data.name}
                </text>
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 12. SpeedometerGaugeChart — ECharts `gauge-speed` / `gauge-car`
 * ========================================================================== */
export interface SpeedometerGaugeChartProps<TDatum = Record<string, unknown>>
  extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly value?: number;
  readonly min?: number;
  readonly max?: number;
  readonly unit?: string;
  readonly label?: string;
  readonly valueField?: string;
  readonly splitNumber?: number;
}

export function SpeedometerGaugeChart<TDatum = Record<string, unknown>>(
  props: SpeedometerGaugeChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 420, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const valueField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "value");
  const minVal = props.min ?? props._specOverride?.min ?? 0;
  const maxVal = Math.max(minVal + 1e-6, props.max ?? props._specOverride?.max ?? 220);
  const unit = props.unit ?? props._specOverride?.series[0]?.unit ?? "km/h";
  const splitNumber = Math.max(4, Math.min(16, props.splitNumber ?? 10));

  const rows = useMemo<readonly Record<string, unknown>[]>(() => {
    if (props._specOverride?.data && props._specOverride.data.length > 0) {
      return props._specOverride.data;
    }
    if (props.data && props.data.length > 0) {
      return props.data as readonly Record<string, unknown>[];
    }
    return [{ label: props.label ?? "Speed", [valueField]: props.value ?? 148 }];
  }, [props._specOverride, props.data, props.label, valueField, props.value]);

  const rawVal = props.value ?? numAt(rows[0], valueField, 148);
  const clamped = Math.max(minVal, Math.min(maxVal, rawVal));
  const ratio = (clamped - minVal) / (maxVal - minVal);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "speedometerGauge",
        min: minVal,
        max: maxVal,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        series: [
          {
            id: valueField,
            mark: "speedometerGauge",
            key: valueField,
            unit,
            label: props.label ?? humanizeKey(valueField)
          }
        ]
      },
    [props._specOverride, props.id, props.title, props.description, minVal, maxVal, rows, valueField, unit, props.label]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 16, right: 16, bottom: 16, left: 16 } }),
    [width, height]
  );

  const cx = viewport.plotBox.width / 2;
  const cy = viewport.plotBox.height * 0.56;
  const outerR = Math.max(54, Math.min(viewport.plotBox.width * 0.43, viewport.plotBox.height * 0.47));
  const trackW = Math.max(8, outerR * 0.11);
  const innerR = outerR - trackW;

  // arcPath uses 0 at 12 o'clock clockwise: 240 deg sweep from -120 deg (-2pi/3) to +120 deg (+2pi/3)
  const startA = -(Math.PI * 2) / 3;
  const sweep = (Math.PI * 4) / 3;
  const zones = [
    { from: 0, to: 0.35, color: "#10b981" },
    { from: 0.35, to: 0.75, color: themeTokens.palette[0] ?? "#0ea5e9" },
    { from: 0.75, to: 1, color: "#ef4444" }
  ];

  const needleAngle = startA + ratio * sweep;
  // Convert clock-0-up angle to math cos/sin: x = sin(a), y = -cos(a)
  const tipX = Math.sin(needleAngle) * (innerR - 8);
  const tipY = -Math.cos(needleAngle) * (innerR - 8);
  const tailX = -Math.sin(needleAngle) * 14;
  const tailY = Math.cos(needleAngle) * 14;
  const perpX = Math.cos(needleAngle) * 4.2;
  const perpY = Math.sin(needleAngle) * 4.2;
  const activeColor =
    zones.find((z) => ratio >= z.from && ratio <= z.to)?.color ?? zones[1]!.color;

  const totalMinor = splitNumber * 5;

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="speedometerGauge"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={1}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x + cx},${viewport.plotBox.y + cy})`}>
          {/* Multi-zone perimeter bezel */}
          {zones.map((z, idx) => (
            <path
              key={`spd-zone-${idx}`}
              d={arcPath({
                innerRadius: innerR,
                outerRadius: outerR,
                startAngle: startA + z.from * sweep,
                endAngle: startA + z.to * sweep
              })}
              fill={z.color}
              fillOpacity={0.88}
            />
          ))}

          {/* Major & minor radial ticks + perimeter numeric scale */}
          {Array.from({ length: totalMinor + 1 }, (_, i) => {
            const t = i / totalMinor;
            const a = startA + t * sweep;
            const isMajor = i % 5 === 0;
            const r0 = innerR - 3;
            const r1 = innerR - (isMajor ? 12 : 7);
            const sx0 = Math.sin(a) * r0;
            const sy0 = -Math.cos(a) * r0;
            const sx1 = Math.sin(a) * r1;
            const sy1 = -Math.cos(a) * r1;
            const lblR = innerR - 23;
            const tickVal = minVal + t * (maxVal - minVal);
            return (
              <g key={`spd-tk-${i}`}>
                <line
                  x1={sx0}
                  y1={sy0}
                  x2={sx1}
                  y2={sy1}
                  stroke={isMajor ? themeTokens.foreground : themeTokens.mutedForeground}
                  strokeWidth={isMajor ? 1.8 : 1}
                  strokeOpacity={isMajor ? 0.85 : 0.55}
                />
                {isMajor && (
                  <text
                    x={Math.sin(a) * lblR}
                    y={-Math.cos(a) * lblR + 3.5}
                    textAnchor="middle"
                    fontSize={9.5}
                    fontWeight={600}
                    fill={themeTokens.mutedForeground}
                  >
                    {Math.round(tickVal)}
                  </text>
                )}
              </g>
            );
          })}

          {/* Tapered speedometer needle + center cap */}
          <g
            data-glimmer-role="datum"
            style={{ cursor: "pointer" }}
            onPointerMove={() =>
              ctx.setInteraction({
                mode: "hovering",
                activeIndex: 0,
                focusedSeriesIndex: 0,
                activeXLabel: props.label ?? spec.title ?? "Speedometer",
                pointerX: viewport.plotBox.x + cx,
                pointerY: viewport.plotBox.y + cy,
                items: [
                  {
                    seriesId: valueField,
                    label: props.label ?? humanizeKey(valueField),
                    color: activeColor,
                    value: rawVal,
                    formattedValue: `${Number(rawVal.toFixed(1))} ${unit}`
                  }
                ]
              })
            }
          >
            <polygon
              points={`${tipX.toFixed(1)},${tipY.toFixed(1)} ${(tailX + perpX).toFixed(1)},${(tailY + perpY).toFixed(1)} ${(tailX - perpX).toFixed(1)},${(tailY - perpY).toFixed(1)}`}
              fill={activeColor}
            />
            <circle
              cx={0}
              cy={0}
              r={7.5}
              fill={themeTokens.background}
              stroke={activeColor}
              strokeWidth={3}
            />
          </g>

          {/* Digital readout */}
          <text
            x={0}
            y={outerR * 0.52}
            textAnchor="middle"
            fontSize={Math.max(18, Math.round(outerR * 0.24))}
            fontWeight={700}
            fill={themeTokens.foreground}
          >
            {`${Number(rawVal.toFixed(1))} ${unit}`}
          </text>
          {props.label && (
            <text
              x={0}
              y={outerR * 0.52 + 17}
              textAnchor="middle"
              fontSize={11}
              fill={themeTokens.mutedForeground}
            >
              {props.label}
            </text>
          )}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 13. GradeGaugeChart — ECharts `gauge-grade` (Multi-Band Rating / Grade Gauge)
 * ========================================================================== */
export interface GradeGaugeChartProps<TDatum = Record<string, unknown>>
  extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly value?: number; // default 0..100 (or 0..1 if max=1)
  readonly min?: number;
  readonly max?: number;
  readonly label?: string;
  readonly valueField?: string;
  readonly bands?: readonly GradeBandSpec[];
}

const DEFAULT_GRADE_BANDS: readonly GradeBandSpec[] = [
  { max: 0.25, label: "Grade D", color: "#ef4444" },
  { max: 0.5, label: "Grade C", color: "#f59e0b" },
  { max: 0.75, label: "Grade B", color: "#0ea5e9" },
  { max: 1.0, label: "Grade A", color: "#10b981" }
];

export function GradeGaugeChart<TDatum = Record<string, unknown>>(
  props: GradeGaugeChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 440, height: props.height ?? 300 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const valueField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "value");
  const minVal = props.min ?? props._specOverride?.min ?? 0;
  const maxVal = Math.max(minVal + 1e-6, props.max ?? props._specOverride?.max ?? 100);
  const bands = props.bands ?? props._specOverride?.gradeBands ?? DEFAULT_GRADE_BANDS;

  const rows = useMemo<readonly Record<string, unknown>[]>(() => {
    if (props._specOverride?.data && props._specOverride.data.length > 0) {
      return props._specOverride.data;
    }
    if (props.data && props.data.length > 0) {
      return props.data as readonly Record<string, unknown>[];
    }
    return [{ label: props.label ?? "Rating", [valueField]: props.value ?? 82 }];
  }, [props._specOverride, props.data, props.label, valueField, props.value]);

  const rawVal = props.value ?? numAt(rows[0], valueField, 82);
  const clamped = Math.max(minVal, Math.min(maxVal, rawVal));
  const ratio = (clamped - minVal) / (maxVal - minVal);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "gradeGauge",
        min: minVal,
        max: maxVal,
        gradeBands: bands,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        series: [
          {
            id: valueField,
            mark: "gradeGauge",
            key: valueField,
            label: props.label ?? humanizeKey(valueField)
          }
        ]
      },
    [props._specOverride, props.id, props.title, props.description, minVal, maxVal, bands, rows, valueField, props.label]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 22, right: 24, bottom: 18, left: 24 } }),
    [width, height]
  );

  const cx = viewport.plotBox.width / 2;
  const cy = viewport.plotBox.height * 0.72;
  const outerR = Math.max(58, Math.min(viewport.plotBox.width * 0.39, viewport.plotBox.height * 0.62));
  const innerR = outerR * 0.76;

  // 180-degree upper semicircle from -90 deg (-pi/2) to +90 deg (+pi/2)
  const startA = -Math.PI / 2;
  const sweep = Math.PI;

  const normalizedBands = useMemo(() => {
    let prev = 0;
    return bands.map((b, idx) => {
      const normMax = b.max > 1.0001 ? (b.max - minVal) / (maxVal - minVal) : b.max;
      const to = Math.max(prev, Math.min(1, normMax));
      const item = {
        idx,
        from: prev,
        to,
        label: b.label,
        color: b.color ?? themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb"
      };
      prev = to;
      return item;
    });
  }, [bands, minVal, maxVal, themeTokens.palette]);

  const activeBand =
    normalizedBands.find((b) => ratio <= b.to + 1e-6) ??
    normalizedBands[normalizedBands.length - 1] ?? {
      label: "Grade A",
      color: "#10b981"
    };

  const needleA = startA + ratio * sweep;
  const tipX = Math.sin(needleA) * (innerR - 6);
  const tipY = -Math.cos(needleA) * (innerR - 6);
  const baseHalfX = Math.cos(needleA) * 4.5;
  const baseHalfY = Math.sin(needleA) * 4.5;

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="gradeGauge"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={normalizedBands.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x + cx},${viewport.plotBox.y + cy})`}>
          {normalizedBands.map((b) => {
            const a0 = startA + b.from * sweep + 0.012;
            const a1 = startA + b.to * sweep - 0.012;
            const midA = (a0 + a1) * 0.5;
            const lblR = outerR + 16;
            return (
              <g key={`grade-band-${b.idx}`}>
                <path
                  d={arcPath({
                    innerRadius: innerR,
                    outerRadius: outerR,
                    startAngle: a0,
                    endAngle: Math.max(a0 + 0.01, a1)
                  })}
                  fill={b.color}
                  fillOpacity={b.label === activeBand.label ? 1 : 0.72}
                />
                <text
                  x={Math.sin(midA) * lblR}
                  y={-Math.cos(midA) * lblR + 4}
                  textAnchor="middle"
                  fontSize={11}
                  fontWeight={b.label === activeBand.label ? 700 : 500}
                  fill={b.label === activeBand.label ? b.color : themeTokens.mutedForeground}
                >
                  {b.label}
                </text>
              </g>
            );
          })}

          {/* Pointer needle */}
          <g
            data-glimmer-role="datum"
            style={{ cursor: "pointer" }}
            onPointerMove={() =>
              ctx.setInteraction({
                mode: "hovering",
                activeIndex: 0,
                focusedSeriesIndex: 0,
                activeXLabel: activeBand.label,
                pointerX: viewport.plotBox.x + cx,
                pointerY: viewport.plotBox.y + cy - innerR * 0.4,
                items: [
                  {
                    seriesId: valueField,
                    label: `${activeBand.label} (${props.label ?? "Score"})`,
                    color: activeBand.color,
                    value: rawVal,
                    formattedValue: `${Number(rawVal.toFixed(1))}`
                  }
                ]
              })
            }
          >
            <polygon
              points={`${tipX.toFixed(1)},${tipY.toFixed(1)} ${baseHalfX.toFixed(1)},${baseHalfY.toFixed(1)} ${(-baseHalfX).toFixed(1)},${(-baseHalfY).toFixed(1)}`}
              fill={activeBand.color}
            />
            <circle
              cx={0}
              cy={0}
              r={7}
              fill={themeTokens.background}
              stroke={activeBand.color}
              strokeWidth={3}
            />
          </g>

          {/* Active grade title & score */}
          <text
            x={0}
            y={-innerR * 0.24}
            textAnchor="middle"
            fontSize={Math.max(18, Math.round(outerR * 0.22))}
            fontWeight={700}
            fill={activeBand.color}
          >
            {activeBand.label}
          </text>
          <text
            x={0}
            y={22}
            textAnchor="middle"
            fontSize={13}
            fontWeight={600}
            fill={themeTokens.foreground}
          >
            {`${Number(rawVal.toFixed(1))} / ${maxVal}`}
          </text>
        </g>
      )}
    </ChartRoot>
  );
}
