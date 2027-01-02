export type GeoProjectionType =
  | "equirectangular"
  | "mercator"
  | "naturalEarth"
  | "naturalEarth1"
  | "equalEarth"
  | "albersUsa"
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
  if (type === "naturalEarth" || type === "naturalEarth1") {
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
  if (type === "equalEarth") {
    // Savric, Patterson, Jenny (2018) Equal Earth polynomial projection
    const A1 = 1.340264;
    const A2 = -0.081106;
    const A3 = 0.000893;
    const A4 = 0.003796;
    const M = Math.sqrt(3) / 2;
    const sinTheta = Math.max(-1, Math.min(1, M * Math.sin(phi)));
    const theta = Math.asin(sinTheta);
    const t2 = theta * theta;
    const t6 = t2 * t2 * t2;
    const denom = 3 * (A1 + 3 * A2 * t2 + t6 * (7 * A3 + 9 * A4 * t2));
    const x = (2 * Math.sqrt(3) * lambda * Math.cos(theta)) / denom;
    const y = theta * (A1 + A2 * t2 + t6 * (A3 + A4 * t2));
    return [x, -y];
  }
  if (type === "albersUsa") {
    // Albers conic equal-area centered on CONUS (29.5N, 45.5N, lon0 = -96W)
    const lon0 = (centerLon !== 0 ? centerLon : -96) * DEG2RAD;
    const phi1 = 29.5 * DEG2RAD;
    const phi2 = 45.5 * DEG2RAD;
    const phiRef = (centerLat !== 0 ? centerLat : 37.5) * DEG2RAD;
    const n = 0.5 * (Math.sin(phi1) + Math.sin(phi2));
    const c = Math.cos(phi1) * Math.cos(phi1) + 2 * n * Math.sin(phi1);
    const rho0 = Math.sqrt(Math.max(0, c - 2 * n * Math.sin(phiRef))) / n;
    const rho = Math.sqrt(Math.max(0, c - 2 * n * Math.sin(phi))) / n;
    const theta = n * (lonDeg * DEG2RAD - lon0);
    const x = rho * Math.sin(theta);
    const y = rho0 - rho * Math.cos(theta);
    return [x, -y];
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

export type GeoColorAxisScale = "linear" | "log" | "stepped";

export function normalizeColorAxisValue(
  value: number,
  minVal: number,
  maxVal: number,
  options?: {
    readonly scale?: GeoColorAxisScale;
    readonly steps?: number;
  }
): number {
  if (!Number.isFinite(value) || !Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    return 0;
  }
  if (maxVal <= minVal) return 0.5;
  const clamped = Math.max(minVal, Math.min(maxVal, value));
  const scale = options?.scale ?? "linear";

  let t = 0;
  if (scale === "log") {
    if (minVal > 0) {
      t = Math.log(clamped / minVal) / Math.log(maxVal / minVal);
    } else {
      const shift = 1 - minVal;
      t = Math.log(clamped + shift) / Math.log(maxVal + shift);
    }
  } else {
    t = (clamped - minVal) / (maxVal - minVal);
  }
  t = Math.max(0, Math.min(1, t));

  if (scale === "stepped") {
    const steps = Math.max(2, Math.min(12, Math.round(options?.steps ?? 5)));
    const bucket = Math.min(steps - 1, Math.floor(t * steps));
    return bucket / (steps - 1);
  }

  return t;
}

export interface GeoMarkerPoint<T = Record<string, unknown>> {
  readonly x: number;
  readonly y: number;
  readonly value: number | null;
  readonly label: string;
  readonly index: number;
  readonly raw?: T;
}

export interface GeoMarkerCluster<T = Record<string, unknown>> {
  readonly x: number;
  readonly y: number;
  readonly count: number;
  readonly totalValue: number;
  readonly items: readonly GeoMarkerPoint<T>[];
}

export function clusterGeoMarkers<T = Record<string, unknown>>(
  points: readonly GeoMarkerPoint<T>[],
  radiusPx = 28
): GeoMarkerCluster<T>[] {
  const r = Math.max(4, radiusPx);
  const clusters: {
    x: number;
    y: number;
    totalValue: number;
    items: GeoMarkerPoint<T>[];
  }[] = [];

  for (const pt of points) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < clusters.length; i++) {
      const c = clusters[i]!;
      const d = Math.hypot(pt.x - c.x, pt.y - c.y);
      if (d <= r && d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx >= 0) {
      const c = clusters[bestIdx]!;
      const nextCount = c.items.length + 1;
      c.x = (c.x * c.items.length + pt.x) / nextCount;
      c.y = (c.y * c.items.length + pt.y) / nextCount;
      c.totalValue += pt.value ?? 0;
      c.items.push(pt);
    } else {
      clusters.push({
        x: pt.x,
        y: pt.y,
        totalValue: pt.value ?? 0,
        items: [pt]
      });
    }
  }

  return clusters.map((c) => ({
    x: c.x,
    y: c.y,
    count: c.items.length,
    totalValue: c.totalValue,
    items: c.items
  }));
}

export interface IdwSamplePoint {
  readonly x: number;
  readonly y: number;
  readonly value: number;
}

export interface IdwGridCell {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly value: number;
  readonly t: number;
}

export function computeIdwGrid(
  samples: readonly IdwSamplePoint[],
  width: number,
  height: number,
  options?: {
    readonly cols?: number;
    readonly rows?: number;
    readonly power?: number;
    readonly minVal?: number;
    readonly maxVal?: number;
    readonly scale?: GeoColorAxisScale;
    readonly steps?: number;
  }
): IdwGridCell[] {
  if (samples.length === 0 || width <= 0 || height <= 0) return [];
  const cols = Math.max(4, Math.min(60, Math.round(options?.cols ?? 24)));
  const rows = Math.max(4, Math.min(40, Math.round(options?.rows ?? 14)));
  const power = options?.power ?? 2;
  const cellW = width / cols;
  const cellH = height / rows;

  let minVal = options?.minVal ?? Infinity;
  let maxVal = options?.maxVal ?? -Infinity;
  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal)) {
    for (const s of samples) {
      if (s.value < minVal) minVal = s.value;
      if (s.value > maxVal) maxVal = s.value;
    }
  }

  const cells: IdwGridCell[] = [];
  for (let row = 0; row < rows; row++) {
    const cy = (row + 0.5) * cellH;
    for (let col = 0; col < cols; col++) {
      const cx = (col + 0.5) * cellW;
      let weightSum = 0;
      let valSum = 0;
      let exact: number | null = null;
      for (const s of samples) {
        const dist = Math.hypot(cx - s.x, cy - s.y);
        if (dist < 1e-3) {
          exact = s.value;
          break;
        }
        const w = 1 / Math.pow(dist, power);
        weightSum += w;
        valSum += w * s.value;
      }
      const value = exact !== null ? exact : weightSum > 0 ? valSum / weightSum : minVal;
      const t = normalizeColorAxisValue(value, minVal, maxVal, {
        ...(options?.scale ? { scale: options.scale } : {}),
        ...(options?.steps !== undefined ? { steps: options.steps } : {})
      });
      cells.push({
        x: col * cellW,
        y: row * cellH,
        width: cellW,
        height: cellH,
        value,
        t
      });
    }
  }
  return cells;
}

export interface SpiderfiedMarker<T = Record<string, unknown>> {
  readonly anchorX: number;
  readonly anchorY: number;
  readonly x: number;
  readonly y: number;
  readonly spiderfied: boolean;
  readonly point: GeoMarkerPoint<T>;
}

export function spiderfyGeoMarkers<T = Record<string, unknown>>(
  points: readonly GeoMarkerPoint<T>[],
  options?: {
    readonly clusterRadius?: number;
    readonly spiderRadius?: number;
  }
): SpiderfiedMarker<T>[] {
  const clusterRadius = Math.max(2, options?.clusterRadius ?? 12);
  const baseRadius = Math.max(10, options?.spiderRadius ?? 22);
  const groups = clusterGeoMarkers(points, clusterRadius);
  const out: SpiderfiedMarker<T>[] = [];

  for (const grp of groups) {
    if (grp.items.length <= 1) {
      const p = grp.items[0];
      if (p) {
        out.push({
          anchorX: p.x,
          anchorY: p.y,
          x: p.x,
          y: p.y,
          spiderfied: false,
          point: p
        });
      }
      continue;
    }
    const n = grp.items.length;
    const radius = baseRadius + Math.max(0, n - 4) * 2.5;
    for (let i = 0; i < n; i++) {
      const p = grp.items[i]!;
      const angle = (2 * Math.PI * i) / n - Math.PI / 2;
      out.push({
        anchorX: grp.x,
        anchorY: grp.y,
        x: grp.x + Math.cos(angle) * radius,
        y: grp.y + Math.sin(angle) * radius,
        spiderfied: true,
        point: p
      });
    }
  }

  return out;
}

/* ============================================================================
 * Wave 52: Zero-DOM TopoJSON Quantized Arc Decoder & Mesh Stitcher
 * ========================================================================== */
export interface TopoJsonTransform {
  readonly scale: readonly [number, number];
  readonly translate: readonly [number, number];
}

export type TopoJsonGeometryObject<TProps = Record<string, unknown>> =
  | {
      readonly type: "Point";
      readonly id?: string | number;
      readonly properties?: TProps;
      readonly coordinates: readonly [number, number];
    }
  | {
      readonly type: "LineString";
      readonly id?: string | number;
      readonly properties?: TProps;
      readonly arcs: readonly number[];
    }
  | {
      readonly type: "MultiLineString";
      readonly id?: string | number;
      readonly properties?: TProps;
      readonly arcs: readonly (readonly number[])[];
    }
  | {
      readonly type: "Polygon";
      readonly id?: string | number;
      readonly properties?: TProps;
      readonly arcs: readonly (readonly number[])[];
    }
  | {
      readonly type: "MultiPolygon";
      readonly id?: string | number;
      readonly properties?: TProps;
      readonly arcs: readonly (readonly (readonly number[])[])[];
    }
  | {
      readonly type: "GeometryCollection";
      readonly geometries: readonly TopoJsonGeometryObject<TProps>[];
    };

export interface TopoJsonTopology<TProps = Record<string, unknown>> {
  readonly type: "Topology";
  readonly transform?: TopoJsonTransform;
  readonly arcs: readonly (readonly (readonly [number, number])[])[];
  readonly objects: Readonly<Record<string, TopoJsonGeometryObject<TProps>>>;
}

export function decodeTopoJson<TProps = Record<string, unknown>>(
  topology: TopoJsonTopology<TProps>,
  objectName?: string
): GeoFeatureCollection<TProps> {
  const objectKeys = Object.keys(topology.objects ?? {});
  const key = objectName ?? objectKeys[0];
  if (!key || !topology.objects[key]) {
    return { type: "FeatureCollection", features: [] };
  }

  const tf = topology.transform;
  const decodedArcs: GeoPosition[][] = (topology.arcs ?? []).map((arc) => {
    let x = 0;
    let y = 0;
    const out: GeoPosition[] = [];
    for (let i = 0; i < arc.length; i++) {
      const pt = arc[i]!;
      if (tf) {
        x += pt[0];
        y += pt[1];
        out.push([x * tf.scale[0] + tf.translate[0], y * tf.scale[1] + tf.translate[1]]);
      } else {
        out.push([pt[0], pt[1]]);
      }
    }
    return out;
  });

  const stitchArcs = (arcIndices: readonly number[]): GeoPosition[] => {
    const coords: GeoPosition[] = [];
    for (const idx of arcIndices) {
      const reversed = idx < 0;
      const realIdx = reversed ? ~idx : idx;
      const raw = decodedArcs[realIdx];
      if (!raw || raw.length === 0) continue;
      const pts = reversed ? [...raw].reverse() : raw;
      for (let i = 0; i < pts.length; i++) {
        if (i === 0 && coords.length > 0) {
          const prev = coords[coords.length - 1]!;
          const cur = pts[0]!;
          if (Math.abs(prev[0] - cur[0]) < 1e-9 && Math.abs(prev[1] - cur[1]) < 1e-9) {
            continue;
          }
        }
        coords.push(pts[i]!);
      }
    }
    return coords;
  };

  const features: GeoFeature<TProps>[] = [];

  const convertGeom = (obj: TopoJsonGeometryObject<TProps>): void => {
    if (obj.type === "GeometryCollection") {
      for (const child of obj.geometries) convertGeom(child);
      return;
    }

    let geometry: GeoGeometry | null = null;
    if (obj.type === "Point") {
      const [rx, ry] = obj.coordinates;
      const coords: GeoPosition = tf
        ? [rx * tf.scale[0] + tf.translate[0], ry * tf.scale[1] + tf.translate[1]]
        : [rx, ry];
      geometry = { type: "Point", coordinates: coords };
    } else if (obj.type === "LineString") {
      geometry = { type: "LineString", coordinates: stitchArcs(obj.arcs) };
    } else if (obj.type === "MultiLineString") {
      geometry = {
        type: "MultiLineString",
        coordinates: obj.arcs.map((ring) => stitchArcs(ring))
      };
    } else if (obj.type === "Polygon") {
      geometry = {
        type: "Polygon",
        coordinates: obj.arcs.map((ring) => stitchArcs(ring))
      };
    } else if (obj.type === "MultiPolygon") {
      geometry = {
        type: "MultiPolygon",
        coordinates: obj.arcs.map((poly) => poly.map((ring) => stitchArcs(ring)))
      };
    }

    if (geometry) {
      features.push({
        type: "Feature",
        ...(obj.id !== undefined ? { id: obj.id } : {}),
        ...(obj.properties !== undefined ? { properties: obj.properties } : {}),
        geometry
      });
    }
  };

  convertGeom(topology.objects[key]!);
  return { type: "FeatureCollection", features };
}
