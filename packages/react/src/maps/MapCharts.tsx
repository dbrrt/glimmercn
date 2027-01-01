import React, { useMemo, useState } from "react";
import {
  WORLD_REGIONS_GEOJSON,
  createGeoProjection,
  formatValue,
  geoCentroid,
  geoPath,
  interpolateOklch,
  isFiniteNumber,
  type GeoFeature,
  type GeoProjectionType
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

export type MapSeriesMode =
  | "choropleth"
  | "mappoint"
  | "mapbubble"
  | "flowmap"
  | "mapline"
  | "geoheatmap";

export interface MapChartProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly data: readonly TDatum[];
  readonly features?: readonly GeoFeature[];
  readonly projection?: GeoProjectionType;
  readonly joinBy?: string;
  readonly valueField?: string;
  readonly mode?: MapSeriesMode;
  readonly showControls?: boolean;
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
    m === "geoheatmap"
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

  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const features =
    props.features ?? props._specOverride?.geoFeatures ?? WORLD_REGIONS_GEOJSON.features;
  const projectionType: GeoProjectionType =
    props.projection ?? props._specOverride?.projection ?? "naturalEarth";
  const joinBy = props.joinBy ?? props._specOverride?.x?.field ?? "code";
  const series0 = props._specOverride?.series[0];
  const valueField =
    props.valueField ?? (typeof series0?.key === "string" ? series0.key : "value");
  const mode = inferMapMode(props._specOverride, props.mode);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "map",
        ...(props.title ? { title: props.title } : {}),
        data: rows,
        geoFeatures: features,
        projection: projectionType,
        x: { field: joinBy },
        series: [{ id: valueField, mark: mode, key: valueField }]
      },
    [props._specOverride, props.id, props.title, rows, features, projectionType, joinBy, valueField, mode]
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
            const t = val !== null ? Math.max(0, Math.min(1, (val - minVal) / valSpan)) : 0;
            const fill =
              mode === "choropleth" || mode === "geoheatmap"
                ? val !== null
                  ? colorInterpolator(t)
                  : themeTokens.gridColor
                : themeTokens.gridColor;

            const regionName = String(
              f.properties?.name ?? f.properties?.code ?? f.id ?? `Region ${fIdx + 1}`
            );
            const centroid = geoCentroid(f.geometry);
            const projCentroid = projection.project(centroid[0], centroid[1]);

            return (
              <path
                key={`geo-${f.id ?? fIdx}`}
                data-glimmer-role="datum"
                data-glimmer-region={String(f.properties?.code ?? f.id ?? regionName)}
                d={d}
                fill={fill}
                fillOpacity={mode === "choropleth" || mode === "geoheatmap" ? 0.88 : 0.4}
                stroke={themeTokens.background}
                strokeWidth={1}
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

          {/* Flowmap / Mapline curved arcs */}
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
            const my = (fromPt[1] + toPt[1]) / 2 - Math.hypot(toPt[0] - fromPt[0], toPt[1] - fromPt[1]) * 0.22;
            const val = getNum(r, valueField) ?? 1;
            const strokeW = mode === "flowmap" ? 1.5 + ((val - minVal) / valSpan) * 4.5 : 1.8;
            const color = themeTokens.palette[1] ?? "#f97316";
            return (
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

          {/* Mappoint / Mapbubble markers */}
          {pointRows.map((r, idx) => {
            const lon = Number(r.lon ?? r.lng);
            const lat = Number(r.lat);
            const pt = projection.project(lon, lat);
            if (!pt) return null;
            const val = getNum(r, valueField);
            const rad =
              mode === "mapbubble" && val !== null
                ? 5 + Math.sqrt(Math.max(0, (val - minVal) / valSpan)) * 18
                : 5.5;
            const color = themeTokens.palette[2] ?? "#10b981";
            const label = String(r.name ?? r.label ?? r[joinBy] ?? `Point ${idx + 1}`);
            return (
              <g key={`mpt-${idx}`}>
                <circle
                  data-glimmer-role="datum"
                  cx={pt[0]}
                  cy={pt[1]}
                  r={rad}
                  fill={color}
                  fillOpacity={mode === "mapbubble" ? 0.55 : 0.9}
                  stroke={themeTokens.background}
                  strokeWidth={1.5}
                  onPointerMove={() =>
                    ctx.setInteraction({
                      mode: "hovering",
                      activeIndex: idx,
                      focusedSeriesIndex: 0,
                      activeXLabel: label,
                      pointerX: viewport.plotBox.x + pt[0],
                      pointerY: viewport.plotBox.y + pt[1],
                      items: [
                        {
                          seriesId: valueField,
                          label: humanizeKey(valueField),
                          color,
                          value: val,
                          formattedValue: val !== null ? formatValue(val, "compact") : `${lat.toFixed(1)}, ${lon.toFixed(1)}`
                        }
                      ]
                    })
                  }
                />
              </g>
            );
          })}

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

          {/* Color scale legend bar */}
          {numericValues.length > 0 ? (
            <g
              data-glimmer-role="map-legend"
              transform={`translate(8,${viewport.plotBox.height + 10})`}
            >
              <defs>
                <linearGradient id={`glimmer-map-grad-${props.id ?? "default"}`} x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor={lowColor} />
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
              <text x={120} y={20} textAnchor="end" fontSize={10} fill={themeTokens.mutedForeground}>
                {formatValue(maxVal, "compact")}
              </text>
            </g>
          ) : null}
        </g>
      )}
    </ChartRoot>
  );
}

export const GeoChart = MapChart;
