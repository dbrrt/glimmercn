import { isFiniteNumber } from "../array/index.js";

export interface SpatialHit<T> {
  readonly datum: T;
  readonly index: number;
  readonly x: number;
  readonly y: number;
  readonly distance: number;
}

export interface SpatialIndex<T> {
  readonly size: number;
  nearest(px: number, py: number, maxRadius?: number): SpatialHit<T> | null;
  withinRadius(px: number, py: number, radius: number): readonly SpatialHit<T>[];
  withinBox(x0: number, y0: number, x1: number, y1: number): readonly SpatialHit<T>[];
}

interface StoredPoint<T> {
  readonly datum: T;
  readonly index: number;
  readonly x: number;
  readonly y: number;
}

/**
 * High-speed 2D uniform grid spatial index for sub-millisecond pointer hit-testing
 * and brush range queries across 10k+ scatter/series points.
 */
export function createSpatialIndex<T>(
  points: readonly T[],
  xAccessor: (datum: T, index: number) => number,
  yAccessor: (datum: T, index: number) => number
): SpatialIndex<T> {
  const valid: StoredPoint<T>[] = [];
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (let i = 0; i < points.length; i++) {
    const datum = points[i];
    if (datum === undefined) continue;
    const x = xAccessor(datum, i);
    const y = yAccessor(datum, i);
    if (!isFiniteNumber(x) || !isFiniteNumber(y)) continue;
    valid.push({ datum, index: i, x, y });
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const n = valid.length;
  if (n === 0) {
    return {
      size: 0,
      nearest: () => null,
      withinRadius: () => [],
      withinBox: () => []
    };
  }

  const gridDim = Math.max(1, Math.min(64, Math.ceil(Math.sqrt(n))));
  const spanX = Math.max(1e-6, maxX - minX);
  const spanY = Math.max(1e-6, maxY - minY);
  const cellW = spanX / gridDim;
  const cellH = spanY / gridDim;

  const cells: StoredPoint<T>[][] = Array.from({ length: gridDim * gridDim }, () => []);

  const toCol = (x: number) => Math.max(0, Math.min(gridDim - 1, Math.floor((x - minX) / cellW)));
  const toRow = (y: number) => Math.max(0, Math.min(gridDim - 1, Math.floor((y - minY) / cellH)));

  for (const pt of valid) {
    const col = toCol(pt.x);
    const row = toRow(pt.y);
    cells[row * gridDim + col]!.push(pt);
  }

  return {
    size: n,

    nearest(px: number, py: number, maxRadius = Infinity): SpatialHit<T> | null {
      if (!isFiniteNumber(px) || !isFiniteNumber(py) || maxRadius <= 0) return null;

      let bestPt: StoredPoint<T> | null = null;
      let bestDistSq = maxRadius === Infinity ? Infinity : maxRadius * maxRadius;

      const centerCol = toCol(px);
      const centerRow = toRow(py);
      const maxRing = Math.max(
        centerCol,
        gridDim - 1 - centerCol,
        centerRow,
        gridDim - 1 - centerRow
      );

      const minCellDim = Math.min(cellW, cellH);

      for (let ring = 0; ring <= maxRing; ring++) {
        // Early exit if inner boundary of this ring exceeds best found distance
        if (ring >= 2 && bestPt !== null) {
          const ringMinDist = (ring - 1) * minCellDim;
          if (ringMinDist * ringMinDist > bestDistSq) break;
        }

        const r0 = Math.max(0, centerRow - ring);
        const r1 = Math.min(gridDim - 1, centerRow + ring);
        const c0 = Math.max(0, centerCol - ring);
        const c1 = Math.min(gridDim - 1, centerCol + ring);

        for (let r = r0; r <= r1; r++) {
          for (let c = c0; c <= c1; c++) {
            if (ring > 0 && r > centerRow - ring && r < centerRow + ring && c > centerCol - ring && c < centerCol + ring) {
              continue;
            }
            const bucket = cells[r * gridDim + c]!;
            for (let i = 0; i < bucket.length; i++) {
              const pt = bucket[i]!;
              const dx = pt.x - px;
              const dy = pt.y - py;
              const dSq = dx * dx + dy * dy;
              if (dSq < bestDistSq || (dSq === bestDistSq && bestPt && pt.index < bestPt.index)) {
                bestDistSq = dSq;
                bestPt = pt;
              }
            }
          }
        }
      }

      if (!bestPt) return null;
      return {
        datum: bestPt.datum,
        index: bestPt.index,
        x: bestPt.x,
        y: bestPt.y,
        distance: Math.sqrt(bestDistSq)
      };
    },

    withinRadius(px: number, py: number, radius: number): readonly SpatialHit<T>[] {
      if (!isFiniteNumber(px) || !isFiniteNumber(py) || radius < 0) return [];
      const rSq = radius * radius;
      const c0 = toCol(px - radius);
      const c1 = toCol(px + radius);
      const r0 = toRow(py - radius);
      const r1 = toRow(py + radius);
      const hits: SpatialHit<T>[] = [];

      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const bucket = cells[r * gridDim + c]!;
          for (const pt of bucket) {
            const dx = pt.x - px;
            const dy = pt.y - py;
            const dSq = dx * dx + dy * dy;
            if (dSq <= rSq) {
              hits.push({
                datum: pt.datum,
                index: pt.index,
                x: pt.x,
                y: pt.y,
                distance: Math.sqrt(dSq)
              });
            }
          }
        }
      }
      hits.sort((a, b) => a.distance - b.distance || a.index - b.index);
      return hits;
    },

    withinBox(x0: number, y0: number, x1: number, y1: number): readonly SpatialHit<T>[] {
      const loX = Math.min(x0, x1);
      const hiX = Math.max(x0, x1);
      const loY = Math.min(y0, y1);
      const hiY = Math.max(y0, y1);
      if (hiX < minX || loX > maxX || hiY < minY || loY > maxY) return [];

      const c0 = toCol(loX);
      const c1 = toCol(hiX);
      const r0 = toRow(loY);
      const r1 = toRow(hiY);
      const cx = (loX + hiX) / 2;
      const cy = (loY + hiY) / 2;
      const hits: SpatialHit<T>[] = [];

      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const bucket = cells[r * gridDim + c]!;
          for (const pt of bucket) {
            if (pt.x >= loX && pt.x <= hiX && pt.y >= loY && pt.y <= hiY) {
              hits.push({
                datum: pt.datum,
                index: pt.index,
                x: pt.x,
                y: pt.y,
                distance: Math.hypot(pt.x - cx, pt.y - cy)
              });
            }
          }
        }
      }
      hits.sort((a, b) => a.index - b.index);
      return hits;
    }
  };
}
