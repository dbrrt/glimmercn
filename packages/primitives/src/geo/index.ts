export type GeoProjectionType =
  | "equirectangular"
  | "mercator"
  | "naturalEarth"
  | "orthographic";

export type GeoPosition = readonly [number, number]; // [longitude, latitude]

export interface GeoPolygonGeometry {
  readonly type: "Polygon";
  readonly coordinates: readonly (readonly GeoPosition[])[];
}

export interface GeoMultiPolygonGeometry {
  readonly type: "MultiPolygon";
  readonly coordinates: readonly (readonly (readonly GeoPosition[])[])[];
}

export interface GeoLineStringGeometry {
  readonly type: "LineString";
  readonly coordinates: readonly GeoPosition[];
}

export interface GeoMultiLineStringGeometry {
  readonly type: "MultiLineString";
  readonly coordinates: readonly (readonly GeoPosition[])[];
}

export interface GeoPointGeometry {
  readonly type: "Point";
  readonly coordinates: GeoPosition;
}

export type GeoGeometry =
  | GeoPolygonGeometry
  | GeoMultiPolygonGeometry
  | GeoLineStringGeometry
  | GeoMultiLineStringGeometry
  | GeoPointGeometry;

export interface GeoFeature<TProps = Record<string, unknown>> {
  readonly type: "Feature";
  readonly id?: string | number;
  readonly properties?: TProps;
  readonly geometry: GeoGeometry;
}

export interface GeoFeatureCollection<TProps = Record<string, unknown>> {
  readonly type: "FeatureCollection";
  readonly features: readonly GeoFeature<TProps>[];
}

export interface GeoProjection {
  readonly type: GeoProjectionType;
  project(lon: number, lat: number): readonly [number, number] | null;
  readonly centerLon: number;
  readonly centerLat: number;
  readonly scale: number;
  readonly translateX: number;
  readonly translateY: number;
}

const DEG2RAD = Math.PI / 180;

function rawProject(
  type: GeoProjectionType,
  lonDeg: number,
  latDeg: number,
  centerLon = 0,
  centerLat = 0
): readonly [number, number] | null {
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, latDeg));
  const lambda = (lonDeg - centerLon) * DEG2RAD;
  const phi = clampedLat * DEG2RAD;
  const phi0 = centerLat * DEG2RAD;

  if (type === "equirectangular") {
    return [lambda * Math.cos(phi0), -phi];
  }
  if (type === "mercator") {
    const y = Math.log(Math.tan(Math.PI / 4 + phi / 2));
    return [lambda, -y];
  }
  if (type === "naturalEarth") {
    const phi2 = phi * phi;
    const phi4 = phi2 * phi2;
    const l =
      0.8707 -
      0.131979 * phi2 -
      0.013791 * phi4 +
      phi4 * phi2 * (0.003971 - 0.001529 * phi2);
    const d =
      phi *
      (1.007226 +
        phi2 * (0.015085 + phi4 * (-0.044475 + 0.028874 * phi2 - 0.005916 * phi4)));
    return [lambda * l, -d];
  }
  // orthographic
  const cosC =
    Math.sin(phi0) * Math.sin(phi) +
    Math.cos(phi0) * Math.cos(phi) * Math.cos(lambda);
  if (cosC < 0) return null;
  const x = Math.cos(phi) * Math.sin(lambda);
  const y =
    Math.cos(phi0) * Math.sin(phi) -
    Math.sin(phi0) * Math.cos(phi) * Math.cos(lambda);
  return [x, -y];
}

function collectPositions(geom: GeoGeometry, out: GeoPosition[]): void {
  if (geom.type === "Point") {
    out.push(geom.coordinates);
  } else if (geom.type === "LineString") {
    for (const p of geom.coordinates) out.push(p);
  } else if (geom.type === "MultiLineString" || geom.type === "Polygon") {
    for (const ring of geom.coordinates) {
      for (const p of ring) out.push(p);
    }
  } else if (geom.type === "MultiPolygon") {
    for (const poly of geom.coordinates) {
      for (const ring of poly) {
        for (const p of ring) out.push(p);
      }
    }
  }
}

export function createGeoProjection(
  features: readonly GeoFeature[],
  width: number,
  height: number,
  options?: {
    readonly type?: GeoProjectionType;
    readonly padding?: number;
    readonly center?: readonly [number, number];
    readonly zoom?: number;
    readonly panX?: number;
    readonly panY?: number;
  }
): GeoProjection {
  const type = options?.type ?? "naturalEarth";
  const padding = options?.padding ?? 16;
  const zoom = Math.max(0.25, options?.zoom ?? 1);
  const panX = options?.panX ?? 0;
  const panY = options?.panY ?? 0;

  const points: GeoPosition[] = [];
  for (const f of features) {
    collectPositions(f.geometry, points);
  }

  let centerLon = options?.center?.[0] ?? 0;
  let centerLat = options?.center?.[1] ?? 0;

  if (!options?.center && points.length > 0 && type === "orthographic") {
    let sumLon = 0;
    let sumLat = 0;
    for (const pt of points) {
      sumLon += pt[0];
      sumLat += pt[1];
    }
    centerLon = sumLon / points.length;
    centerLat = sumLat / points.length;
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const pt of points) {
    const projected = rawProject(type, pt[0], pt[1], centerLon, centerLat);
    if (!projected) continue;
    const [px, py] = projected;
    if (px < minX) minX = px;
    if (px > maxX) maxX = px;
    if (py < minY) minY = py;
    if (py > maxY) maxY = py;
  }

  if (!Number.isFinite(minX) || maxX <= minX || maxY <= minY) {
    minX = -Math.PI;
    maxX = Math.PI;
    minY = -Math.PI / 2;
    maxY = Math.PI / 2;
  }

  const availW = Math.max(16, width - padding * 2);
  const availH = Math.max(16, height - padding * 2);
  const baseScale = Math.min(availW / (maxX - minX), availH / (maxY - minY));
  const scale = baseScale * zoom;

  const midRawX = (minX + maxX) / 2;
  const midRawY = (minY + maxY) / 2;
  const translateX = width / 2 - midRawX * scale + panX;
  const translateY = height / 2 - midRawY * scale + panY;

  return {
    type,
    centerLon,
    centerLat,
    scale,
    translateX,
    translateY,
    project(lon: number, lat: number) {
      const raw = rawProject(type, lon, lat, centerLon, centerLat);
      if (!raw) return null;
      return [raw[0] * scale + translateX, raw[1] * scale + translateY];
    }
  };
}

function fmtCoord(n: number): string {
  return Number(n.toFixed(2)).toString();
}

function ringToPath(ring: readonly GeoPosition[], projection: GeoProjection, close: boolean): string {
  const parts: string[] = [];
  let started = false;
  for (let i = 0; i < ring.length; i++) {
    const pos = ring[i]!;
    const pt = projection.project(pos[0], pos[1]);
    if (!pt) {
      started = false;
      continue;
    }
    parts.push(`${started ? "L" : "M"}${fmtCoord(pt[0])},${fmtCoord(pt[1])}`);
    started = true;
  }
  if (close && started) parts.push("Z");
  return parts.join("");
}

export function geoPath(geometry: GeoGeometry, projection: GeoProjection): string {
  if (geometry.type === "Polygon") {
    return geometry.coordinates.map((ring) => ringToPath(ring, projection, true)).join("");
  }
  if (geometry.type === "MultiPolygon") {
    return geometry.coordinates
      .flatMap((poly) => poly.map((ring) => ringToPath(ring, projection, true)))
      .join("");
  }
  if (geometry.type === "LineString") {
    return ringToPath(geometry.coordinates, projection, false);
  }
  if (geometry.type === "MultiLineString") {
    return geometry.coordinates.map((line) => ringToPath(line, projection, false)).join("");
  }
  return "";
}

export function geoCentroid(geometry: GeoGeometry): GeoPosition {
  const pts: GeoPosition[] = [];
  collectPositions(geometry, pts);
  if (pts.length === 0) return [0, 0];
  let sumLon = 0;
  let sumLat = 0;
  for (const p of pts) {
    sumLon += p[0];
    sumLat += p[1];
  }
  return [sumLon / pts.length, sumLat / pts.length];
}

/**
 * Lightweight built-in world macro-regions GeoJSON (zero external network fetches).
 */
export const WORLD_REGIONS_GEOJSON: GeoFeatureCollection<{
  readonly code: string;
  readonly name: string;
}> = {
  type: "FeatureCollection",
  features: [
    {
      type: "Feature",
      id: "NA",
      properties: { code: "NA", name: "North America" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-168, 65],
            [-140, 70],
            [-95, 72],
            [-62, 62],
            [-53, 47],
            [-75, 35],
            [-82, 25],
            [-97, 26],
            [-105, 19],
            [-90, 14],
            [-83, 9],
            [-92, 15],
            [-112, 24],
            [-124, 42],
            [-130, 54],
            [-152, 60],
            [-168, 65]
          ]
        ]
      }
    },
    {
      type: "Feature",
      id: "SA",
      properties: { code: "SA", name: "South America" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-78, 10],
            [-62, 11],
            [-50, 2],
            [-35, -6],
            [-39, -18],
            [-48, -28],
            [-58, -38],
            [-67, -54],
            [-74, -52],
            [-73, -38],
            [-71, -18],
            [-81, -5],
            [-78, 10]
          ]
        ]
      }
    },
    {
      type: "Feature",
      id: "EU",
      properties: { code: "EU", name: "Europe" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-10, 36],
            [-9, 43],
            [-2, 49],
            [4, 52],
            [8, 57],
            [5, 61],
            [18, 70],
            [32, 69],
            [42, 66],
            [48, 52],
            [40, 44],
            [29, 41],
            [22, 37],
            [14, 38],
            [5, 43],
            [-5, 36],
            [-10, 36]
          ]
        ]
      }
    },
    {
      type: "Feature",
      id: "AF",
      properties: { code: "AF", name: "Africa" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [-17, 15],
            [-6, 35],
            [10, 37],
            [32, 31],
            [43, 12],
            [51, 12],
            [41, -2],
            [40, -15],
            [33, -26],
            [20, -35],
            [15, -24],
            [12, -6],
            [8, 4],
            [-8, 5],
            [-17, 15]
          ]
        ]
      }
    },
    {
      type: "Feature",
      id: "AS",
      properties: { code: "AS", name: "Asia" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [36, 36],
            [48, 52],
            [62, 68],
            [105, 74],
            [142, 70],
            [170, 66],
            [162, 54],
            [142, 45],
            [130, 35],
            [122, 30],
            [114, 22],
            [104, 10],
            [98, 16],
            [88, 22],
            [78, 8],
            [68, 24],
            [56, 26],
            [48, 30],
            [36, 36]
          ]
        ]
      }
    },
    {
      type: "Feature",
      id: "OC",
      properties: { code: "OC", name: "Oceania" },
      geometry: {
        type: "Polygon",
        coordinates: [
          [
            [114, -22],
            [128, -14],
            [142, -11],
            [153, -26],
            [148, -38],
            [136, -35],
            [122, -34],
            [114, -22]
          ]
        ]
      }
    }
  ]
};
