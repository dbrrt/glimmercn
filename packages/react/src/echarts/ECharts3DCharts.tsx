import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  WORLD_REGIONS_GEOJSON,
  computeForceGraph3DLayout,
  computeStreamlineTrails,
  create3DProjector,
  formatOklch,
  formatValue,
  globeGreatCircleArc,
  interpolateOklch,
  isFiniteNumber,
  parseOklch,
  projectExtrudedPolygon3D,
  projectGlobePoint,
  type Extruded3DFace,
  type GeoFeature,
  type GeoGeometry,
  type GeoPosition,
  type GraphLinkInput,
  type GraphNodeInput,
  type Projector3D
} from "@glimmercn/primitives";
import {
  computeChartDigest,
  humanizeKey,
  type ChartSpec,
  type GlobeFlightSpec,
  type Polygon3DSpec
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

function shadeColor(hexOrColor: string, lightnessFactor: number): string {
  const parsed = parseOklch(hexOrColor);
  return formatOklch({
    ...parsed,
    l: Math.max(0.08, Math.min(0.96, parsed.l * lightnessFactor))
  });
}

function multiStopInterpolate(
  stops: readonly string[],
  tRaw: number
): string {
  const t = Math.max(0, Math.min(1, Number.isFinite(tRaw) ? tRaw : 0));
  if (stops.length === 0) return "#2563eb";
  if (stops.length === 1) return stops[0]!;
  const scaled = t * (stops.length - 1);
  const idx = Math.min(stops.length - 2, Math.floor(scaled));
  const localT = scaled - idx;
  return interpolateOklch(stops[idx]!, stops[idx + 1]!)(localT);
}

interface OrbitState {
  readonly yaw: number;
  readonly pitch: number;
  readonly isDragging: boolean;
  readonly onPointerDown: (e: React.PointerEvent<SVGGElement>) => void;
  readonly onPointerMove: (e: React.PointerEvent<SVGGElement>) => void;
  readonly onPointerUp: (e: React.PointerEvent<SVGGElement>) => void;
}

function useOrbitAngles(
  initialYaw: number,
  initialPitch: number,
  pitchClamp: readonly [number, number] = [-75, 75]
): OrbitState {
  const [angles, setAngles] = useState({ yaw: initialYaw, pitch: initialPitch });
  const [isDragging, setIsDragging] = useState(false);
  const dragRef = useRef<{
    startX: number;
    startY: number;
    baseYaw: number;
    basePitch: number;
  } | null>(null);

  useEffect(() => {
    setAngles({ yaw: initialYaw, pitch: initialPitch });
  }, [initialYaw, initialPitch]);

  const onPointerDown = (e: React.PointerEvent<SVGGElement>) => {
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      baseYaw: angles.yaw,
      basePitch: angles.pitch
    };
    setIsDragging(true);
  };

  const onPointerMove = (e: React.PointerEvent<SVGGElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    const nextYaw = dragRef.current.baseYaw + dx * 0.45;
    const nextPitch = Math.max(
      pitchClamp[0],
      Math.min(pitchClamp[1], dragRef.current.basePitch + dy * 0.35)
    );
    setAngles({ yaw: nextYaw, pitch: nextPitch });
  };

  const onPointerUp = () => {
    dragRef.current = null;
    setIsDragging(false);
  };

  return {
    yaw: angles.yaw,
    pitch: angles.pitch,
    isDragging,
    onPointerDown,
    onPointerMove,
    onPointerUp
  };
}

function Box3DBackFrame(props: {
  readonly projector: Projector3D;
  readonly gridColor: string;
  readonly borderColor: string;
  readonly mutedText: string;
  readonly xLabel: string;
  readonly yLabel: string;
  readonly zLabel: string;
  readonly xDomain?: readonly [string, string];
  readonly yDomain?: readonly [string, string];
  readonly zDomain?: readonly [string, string];
}): React.ReactElement {
  const { projector, gridColor, borderColor, mutedText } = props;
  const ticks = [0.25, 0.5, 0.75];

  const xMid = projector.project(0.5, 1.08, 0);
  const yMid = projector.project(1.08, 0.5, 0);
  const zTop = projector.project(0, 0, 1.06);
  const zBot = projector.project(0, 0, 0);
  const x0Pt = projector.project(0, 1.05, 0);
  const x1Pt = projector.project(1, 1.05, 0);
  const y0Pt = projector.project(1.05, 0, 0);
  const y1Pt = projector.project(1.05, 1, 0);

  return (
    <g data-glimmer-role="box3d-back">
      {/* Subtle floor plane tint */}
      <polygon
        points={[
          projector.project(0, 0, 0),
          projector.project(1, 0, 0),
          projector.project(1, 1, 0),
          projector.project(0, 1, 0)
        ]
          .map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`)
          .join(" ")}
        fill={gridColor}
        fillOpacity={0.14}
      />
      {/* Floor internal grid lines */}
      {ticks.map((t) => {
        const a = projector.project(t, 0, 0);
        const b = projector.project(t, 1, 0);
        const c = projector.project(0, t, 0);
        const d = projector.project(1, t, 0);
        const zA = projector.project(0, 0, t);
        const zB = projector.project(1, 0, t);
        const zC = projector.project(0, 1, t);
        return (
          <g key={`grid3d-${t}`}>
            <line
              x1={a.sx}
              y1={a.sy}
              x2={b.sx}
              y2={b.sy}
              stroke={gridColor}
              strokeWidth={0.9}
              strokeDasharray="2 3"
            />
            <line
              x1={c.sx}
              y1={c.sy}
              x2={d.sx}
              y2={d.sy}
              stroke={gridColor}
              strokeWidth={0.9}
              strokeDasharray="2 3"
            />
            <line
              x1={zA.sx}
              y1={zA.sy}
              x2={zB.sx}
              y2={zB.sy}
              stroke={gridColor}
              strokeWidth={0.75}
              strokeOpacity={0.65}
              strokeDasharray="2 3"
            />
            <line
              x1={zA.sx}
              y1={zA.sy}
              x2={zC.sx}
              y2={zC.sy}
              stroke={gridColor}
              strokeWidth={0.75}
              strokeOpacity={0.65}
              strokeDasharray="2 3"
            />
          </g>
        );
      })}
      {/* Back + silhouette edges */}
      {projector.backEdges.map(([pa, pb], idx) => (
        <line
          key={`be-${idx}`}
          x1={pa.sx}
          y1={pa.sy}
          x2={pb.sx}
          y2={pb.sy}
          stroke={borderColor}
          strokeWidth={1.15}
        />
      ))}
      {/* Axis titles & min/max domain ticks */}
      <text
        x={xMid.sx}
        y={xMid.sy + 12}
        textAnchor="middle"
        fontSize={10.5}
        fontWeight={600}
        fill={mutedText}
      >
        {props.xLabel}
      </text>
      <text
        x={yMid.sx}
        y={yMid.sy + 12}
        textAnchor="middle"
        fontSize={10.5}
        fontWeight={600}
        fill={mutedText}
      >
        {props.yLabel}
      </text>
      <text
        x={zTop.sx}
        y={zTop.sy - 6}
        textAnchor="middle"
        fontSize={10.5}
        fontWeight={600}
        fill={mutedText}
      >
        {props.zLabel}
      </text>
      {props.xDomain && (
        <>
          <text x={x0Pt.sx} y={x0Pt.sy + 10} textAnchor="middle" fontSize={9} fill={mutedText}>
            {props.xDomain[0]}
          </text>
          <text x={x1Pt.sx} y={x1Pt.sy + 10} textAnchor="middle" fontSize={9} fill={mutedText}>
            {props.xDomain[1]}
          </text>
        </>
      )}
      {props.yDomain && (
        <>
          <text x={y0Pt.sx + 4} y={y0Pt.sy + 8} textAnchor="start" fontSize={9} fill={mutedText}>
            {props.yDomain[0]}
          </text>
          <text x={y1Pt.sx + 4} y={y1Pt.sy + 8} textAnchor="start" fontSize={9} fill={mutedText}>
            {props.yDomain[1]}
          </text>
        </>
      )}
      {props.zDomain && (
        <>
          <text x={zBot.sx - 6} y={zBot.sy + 3} textAnchor="end" fontSize={9} fill={mutedText}>
            {props.zDomain[0]}
          </text>
          <text x={zTop.sx - 6} y={zTop.sy + 8} textAnchor="end" fontSize={9} fill={mutedText}>
            {props.zDomain[1]}
          </text>
        </>
      )}
    </g>
  );
}

function Box3DFrontFrame(props: {
  readonly projector: Projector3D;
  readonly borderColor: string;
}): React.ReactElement {
  return (
    <g data-glimmer-role="box3d-front" pointerEvents="none">
      {props.projector.frontEdges.map(([pa, pb], idx) => (
        <line
          key={`fe-${idx}`}
          x1={pa.sx}
          y1={pa.sy}
          x2={pb.sx}
          y2={pb.sy}
          stroke={props.borderColor}
          strokeOpacity={0.45}
          strokeWidth={1}
          strokeDasharray="3 3"
        />
      ))}
    </g>
  );
}

/* ============================================================================
 * 19. Scatter3DChart — ECharts-GL `scatter3D`
 * ========================================================================== */
export interface Scatter3DChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly xField?: string;
  readonly yField?: string;
  readonly zField?: string;
  readonly sizeField?: string;
  readonly categoryField?: string;
  readonly yawDeg?: number;
  readonly pitchDeg?: number;
  readonly showDropLines?: boolean;
}

export function Scatter3DChart<TDatum = Record<string, unknown>>(
  props: Scatter3DChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 420 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];

  const xField = props.xField ?? props._specOverride?.x?.field ?? "x";
  const yField = props.yField ?? props._specOverride?.series[0]?.yField ?? "y";
  const zField =
    props.zField ??
    props._specOverride?.zField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "z");
  const sizeField = props.sizeField ?? props._specOverride?.series[0]?.sizeKey;
  const categoryField = props.categoryField ?? props._specOverride?.series[0]?.categoryKey;
  const initYaw = props.yawDeg ?? props._specOverride?.yawDeg ?? -38;
  const initPitch = props.pitchDeg ?? props._specOverride?.pitchDeg ?? 26;
  const orbit = useOrbitAngles(initYaw, initPitch);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "scatter3d",
        ...(props.title ? { title: props.title } : {}),
        zField,
        yawDeg: initYaw,
        pitchDeg: initPitch,
        data: rows,
        x: { field: xField },
        series: [
          {
            id: zField,
            mark: "scatter3d",
            key: zField,
            yField,
            ...(sizeField ? { sizeKey: sizeField } : {}),
            ...(categoryField ? { categoryKey: categoryField } : {}),
            label: humanizeKey(zField)
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      zField,
      initYaw,
      initPitch,
      rows,
      xField,
      yField,
      sizeField,
      categoryField
    ]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 24, right: 28, bottom: 28, left: 28 } }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const boxScale = Math.min(pw, ph) * 0.62;
  const projector = useMemo(
    () =>
      create3DProjector({
        centerX: pw / 2,
        centerY: ph * 0.52,
        scale: boxScale,
        yawDeg: orbit.yaw,
        pitchDeg: orbit.pitch
      }),
    [pw, ph, boxScale, orbit.yaw, orbit.pitch]
  );

  const { points3d, bounds, categories } = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    let minS = Infinity;
    let maxS = -Infinity;
    const catSet = new Set<string>();

    for (const r of rows) {
      const vx = numAt(r, xField, 0);
      const vy = numAt(r, yField, 0);
      const vz = numAt(r, zField, 0);
      if (vx < minX) minX = vx;
      if (vx > maxX) maxX = vx;
      if (vy < minY) minY = vy;
      if (vy > maxY) maxY = vy;
      if (vz < minZ) minZ = vz;
      if (vz > maxZ) maxZ = vz;
      if (sizeField) {
        const vs = numAt(r, sizeField, 1);
        if (vs < minS) minS = vs;
        if (vs > maxS) maxS = vs;
      }
      if (categoryField && r[categoryField] != null) {
        catSet.add(String(r[categoryField]));
      }
    }

    if (!Number.isFinite(minX)) {
      minX = 0;
      maxX = 1;
      minY = 0;
      maxY = 1;
      minZ = 0;
      maxZ = 1;
    }
    const cats = [...catSet];
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    const spanZ = maxZ - minZ || 1;
    const spanS = maxS - minS || 1;
    const colorStops = [
      themeTokens.palette[0] ?? "#2563eb",
      themeTokens.palette[1] ?? "#0d9488",
      themeTokens.palette[2] ?? "#d97706"
    ];

    const pts = rows
      .map((r, idx) => {
        const vx = numAt(r, xField, 0);
        const vy = numAt(r, yField, 0);
        const vz = numAt(r, zField, 0);
        const nx = (vx - minX) / spanX;
        const ny = (vy - minY) / spanY;
        const nz = (vz - minZ) / spanZ;
        const p3 = projector.project(nx, ny, nz);
        const floor = projector.project(nx, ny, 0);
        const cat = categoryField && r[categoryField] != null ? String(r[categoryField]) : null;
        const catIdx = cat ? Math.max(0, cats.indexOf(cat)) : 0;
        const color = cat
          ? (themeTokens.palette[catIdx % themeTokens.palette.length] ?? "#2563eb")
          : multiStopInterpolate(colorStops, nz);
        const rad = sizeField
          ? 4 + ((numAt(r, sizeField, minS) - minS) / spanS) * 8
          : 5.8;
        return {
          idx,
          vx,
          vy,
          vz,
          nx,
          ny,
          nz,
          sx: p3.sx,
          sy: p3.sy,
          depth: p3.depth,
          floorX: floor.sx,
          floorY: floor.sy,
          color,
          rad,
          label: String(r.name ?? r.label ?? cat ?? `#${idx + 1}`)
        };
      })
      .sort((a, b) => b.depth - a.depth);

    return {
      points3d: pts,
      categories: cats,
      bounds: { minX, maxX, minY, maxY, minZ, maxZ }
    };
  }, [rows, xField, yField, zField, sizeField, categoryField, projector, themeTokens.palette]);

  const showDrops = props.showDropLines !== false;

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="scatter3d"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={points3d.length}
      seriesCount={Math.max(1, categories.length)}
      onContainerMeasure={setSize}
      resolveKeyboardItems={(dIdx) => {
        const pt = points3d[dIdx];
        if (!pt) return null;
        return {
          xLabel: pt.label,
          px: viewport.plotBox.x + pt.sx,
          py: viewport.plotBox.y + pt.sy,
          items: [
            {
              seriesId: zField,
              label: `${humanizeKey(xField)}, ${humanizeKey(yField)}, ${humanizeKey(zField)}`,
              color: pt.color,
              value: pt.vz,
              formattedValue: `(${formatValue(pt.vx, "compact")}, ${formatValue(pt.vy, "compact")}, ${formatValue(pt.vz, "compact")})`
            }
          ]
        };
      }}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          style={{ cursor: orbit.isDragging ? "grabbing" : "grab" }}
          onPointerDown={orbit.onPointerDown}
          onPointerMove={orbit.onPointerMove}
          onPointerUp={orbit.onPointerUp}
          onPointerLeave={orbit.onPointerUp}
        >
          <rect x={0} y={0} width={pw} height={ph} fill="transparent" />
          <Box3DBackFrame
            projector={projector}
            gridColor={themeTokens.gridColor}
            borderColor={themeTokens.axisColor}
            mutedText={themeTokens.mutedForeground}
            xLabel={humanizeKey(xField)}
            yLabel={humanizeKey(yField)}
            zLabel={humanizeKey(zField)}
            xDomain={[formatValue(bounds.minX, "compact"), formatValue(bounds.maxX, "compact")]}
            yDomain={[formatValue(bounds.minY, "compact"), formatValue(bounds.maxY, "compact")]}
            zDomain={[formatValue(bounds.minZ, "compact"), formatValue(bounds.maxZ, "compact")]}
          />
          {points3d.map((pt) => (
            <g key={`s3d-${pt.idx}`}>
              {showDrops && (
                <>
                  <line
                    x1={pt.floorX}
                    y1={pt.floorY}
                    x2={pt.sx}
                    y2={pt.sy}
                    stroke={pt.color}
                    strokeOpacity={0.28}
                    strokeWidth={1}
                  />
                  <ellipse
                    cx={pt.floorX}
                    cy={pt.floorY}
                    rx={pt.rad * 0.65}
                    ry={pt.rad * 0.32}
                    fill={pt.color}
                    fillOpacity={0.22}
                  />
                </>
              )}
              <g
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: pt.idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: pt.label,
                    pointerX: viewport.plotBox.x + pt.sx,
                    pointerY: viewport.plotBox.y + pt.sy,
                    items: [
                      {
                        seriesId: zField,
                        label: `${humanizeKey(xField)} / ${humanizeKey(yField)} / ${humanizeKey(zField)}`,
                        color: pt.color,
                        value: pt.vz,
                        formattedValue: `${formatValue(pt.vx, "compact")} · ${formatValue(pt.vy, "compact")} · ${formatValue(pt.vz, "compact")}`
                      }
                    ]
                  })
                }
              >
                <circle
                  cx={pt.sx}
                  cy={pt.sy}
                  r={pt.rad}
                  fill={pt.color}
                  stroke={themeTokens.background}
                  strokeWidth={1.1}
                />
                <circle
                  cx={pt.sx - pt.rad * 0.28}
                  cy={pt.sy - pt.rad * 0.28}
                  r={pt.rad * 0.32}
                  fill="#ffffff"
                  fillOpacity={0.48}
                  pointerEvents="none"
                />
              </g>
            </g>
          ))}
          <Box3DFrontFrame projector={projector} borderColor={themeTokens.axisColor} />
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 20. Line3DChart — ECharts-GL `line3D`, `line3d-orthographic`
 * ========================================================================== */
export interface Line3DChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly xField?: string;
  readonly yField?: string;
  readonly zField?: string;
  readonly yawDeg?: number;
  readonly pitchDeg?: number;
  readonly showShadow?: boolean;
}

export function Line3DChart<TDatum = Record<string, unknown>>(
  props: Line3DChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 420 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];

  const xField = props.xField ?? props._specOverride?.x?.field ?? "x";
  const yField = props.yField ?? props._specOverride?.series[0]?.yField ?? "y";
  const zField =
    props.zField ??
    props._specOverride?.zField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "z");
  const initYaw = props.yawDeg ?? props._specOverride?.yawDeg ?? -36;
  const initPitch = props.pitchDeg ?? props._specOverride?.pitchDeg ?? 24;
  const orbit = useOrbitAngles(initYaw, initPitch);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "line3d",
        ...(props.title ? { title: props.title } : {}),
        zField,
        yawDeg: initYaw,
        pitchDeg: initPitch,
        data: rows,
        x: { field: xField },
        series: [{ id: zField, mark: "line3d", key: zField, yField, label: humanizeKey(zField) }]
      },
    [props._specOverride, props.id, props.title, zField, initYaw, initPitch, rows, xField, yField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 24, right: 28, bottom: 28, left: 28 } }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const boxScale = Math.min(pw, ph) * 0.62;
  const projector = useMemo(
    () =>
      create3DProjector({
        centerX: pw / 2,
        centerY: ph * 0.52,
        scale: boxScale,
        yawDeg: orbit.yaw,
        pitchDeg: orbit.pitch
      }),
    [pw, ph, boxScale, orbit.yaw, orbit.pitch]
  );

  const { nodes, segments, shadowPath, bounds } = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;

    for (const r of rows) {
      const vx = numAt(r, xField, 0);
      const vy = numAt(r, yField, 0);
      const vz = numAt(r, zField, 0);
      if (vx < minX) minX = vx;
      if (vx > maxX) maxX = vx;
      if (vy < minY) minY = vy;
      if (vy > maxY) maxY = vy;
      if (vz < minZ) minZ = vz;
      if (vz > maxZ) maxZ = vz;
    }

    if (!Number.isFinite(minX)) {
      minX = 0;
      maxX = 1;
      minY = 0;
      maxY = 1;
      minZ = 0;
      maxZ = 1;
    }
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    const spanZ = maxZ - minZ || 1;
    const stops = [
      themeTokens.palette[0] ?? "#2563eb",
      themeTokens.palette[1] ?? "#0d9488",
      themeTokens.palette[2] ?? "#d97706",
      themeTokens.palette[3] ?? "#e11d48"
    ];

    const projected = rows.map((r, idx) => {
      const vx = numAt(r, xField, 0);
      const vy = numAt(r, yField, 0);
      const vz = numAt(r, zField, 0);
      const nx = (vx - minX) / spanX;
      const ny = (vy - minY) / spanY;
      const nz = (vz - minZ) / spanZ;
      const p3 = projector.project(nx, ny, nz);
      const fl = projector.project(nx, ny, 0);
      const t = rows.length <= 1 ? 0.5 : idx / (rows.length - 1);
      return {
        idx,
        vx,
        vy,
        vz,
        nx,
        ny,
        nz,
        sx: p3.sx,
        sy: p3.sy,
        depth: p3.depth,
        floorX: fl.sx,
        floorY: fl.sy,
        color: multiStopInterpolate(stops, t)
      };
    });

    const segs = [];
    for (let i = 1; i < projected.length; i++) {
      const a = projected[i - 1]!;
      const b = projected[i]!;
      segs.push({
        idx: i - 1,
        x1: a.sx,
        y1: a.sy,
        x2: b.sx,
        y2: b.sy,
        depth: (a.depth + b.depth) / 2,
        color: b.color
      });
    }
    segs.sort((a, b) => b.depth - a.depth);

    const sPath = projected
      .map((p, i) => `${i === 0 ? "M" : "L"}${p.floorX.toFixed(1)},${p.floorY.toFixed(1)}`)
      .join(" ");

    return {
      nodes: projected,
      segments: segs,
      shadowPath: sPath,
      bounds: { minX, maxX, minY, maxY, minZ, maxZ }
    };
  }, [rows, xField, yField, zField, projector, themeTokens.palette]);

  const markerStep = Math.max(1, Math.floor(nodes.length / 28));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="line3d"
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
        <g
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          style={{ cursor: orbit.isDragging ? "grabbing" : "grab" }}
          onPointerDown={orbit.onPointerDown}
          onPointerMove={orbit.onPointerMove}
          onPointerUp={orbit.onPointerUp}
          onPointerLeave={orbit.onPointerUp}
        >
          <rect x={0} y={0} width={pw} height={ph} fill="transparent" />
          <Box3DBackFrame
            projector={projector}
            gridColor={themeTokens.gridColor}
            borderColor={themeTokens.axisColor}
            mutedText={themeTokens.mutedForeground}
            xLabel={humanizeKey(xField)}
            yLabel={humanizeKey(yField)}
            zLabel={humanizeKey(zField)}
            xDomain={[formatValue(bounds.minX, "compact"), formatValue(bounds.maxX, "compact")]}
            yDomain={[formatValue(bounds.minY, "compact"), formatValue(bounds.maxY, "compact")]}
            zDomain={[formatValue(bounds.minZ, "compact"), formatValue(bounds.maxZ, "compact")]}
          />
          {props.showShadow !== false && shadowPath && (
            <path
              d={shadowPath}
              fill="none"
              stroke={themeTokens.mutedForeground}
              strokeOpacity={0.28}
              strokeWidth={1.6}
              strokeDasharray="3 3"
            />
          )}
          {segments.map((seg) => (
            <line
              key={`l3d-seg-${seg.idx}`}
              x1={seg.x1}
              y1={seg.y1}
              x2={seg.x2}
              y2={seg.y2}
              stroke={seg.color}
              strokeWidth={2.8}
              strokeLinecap="round"
            />
          ))}
          {nodes
            .filter((_, idx) => idx === 0 || idx === nodes.length - 1 || idx % markerStep === 0)
            .map((nd) => (
              <circle
                key={`l3d-pt-${nd.idx}`}
                data-glimmer-role="datum"
                cx={nd.sx}
                cy={nd.sy}
                r={nd.idx === 0 || nd.idx === nodes.length - 1 ? 4.5 : 3}
                fill={nd.color}
                stroke={themeTokens.background}
                strokeWidth={1}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: nd.idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: `Step ${nd.idx + 1}`,
                    pointerX: viewport.plotBox.x + nd.sx,
                    pointerY: viewport.plotBox.y + nd.sy,
                    items: [
                      {
                        seriesId: zField,
                        label: `${humanizeKey(xField)} / ${humanizeKey(yField)} / ${humanizeKey(zField)}`,
                        color: nd.color,
                        value: nd.vz,
                        formattedValue: `(${formatValue(nd.vx, "compact")}, ${formatValue(nd.vy, "compact")}, ${formatValue(nd.vz, "compact")})`
                      }
                    ]
                  })
                }
              />
            ))}
          <Box3DFrontFrame projector={projector} borderColor={themeTokens.axisColor} />
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 21. Surface3DChart — ECharts-GL `surface`, `surface-wave`
 * ========================================================================== */
export interface Surface3DChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly xField?: string;
  readonly yField?: string;
  readonly zField?: string;
  readonly yawDeg?: number;
  readonly pitchDeg?: number;
  readonly wireframe?: boolean;
}

export function Surface3DChart<TDatum = Record<string, unknown>>(
  props: Surface3DChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 660, height: props.height ?? 440 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];

  const xField = props.xField ?? props._specOverride?.x?.field ?? "x";
  const yField = props.yField ?? props._specOverride?.series[0]?.yField ?? "y";
  const zField =
    props.zField ??
    props._specOverride?.zField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "z");
  const initYaw = props.yawDeg ?? props._specOverride?.yawDeg ?? -38;
  const initPitch = props.pitchDeg ?? props._specOverride?.pitchDeg ?? 28;
  const orbit = useOrbitAngles(initYaw, initPitch);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "surface3d",
        ...(props.title ? { title: props.title } : {}),
        zField,
        yawDeg: initYaw,
        pitchDeg: initPitch,
        data: rows,
        x: { field: xField },
        series: [{ id: zField, mark: "surface3d", key: zField, yField, label: humanizeKey(zField) }]
      },
    [props._specOverride, props.id, props.title, zField, initYaw, initPitch, rows, xField, yField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 24, right: 28, bottom: 28, left: 28 } }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const boxScale = Math.min(pw, ph) * 0.62;
  const projector = useMemo(
    () =>
      create3DProjector({
        centerX: pw / 2,
        centerY: ph * 0.52,
        scale: boxScale,
        yawDeg: orbit.yaw,
        pitchDeg: orbit.pitch
      }),
    [pw, ph, boxScale, orbit.yaw, orbit.pitch]
  );

  const { quads, bounds } = useMemo(() => {
    if (rows.length === 0) {
      return {
        quads: [] as {
          id: string;
          pointsAttr: string;
          fill: string;
          depth: number;
          cx: number;
          cy: number;
          vx: number;
          vy: number;
          vz: number;
        }[],
        bounds: { minX: 0, maxX: 1, minY: 0, maxY: 1, minZ: 0, maxZ: 1 }
      };
    }

    const xsSet = new Set<number>();
    const ysSet = new Set<number>();
    let minZ = Infinity;
    let maxZ = -Infinity;
    const zLookup = new Map<string, number>();

    const samples: { x: number; y: number; z: number }[] = [];
    for (const r of rows) {
      const vx = numAt(r, xField, 0);
      const vy = numAt(r, yField, 0);
      const vz = numAt(r, zField, 0);
      xsSet.add(vx);
      ysSet.add(vy);
      if (vz < minZ) minZ = vz;
      if (vz > maxZ) maxZ = vz;
      zLookup.set(`${vx}:${vy}`, vz);
      samples.push({ x: vx, y: vy, z: vz });
    }

    const xs = [...xsSet].sort((a, b) => a - b);
    const ys = [...ysSet].sort((a, b) => a - b);
    const minX = xs[0] ?? 0;
    const maxX = xs[xs.length - 1] ?? 1;
    const minY = ys[0] ?? 0;
    const maxY = ys[ys.length - 1] ?? 1;
    if (!Number.isFinite(minZ)) {
      minZ = 0;
      maxZ = 1;
    }
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    const spanZ = maxZ - minZ || 1;

    const getZ = (vx: number, vy: number): number => {
      const exact = zLookup.get(`${vx}:${vy}`);
      if (exact !== undefined) return exact;
      let best = samples[0]?.z ?? 0;
      let bestDist = Infinity;
      for (const s of samples) {
        const d = (s.x - vx) ** 2 + (s.y - vy) ** 2;
        if (d < bestDist) {
          bestDist = d;
          best = s.z;
        }
      }
      return best;
    };

    const stops = [
      themeTokens.palette[0] ?? "#2563eb",
      themeTokens.palette[1] ?? "#0d9488",
      themeTokens.palette[2] ?? "#d97706",
      themeTokens.palette[3] ?? "#e11d48"
    ];

    const outQuads: {
      id: string;
      pointsAttr: string;
      fill: string;
      depth: number;
      cx: number;
      cy: number;
      vx: number;
      vy: number;
      vz: number;
    }[] = [];

    if (xs.length >= 2 && ys.length >= 2) {
      for (let ix = 0; ix < xs.length - 1; ix++) {
        const x0 = xs[ix]!;
        const x1 = xs[ix + 1]!;
        const nx0 = (x0 - minX) / spanX;
        const nx1 = (x1 - minX) / spanX;
        for (let iy = 0; iy < ys.length - 1; iy++) {
          const y0 = ys[iy]!;
          const y1 = ys[iy + 1]!;
          const ny0 = (y0 - minY) / spanY;
          const ny1 = (y1 - minY) / spanY;

          const z00 = getZ(x0, y0);
          const z10 = getZ(x1, y0);
          const z11 = getZ(x1, y1);
          const z01 = getZ(x0, y1);

          const nz00 = (z00 - minZ) / spanZ;
          const nz10 = (z10 - minZ) / spanZ;
          const nz11 = (z11 - minZ) / spanZ;
          const nz01 = (z01 - minZ) / spanZ;

          const p00 = projector.project(nx0, ny0, nz00);
          const p10 = projector.project(nx1, ny0, nz10);
          const p11 = projector.project(nx1, ny1, nz11);
          const p01 = projector.project(nx0, ny1, nz01);

          const meanNz = (nz00 + nz10 + nz11 + nz01) / 4;
          const meanZ = (z00 + z10 + z11 + z01) / 4;
          const dzdx = (nz10 + nz11 - nz00 - nz01) * 0.5;
          const dzdy = (nz01 + nz11 - nz00 - nz10) * 0.5;
          const lightFactor = Math.max(0.78, Math.min(1.16, 1 - dzdx * 0.45 + dzdy * 0.25));
          const baseCol = multiStopInterpolate(stops, meanNz);

          outQuads.push({
            id: `${ix}-${iy}`,
            pointsAttr: [p00, p10, p11, p01]
              .map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`)
              .join(" "),
            fill: shadeColor(baseCol, lightFactor),
            depth: (p00.depth + p10.depth + p11.depth + p01.depth) / 4,
            cx: (p00.sx + p10.sx + p11.sx + p01.sx) / 4,
            cy: (p00.sy + p10.sy + p11.sy + p01.sy) / 4,
            vx: (x0 + x1) / 2,
            vy: (y0 + y1) / 2,
            vz: meanZ
          });
        }
      }
    } else {
      // Degenerate single-point or collinear fallback tile
      samples.forEach((s, idx) => {
        const nx = (s.x - minX) / spanX;
        const ny = (s.y - minY) / spanY;
        const nz = (s.z - minZ) / spanZ;
        const p = projector.project(nx, ny, nz);
        outQuads.push({
          id: `pt-${idx}`,
          pointsAttr: `${(p.sx - 5).toFixed(1)},${(p.sy - 5).toFixed(1)} ${(p.sx + 5).toFixed(1)},${(p.sy - 5).toFixed(1)} ${(p.sx + 5).toFixed(1)},${(p.sy + 5).toFixed(1)} ${(p.sx - 5).toFixed(1)},${(p.sy + 5).toFixed(1)}`,
          fill: multiStopInterpolate(stops, nz),
          depth: p.depth,
          cx: p.sx,
          cy: p.sy,
          vx: s.x,
          vy: s.y,
          vz: s.z
        });
      });
    }

    outQuads.sort((a, b) => b.depth - a.depth);
    return {
      quads: outQuads,
      bounds: { minX, maxX, minY, maxY, minZ, maxZ }
    };
  }, [rows, xField, yField, zField, projector, themeTokens.palette]);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="surface3d"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={quads.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          style={{ cursor: orbit.isDragging ? "grabbing" : "grab" }}
          onPointerDown={orbit.onPointerDown}
          onPointerMove={orbit.onPointerMove}
          onPointerUp={orbit.onPointerUp}
          onPointerLeave={orbit.onPointerUp}
        >
          <rect x={0} y={0} width={pw} height={ph} fill="transparent" />
          <Box3DBackFrame
            projector={projector}
            gridColor={themeTokens.gridColor}
            borderColor={themeTokens.axisColor}
            mutedText={themeTokens.mutedForeground}
            xLabel={humanizeKey(xField)}
            yLabel={humanizeKey(yField)}
            zLabel={humanizeKey(zField)}
            xDomain={[formatValue(bounds.minX, "compact"), formatValue(bounds.maxX, "compact")]}
            yDomain={[formatValue(bounds.minY, "compact"), formatValue(bounds.maxY, "compact")]}
            zDomain={[formatValue(bounds.minZ, "compact"), formatValue(bounds.maxZ, "compact")]}
          />
          {quads.map((q, idx) => (
            <polygon
              key={`surf-q-${q.id}`}
              data-glimmer-role="datum"
              points={q.pointsAttr}
              fill={q.fill}
              fillOpacity={0.94}
              stroke={props.wireframe === false ? q.fill : themeTokens.background}
              strokeOpacity={props.wireframe === false ? 1 : 0.35}
              strokeWidth={0.7}
              onPointerMove={() =>
                ctx.setInteraction({
                  mode: "hovering",
                  activeIndex: idx,
                  focusedSeriesIndex: 0,
                  activeXLabel: `(${formatValue(q.vx, "compact")}, ${formatValue(q.vy, "compact")})`,
                  pointerX: viewport.plotBox.x + q.cx,
                  pointerY: viewport.plotBox.y + q.cy,
                  items: [
                    {
                      seriesId: zField,
                      label: humanizeKey(zField),
                      color: q.fill,
                      value: q.vz,
                      formattedValue: formatValue(q.vz, "number")
                    }
                  ]
                })
              }
            />
          ))}
          <Box3DFrontFrame projector={projector} borderColor={themeTokens.axisColor} />
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 22. Bar3DGridChart — ECharts-GL `bar3D`, `bar3d-punch-card`
 * ========================================================================== */
export interface Bar3DGridChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly xField?: string;
  readonly yField?: string;
  readonly zField?: string;
  readonly yawDeg?: number;
  readonly pitchDeg?: number;
}

export function Bar3DGridChart<TDatum = Record<string, unknown>>(
  props: Bar3DGridChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 660, height: props.height ?? 440 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];

  const xField = props.xField ?? props._specOverride?.x?.field ?? "x";
  const yField = props.yField ?? props._specOverride?.series[0]?.yField ?? "y";
  const zField =
    props.zField ??
    props._specOverride?.zField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "z");
  const initYaw = props.yawDeg ?? props._specOverride?.yawDeg ?? -38;
  const initPitch = props.pitchDeg ?? props._specOverride?.pitchDeg ?? 27;
  const orbit = useOrbitAngles(initYaw, initPitch);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "bar3dGrid",
        ...(props.title ? { title: props.title } : {}),
        zField,
        yawDeg: initYaw,
        pitchDeg: initPitch,
        data: rows,
        x: { field: xField },
        series: [{ id: zField, mark: "bar3dGrid", key: zField, yField, label: humanizeKey(zField) }]
      },
    [props._specOverride, props.id, props.title, zField, initYaw, initPitch, rows, xField, yField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 24, right: 28, bottom: 28, left: 28 } }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const boxScale = Math.min(pw, ph) * 0.62;
  const projector = useMemo(
    () =>
      create3DProjector({
        centerX: pw / 2,
        centerY: ph * 0.52,
        scale: boxScale,
        yawDeg: orbit.yaw,
        pitchDeg: orbit.pitch
      }),
    [pw, ph, boxScale, orbit.yaw, orbit.pitch]
  );

  const { columns, xLabels, yLabels, maxZ } = useMemo(() => {
    const xList: string[] = [];
    const yList: string[] = [];
    let hiZ = 0;

    for (const r of rows) {
      const kx = String(r[xField] ?? "");
      const ky = String(r[yField] ?? "");
      if (!xList.includes(kx)) xList.push(kx);
      if (!yList.includes(ky)) yList.push(ky);
      const vz = Math.max(0, numAt(r, zField, 0));
      if (vz > hiZ) hiZ = vz;
    }

    const safeMaxZ = hiZ > 0 ? hiZ : 1;
    const nxCount = Math.max(1, xList.length);
    const nyCount = Math.max(1, yList.length);
    const cellW = 1 / nxCount;
    const cellD = 1 / nyCount;
    const padX = cellW * 0.16;
    const padY = cellD * 0.16;

    const stops = [
      themeTokens.palette[0] ?? "#2563eb",
      themeTokens.palette[1] ?? "#0d9488",
      themeTokens.palette[2] ?? "#d97706"
    ];

    const cols = rows
      .map((r, idx) => {
        const kx = String(r[xField] ?? "");
        const ky = String(r[yField] ?? "");
        const vz = Math.max(0, numAt(r, zField, 0));
        const ix = Math.max(0, xList.indexOf(kx));
        const iy = Math.max(0, yList.indexOf(ky));

        const x0 = ix * cellW + padX;
        const x1 = (ix + 1) * cellW - padX;
        const y0 = iy * cellD + padY;
        const y1 = (iy + 1) * cellD - padY;
        const nz = Math.max(0.015, vz / safeMaxZ);

        const b00 = projector.project(x0, y0, 0);
        const b10 = projector.project(x1, y0, 0);
        const b11 = projector.project(x1, y1, 0);
        const b01 = projector.project(x0, y1, 0);

        const t00 = projector.project(x0, y0, nz);
        const t10 = projector.project(x1, y0, nz);
        const t11 = projector.project(x1, y1, nz);
        const t01 = projector.project(x0, y1, nz);

        const baseColor = multiStopInterpolate(stops, nz);
        const sideFaces = [
          { pts: [b00, b10, t10, t00], shade: 0.8 },
          { pts: [b10, b11, t11, t10], shade: 0.9 },
          { pts: [b11, b01, t01, t11], shade: 0.84 },
          { pts: [b01, b00, t00, t01], shade: 0.74 }
        ]
          .map((f) => ({
            pointsAttr: f.pts.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(" "),
            depth: f.pts.reduce((acc, p) => acc + p.depth, 0) / 4,
            fill: shadeColor(baseColor, f.shade)
          }))
          .sort((a, b) => b.depth - a.depth);

        const topFace = {
          pointsAttr: [t00, t10, t11, t01]
            .map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`)
            .join(" "),
          fill: shadeColor(baseColor, 1.08)
        };

        const center = projector.project((x0 + x1) / 2, (y0 + y1) / 2, nz / 2);
        const topCenter = projector.project((x0 + x1) / 2, (y0 + y1) / 2, nz);

        return {
          idx,
          kx,
          ky,
          vz,
          baseColor,
          depth: center.depth,
          tipX: topCenter.sx,
          tipY: topCenter.sy,
          faces: [...sideFaces, topFace]
        };
      })
      .sort((a, b) => b.depth - a.depth);

    return { columns: cols, xLabels: xList, yLabels: yList, maxZ: safeMaxZ };
  }, [rows, xField, yField, zField, projector, themeTokens.palette]);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="bar3dGrid"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={columns.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          style={{ cursor: orbit.isDragging ? "grabbing" : "grab" }}
          onPointerDown={orbit.onPointerDown}
          onPointerMove={orbit.onPointerMove}
          onPointerUp={orbit.onPointerUp}
          onPointerLeave={orbit.onPointerUp}
        >
          <rect x={0} y={0} width={pw} height={ph} fill="transparent" />
          <Box3DBackFrame
            projector={projector}
            gridColor={themeTokens.gridColor}
            borderColor={themeTokens.axisColor}
            mutedText={themeTokens.mutedForeground}
            xLabel={humanizeKey(xField)}
            yLabel={humanizeKey(yField)}
            zLabel={humanizeKey(zField)}
            {...(xLabels.length >= 2
              ? { xDomain: [xLabels[0]!, xLabels[xLabels.length - 1]!] as const }
              : {})}
            {...(yLabels.length >= 2
              ? { yDomain: [yLabels[0]!, yLabels[yLabels.length - 1]!] as const }
              : {})}
            zDomain={["0", formatValue(maxZ, "compact")]}
          />
          {columns.map((col) => (
            <g
              key={`b3d-${col.idx}`}
              data-glimmer-role="datum"
              onPointerMove={() =>
                ctx.setInteraction({
                  mode: "hovering",
                  activeIndex: col.idx,
                  focusedSeriesIndex: 0,
                  activeXLabel: `${col.kx} × ${col.ky}`,
                  pointerX: viewport.plotBox.x + col.tipX,
                  pointerY: viewport.plotBox.y + col.tipY,
                  items: [
                    {
                      seriesId: zField,
                      label: humanizeKey(zField),
                      color: col.baseColor,
                      value: col.vz,
                      formattedValue: formatValue(col.vz, "compact")
                    }
                  ]
                })
              }
            >
              {col.faces.map((f, fIdx) => (
                <polygon
                  key={`b3d-f-${col.idx}-${fIdx}`}
                  points={f.pointsAttr}
                  fill={f.fill}
                  stroke={themeTokens.background}
                  strokeOpacity={0.28}
                  strokeWidth={0.6}
                />
              ))}
            </g>
          ))}
          <Box3DFrontFrame projector={projector} borderColor={themeTokens.axisColor} />
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 23. Globe3DChart — ECharts-GL `globe`, `lines3d-flights-on-geo3d`
 * ========================================================================== */
function buildGlobeRingPath(
  ring: readonly GeoPosition[],
  opts: {
    readonly cx: number;
    readonly cy: number;
    readonly radius: number;
    readonly centerLonDeg: number;
    readonly centerLatDeg: number;
  }
): string {
  if (ring.length < 3) return "";
  // Subdivide coarse polygon edges so continent edges curve smoothly on the sphere
  const dense: GeoPosition[] = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!;
    const b = ring[(i + 1) % ring.length]!;
    const dLon = b[0] - a[0];
    const dLat = b[1] - a[1];
    const dist = Math.hypot(dLon, dLat);
    const steps = Math.max(1, Math.min(12, Math.ceil(dist / 8)));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      dense.push([a[0] + dLon * t, a[1] + dLat * t]);
    }
  }

  const cmds: string[] = [];
  let penDown = false;
  let visibleCount = 0;
  for (const [lon, lat] of dense) {
    const p = projectGlobePoint(lon, lat, opts);
    if (p.cosC >= 0) {
      visibleCount += 1;
      cmds.push(`${penDown ? "L" : "M"}${p.sx.toFixed(1)},${p.sy.toFixed(1)}`);
      penDown = true;
    } else {
      penDown = false;
    }
  }
  if (visibleCount < 3) return "";
  // Close polygon subpaths when entire ring is on visible hemisphere
  if (visibleCount === dense.length) {
    cmds.push("Z");
  }
  return cmds.join(" ");
}

function extractRings(geom: GeoGeometry): readonly (readonly GeoPosition[])[] {
  if (geom.type === "Polygon") return geom.coordinates;
  if (geom.type === "MultiPolygon") {
    const out: (readonly GeoPosition[])[] = [];
    for (const poly of geom.coordinates) {
      for (const ring of poly) out.push(ring);
    }
    return out;
  }
  return [];
}

export interface Globe3DChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly flights?: readonly GlobeFlightSpec[];
  readonly features?: readonly GeoFeature[];
  readonly lonField?: string;
  readonly latField?: string;
  readonly valueField?: string;
  readonly labelField?: string;
  readonly centerLonDeg?: number;
  readonly centerLatDeg?: number;
}

export function Globe3DChart<TDatum = Record<string, unknown>>(
  props: Globe3DChartProps<TDatum>
): React.ReactElement {
  const uid = useId().replace(/:/g, "");
  const [size, setSize] = useState({ width: props.width ?? 620, height: props.height ?? 440 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const flights = props._specOverride?.globeFlights ?? props.flights ?? [];
  const features =
    props._specOverride?.geoFeatures ?? props.features ?? WORLD_REGIONS_GEOJSON.features;

  const lonField = props.lonField ?? "lon";
  const latField = props.latField ?? "lat";
  const labelField = props.labelField ?? props._specOverride?.x?.field ?? "city";
  const valueField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "traffic");

  const initLon = props.centerLonDeg ?? props._specOverride?.centerLonDeg ?? -15;
  const initLat = props.centerLatDeg ?? props._specOverride?.centerLatDeg ?? 24;
  // Reuse orbit drag: horizontal drag rotates longitude (inverted so dragging right spins globe east), vertical tilts latitude
  const orbit = useOrbitAngles(-initLon, initLat, [-70, 70]);
  const centerLonDeg = -orbit.yaw;
  const centerLatDeg = orbit.pitch;

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "globe3d",
        ...(props.title ? { title: props.title } : {}),
        centerLonDeg: initLon,
        centerLatDeg: initLat,
        ...(flights.length > 0 ? { globeFlights: flights } : {}),
        data: rows,
        x: { field: labelField },
        series: [
          {
            id: valueField,
            mark: "globe3d",
            key: valueField,
            label: humanizeKey(valueField)
          }
        ]
      },
    [props._specOverride, props.id, props.title, initLon, initLat, flights, rows, labelField, valueField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 18, right: 18, bottom: 18, left: 18 } }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const cx = pw / 2;
  const cy = ph / 2;
  const radius = Math.max(48, Math.min(pw, ph) * 0.41);

  const graticulePaths = useMemo(() => {
    const paths: string[] = [];
    // Meridians
    for (let lon = -180; lon < 180; lon += 30) {
      const cmds: string[] = [];
      let pen = false;
      for (let lat = -80; lat <= 80; lat += 6) {
        const p = projectGlobePoint(lon, lat, { cx, cy, radius, centerLonDeg, centerLatDeg });
        if (p.cosC >= 0) {
          cmds.push(`${pen ? "L" : "M"}${p.sx.toFixed(1)},${p.sy.toFixed(1)}`);
          pen = true;
        } else {
          pen = false;
        }
      }
      if (cmds.length >= 2) paths.push(cmds.join(" "));
    }
    // Parallels
    for (let lat = -60; lat <= 60; lat += 30) {
      const cmds: string[] = [];
      let pen = false;
      for (let lon = -180; lon <= 180; lon += 6) {
        const p = projectGlobePoint(lon, lat, { cx, cy, radius, centerLonDeg, centerLatDeg });
        if (p.cosC >= 0) {
          cmds.push(`${pen ? "L" : "M"}${p.sx.toFixed(1)},${p.sy.toFixed(1)}`);
          pen = true;
        } else {
          pen = false;
        }
      }
      if (cmds.length >= 2) paths.push(cmds.join(" "));
    }
    return paths;
  }, [cx, cy, radius, centerLonDeg, centerLatDeg]);

  const continentShapes = useMemo(() => {
    const out: { key: string; d: string; closed: boolean }[] = [];
    features.forEach((feat, fIdx) => {
      const rings = extractRings(feat.geometry);
      rings.forEach((ring, rIdx) => {
        const d = buildGlobeRingPath(ring, { cx, cy, radius, centerLonDeg, centerLatDeg });
        if (d) {
          out.push({
            key: `cont-${fIdx}-${rIdx}`,
            d,
            closed: d.endsWith("Z")
          });
        }
      });
    });
    return out;
  }, [features, cx, cy, radius, centerLonDeg, centerLatDeg]);

  const citySpikes = useMemo(() => {
    let maxV = 0;
    for (const r of rows) {
      const v = Math.max(0, numAt(r, valueField, 1));
      if (v > maxV) maxV = v;
    }
    const safeMax = maxV || 1;
    return rows.map((r, idx) => {
      const lon = numAt(r, lonField, 0);
      const lat = numAt(r, latField, 0);
      const val = Math.max(0, numAt(r, valueField, 1));
      const norm = val / safeMax;
      const base = projectGlobePoint(lon, lat, { cx, cy, radius, centerLonDeg, centerLatDeg });
      const tip = projectGlobePoint(lon, lat, {
        cx,
        cy,
        radius,
        centerLonDeg,
        centerLatDeg,
        altitudeRatio: 0.04 + norm * 0.16
      });
      const label = String(r[labelField] ?? r.name ?? r.city ?? `Point ${idx + 1}`);
      return {
        idx,
        label,
        val,
        base,
        tip,
        color: themeTokens.palette[idx % themeTokens.palette.length] ?? "#f59e0b"
      };
    });
  }, [rows, lonField, latField, valueField, labelField, cx, cy, radius, centerLonDeg, centerLatDeg, themeTokens.palette]);

  const flightArcs = useMemo(() => {
    return flights.map((fl, idx) => {
      const pts = globeGreatCircleArc(fl.from, fl.to, {
        cx,
        cy,
        radius,
        centerLonDeg,
        centerLatDeg,
        maxAltitudeRatio: 0.18,
        steps: 32
      });
      const cmds: string[] = [];
      let pen = false;
      let midX = cx;
      let midY = cy;
      pts.forEach((p, pIdx) => {
        if (pIdx === Math.floor(pts.length / 2)) {
          midX = p.sx;
          midY = p.sy;
        }
        if (p.visible) {
          cmds.push(`${pen ? "L" : "M"}${p.sx.toFixed(1)},${p.sy.toFixed(1)}`);
          pen = true;
        } else {
          pen = false;
        }
      });
      return {
        idx,
        d: cmds.join(" "),
        label: fl.label ?? `Route ${idx + 1}`,
        val: fl.value ?? 1,
        midX,
        midY,
        color:
          fl.color ??
          themeTokens.palette[(idx + 1) % themeTokens.palette.length] ??
          "#38bdf8"
      };
    });
  }, [flights, cx, cy, radius, centerLonDeg, centerLatDeg, themeTokens.palette]);

  const oceanBase = shadeColor(themeTokens.palette[0] ?? "#1e3a8a", 0.55);
  const oceanHighlight = shadeColor(themeTokens.palette[0] ?? "#2563eb", 0.92);
  const landColor = shadeColor(themeTokens.palette[1] ?? "#0d9488", 0.95);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="globe3d"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={Math.max(1, citySpikes.length + flightArcs.length)}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          style={{ cursor: orbit.isDragging ? "grabbing" : "grab" }}
          onPointerDown={orbit.onPointerDown}
          onPointerMove={orbit.onPointerMove}
          onPointerUp={orbit.onPointerUp}
          onPointerLeave={orbit.onPointerUp}
        >
          <defs>
            <radialGradient id={`globe-ocean-${uid}`} cx="36%" cy="32%" r="68%">
              <stop offset="0%" stopColor={oceanHighlight} />
              <stop offset="100%" stopColor={oceanBase} />
            </radialGradient>
            <clipPath id={`globe-clip-${uid}`}>
              <circle cx={cx} cy={cy} r={radius} />
            </clipPath>
          </defs>

          <rect x={0} y={0} width={pw} height={ph} fill="transparent" />

          {/* Atmospheric outer halo */}
          <circle
            cx={cx}
            cy={cy}
            r={radius + 6}
            fill="none"
            stroke={oceanHighlight}
            strokeOpacity={0.22}
            strokeWidth={6}
          />
          {/* Ocean sphere */}
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill={`url(#globe-ocean-${uid})`}
            stroke={themeTokens.axisColor}
            strokeWidth={1.2}
          />

          {/* Clipped graticule + continents */}
          <g clipPath={`url(#globe-clip-${uid})`}>
            {graticulePaths.map((d, idx) => (
              <path
                key={`grat-${idx}`}
                d={d}
                fill="none"
                stroke="#ffffff"
                strokeOpacity={0.16}
                strokeWidth={0.8}
              />
            ))}
            {continentShapes.map((sh) => (
              <path
                key={sh.key}
                d={sh.d}
                fill={sh.closed ? landColor : "none"}
                fillOpacity={sh.closed ? 0.78 : 0}
                stroke="#ffffff"
                strokeOpacity={0.45}
                strokeWidth={0.9}
              />
            ))}
          </g>

          {/* Elevated 3D great-circle flight arcs */}
          {flightArcs.map((arc) =>
            arc.d ? (
              <path
                key={`fl-${arc.idx}`}
                data-glimmer-role="datum"
                d={arc.d}
                fill="none"
                stroke={arc.color}
                strokeWidth={2.2}
                strokeLinecap="round"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: arc.idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: arc.label,
                    pointerX: viewport.plotBox.x + arc.midX,
                    pointerY: viewport.plotBox.y + arc.midY,
                    items: [
                      {
                        seriesId: "flights",
                        label: arc.label,
                        color: arc.color,
                        value: arc.val,
                        formattedValue: formatValue(arc.val, "compact")
                      }
                    ]
                  })
                }
              />
            ) : null
          )}

          {/* Surface spikes & beacons */}
          {citySpikes.map((sp) =>
            sp.base.visible ? (
              <g
                key={`city-${sp.idx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: sp.idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: sp.label,
                    pointerX: viewport.plotBox.x + sp.tip.sx,
                    pointerY: viewport.plotBox.y + sp.tip.sy,
                    items: [
                      {
                        seriesId: valueField,
                        label: humanizeKey(valueField),
                        color: sp.color,
                        value: sp.val,
                        formattedValue: formatValue(sp.val, "compact")
                      }
                    ]
                  })
                }
              >
                <line
                  x1={sp.base.sx}
                  y1={sp.base.sy}
                  x2={sp.tip.sx}
                  y2={sp.tip.sy}
                  stroke={sp.color}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                />
                <circle
                  cx={sp.tip.sx}
                  cy={sp.tip.sy}
                  r={3.8}
                  fill={sp.color}
                  stroke="#ffffff"
                  strokeWidth={1.1}
                />
                <text
                  x={sp.tip.sx + 6}
                  y={sp.tip.sy + 3}
                  fontSize={10}
                  fontWeight={600}
                  fill={themeTokens.foreground}
                >
                  {sp.label}
                </text>
              </g>
            ) : null
          )}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 24. FlowFieldChart — ECharts-GL `flowGL-noise`
 * ========================================================================== */
export interface FlowFieldChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly xField?: string;
  readonly yField?: string;
  readonly vxField?: string;
  readonly vyField?: string;
  readonly cols?: number;
  readonly rows?: number;
  readonly steps?: number;
  readonly sampleVelocity?: (nx: number, ny: number) => readonly [number, number];
}

function defaultCurlNoiseVelocity(nx: number, ny: number): readonly [number, number] {
  const x = (nx - 0.5) * Math.PI * 2.4;
  const y = (ny - 0.5) * Math.PI * 2.4;
  const vx =
    Math.sin(y * 1.15) * Math.cos(x * 0.65) +
    0.55 * Math.cos((x + y) * 1.4) -
    0.35 * (ny - 0.5);
  const vy =
    -Math.cos(x * 1.15) * Math.sin(y * 0.65) +
    0.55 * Math.sin((x - y) * 1.4) +
    0.35 * (nx - 0.5);
  return [vx, vy];
}

export function FlowFieldChart<TDatum = Record<string, unknown>>(
  props: FlowFieldChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 380 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];

  const xField = props.xField ?? props._specOverride?.x?.field ?? "x";
  const yField = props.yField ?? props._specOverride?.series[0]?.yField ?? "y";
  const vxField = props.vxField ?? "vx";
  const vyField = props.vyField ?? "vy";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "flowGL",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        x: { field: xField },
        series: [
          {
            id: "speed",
            mark: "flowGL",
            key: vxField,
            yField,
            label: "Flow Velocity"
          }
        ]
      },
    [props._specOverride, props.id, props.title, rows, xField, yField, vxField]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 22, right: 24, bottom: 24, left: 24 } }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  const velocitySampler = useMemo<(nx: number, ny: number) => readonly [number, number]>(() => {
    if (props.sampleVelocity) return props.sampleVelocity;
    const sample0 = rows[0];
    const hasVectorRows =
      rows.length > 0 &&
      sample0 !== undefined &&
      (vxField in sample0 || "dx" in sample0 || "u" in sample0);

    if (!hasVectorRows) {
      return defaultCurlNoiseVelocity;
    }

    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    const vecs = rows.map((r) => {
      const x = numAt(r, xField, 0);
      const y = numAt(r, yField, 0);
      const vx = isFiniteNumber(r[vxField])
        ? (r[vxField] as number)
        : isFiniteNumber(r.dx)
          ? (r.dx as number)
          : numAt(r, "u", 0);
      const vy = isFiniteNumber(r[vyField])
        ? (r[vyField] as number)
        : isFiniteNumber(r.dy)
          ? (r.dy as number)
          : numAt(r, "v", 0);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      return { x, y, vx, vy };
    });
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    const normVecs = vecs.map((v) => ({
      nx: (v.x - minX) / spanX,
      ny: (v.y - minY) / spanY,
      vx: v.vx,
      vy: v.vy
    }));

    return (nx: number, ny: number) => {
      let wSum = 0;
      let vxSum = 0;
      let vySum = 0;
      for (const s of normVecs) {
        const d2 = (nx - s.nx) ** 2 + (ny - s.ny) ** 2;
        if (d2 < 1e-6) return [s.vx, s.vy] as const;
        const w = 1 / (d2 + 0.008);
        wSum += w;
        vxSum += w * s.vx;
        vySum += w * s.vy;
      }
      return wSum > 0 ? ([vxSum / wSum, vySum / wSum] as const) : ([0, 0] as const);
    };
  }, [props.sampleVelocity, rows, xField, yField, vxField, vyField]);

  const flow = useMemo(
    () =>
      computeStreamlineTrails({
        width: pw,
        height: ph,
        cols: props.cols ?? 16,
        rows: props.rows ?? 11,
        steps: props.steps ?? 18,
        sampleVelocity: velocitySampler
      }),
    [pw, ph, props.cols, props.rows, props.steps, velocitySampler]
  );

  const stops = useMemo(
    () => [
      themeTokens.palette[0] ?? "#2563eb",
      themeTokens.palette[1] ?? "#0d9488",
      themeTokens.palette[2] ?? "#d97706",
      themeTokens.palette[3] ?? "#e11d48"
    ],
    [themeTokens.palette]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="flowGL"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={flow.trails.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          <rect
            x={0}
            y={0}
            width={pw}
            height={ph}
            rx={6}
            fill={themeTokens.background}
            stroke={themeTokens.axisColor}
            strokeWidth={1}
          />
          {/* Subtle fluid reference grid */}
          {[0.25, 0.5, 0.75].map((t) => (
            <g key={`fg-${t}`}>
              <line
                x1={pw * t}
                y1={0}
                x2={pw * t}
                y2={ph}
                stroke={themeTokens.gridColor}
                strokeOpacity={0.5}
                strokeDasharray="2 4"
              />
              <line
                x1={0}
                y1={ph * t}
                x2={pw}
                y2={ph * t}
                stroke={themeTokens.gridColor}
                strokeOpacity={0.5}
                strokeDasharray="2 4"
              />
            </g>
          ))}
          {/* Streamline particle trails */}
          {flow.trails.map((trail, idx) => {
            const normSpeed = trail.meanSpeed / flow.maxSpeed;
            const color = multiStopInterpolate(stops, normSpeed);
            const d = trail.points
              .map((p, i) => `${i === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
              .join(" ");
            const head = trail.points[trail.points.length - 1]!;
            return (
              <g
                key={`trail-${idx}`}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: `Streamline #${idx + 1}`,
                    pointerX: viewport.plotBox.x + head.x,
                    pointerY: viewport.plotBox.y + head.y,
                    items: [
                      {
                        seriesId: "speed",
                        label: "Velocity Magnitude",
                        color,
                        value: Number(trail.meanSpeed.toFixed(3)),
                        formattedValue: trail.meanSpeed.toFixed(2)
                      }
                    ]
                  })
                }
              >
                <path
                  d={d}
                  fill="none"
                  stroke={color}
                  strokeOpacity={0.78}
                  strokeWidth={1.6 + normSpeed * 1.1}
                  strokeLinecap="round"
                />
                <circle cx={head.x} cy={head.y} r={2.2} fill={color} />
              </g>
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 25. Map3DChart — ECharts-GL `map3D` / `geo3D`
 * ========================================================================== */
export interface Map3DChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly features?: readonly GeoFeature[];
  readonly regionField?: string;
  readonly valueField?: string;
  readonly yawDeg?: number;
  readonly pitchDeg?: number;
  readonly extrudeScale?: number;
  readonly showLabels?: boolean;
}

export function Map3DChart<TDatum = Record<string, unknown>>(
  props: Map3DChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 420 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const features =
    props._specOverride?.geoFeatures ?? props.features ?? WORLD_REGIONS_GEOJSON.features;

  const regionField = props.regionField ?? props._specOverride?.x?.field ?? "code";
  const valueField =
    props.valueField ??
    props._specOverride?.zField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "value");
  const initYaw = props.yawDeg ?? props._specOverride?.yawDeg ?? -22;
  const initPitch = props.pitchDeg ?? props._specOverride?.pitchDeg ?? 40;
  const extrudeScale = Math.max(0.12, Math.min(0.88, props.extrudeScale ?? 0.54));
  const showLabels = props.showLabels ?? props._specOverride?.showLabels ?? true;
  const orbit = useOrbitAngles(initYaw, initPitch, [12, 72]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "map3d",
        ...(props.title ? { title: props.title } : {}),
        geoFeatures: features,
        yawDeg: initYaw,
        pitchDeg: initPitch,
        ...(props.showLabels !== undefined ? { showLabels: props.showLabels } : {}),
        data: rows,
        x: { field: regionField },
        series: [
          {
            id: valueField,
            mark: "map3d",
            key: valueField,
            label: humanizeKey(valueField)
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      features,
      initYaw,
      initPitch,
      props.showLabels,
      rows,
      regionField,
      valueField
    ]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 20, right: 24, bottom: 26, left: 24 } }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const boxScale = Math.min(pw * 0.72, ph * 0.9);
  const projector = useMemo(
    () =>
      create3DProjector({
        centerX: pw * 0.5,
        centerY: ph * 0.56,
        scale: boxScale,
        yawDeg: orbit.yaw,
        pitchDeg: orbit.pitch
      }),
    [pw, ph, boxScale, orbit.yaw, orbit.pitch]
  );

  const { sortedFaces, regionItems, minVal, maxVal } = useMemo(() => {
    const dataByKey = new Map<string, Record<string, unknown>>();
    for (const r of rows) {
      const candidates = [r[regionField], r.code, r.id, r.name, r.region];
      for (const c of candidates) {
        if (typeof c === "string" || typeof c === "number") {
          dataByKey.set(String(c).toLowerCase(), r);
        }
      }
    }

    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const f of features) {
      for (const ring of extractRings(f.geometry)) {
        for (const [lon, lat] of ring) {
          if (lon < minLon) minLon = lon;
          if (lon > maxLon) maxLon = lon;
          if (lat < minLat) minLat = lat;
          if (lat > maxLat) maxLat = lat;
        }
      }
    }
    if (!Number.isFinite(minLon)) {
      minLon = -180;
      maxLon = 180;
      minLat = -60;
      maxLat = 85;
    }
    const spanLon = maxLon - minLon || 1;
    const spanLat = maxLat - minLat || 1;

    let vMin = Infinity;
    let vMax = -Infinity;
    const matchedValues: (number | null)[] = features.map((f, idx) => {
      const propsObj = (f.properties ?? {}) as Record<string, unknown>;
      const keys = [f.id, propsObj.code, propsObj.iso_a2, propsObj.iso_a3, propsObj.name, propsObj.region];
      let matchedRow: Record<string, unknown> | undefined;
      for (const k of keys) {
        if (k != null) {
          const hit = dataByKey.get(String(k).toLowerCase());
          if (hit) {
            matchedRow = hit;
            break;
          }
        }
      }
      if (!matchedRow && rows.length > 0 && idx < rows.length && dataByKey.size === 0) {
        matchedRow = rows[idx];
      }
      if (!matchedRow) return null;
      const v = numAt(matchedRow, valueField, NaN);
      if (!Number.isFinite(v)) return null;
      if (v < vMin) vMin = v;
      if (v > vMax) vMax = v;
      return v;
    });

    if (!Number.isFinite(vMin)) {
      vMin = 0;
      vMax = 100;
    }
    const spanV = vMax - vMin || 1;

    const colorStops = [
      themeTokens.palette[0] ?? "#2563eb",
      themeTokens.palette[1] ?? "#0d9488",
      themeTokens.palette[2] ?? "#d97706",
      themeTokens.palette[3] ?? "#e11d48"
    ];

    interface RegionFaceEntry {
      readonly regionIndex: number;
      readonly face: Extruded3DFace;
      readonly fill: string;
      readonly stroke: string;
      readonly isPrimaryRoof: boolean;
    }

    interface RegionSummaryItem {
      readonly index: number;
      readonly code: string;
      readonly name: string;
      readonly value: number | null;
      readonly color: string;
      readonly labelX: number;
      readonly labelY: number;
      readonly topZ: number;
    }

    const allFaces: RegionFaceEntry[] = [];
    const items: RegionSummaryItem[] = [];

    features.forEach((f, fIdx) => {
      const propsObj = (f.properties ?? {}) as Record<string, unknown>;
      const code = String(propsObj.code ?? f.id ?? `R${fIdx + 1}`);
      const name = String(propsObj.name ?? code);
      const val = matchedValues[fIdx] ?? null;
      const normV = val !== null ? (val - vMin) / spanV : 0;
      const topZ = val !== null ? 0.07 + normV * extrudeScale : 0.032;
      const baseColor =
        val !== null
          ? multiStopInterpolate(colorStops, normV)
          : shadeColor(themeTokens.gridColor, 0.92);

      const rings = extractRings(f.geometry);
      let largestRingArea = -1;
      let largestRingIndex = 0;
      let sumNx = 0;
      let sumNy = 0;
      let countPts = 0;

      const normRings: (readonly [number, number])[][] = rings.map((ring, rIdx) => {
        let minRx = Infinity;
        let maxRx = -Infinity;
        let minRy = Infinity;
        let maxRy = -Infinity;
        const pts = ring.map(([lon, lat]) => {
          const nx = 0.04 + ((lon - minLon) / spanLon) * 0.92;
          const ny = 0.14 + (1 - (lat - minLat) / spanLat) * 0.72;
          if (nx < minRx) minRx = nx;
          if (nx > maxRx) maxRx = nx;
          if (ny < minRy) minRy = ny;
          if (ny > maxRy) maxRy = ny;
          return [nx, ny] as const;
        });
        const bboxArea = Math.max(0, maxRx - minRx) * Math.max(0, maxRy - minRy);
        if (bboxArea > largestRingArea) {
          largestRingArea = bboxArea;
          largestRingIndex = rIdx;
        }
        return pts;
      });

      const primaryRing = normRings[largestRingIndex];
      if (primaryRing) {
        for (const [nx, ny] of primaryRing) {
          sumNx += nx;
          sumNy += ny;
          countPts += 1;
        }
      }
      const cxNorm = countPts > 0 ? sumNx / countPts : 0.5;
      const cyNorm = countPts > 0 ? sumNy / countPts : 0.5;
      const topCenter = projector.project(cxNorm, cyNorm, topZ + 0.02);

      items.push({
        index: fIdx,
        code,
        name,
        value: val,
        color: baseColor,
        labelX: topCenter.sx,
        labelY: topCenter.sy,
        topZ
      });

      normRings.forEach((nRing, rIdx) => {
        const extruded = projectExtrudedPolygon3D(nRing, 0, topZ, projector);
        for (const face of extruded) {
          allFaces.push({
            regionIndex: fIdx,
            face,
            fill: shadeColor(baseColor, face.shadeFactor),
            stroke:
              face.kind === "roof"
                ? themeTokens.background
                : shadeColor(baseColor, face.shadeFactor * 0.85),
            isPrimaryRoof: face.kind === "roof" && rIdx === largestRingIndex
          });
        }
      });
    });

    allFaces.sort((a, b) => b.face.depth - a.face.depth);

    return {
      sortedFaces: allFaces,
      regionItems: items,
      minVal: vMin,
      maxVal: vMax
    };
  }, [features, rows, regionField, valueField, extrudeScale, projector, themeTokens]);

  const pedestalCorners = useMemo(
    () =>
      [
        projector.project(0.01, 0.1, -0.012),
        projector.project(0.99, 0.1, -0.012),
        projector.project(0.99, 0.9, -0.012),
        projector.project(0.01, 0.9, -0.012)
      ]
        .map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`)
        .join(" "),
    [projector]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="map3d"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={regionItems.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      resolveKeyboardItems={(dIdx) => {
        const reg = regionItems[dIdx];
        if (!reg) return null;
        return {
          xLabel: reg.name,
          px: viewport.plotBox.x + reg.labelX,
          py: viewport.plotBox.y + reg.labelY,
          items: [
            {
              seriesId: valueField,
              label: humanizeKey(valueField),
              color: reg.color,
              value: reg.value ?? 0,
              formattedValue: reg.value !== null ? formatValue(reg.value, "compact") : "N/A"
            }
          ]
        };
      }}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          style={{ cursor: orbit.isDragging ? "grabbing" : "grab" }}
          onPointerDown={orbit.onPointerDown}
          onPointerMove={orbit.onPointerMove}
          onPointerUp={orbit.onPointerUp}
          onPointerLeave={orbit.onPointerUp}
        >
          <rect x={0} y={0} width={pw} height={ph} fill="transparent" />
          {/* 3D Map Tabletop Pedestal */}
          <polygon
            points={pedestalCorners}
            fill={themeTokens.gridColor}
            fillOpacity={0.18}
            stroke={themeTokens.axisColor}
            strokeOpacity={0.55}
            strokeWidth={1.1}
          />
          {/* Painter-sorted 3D prism walls and roofs */}
          {sortedFaces.map((entry, idx) => {
            const reg = regionItems[entry.regionIndex]!;
            return (
              <polygon
                key={`m3d-f-${idx}`}
                {...(entry.isPrimaryRoof ? { "data-glimmer-role": "datum" } : {})}
                points={entry.face.pointsAttr}
                fill={entry.fill}
                stroke={entry.stroke}
                strokeWidth={entry.face.kind === "roof" ? 0.9 : 0.45}
                strokeLinejoin="round"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: reg.index,
                    focusedSeriesIndex: 0,
                    activeXLabel: reg.name,
                    pointerX: viewport.plotBox.x + reg.labelX,
                    pointerY: viewport.plotBox.y + reg.labelY,
                    items: [
                      {
                        seriesId: valueField,
                        label: humanizeKey(valueField),
                        color: reg.color,
                        value: reg.value ?? 0,
                        formattedValue:
                          reg.value !== null ? formatValue(reg.value, "compact") : "No data"
                      }
                    ]
                  })
                }
              />
            );
          })}
          {/* Floating labels above matched extruded regions */}
          {showLabels &&
            regionItems
              .filter((r) => r.value !== null)
              .map((reg) => (
                <text
                  key={`m3d-lbl-${reg.index}`}
                  x={reg.labelX}
                  y={reg.labelY - 3}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={600}
                  fill={themeTokens.foreground}
                  stroke={themeTokens.background}
                  strokeWidth={2.4}
                  paintOrder="stroke"
                  pointerEvents="none"
                >
                  {reg.code}
                </text>
              ))}
          {/* Compact value range caption */}
          <text
            x={pw - 6}
            y={ph - 4}
            textAnchor="end"
            fontSize={10}
            fill={themeTokens.mutedForeground}
            pointerEvents="none"
          >
            {`${humanizeKey(valueField)}: ${formatValue(minVal, "compact")} – ${formatValue(maxVal, "compact")}`}
          </text>
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 26. Polygons3DChart — ECharts-GL `polygons3D`
 * ========================================================================== */
export interface Polygons3DChartProps<TDatum = Record<string, unknown>> extends EChartsCommonProps {
  readonly data?: readonly TDatum[];
  readonly polygons?: readonly Polygon3DSpec[];
  readonly heightField?: string;
  readonly valueField?: string;
  readonly categoryField?: string;
  readonly labelField?: string;
  readonly yawDeg?: number;
  readonly pitchDeg?: number;
}

export function Polygons3DChart<TDatum = Record<string, unknown>>(
  props: Polygons3DChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 660, height: props.height ?? 420 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const rawRows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const explicitPolygons = props._specOverride?.polygons3d ?? props.polygons;

  const heightField =
    props.heightField ??
    props._specOverride?.zField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "height");
  const valueField = props.valueField ?? "value";
  const categoryField = props.categoryField ?? props._specOverride?.series[0]?.categoryKey ?? "category";
  const labelField = props.labelField ?? props._specOverride?.x?.field ?? "label";
  const initYaw = props.yawDeg ?? props._specOverride?.yawDeg ?? -36;
  const initPitch = props.pitchDeg ?? props._specOverride?.pitchDeg ?? 32;
  const orbit = useOrbitAngles(initYaw, initPitch, [10, 74]);

  const polygonsList = useMemo<readonly Polygon3DSpec[]>(() => {
    if (explicitPolygons && explicitPolygons.length > 0) return explicitPolygons;
    return rawRows.map((r, idx) => {
      const h = numAt(r, heightField, numAt(r, "z", 20 + (idx % 5) * 15));
      const val = isFiniteNumber(r[valueField]) ? (r[valueField] as number) : h;
      const cat = r[categoryField] != null ? String(r[categoryField]) : undefined;
      const lbl = String(r[labelField] ?? r.name ?? r.id ?? `Block ${idx + 1}`);
      const color = typeof r.color === "string" ? r.color : undefined;

      if (Array.isArray(r.vertices) && r.vertices.length >= 3) {
        const verts: [number, number][] = [];
        for (const v of r.vertices) {
          if (Array.isArray(v) && v.length >= 2) {
            verts.push([Number(v[0]) || 0, Number(v[1]) || 0]);
          }
        }
        if (verts.length >= 3) {
          return {
            id: String(r.id ?? `poly-${idx}`),
            label: lbl,
            vertices: verts,
            height: h,
            value: val,
            ...(cat ? { category: cat } : {}),
            ...(color ? { color } : {})
          };
        }
      }

      const cx = numAt(r, "x", (idx % 4) * 24 + 12);
      const cy = numAt(r, "y", Math.floor(idx / 4) * 24 + 12);
      const wHalf = Math.max(1, numAt(r, "width", numAt(r, "w", 14))) / 2;
      const dHalf = Math.max(1, numAt(r, "depth", numAt(r, "d", 14))) / 2;
      return {
        id: String(r.id ?? `poly-${idx}`),
        label: lbl,
        vertices: [
          [cx - wHalf, cy - dHalf],
          [cx + wHalf, cy - dHalf],
          [cx + wHalf, cy + dHalf],
          [cx - wHalf, cy + dHalf]
        ],
        height: h,
        value: val,
        ...(cat ? { category: cat } : {}),
        ...(color ? { color } : {})
      };
    });
  }, [explicitPolygons, rawRows, heightField, valueField, categoryField, labelField]);

  const synthRows = useMemo<readonly Record<string, unknown>[]>(
    () =>
      rawRows.length > 0
        ? rawRows
        : polygonsList.map((p, i) => ({
            [labelField]: p.label ?? p.id ?? `P${i + 1}`,
            [heightField]: p.height,
            [valueField]: p.value ?? p.height,
            ...(p.category ? { [categoryField]: p.category } : {})
          })),
    [rawRows, polygonsList, labelField, heightField, valueField, categoryField]
  );

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "polygons3d",
        ...(props.title ? { title: props.title } : {}),
        zField: heightField,
        yawDeg: initYaw,
        pitchDeg: initPitch,
        polygons3d: polygonsList,
        data: synthRows,
        x: { field: labelField },
        series: [
          {
            id: heightField,
            mark: "polygons3d",
            key: heightField,
            ...(categoryField ? { categoryKey: categoryField } : {}),
            label: humanizeKey(heightField)
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      heightField,
      initYaw,
      initPitch,
      polygonsList,
      synthRows,
      labelField,
      categoryField
    ]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 24, right: 28, bottom: 28, left: 28 } }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const boxScale = Math.min(pw, ph) * 0.63;
  const projector = useMemo(
    () =>
      create3DProjector({
        centerX: pw / 2,
        centerY: ph * 0.54,
        scale: boxScale,
        yawDeg: orbit.yaw,
        pitchDeg: orbit.pitch
      }),
    [pw, ph, boxScale, orbit.yaw, orbit.pitch]
  );

  const { facesSorted, items, bounds, categories } = useMemo(() => {
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;
    let maxH = -Infinity;
    let minV = Infinity;
    let maxV = -Infinity;
    const catSet = new Set<string>();

    for (const p of polygonsList) {
      if (p.height > maxH) maxH = p.height;
      const v = p.value ?? p.height;
      if (v < minV) minV = v;
      if (v > maxV) maxV = v;
      if (p.category) catSet.add(p.category);
      for (const [vx, vy] of p.vertices) {
        if (vx < minX) minX = vx;
        if (vx > maxX) maxX = vx;
        if (vy < minY) minY = vy;
        if (vy > maxY) maxY = vy;
      }
    }

    if (!Number.isFinite(minX)) {
      minX = 0;
      maxX = 100;
      minY = 0;
      maxY = 100;
      maxH = 100;
      minV = 0;
      maxV = 100;
    }
    const spanX = maxX - minX || 1;
    const spanY = maxY - minY || 1;
    const spanH = Math.max(1e-6, maxH);
    const spanV = maxV - minV || 1;
    const cats = [...catSet];

    const stops = [
      themeTokens.palette[0] ?? "#2563eb",
      themeTokens.palette[1] ?? "#0d9488",
      themeTokens.palette[2] ?? "#d97706",
      themeTokens.palette[3] ?? "#e11d48"
    ];

    interface PolyFaceDraw {
      readonly polyIndex: number;
      readonly face: Extruded3DFace;
      readonly fill: string;
      readonly stroke: string;
    }

    interface PolyItemMeta {
      readonly index: number;
      readonly label: string;
      readonly height: number;
      readonly value: number;
      readonly category: string | undefined;
      readonly color: string;
      readonly topX: number;
      readonly topY: number;
    }

    const drawFaces: PolyFaceDraw[] = [];
    const itemMetas: PolyItemMeta[] = [];

    polygonsList.forEach((p, idx) => {
      const normVerts = p.vertices.map(([vx, vy]) => [
        0.06 + ((vx - minX) / spanX) * 0.88,
        0.06 + ((vy - minY) / spanY) * 0.88
      ] as const);
      const topZ = Math.max(0.03, Math.min(0.95, (Math.max(0, p.height) / spanH) * 0.9));
      const val = p.value ?? p.height;
      const baseColor =
        p.color ??
        (p.category
          ? (themeTokens.palette[cats.indexOf(p.category) % themeTokens.palette.length] ?? "#2563eb")
          : multiStopInterpolate(stops, (val - minV) / spanV));

      let cx = 0;
      let cy = 0;
      for (const [nx, ny] of normVerts) {
        cx += nx;
        cy += ny;
      }
      cx /= Math.max(1, normVerts.length);
      cy /= Math.max(1, normVerts.length);
      const roofAnchor = projector.project(cx, cy, topZ);

      itemMetas.push({
        index: idx,
        label: p.label ?? p.id ?? `Polygon ${idx + 1}`,
        height: p.height,
        value: val,
        category: p.category,
        color: baseColor,
        topX: roofAnchor.sx,
        topY: roofAnchor.sy
      });

      const faces = projectExtrudedPolygon3D(normVerts, 0, topZ, projector);
      for (const face of faces) {
        drawFaces.push({
          polyIndex: idx,
          face,
          fill: shadeColor(baseColor, face.shadeFactor),
          stroke:
            face.kind === "roof"
              ? themeTokens.background
              : shadeColor(baseColor, face.shadeFactor * 0.82)
        });
      }
    });

    drawFaces.sort((a, b) => b.face.depth - a.face.depth);

    return {
      facesSorted: drawFaces,
      items: itemMetas,
      categories: cats,
      bounds: { minX, maxX, minY, maxY, maxH }
    };
  }, [polygonsList, projector, themeTokens]);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="polygons3d"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={items.length}
      seriesCount={Math.max(1, categories.length)}
      onContainerMeasure={setSize}
      resolveKeyboardItems={(dIdx) => {
        const it = items[dIdx];
        if (!it) return null;
        return {
          xLabel: it.label,
          px: viewport.plotBox.x + it.topX,
          py: viewport.plotBox.y + it.topY,
          items: [
            {
              seriesId: heightField,
              label: it.category ? `${it.category} · ${humanizeKey(heightField)}` : humanizeKey(heightField),
              color: it.color,
              value: it.height,
              formattedValue: formatValue(it.height, "compact")
            }
          ]
        };
      }}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          style={{ cursor: orbit.isDragging ? "grabbing" : "grab" }}
          onPointerDown={orbit.onPointerDown}
          onPointerMove={orbit.onPointerMove}
          onPointerUp={orbit.onPointerUp}
          onPointerLeave={orbit.onPointerUp}
        >
          <rect x={0} y={0} width={pw} height={ph} fill="transparent" />
          <Box3DBackFrame
            projector={projector}
            gridColor={themeTokens.gridColor}
            borderColor={themeTokens.axisColor}
            mutedText={themeTokens.mutedForeground}
            xLabel="Footprint X"
            yLabel="Footprint Y"
            zLabel={humanizeKey(heightField)}
            xDomain={[formatValue(bounds.minX, "compact"), formatValue(bounds.maxX, "compact")]}
            yDomain={[formatValue(bounds.minY, "compact"), formatValue(bounds.maxY, "compact")]}
            zDomain={["0", formatValue(bounds.maxH, "compact")]}
          />
          {facesSorted.map((entry, fIdx) => {
            const meta = items[entry.polyIndex]!;
            return (
              <polygon
                key={`p3d-${fIdx}`}
                {...(entry.face.kind === "roof" ? { "data-glimmer-role": "datum" } : {})}
                points={entry.face.pointsAttr}
                fill={entry.fill}
                stroke={entry.stroke}
                strokeWidth={entry.face.kind === "roof" ? 0.9 : 0.5}
                strokeLinejoin="round"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: meta.index,
                    focusedSeriesIndex: 0,
                    activeXLabel: meta.label,
                    pointerX: viewport.plotBox.x + meta.topX,
                    pointerY: viewport.plotBox.y + meta.topY,
                    items: [
                      {
                        seriesId: heightField,
                        label: meta.category
                          ? `${meta.category} (${humanizeKey(heightField)})`
                          : humanizeKey(heightField),
                        color: meta.color,
                        value: meta.height,
                        formattedValue: formatValue(meta.height, "compact")
                      }
                    ]
                  })
                }
              />
            );
          })}
          <Box3DFrontFrame projector={projector} borderColor={themeTokens.axisColor} />
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 27. Graph3DChart — ECharts-GL `graphGL` / 3D Force-Directed Network
 * ========================================================================== */
export interface Graph3DChartProps extends EChartsCommonProps {
  readonly nodes?: readonly GraphNodeInput[];
  readonly links?: readonly GraphLinkInput[];
  readonly yawDeg?: number;
  readonly pitchDeg?: number;
  readonly iterations?: number;
  readonly showLabels?: boolean;
  readonly showDropLines?: boolean;
}

export function Graph3DChart(props: Graph3DChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 660, height: props.height ?? 440 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const nodes = props._specOverride?.graph?.nodes ?? props.nodes ?? [];
  const links = props._specOverride?.graph?.links ?? props.links ?? [];
  const initYaw = props.yawDeg ?? props._specOverride?.yawDeg ?? -34;
  const initPitch = props.pitchDeg ?? props._specOverride?.pitchDeg ?? 24;
  const iterations = props.iterations ?? 90;
  const showLabels = props.showLabels ?? props._specOverride?.showLabels ?? true;
  const showDropLines = props.showDropLines ?? false;
  const orbit = useOrbitAngles(initYaw, initPitch);

  const synthRows = useMemo<readonly Record<string, unknown>[]>(
    () =>
      nodes.map((n) => ({
        id: n.id,
        label: n.label ?? n.id,
        group: n.group ?? "default",
        value: n.value ?? 1
      })),
    [nodes]
  );

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "graph3d",
        ...(props.title ? { title: props.title } : {}),
        yawDeg: initYaw,
        pitchDeg: initPitch,
        ...(props.showLabels !== undefined ? { showLabels: props.showLabels } : {}),
        graph: { nodes, links },
        data: synthRows,
        x: { field: "label" },
        series: [{ id: "value", mark: "graph3d", key: "value", label: "Connections" }]
      },
    [props._specOverride, props.id, props.title, initYaw, initPitch, props.showLabels, nodes, links, synthRows]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 24, right: 26, bottom: 28, left: 26 } }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;
  const boxScale = Math.min(pw, ph) * 0.62;

  const layout3d = useMemo(
    () => computeForceGraph3DLayout(nodes, links, iterations),
    [nodes, links, iterations]
  );

  const projector = useMemo(
    () =>
      create3DProjector({
        centerX: pw / 2,
        centerY: ph * 0.52,
        scale: boxScale,
        yawDeg: orbit.yaw,
        pitchDeg: orbit.pitch
      }),
    [pw, ph, boxScale, orbit.yaw, orbit.pitch]
  );

  const { groups, projectedNodes, renderQueue } = useMemo(() => {
    const grpSet = new Set<string>();
    for (const n of layout3d.nodes) {
      if (n.group) grpSet.add(n.group);
    }
    const grps = [...grpSet];

    const pNodes = layout3d.nodes.map((n, idx) => {
      const p3 = projector.project(n.nx, n.ny, n.nz);
      const fl = projector.project(n.nx, n.ny, 0);
      const grpIdx = n.group ? Math.max(0, grps.indexOf(n.group)) : idx;
      const color =
        n.color ?? (themeTokens.palette[grpIdx % themeTokens.palette.length] ?? "#2563eb");
      return {
        ...n,
        index: idx,
        displayLabel: n.label ?? n.id,
        sx: p3.sx,
        sy: p3.sy,
        depth: p3.depth,
        floorX: fl.sx,
        floorY: fl.sy,
        color
      };
    });

    type QueueItem =
      | {
          readonly type: "edge";
          readonly key: string;
          readonly depth: number;
          readonly x1: number;
          readonly y1: number;
          readonly x2: number;
          readonly y2: number;
          readonly weight: number;
          readonly color: string;
        }
      | {
          readonly type: "node";
          readonly key: string;
          readonly depth: number;
          readonly node: (typeof pNodes)[number];
        };

    const queue: QueueItem[] = [];
    for (let i = 0; i < layout3d.links.length; i++) {
      const lk = layout3d.links[i]!;
      const src = pNodes[lk.sourceIndex];
      const tgt = pNodes[lk.targetIndex];
      if (!src || !tgt) continue;
      queue.push({
        type: "edge",
        key: `e3d-${i}`,
        depth: (src.depth + tgt.depth) * 0.5 + 0.004,
        x1: src.sx,
        y1: src.sy,
        x2: tgt.sx,
        y2: tgt.sy,
        weight: Math.max(1, Math.min(3.2, 0.9 + Math.sqrt(lk.value ?? lk.weight ?? 1) * 0.45)),
        color: src.color
      });
    }

    for (const nd of pNodes) {
      queue.push({
        type: "node",
        key: `n3d-${nd.id}`,
        depth: nd.depth,
        node: nd
      });
    }

    queue.sort((a, b) => b.depth - a.depth);

    return {
      groups: grps,
      projectedNodes: pNodes,
      renderQueue: queue
    };
  }, [layout3d, projector, themeTokens.palette]);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="graph3d"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={projectedNodes.length}
      seriesCount={Math.max(1, groups.length)}
      onContainerMeasure={setSize}
      resolveKeyboardItems={(dIdx) => {
        const nd = projectedNodes[dIdx];
        if (!nd) return null;
        return {
          xLabel: nd.displayLabel,
          px: viewport.plotBox.x + nd.sx,
          py: viewport.plotBox.y + nd.sy,
          items: [
            {
              seriesId: nd.group ?? "graph3d",
              label: nd.group ? `${nd.group} · Degree` : "Degree",
              color: nd.color,
              value: nd.degree,
              formattedValue: `${nd.degree} links${nd.value !== undefined ? ` (${formatValue(nd.value, "compact")})` : ""}`
            }
          ]
        };
      }}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          style={{ cursor: orbit.isDragging ? "grabbing" : "grab" }}
          onPointerDown={orbit.onPointerDown}
          onPointerMove={orbit.onPointerMove}
          onPointerUp={orbit.onPointerUp}
          onPointerLeave={orbit.onPointerUp}
        >
          <rect x={0} y={0} width={pw} height={ph} fill="transparent" />
          <Box3DBackFrame
            projector={projector}
            gridColor={themeTokens.gridColor}
            borderColor={themeTokens.axisColor}
            mutedText={themeTokens.mutedForeground}
            xLabel="Force X"
            yLabel="Force Y"
            zLabel="Force Z"
          />
          {showDropLines &&
            projectedNodes.map((nd) => (
              <line
                key={`g3d-drop-${nd.id}`}
                x1={nd.floorX}
                y1={nd.floorY}
                x2={nd.sx}
                y2={nd.sy}
                stroke={nd.color}
                strokeOpacity={0.18}
                strokeDasharray="2 2"
              />
            ))}
          {renderQueue.map((item) => {
            if (item.type === "edge") {
              return (
                <line
                  key={item.key}
                  x1={item.x1}
                  y1={item.y1}
                  x2={item.x2}
                  y2={item.y2}
                  stroke={item.color}
                  strokeOpacity={0.38}
                  strokeWidth={item.weight}
                  strokeLinecap="round"
                  pointerEvents="none"
                />
              );
            }
            const nd = item.node;
            return (
              <g
                key={item.key}
                data-glimmer-role="datum"
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: nd.index,
                    focusedSeriesIndex: 0,
                    activeXLabel: nd.displayLabel,
                    pointerX: viewport.plotBox.x + nd.sx,
                    pointerY: viewport.plotBox.y + nd.sy,
                    items: [
                      {
                        seriesId: nd.group ?? "graph3d",
                        label: nd.group ? `Group: ${nd.group}` : "Connections",
                        color: nd.color,
                        value: nd.value ?? nd.degree,
                        formattedValue: `${nd.degree} links${nd.value !== undefined ? ` · val ${formatValue(nd.value, "compact")}` : ""}`
                      }
                    ]
                  })
                }
              >
                <circle
                  cx={nd.sx}
                  cy={nd.sy}
                  r={nd.radius}
                  fill={nd.color}
                  stroke={themeTokens.background}
                  strokeWidth={1.2}
                />
                <circle
                  cx={nd.sx - nd.radius * 0.3}
                  cy={nd.sy - nd.radius * 0.3}
                  r={nd.radius * 0.32}
                  fill="#ffffff"
                  fillOpacity={0.5}
                  pointerEvents="none"
                />
                {showLabels && (projectedNodes.length <= 24 || nd.degree >= 2) && (
                  <text
                    x={nd.sx}
                    y={nd.sy - nd.radius - 4}
                    textAnchor="middle"
                    fontSize={10}
                    fontWeight={600}
                    fill={themeTokens.foreground}
                    stroke={themeTokens.background}
                    strokeWidth={2.4}
                    paintOrder="stroke"
                    pointerEvents="none"
                  >
                    {nd.displayLabel}
                  </text>
                )}
              </g>
            );
          })}
          <Box3DFrontFrame projector={projector} borderColor={themeTokens.axisColor} />
          {/* Compact group legend */}
          {groups.length > 1 && (
            <g transform="translate(8, 10)" pointerEvents="none">
              {groups.slice(0, 6).map((gName, gi) => {
                const col = themeTokens.palette[gi % themeTokens.palette.length] ?? "#2563eb";
                return (
                  <g key={`g3d-leg-${gName}`} transform={`translate(${gi * 88}, 0)`}>
                    <circle cx={5} cy={5} r={4.2} fill={col} />
                    <text x={13} y={8.5} fontSize={10} fill={themeTokens.mutedForeground}>
                      {gName}
                    </text>
                  </g>
                );
              })}
            </g>
          )}
        </g>
      )}
    </ChartRoot>
  );
}
