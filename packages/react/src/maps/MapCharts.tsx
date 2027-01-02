import React, { useMemo, useState } from "react";
import {
  WORLD_REGIONS_GEOJSON,
  clusterGeoMarkers,
  computeIdwGrid,
  createGeoProjection,
  decodeTopoJson,
  formatValue,
  geoCentroid,
  geoPath,
  interpolateOklch,
  isFiniteNumber,
  normalizeColorAxisValue,
  spiderfyGeoMarkers,
  type GeoColorAxisScale,
  type GeoFeature,
  type GeoMarkerPoint,
  type GeoProjectionType,
  type IdwSamplePoint,
  type TopoJsonTopology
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
import { RenderTooltipOverlay } from "../interaction/Overlays.js";
import { dashboardValuesMatch, useChartDashboard } from "../dashboard/DashboardProvider.js";

export type MapSeriesMode =
  | "choropleth"
  | "mappoint"
  | "mapbubble"
  | "flowmap"
  | "mapline"
  | "geoheatmap"
  | "interpolatedHeatmap"
  | "spiderMap"
  | "spider";

export interface MapChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly features?: readonly GeoFeature[];
  readonly topology?: TopoJsonTopology;
  readonly topologyObject?: string;
  readonly projection?: GeoProjectionType;
  readonly joinBy?: string;
  readonly valueField?: string;
  readonly mode?: MapSeriesMode;
  readonly clusterMarkers?: boolean;
  readonly clusterRadius?: number;
  readonly colorAxisScale?: GeoColorAxisScale;
  readonly colorAxisSteps?: number;
  readonly showControls?: boolean;
  readonly linkField?: string;
  readonly selectedRegion?: string | null;
  readonly onRegionClick?: (regionKey: string, row: Record<string, unknown> | undefined) => void;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}

function getNum(row: Record<string, unknown> | undefined, key: string): number | null {
  if (!row) return null;
  const v = row[key];
  return isFiniteNumber(v) ? v : null;
}

const MAP_COORD_KEYS = new Set([
  "lon",
  "lng",
  "lat",
  "fromLon",
  "fromLat",
  "toLon",
  "toLat"
]);

function inferMapJoinField(
  rows: readonly Record<string, unknown>[],
  explicit?: string
): string | undefined {
  if (explicit) return explicit;
  if (rows.length === 0) return "code";
  const keySet = new Set<string>();
  const stringKeys: string[] = [];
  const limit = Math.min(rows.length, 25);
  for (let i = 0; i < limit; i++) {
    const r = rows[i];
    if (!r || typeof r !== "object") continue;
    for (const [k, v] of Object.entries(r)) {
      keySet.add(k);
      if (typeof v === "string" && !stringKeys.includes(k)) {
        stringKeys.push(k);
      }
    }
  }
  for (const candidate of ["code", "name", "label", "region", "id", "from"]) {
    if (keySet.has(candidate)) return candidate;
  }
  return stringKeys[0];
}

function inferMapValueField(
  rows: readonly Record<string, unknown>[],
  explicit?: string
): { valueField: string; hasFieldInData: boolean } {
  if (explicit) return { valueField: explicit, hasFieldInData: true };
  if (rows.length === 0) return { valueField: "value", hasFieldInData: true };
  const keySet = new Set<string>();
  const numericKeys: string[] = [];
  const limit = Math.min(rows.length, 25);
  for (let i = 0; i < limit; i++) {
    const r = rows[i];
    if (!r || typeof r !== "object") continue;
    for (const [k, v] of Object.entries(r)) {
      keySet.add(k);
      if (
        typeof v === "number" &&
        Number.isFinite(v) &&
        !MAP_COORD_KEYS.has(k) &&
        !numericKeys.includes(k)
      ) {
        numericKeys.push(k);
      }
    }
  }
  if (keySet.has("value")) return { valueField: "value", hasFieldInData: true };
  if (numericKeys[0]) return { valueField: numericKeys[0], hasFieldInData: true };
  return { valueField: "value", hasFieldInData: false };
}

function inferMapMode(
  spec?: ChartSpec<Record<string, unknown>>,
  explicit?: MapSeriesMode
): MapSeriesMode {
  if (explicit) return explicit;
  const m = spec?.series[0]?.mark;
  if (
    m === "choropleth" ||
    m === "mappoint" ||
    m === "mapbubble" ||
    m === "flowmap" ||
    m === "mapline" ||
    m === "geoheatmap" ||
    m === "interpolatedHeatmap" ||
    m === "spiderMap" ||
    m === "spider"
  ) {
    return m;
  }
  return "choropleth";
}

export function MapChart<TDatum = Record<string, unknown>>(
  props: MapChartProps<TDatum>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 380 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragOrigin, setDragOrigin] = useState<{ x: number; y: number } | null>(null);

  const dashboard = useChartDashboard();
  const effectiveLinkField = props.linkField ?? props._specOverride?.linkField;
  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const activeTopology = props.topology ?? props._specOverride?.topology;
  const activeTopologyObject = props.topologyObject ?? props._specOverride?.topologyObject;
  const decodedTopoFeatures = useMemo(
    () =>
      activeTopology ? decodeTopoJson(activeTopology, activeTopologyObject).features : undefined,
    [activeTopology, activeTopologyObject]
  );
  const features =
    props.features ??
    props._specOverride?.geoFeatures ??
    decodedTopoFeatures ??
    WORLD_REGIONS_GEOJSON.features;
  const projectionType: GeoProjectionType =
    props.projection ?? props._specOverride?.projection ?? "naturalEarth";
  const explicitJoinBy = props.joinBy ?? props._specOverride?.x?.field;
  const inferredXField = useMemo(
    () => inferMapJoinField(rows, explicitJoinBy),
    [rows, explicitJoinBy]
  );
  const joinBy = inferredXField ?? "code";
  const series0 = props._specOverride?.series[0];
  const explicitValueField =
    props.valueField ?? (typeof series0?.key === "string" ? series0.key : undefined);
  const { valueField, hasFieldInData: hasValueFieldInData } = useMemo(
    () => inferMapValueField(rows, explicitValueField),
    [rows, explicitValueField]
  );
  const mode = inferMapMode(props._specOverride, props.mode);
  const clusterMarkers = props.clusterMarkers ?? props._specOverride?.clusterMarkers ?? false;
  const clusterRadius = props.clusterRadius ?? 28;
  const colorAxisScale: GeoColorAxisScale =
    props.colorAxisScale ?? props._specOverride?.colorAxisScale ?? "linear";
  const colorAxisSteps = Math.max(
    2,
    Math.min(12, Math.round(props.colorAxisSteps ?? props._specOverride?.colorAxisSteps ?? 5))
  );
  const isHeatmapMode = mode === "geoheatmap" || mode === "interpolatedHeatmap";
  const isSpiderMode = mode === "spiderMap" || mode === "spider";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "map",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        geoFeatures: features,
        ...(activeTopology ? { topology: activeTopology } : {}),
        ...(activeTopologyObject ? { topologyObject: activeTopologyObject } : {}),
        projection: projectionType,
        ...(clusterMarkers ? { clusterMarkers } : {}),
        ...(colorAxisScale !== "linear" ? { colorAxisScale } : {}),
        ...(props.colorAxisSteps !== undefined ? { colorAxisSteps } : {}),
        ...(inferredXField ? { x: { field: inferredXField } } : {}),
        series: [
          hasValueFieldInData
            ? { id: valueField, mark: mode, key: valueField }
            : { id: "markers", mark: mode, key: () => 1 }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      rows,
      features,
      activeTopology,
      activeTopologyObject,
      projectionType,
      clusterMarkers,
      colorAxisScale,
      colorAxisSteps,
      props.colorAxisSteps,
      inferredXField,
      hasValueFieldInData,
      valueField,
      mode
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
        userMargin: { top: 12, right: 16, bottom: 32, left: 16 }
      }),
    [width, height]
  );

  const projection = useMemo(
    () =>
      createGeoProjection(features, viewport.plotBox.width, viewport.plotBox.height, {
        type: projectionType,
        padding: 14,
        zoom,
        panX: pan.x,
        panY: pan.y
      }),
    [features, viewport.plotBox.width, viewport.plotBox.height, projectionType, zoom, pan.x, pan.y]
  );

  // Build lookup from code / id / name -> datum
  const dataByRegion = useMemo(() => {
    const map = new Map<string, Record<string, unknown>>();
    for (const r of rows) {
      const candidates = [r[joinBy], r.code, r.id, r.name, r.region];
      for (const c of candidates) {
        if (typeof c === "string" || typeof c === "number") {
          map.set(String(c).toLowerCase(), r);
        }
      }
    }
    return map;
  }, [rows, joinBy]);

  // Centroid lookup for flowmap by region code/name
  const centroidByKey = useMemo(() => {
    const map = new Map<string, readonly [number, number]>();
    for (const f of features) {
      const c = geoCentroid(f.geometry);
      const fProps = f.properties as Record<string, unknown> | undefined;
      const keys = [
        f.id,
        fProps?.code,
        fProps?.name,
        fProps?.id
      ];
      for (const k of keys) {
        if (typeof k === "string" || typeof k === "number") {
          map.set(String(k).toLowerCase(), c);
        }
      }
    }
    return map;
  }, [features]);

  const numericValues = rows
    .map((r) => getNum(r, valueField))
    .filter((v): v is number => v !== null);
  const minVal = numericValues.length > 0 ? Math.min(...numericValues) : 0;
  const maxVal = numericValues.length > 0 ? Math.max(...numericValues) : 100;
  const valSpan = Math.max(1e-6, maxVal - minVal);

  const lowColor = "#dbeafe";
  const highColor = themeTokens.palette[0] ?? "#1d4ed8";
  const colorInterpolator = useMemo(
    () => interpolateOklch(lowColor, highColor, "hex"),
    [lowColor, highColor]
  );

  const pointRows = rows.filter(
    (r) => isFiniteNumber(r.lon ?? r.lng) && isFiniteNumber(r.lat)
  );
  const flowRows = rows.filter(
    (r) =>
      (isFiniteNumber(r.fromLon) && isFiniteNumber(r.fromLat) && isFiniteNumber(r.toLon) && isFiniteNumber(r.toLat)) ||
      (typeof r.from === "string" && typeof r.to === "string")
  );

  const zoomAtPoint = (
    nextZoomRaw: number,
    clientX?: number,
    clientY?: number,
    target?: Element | null
  ) => {
    const nextZoom = Math.max(0.5, Math.min(6, Number(nextZoomRaw.toFixed(2))));
    if (nextZoom === zoom) return;
    const ratio = nextZoom / zoom;
    let dx = 0;
    let dy = 0;
    if (clientX !== undefined && clientY !== undefined && target) {
      const rect = target.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const localX = clientX - rect.left;
        const localY = clientY - rect.top;
        dx = localX - viewport.plotBox.width / 2;
        dy = localY - viewport.plotBox.height / 2;
      }
    }
    setPan((p) => ({
      x: dx - (dx - p.x) * ratio,
      y: dy - (dy - p.y) * ratio
    }));
    setZoom(nextZoom);
  };

  // Projected point markers for clustering / spiderfying / IDW
  const projectedPoints = useMemo<GeoMarkerPoint<Record<string, unknown>>[]>(() => {
    const out: GeoMarkerPoint<Record<string, unknown>>[] = [];
    for (let idx = 0; idx < pointRows.length; idx++) {
      const r = pointRows[idx]!;
      const lon = Number(r.lon ?? r.lng);
      const lat = Number(r.lat);
      const pt = projection.project(lon, lat);
      if (!pt) continue;
      out.push({
        x: pt[0],
        y: pt[1],
        value: getNum(r, valueField),
        label: String(r.name ?? r.label ?? r[joinBy] ?? `Point ${idx + 1}`),
        index: idx,
        raw: r
      });
    }
    return out;
  }, [pointRows, projection, valueField, joinBy]);

  // IDW grid cells when in geoheatmap / interpolatedHeatmap mode
  const idwCells = useMemo(() => {
    if (!isHeatmapMode) return [];
    const samples: IdwSamplePoint[] = [];
    for (const pt of projectedPoints) {
      if (pt.value !== null) {
        samples.push({ x: pt.x, y: pt.y, value: pt.value });
      }
    }
    if (samples.length === 0) {
      for (const f of features) {
        const fProps = f.properties as Record<string, unknown> | undefined;
        const keys = [fProps?.[joinBy], fProps?.code, f.id, fProps?.name];
        let matched: Record<string, unknown> | undefined;
        for (const k of keys) {
          if (k !== undefined && k !== null) {
            matched = dataByRegion.get(String(k).toLowerCase());
            if (matched) break;
          }
        }
        const val = getNum(matched, valueField);
        if (val === null) continue;
        const c = geoCentroid(f.geometry);
        const pt = projection.project(c[0], c[1]);
        if (pt) samples.push({ x: pt[0], y: pt[1], value: val });
      }
    }
    return computeIdwGrid(samples, viewport.plotBox.width, viewport.plotBox.height, {
      cols: 26,
      rows: 14,
      power: 2,
      minVal,
      maxVal,
      scale: colorAxisScale,
      steps: colorAxisSteps
    });
  }, [
    isHeatmapMode,
    projectedPoints,
    features,
    joinBy,
    dataByRegion,
    valueField,
    projection,
    viewport.plotBox.width,
    viewport.plotBox.height,
    minVal,
    maxVal,
    colorAxisScale,
    colorAxisSteps
  ]);

  const markerClusters = useMemo(() => {
    if (!clusterMarkers || isSpiderMode) return null;
    return clusterGeoMarkers(projectedPoints, clusterRadius);
  }, [clusterMarkers, isSpiderMode, projectedPoints, clusterRadius]);

  const spiderfiedMarkers = useMemo(() => {
    if (!isSpiderMode) return [];
    return spiderfyGeoMarkers(projectedPoints, { clusterRadius: 14, spiderRadius: 24 });
  }, [isSpiderMode, projectedPoints]);

  const spiderHubSpokes = useMemo(() => {
    if (!isSpiderMode || projectedPoints.length < 2) return [];
    const anySpiderfied = spiderfiedMarkers.some((m) => m.spiderfied);
    const flaggedHubs = projectedPoints.filter(
      (p) => p.raw?.hub === true || p.raw?.isHub === true
    );
    if (flaggedHubs.length > 0) {
      const spokes: {
        hub: GeoMarkerPoint<Record<string, unknown>>;
        target: GeoMarkerPoint<Record<string, unknown>>;
      }[] = [];
      for (const hub of flaggedHubs) {
        for (const p of projectedPoints) {
          if (p.index !== hub.index && p.raw?.hub !== true && p.raw?.isHub !== true) {
            spokes.push({ hub, target: p });
          }
        }
      }
      return spokes;
    }
    if (!anySpiderfied && flowRows.length === 0) {
      const hub = projectedPoints.reduce((best, cur) =>
        (cur.value ?? -Infinity) > (best.value ?? -Infinity) ? cur : best
      );
      return projectedPoints
        .filter((p) => p.index !== hub.index)
        .map((target) => ({ hub, target }));
    }
    return [];
  }, [isSpiderMode, projectedPoints, spiderfiedMarkers, flowRows.length]);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="map"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.description ? { description: props.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      headerSlot={
        props.showControls !== false ? (
          <div
            data-glimmer-role="map-controls"
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "flex-end",
              gap: 6,
              padding: "4px 12px 2px 12px",
              fontSize: 11
            }}
          >
            <span style={{ color: themeTokens.mutedForeground, marginRight: "auto" }}>
              {projectionType} · {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              data-glimmer-map-zoom="in"
              onClick={() => setZoom((z) => Math.min(6, Number((z * 1.35).toFixed(2))))}
              style={{
                padding: "2px 8px",
                borderRadius: 4,
                border: `1px solid ${themeTokens.gridColor}`,
                background: "transparent",
                color: themeTokens.foreground,
                cursor: "pointer"
              }}
            >
              +
            </button>
            <button
              type="button"
              data-glimmer-map-zoom="out"
              onClick={() => setZoom((z) => Math.max(0.5, Number((z / 1.35).toFixed(2))))}
              style={{
                padding: "2px 8px",
                borderRadius: 4,
                border: `1px solid ${themeTokens.gridColor}`,
                background: "transparent",
                color: themeTokens.foreground,
                cursor: "pointer"
              }}
            >
              −
            </button>
            <button
              type="button"
              data-glimmer-map-zoom="reset"
              onClick={() => {
                setZoom(1);
                setPan({ x: 0, y: 0 });
              }}
              style={{
                padding: "2px 8px",
                borderRadius: 4,
                border: `1px solid ${themeTokens.gridColor}`,
                background: "transparent",
                color: themeTokens.foreground,
                cursor: "pointer"
              }}
            >
              Reset
            </button>
          </div>
        ) : null
      }
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g
          data-glimmer-role="plot-area"
          data-glimmer-zoom={zoom}
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          onPointerDown={(e) => setDragOrigin({ x: e.clientX, y: e.clientY })}
          onPointerMove={(e) => {
            if (!dragOrigin) return;
            const dx = e.clientX - dragOrigin.x;
            const dy = e.clientY - dragOrigin.y;
            setDragOrigin({ x: e.clientX, y: e.clientY });
            setPan((p) => ({ x: p.x + dx, y: p.y + dy }));
          }}
          onPointerUp={() => setDragOrigin(null)}
          onPointerLeave={() => setDragOrigin(null)}
          onWheel={(e) => {
            if (e.cancelable) e.preventDefault();
            const factor = e.deltaY < 0 ? 1.2 : 1 / 1.2;
            zoomAtPoint(zoom * factor, e.clientX, e.clientY, e.currentTarget);
          }}
          onDoubleClick={(e) => {
            zoomAtPoint(zoom * 1.5, e.clientX, e.clientY, e.currentTarget);
          }}
        >
          {/* Choropleth / Base Geography */}
          {features.map((f, fIdx) => {
            const d = geoPath(f.geometry, projection);
            if (!d) return null;
            const fProps = f.properties as Record<string, unknown> | undefined;
            const keys = [fProps?.[joinBy], fProps?.code, f.id, fProps?.name];
            let matched: Record<string, unknown> | undefined;
            for (const k of keys) {
              if (k !== undefined && k !== null) {
                matched = dataByRegion.get(String(k).toLowerCase());
                if (matched) break;
              }
            }
            const val = getNum(matched, valueField);
            const t =
              val !== null
                ? normalizeColorAxisValue(val, minVal, maxVal, {
                    scale: colorAxisScale,
                    steps: colorAxisSteps
                  })
                : 0;
            const fill =
              mode === "choropleth"
                ? val !== null
                  ? colorInterpolator(t)
                  : themeTokens.gridColor
                : themeTokens.gridColor;

            const regionName = String(
              f.properties?.name ?? f.properties?.code ?? f.id ?? `Region ${fIdx + 1}`
            );
            const regionKey = String(f.properties?.code ?? f.id ?? regionName);
            const activeSelectionVal =
              props.selectedRegion !== undefined
                ? props.selectedRegion
                : effectiveLinkField &&
                    dashboard?.selection &&
                    dashboardValuesMatch(dashboard.selection.field, effectiveLinkField)
                  ? dashboard.selection.value
                  : null;
            const isSelected =
              activeSelectionVal !== null &&
              (dashboardValuesMatch(activeSelectionVal, regionKey) ||
                dashboardValuesMatch(activeSelectionVal, regionName) ||
                (matched && effectiveLinkField && dashboardValuesMatch(activeSelectionVal, matched[effectiveLinkField])));
            const baseOpacity = mode === "choropleth" ? 0.88 : isHeatmapMode ? 0.25 : 0.4;
            const regionOpacity =
              activeSelectionVal !== null && !isSelected ? baseOpacity * 0.38 : baseOpacity;
            const centroid = geoCentroid(f.geometry);
            const projCentroid = projection.project(centroid[0], centroid[1]);

            return (
              <path
                key={`geo-${f.id ?? fIdx}`}
                data-glimmer-role="datum"
                data-glimmer-region={regionKey}
                data-glimmer-selected={isSelected ? "true" : undefined}
                d={d}
                fill={fill}
                fillOpacity={regionOpacity}
                stroke={isSelected ? themeTokens.foreground : themeTokens.background}
                strokeWidth={isSelected ? 2.4 : 1}
                style={props.onRegionClick || effectiveLinkField ? { cursor: "pointer" } : undefined}
                onClick={() => {
                  const selVal =
                    matched && effectiveLinkField && matched[effectiveLinkField] !== undefined
                      ? String(matched[effectiveLinkField])
                      : regionKey;
                  props.onRegionClick?.(selVal, matched);
                  if (effectiveLinkField && dashboard) {
                    dashboard.toggleSelection(effectiveLinkField, selVal, ctx.chartId);
                  }
                }}
                onPointerMove={() => {
                  if (val === null && !matched) return;
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: fIdx,
                    focusedSeriesIndex: 0,
                    activeXLabel: regionName,
                    pointerX: viewport.plotBox.x + (projCentroid?.[0] ?? viewport.plotBox.width / 2),
                    pointerY: viewport.plotBox.y + (projCentroid?.[1] ?? viewport.plotBox.height / 2),
                    items: [
                      {
                        seriesId: valueField,
                        label: humanizeKey(valueField),
                        color: fill,
                        value: val,
                        formattedValue: val !== null ? formatValue(val, "compact") : "—"
                      }
                    ]
                  });
                }}
              />
            );
          })}

          {/* Interpolated Geo Heatmap (IDW grid) */}
          {isHeatmapMode && idwCells.length > 0 ? (
            <g data-glimmer-role="geoheatmap-grid">
              {idwCells.map((cell, idx) => {
                const cellFill = colorInterpolator(cell.t);
                return (
                  <rect
                    key={`idw-${idx}`}
                    data-glimmer-role="geoheatmap-cell"
                    x={cell.x}
                    y={cell.y}
                    width={cell.width + 0.5}
                    height={cell.height + 0.5}
                    fill={cellFill}
                    fillOpacity={0.35 + cell.t * 0.48}
                    onPointerMove={() =>
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: idx,
                        focusedSeriesIndex: 0,
                        activeXLabel: "Interpolated Intensity",
                        pointerX: viewport.plotBox.x + cell.x + cell.width / 2,
                        pointerY: viewport.plotBox.y + cell.y + cell.height / 2,
                        items: [
                          {
                            seriesId: valueField,
                            label: humanizeKey(valueField),
                            color: cellFill,
                            value: cell.value,
                            formattedValue: formatValue(cell.value, "compact")
                          }
                        ]
                      })
                    }
                  />
                );
              })}
            </g>
          ) : null}

          {/* Flowmap / Mapline curved arcs (or straight spokes in spider mode) */}
          {flowRows.map((r, idx) => {
            let fromPt: readonly [number, number] | null = null;
            let toPt: readonly [number, number] | null = null;
            if (isFiniteNumber(r.fromLon) && isFiniteNumber(r.fromLat) && isFiniteNumber(r.toLon) && isFiniteNumber(r.toLat)) {
              fromPt = projection.project(r.fromLon, r.fromLat);
              toPt = projection.project(r.toLon, r.toLat);
            } else if (typeof r.from === "string" && typeof r.to === "string") {
              const cFrom = centroidByKey.get(r.from.toLowerCase());
              const cTo = centroidByKey.get(r.to.toLowerCase());
              if (cFrom && cTo) {
                fromPt = projection.project(cFrom[0], cFrom[1]);
                toPt = projection.project(cTo[0], cTo[1]);
              }
            }
            if (!fromPt || !toPt) return null;
            const mx = (fromPt[0] + toPt[0]) / 2;
            const my = isSpiderMode
              ? (fromPt[1] + toPt[1]) / 2
              : (fromPt[1] + toPt[1]) / 2 - Math.hypot(toPt[0] - fromPt[0], toPt[1] - fromPt[1]) * 0.22;
            const val = getNum(r, valueField) ?? 1;
            const strokeW = mode === "flowmap" ? 1.5 + ((val - minVal) / valSpan) * 4.5 : 1.8;
            const color = themeTokens.palette[1] ?? "#f97316";
            return isSpiderMode ? (
              <g key={`flow-spoke-${idx}`}>
                <line
                  data-glimmer-role="map-spoke"
                  x1={fromPt[0]}
                  y1={fromPt[1]}
                  x2={toPt[0]}
                  y2={toPt[1]}
                  stroke={color}
                  strokeWidth={strokeW}
                  strokeOpacity={0.8}
                />
                <circle
                  data-glimmer-role="map-hub"
                  cx={fromPt[0]}
                  cy={fromPt[1]}
                  r={5}
                  fill={color}
                  stroke={themeTokens.background}
                  strokeWidth={1.5}
                />
                <circle
                  data-glimmer-role="datum"
                  cx={toPt[0]}
                  cy={toPt[1]}
                  r={4}
                  fill={themeTokens.palette[2] ?? "#10b981"}
                  stroke={themeTokens.background}
                  strokeWidth={1.2}
                />
              </g>
            ) : (
              <path
                key={`flow-${idx}`}
                data-glimmer-role="datum"
                d={`M${fromPt[0]},${fromPt[1]} Q${mx},${my} ${toPt[0]},${toPt[1]}`}
                fill="none"
                stroke={color}
                strokeWidth={strokeW}
                strokeOpacity={0.78}
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: `${String(r.from ?? "Origin")} → ${String(r.to ?? "Dest")}`,
                    pointerX: viewport.plotBox.x + mx,
                    pointerY: viewport.plotBox.y + my,
                    items: [
                      {
                        seriesId: valueField,
                        label: humanizeKey(valueField),
                        color,
                        value: val,
                        formattedValue: formatValue(val, "compact")
                      }
                    ]
                  })
                }
              />
            );
          })}

          {/* Spider Map spokes & spiderfied markers */}
          {isSpiderMode ? (
            <g data-glimmer-role="map-spider">
              {spiderHubSpokes.map((s, idx) => (
                <line
                  key={`hub-spoke-${idx}`}
                  data-glimmer-role="map-spoke"
                  x1={s.hub.x}
                  y1={s.hub.y}
                  x2={s.target.x}
                  y2={s.target.y}
                  stroke={themeTokens.palette[1] ?? "#f97316"}
                  strokeWidth={1.6}
                  strokeOpacity={0.72}
                />
              ))}
              {spiderfiedMarkers.map((sm) => {
                const color = themeTokens.palette[2] ?? "#10b981";
                const hubColor = themeTokens.palette[1] ?? "#f97316";
                const isHub =
                  sm.point.raw?.hub === true ||
                  sm.point.raw?.isHub === true ||
                  spiderHubSpokes.some((sp) => sp.hub.index === sm.point.index);
                return (
                  <g key={`sp-${sm.point.index}`}>
                    {sm.spiderfied ? (
                      <>
                        <line
                          data-glimmer-role="map-spoke"
                          x1={sm.anchorX}
                          y1={sm.anchorY}
                          x2={sm.x}
                          y2={sm.y}
                          stroke={hubColor}
                          strokeWidth={1.4}
                          strokeOpacity={0.75}
                        />
                        <circle
                          data-glimmer-role="map-hub"
                          cx={sm.anchorX}
                          cy={sm.anchorY}
                          r={3.5}
                          fill={hubColor}
                        />
                      </>
                    ) : null}
                    <circle
                      data-glimmer-role={isHub ? "map-hub" : "datum"}
                      cx={sm.x}
                      cy={sm.y}
                      r={isHub ? 7 : 5}
                      fill={isHub ? hubColor : color}
                      fillOpacity={0.9}
                      stroke={themeTokens.background}
                      strokeWidth={1.5}
                      onPointerMove={() =>
                        ctx.setInteraction({
                          mode: "hovering",
                          activeIndex: sm.point.index,
                          focusedSeriesIndex: 0,
                          activeXLabel: sm.point.label,
                          pointerX: viewport.plotBox.x + sm.x,
                          pointerY: viewport.plotBox.y + sm.y,
                          items: [
                            {
                              seriesId: valueField,
                              label: humanizeKey(valueField),
                              color: isHub ? hubColor : color,
                              value: sm.point.value,
                              formattedValue:
                                sm.point.value !== null
                                  ? formatValue(sm.point.value, "compact")
                                  : sm.point.label
                            }
                          ]
                        })
                      }
                    />
                  </g>
                );
              })}
            </g>
          ) : markerClusters ? (
            /* Clustered mappoint / mapbubble markers */
            <g data-glimmer-role="map-clusters">
              {markerClusters.map((c, cIdx) => {
                const color = themeTokens.palette[2] ?? "#10b981";
                if (c.count === 1) {
                  const pt = c.items[0]!;
                  const rad =
                    mode === "mapbubble" && pt.value !== null
                      ? 5 + Math.sqrt(Math.max(0, (pt.value - minVal) / valSpan)) * 18
                      : 5.5;
                  return (
                    <circle
                      key={`cl-single-${pt.index}`}
                      data-glimmer-role="datum"
                      cx={pt.x}
                      cy={pt.y}
                      r={rad}
                      fill={color}
                      fillOpacity={mode === "mapbubble" ? 0.55 : 0.9}
                      stroke={themeTokens.background}
                      strokeWidth={1.5}
                      onPointerMove={() =>
                        ctx.setInteraction({
                          mode: "hovering",
                          activeIndex: pt.index,
                          focusedSeriesIndex: 0,
                          activeXLabel: pt.label,
                          pointerX: viewport.plotBox.x + pt.x,
                          pointerY: viewport.plotBox.y + pt.y,
                          items: [
                            {
                              seriesId: valueField,
                              label: humanizeKey(valueField),
                              color,
                              value: pt.value,
                              formattedValue:
                                pt.value !== null ? formatValue(pt.value, "compact") : pt.label
                            }
                          ]
                        })
                      }
                    />
                  );
                }
                const badgeRad = Math.min(22, 10 + Math.sqrt(c.count) * 3.2);
                const clusterColor = themeTokens.palette[0] ?? "#2563eb";
                return (
                  <g
                    key={`cluster-${cIdx}`}
                    data-glimmer-role="map-cluster"
                    data-glimmer-cluster-count={c.count}
                    style={{ cursor: "pointer" }}
                    onClick={() => {
                      const nextZoom = Math.min(6, Number((zoom * 1.65).toFixed(2)));
                      const ratio = nextZoom / zoom;
                      const dx = c.x - viewport.plotBox.width / 2;
                      const dy = c.y - viewport.plotBox.height / 2;
                      setPan((p) => ({
                        x: -(dx - p.x) * ratio,
                        y: -(dy - p.y) * ratio
                      }));
                      setZoom(nextZoom);
                    }}
                    onPointerMove={() =>
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: cIdx,
                        focusedSeriesIndex: 0,
                        activeXLabel: `Cluster (${c.count} markers)`,
                        pointerX: viewport.plotBox.x + c.x,
                        pointerY: viewport.plotBox.y + c.y,
                        items: [
                          {
                            seriesId: valueField,
                            label: `Total ${humanizeKey(valueField)}`,
                            color: clusterColor,
                            value: c.totalValue,
                            formattedValue: formatValue(c.totalValue, "compact")
                          }
                        ]
                      })
                    }
                  >
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={badgeRad + 4}
                      fill={clusterColor}
                      fillOpacity={0.22}
                    />
                    <circle
                      cx={c.x}
                      cy={c.y}
                      r={badgeRad}
                      fill={clusterColor}
                      fillOpacity={0.92}
                      stroke={themeTokens.background}
                      strokeWidth={1.5}
                    />
                    <text
                      x={c.x}
                      y={c.y + 3.5}
                      textAnchor="middle"
                      fontSize={10}
                      fontWeight={700}
                      fill="#ffffff"
                    >
                      {c.count}
                    </text>
                  </g>
                );
              })}
            </g>
          ) : (
            /* Unclustered Mappoint / Mapbubble markers */
            projectedPoints.map((pt) => {
              const r = pt.raw!;
              const lon = Number(r.lon ?? r.lng);
              const lat = Number(r.lat);
              const val = pt.value;
              const rad =
                mode === "mapbubble" && val !== null
                  ? 5 + Math.sqrt(Math.max(0, (val - minVal) / valSpan)) * 18
                  : 5.5;
              const color = themeTokens.palette[2] ?? "#10b981";
              return (
                <g key={`mpt-${pt.index}`}>
                  <circle
                    data-glimmer-role="datum"
                    cx={pt.x}
                    cy={pt.y}
                    r={rad}
                    fill={color}
                    fillOpacity={mode === "mapbubble" ? 0.55 : 0.9}
                    stroke={themeTokens.background}
                    strokeWidth={1.5}
                    onPointerMove={() =>
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: pt.index,
                        focusedSeriesIndex: 0,
                        activeXLabel: pt.label,
                        pointerX: viewport.plotBox.x + pt.x,
                        pointerY: viewport.plotBox.y + pt.y,
                        items: [
                          {
                            seriesId: valueField,
                            label: humanizeKey(valueField),
                            color,
                            value: val,
                            formattedValue:
                              val !== null
                                ? formatValue(val, "compact")
                                : `${lat.toFixed(1)}, ${lon.toFixed(1)}`
                          }
                        ]
                      })
                    }
                  />
                </g>
              );
            })
          )}

          {/* Mapbubble fallback on region centroids when mode === "mapbubble" without lat/lon */}
          {mode === "mapbubble" && pointRows.length === 0
            ? features.map((f, fIdx) => {
                const fProps = f.properties as Record<string, unknown> | undefined;
                const keys = [fProps?.[joinBy], fProps?.code, f.id, fProps?.name];
                let matched: Record<string, unknown> | undefined;
                for (const k of keys) {
                  if (k !== undefined && k !== null) {
                    matched = dataByRegion.get(String(k).toLowerCase());
                    if (matched) break;
                  }
                }
                const val = getNum(matched, valueField);
                if (val === null) return null;
                const c = geoCentroid(f.geometry);
                const pt = projection.project(c[0], c[1]);
                if (!pt) return null;
                const rad = 6 + Math.sqrt(Math.max(0, (val - minVal) / valSpan)) * 18;
                const color = themeTokens.palette[1] ?? "#f97316";
                return (
                  <circle
                    key={`mb-${f.id ?? fIdx}`}
                    data-glimmer-role="datum"
                    cx={pt[0]}
                    cy={pt[1]}
                    r={rad}
                    fill={color}
                    fillOpacity={0.62}
                    stroke={themeTokens.background}
                    strokeWidth={1.5}
                  />
                );
              })
            : null}

          {/* Color scale legend bar (linear, log, or stepped) */}
          {numericValues.length > 0 ? (
            <g
              data-glimmer-role="map-legend"
              data-glimmer-legend-scale={colorAxisScale}
              transform={`translate(8,${viewport.plotBox.height + 10})`}
            >
              {colorAxisScale === "stepped" ? (
                <>
                  {Array.from({ length: colorAxisSteps }, (_, sIdx) => {
                    const sw = 120 / colorAxisSteps;
                    const stepColor = colorInterpolator(sIdx / Math.max(1, colorAxisSteps - 1));
                    return (
                      <rect
                        key={`step-${sIdx}`}
                        data-glimmer-role="map-legend-step"
                        x={sIdx * sw}
                        y={0}
                        width={sw}
                        height={8}
                        fill={stepColor}
                        stroke={themeTokens.background}
                        strokeWidth={0.5}
                      />
                    );
                  })}
                  <text x={0} y={20} fontSize={10} fill={themeTokens.mutedForeground}>
                    {formatValue(minVal, "compact")}
                  </text>
                  <text x={60} y={20} textAnchor="middle" fontSize={9} fill={themeTokens.mutedForeground}>
                    {colorAxisSteps} steps
                  </text>
                  <text x={120} y={20} textAnchor="end" fontSize={10} fill={themeTokens.mutedForeground}>
                    {formatValue(maxVal, "compact")}
                  </text>
                </>
              ) : (
                <>
                  <defs>
                    <linearGradient id={`glimmer-map-grad-${props.id ?? "default"}`} x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor={lowColor} />
                      {colorAxisScale === "log" ? (
                        <stop offset="50%" stopColor={colorInterpolator(0.5)} />
                      ) : null}
                      <stop offset="100%" stopColor={highColor} />
                    </linearGradient>
                  </defs>
                  <rect
                    x={0}
                    y={0}
                    width={120}
                    height={8}
                    rx={4}
                    fill={`url(#glimmer-map-grad-${props.id ?? "default"})`}
                  />
                  <text x={0} y={20} fontSize={10} fill={themeTokens.mutedForeground}>
                    {formatValue(minVal, "compact")}
                  </text>
                  {colorAxisScale === "log" && minVal > 0 && maxVal > minVal ? (
                    <text x={60} y={20} textAnchor="middle" fontSize={9} fill={themeTokens.mutedForeground}>
                      {formatValue(Math.sqrt(minVal * maxVal), "compact")} (log)
                    </text>
                  ) : null}
                  <text x={120} y={20} textAnchor="end" fontSize={10} fill={themeTokens.mutedForeground}>
                    {formatValue(maxVal, "compact")}
                  </text>
                </>
              )}
            </g>
          ) : null}
        </g>
      )}
    </ChartRoot>
  );
}

export const GeoChart = MapChart;

export function MapShapeChart<TDatum = Record<string, unknown>>(
  props: MapChartProps<TDatum>
): React.ReactElement {
  return <MapChart {...props} mode={props.mode ?? "choropleth"} />;
}

export function MapLineChart<TDatum = Record<string, unknown>>(
  props: MapChartProps<TDatum>
): React.ReactElement {
  return <MapChart {...props} mode={props.mode ?? "mapline"} />;
}

export function MapMarkerChart<TDatum = Record<string, unknown>>(
  props: MapChartProps<TDatum>
): React.ReactElement {
  return <MapChart {...props} mode={props.mode ?? "mappoint"} />;
}

export function ChoroplethMap<TDatum = Record<string, unknown>>(
  props: MapChartProps<TDatum>
): React.ReactElement {
  return <MapChart {...props} mode={props.mode ?? "choropleth"} />;
}

export function BubbleMap<TDatum = Record<string, unknown>>(
  props: MapChartProps<TDatum>
): React.ReactElement {
  return <MapChart {...props} mode={props.mode ?? "mapbubble"} />;
}
