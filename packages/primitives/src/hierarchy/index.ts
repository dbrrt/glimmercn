export interface HierarchyNode<T> {
  readonly data: T;
  readonly depth: number;
  readonly height: number;
  readonly value: number;
  readonly parent: HierarchyNode<T> | null;
  readonly children?: readonly HierarchyNode<T>[];
  sum(valueFn: (datum: T) => number): HierarchyNode<T>;
  count(): HierarchyNode<T>;
  sort(compareFn: (a: HierarchyNode<T>, b: HierarchyNode<T>) => number): HierarchyNode<T>;
  descendants(): readonly HierarchyNode<T>[];
  leaves(): readonly HierarchyNode<T>[];
  each(callback: (node: HierarchyNode<T>, index: number) => void): HierarchyNode<T>;
}

interface MutableHierarchyNode<T> {
  data: T;
  depth: number;
  height: number;
  value: number;
  parent: MutableHierarchyNode<T> | null;
  children?: MutableHierarchyNode<T>[];
  sum(valueFn: (datum: T) => number): HierarchyNode<T>;
  count(): HierarchyNode<T>;
  sort(compareFn: (a: HierarchyNode<T>, b: HierarchyNode<T>) => number): HierarchyNode<T>;
  descendants(): readonly HierarchyNode<T>[];
  leaves(): readonly HierarchyNode<T>[];
  each(callback: (node: HierarchyNode<T>, index: number) => void): HierarchyNode<T>;
}

function defaultChildren<T>(datum: T): readonly T[] | undefined {
  if (datum && typeof datum === "object" && "children" in datum) {
    const ch = (datum as { children?: unknown }).children;
    if (Array.isArray(ch)) return ch as readonly T[];
  }
  return undefined;
}

export function hierarchy<T>(
  rootData: T,
  childrenAccessor: (datum: T) => readonly T[] | undefined = defaultChildren
): HierarchyNode<T> {
  function attachMethods(root: MutableHierarchyNode<T>): HierarchyNode<T> {
    const collectDescendants = (): MutableHierarchyNode<T>[] => {
      const list: MutableHierarchyNode<T>[] = [];
      const queue: MutableHierarchyNode<T>[] = [root];
      while (queue.length > 0) {
        const current = queue.shift()!;
        list.push(current);
        if (current.children) {
          for (const child of current.children) {
            queue.push(child);
          }
        }
      }
      return list;
    };

    const collectPostOrder = (): MutableHierarchyNode<T>[] => {
      const list: MutableHierarchyNode<T>[] = [];
      const visit = (node: MutableHierarchyNode<T>) => {
        if (node.children) {
          for (const child of node.children) visit(child);
        }
        list.push(node);
      };
      visit(root);
      return list;
    };

    for (const node of collectDescendants()) {
      node.descendants = () => {
        const out: HierarchyNode<T>[] = [];
        const q: MutableHierarchyNode<T>[] = [node];
        while (q.length > 0) {
          const cur = q.shift()!;
          out.push(cur);
          if (cur.children) q.push(...cur.children);
        }
        return out;
      };

      node.leaves = () => {
        const out: HierarchyNode<T>[] = [];
        const visit = (cur: MutableHierarchyNode<T>) => {
          if (!cur.children || cur.children.length === 0) {
            out.push(cur);
          } else {
            for (const ch of cur.children) visit(ch);
          }
        };
        visit(node);
        return out;
      };

      node.each = (cb) => {
        const desc = node.descendants();
        for (let i = 0; i < desc.length; i++) {
          cb(desc[i]!, i);
        }
        return node;
      };

      node.sum = (valueFn) => {
        for (const cur of collectPostOrder()) {
          const ownRaw = valueFn(cur.data);
          const own = Number.isFinite(ownRaw) ? Math.max(0, ownRaw) : 0;
          let sum = own;
          if (cur.children) {
            for (const ch of cur.children) sum += ch.value;
          }
          cur.value = sum;
        }
        return root;
      };

      node.count = () => {
        for (const cur of collectPostOrder()) {
          if (!cur.children || cur.children.length === 0) {
            cur.value = 1;
          } else {
            let sum = 0;
            for (const ch of cur.children) sum += ch.value;
            cur.value = sum;
          }
        }
        return root;
      };

      node.sort = (compareFn) => {
        for (const cur of collectPostOrder()) {
          if (cur.children && cur.children.length > 1) {
            cur.children.sort(compareFn);
          }
        }
        return root;
      };
    }

    return root;
  }

  function buildNode(datum: T, depth: number, parent: MutableHierarchyNode<T> | null): MutableHierarchyNode<T> {
    const rawChildren = childrenAccessor(datum);
    const node: MutableHierarchyNode<T> = {
      data: datum,
      depth,
      height: 0,
      value: 0,
      parent,
      sum: () => node,
      count: () => node,
      sort: () => node,
      descendants: () => [],
      leaves: () => [],
      each: () => node
    };

    if (rawChildren && rawChildren.length > 0) {
      const builtChildren = rawChildren.map((ch) => buildNode(ch, depth + 1, node));
      node.children = builtChildren;
      let maxChildHeight = 0;
      for (const ch of builtChildren) {
        if (ch.height + 1 > maxChildHeight) maxChildHeight = ch.height + 1;
      }
      node.height = maxChildHeight;
    }

    return node;
  }

  const rootNode = buildNode(rootData, 0, null);
  return attachMethods(rootNode);
}

export interface TreemapOptions {
  readonly width: number;
  readonly height: number;
  readonly paddingInner?: number;
  readonly paddingOuter?: number;
  readonly paddingTop?: number;
  readonly round?: boolean;
}

export interface TreemapNode<T> {
  readonly data: T;
  readonly depth: number;
  readonly height: number;
  readonly value: number;
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
  readonly parent: TreemapNode<T> | null;
  readonly children?: readonly TreemapNode<T>[];
  descendants(): readonly TreemapNode<T>[];
  leaves(): readonly TreemapNode<T>[];
}

interface MutableRectNode<T> {
  data: T;
  depth: number;
  height: number;
  value: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  parent: MutableRectNode<T> | null;
  children?: MutableRectNode<T>[];
  descendants(): readonly TreemapNode<T>[];
  leaves(): readonly TreemapNode<T>[];
}

function attachRectTraversal<T>(root: MutableRectNode<T>): TreemapNode<T> {
  const visitBind = (node: MutableRectNode<T>) => {
    node.descendants = () => {
      const list: TreemapNode<T>[] = [];
      const q: MutableRectNode<T>[] = [node];
      while (q.length > 0) {
        const cur = q.shift()!;
        list.push(cur);
        if (cur.children) q.push(...cur.children);
      }
      return list;
    };
    node.leaves = () => {
      const list: TreemapNode<T>[] = [];
      const walk = (cur: MutableRectNode<T>) => {
        if (!cur.children || cur.children.length === 0) list.push(cur);
        else for (const ch of cur.children) walk(ch);
      };
      walk(node);
      return list;
    };
    if (node.children) {
      for (const ch of node.children) visitBind(ch);
    }
  };
  visitBind(root);
  return root;
}

const GOLDEN_RATIO = (1 + Math.sqrt(5)) / 2;

function squarifyChildren<T>(
  children: MutableRectNode<T>[],
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  totalValue: number
): void {
  const positive = children.filter((c) => c.value > 0);
  for (const zeroChild of children) {
    if (zeroChild.value <= 0) {
      zeroChild.x0 = x0;
      zeroChild.y0 = y0;
      zeroChild.x1 = x0;
      zeroChild.y1 = y0;
    }
  }
  if (positive.length === 0 || totalValue <= 0 || x1 <= x0 || y1 <= y0) return;

  let rx0 = x0;
  let ry0 = y0;
  const rx1 = x1;
  const ry1 = y1;
  let remainingValue = totalValue;
  let cursor = 0;

  while (cursor < positive.length) {
    const dx = rx1 - rx0;
    const dy = ry1 - ry0;
    if (dx <= 1e-9 || dy <= 1e-9 || remainingValue <= 0) {
      for (let k = cursor; k < positive.length; k++) {
        const ch = positive[k]!;
        ch.x0 = rx0;
        ch.y0 = ry0;
        ch.x1 = rx0;
        ch.y1 = ry0;
      }
      break;
    }

    const totalArea = dx * dy;
    const horizontalRow = dx < dy; // lay strip across the shorter side
    const side = horizontalRow ? dx : dy;
    const alpha = totalArea / remainingValue / (side * side);

    let rowEnd = cursor + 1;
    let sumVal = positive[cursor]!.value;
    let minVal = sumVal;
    let maxVal = sumVal;
    let bestScore = Math.max(
      (maxVal * alpha) / (sumVal * sumVal / (side * side) > 0 ? 1 : 1),
      Math.max((side * side * maxVal * alpha) / (sumVal * sumVal * alpha * alpha || 1e-9), (sumVal * sumVal * alpha) / (maxVal || 1e-9))
    );

    const calcWorstAspect = (s: number, minV: number, maxV: number): number => {
      const s2 = s * s;
      const areaFactor = totalArea / remainingValue;
      const stripThickness = (s * areaFactor) / side;
      if (stripThickness <= 1e-12) return Infinity;
      const maxLen = (maxV * areaFactor) / stripThickness;
      const minLen = (minV * areaFactor) / stripThickness;
      return Math.max(
        maxLen / (stripThickness * GOLDEN_RATIO),
        (stripThickness * GOLDEN_RATIO) / Math.max(1e-12, minLen),
        s2 === 0 ? Infinity : 0
      );
    };

    bestScore = calcWorstAspect(sumVal, minVal, maxVal);

    while (rowEnd < positive.length) {
      const nextVal = positive[rowEnd]!.value;
      const nextSum = sumVal + nextVal;
      const nextMin = Math.min(minVal, nextVal);
      const nextMax = Math.max(maxVal, nextVal);
      const nextScore = calcWorstAspect(nextSum, nextMin, nextMax);
      if (nextScore <= bestScore) {
        sumVal = nextSum;
        minVal = nextMin;
        maxVal = nextMax;
        bestScore = nextScore;
        rowEnd++;
      } else {
        break;
      }
    }

    const frac = sumVal / remainingValue;
    if (horizontalRow) {
      const rowHeight = dy * frac;
      let cx = rx0;
      for (let i = cursor; i < rowEnd; i++) {
        const ch = positive[i]!;
        const w = sumVal > 0 ? (dx * ch.value) / sumVal : 0;
        ch.x0 = cx;
        ch.y0 = ry0;
        ch.x1 = i === rowEnd - 1 ? rx1 : cx + w;
        ch.y1 = ry0 + rowHeight;
        cx = ch.x1;
      }
      ry0 += rowHeight;
    } else {
      const colWidth = dx * frac;
      let cy = ry0;
      for (let i = cursor; i < rowEnd; i++) {
        const ch = positive[i]!;
        const h = sumVal > 0 ? (dy * ch.value) / sumVal : 0;
        ch.x0 = rx0;
        ch.y0 = cy;
        ch.x1 = rx0 + colWidth;
        ch.y1 = i === rowEnd - 1 ? ry1 : cy + h;
        cy = ch.y1;
      }
      rx0 += colWidth;
    }

    remainingValue -= sumVal;
    cursor = rowEnd;
  }
}

export function treemapLayout<T>(root: HierarchyNode<T>, opts: TreemapOptions): TreemapNode<T> {
  const padInner = Math.max(0, opts.paddingInner ?? 2);
  const padOuter = Math.max(0, opts.paddingOuter ?? 2);
  const padTop = Math.max(0, opts.paddingTop ?? 0);
  const round = opts.round ?? false;

  const cloneTree = (src: HierarchyNode<T>, parent: MutableRectNode<T> | null): MutableRectNode<T> => {
    const node: MutableRectNode<T> = {
      data: src.data,
      depth: src.depth,
      height: src.height,
      value: src.value,
      x0: 0,
      y0: 0,
      x1: 0,
      y1: 0,
      parent,
      descendants: () => [],
      leaves: () => []
    };
    if (src.children && src.children.length > 0) {
      node.children = src.children.map((ch) => cloneTree(ch, node));
    }
    return node;
  };

  const outRoot = cloneTree(root, null);
  outRoot.x0 = 0;
  outRoot.y0 = 0;
  outRoot.x1 = Math.max(0, opts.width);
  outRoot.y1 = Math.max(0, opts.height);

  const layoutNode = (node: MutableRectNode<T>) => {
    if (!node.children || node.children.length === 0) return;
    let ix0 = node.x0 + padOuter;
    let iy0 = node.y0 + padOuter + (node.depth > 0 ? padTop : 0);
    let ix1 = node.x1 - padOuter;
    let iy1 = node.y1 - padOuter;

    if (ix1 < ix0) {
      const mid = (node.x0 + node.x1) / 2;
      ix0 = mid;
      ix1 = mid;
    }
    if (iy1 < iy0) {
      const mid = (node.y0 + node.y1) / 2;
      iy0 = mid;
      iy1 = mid;
    }

    const totalChildVal = node.children.reduce((acc, c) => acc + Math.max(0, c.value), 0);
    squarifyChildren(node.children, ix0, iy0, ix1, iy1, totalChildVal);

    if (padInner > 0 && node.children.length > 1) {
      const half = padInner / 2;
      for (const ch of node.children) {
        if (ch.x1 - ch.x0 > padInner) {
          if (ch.x0 > ix0 + 1e-6) ch.x0 += half;
          if (ch.x1 < ix1 - 1e-6) ch.x1 -= half;
        }
        if (ch.y1 - ch.y0 > padInner) {
          if (ch.y0 > iy0 + 1e-6) ch.y0 += half;
          if (ch.y1 < iy1 - 1e-6) ch.y1 -= half;
        }
      }
    }

    for (const ch of node.children) {
      if (round) {
        ch.x0 = Math.round(ch.x0);
        ch.y0 = Math.round(ch.y0);
        ch.x1 = Math.round(ch.x1);
        ch.y1 = Math.round(ch.y1);
      }
      layoutNode(ch);
    }
  };

  layoutNode(outRoot);
  return attachRectTraversal(outRoot);
}

export interface PartitionOptions {
  readonly size: readonly [number, number]; // e.g., [2 * Math.PI, radius] for sunburst or [width, height] for icicle
  readonly padding?: number;
  readonly round?: boolean;
}

export type PartitionNode<T> = TreemapNode<T>;

export function partitionLayout<T>(root: HierarchyNode<T>, opts: PartitionOptions): PartitionNode<T> {
  const [sizeX, sizeY] = opts.size;
  const pad = Math.max(0, opts.padding ?? 0);
  const round = opts.round ?? false;
  const totalDepthLevels = root.height + 1;
  const levelStep = totalDepthLevels > 0 ? sizeY / totalDepthLevels : sizeY;

  const cloneTree = (src: HierarchyNode<T>, parent: MutableRectNode<T> | null): MutableRectNode<T> => {
    const node: MutableRectNode<T> = {
      data: src.data,
      depth: src.depth,
      height: src.height,
      value: src.value,
      x0: 0,
      y0: src.depth * levelStep,
      x1: 0,
      y1: (src.depth + 1) * levelStep,
      parent,
      descendants: () => [],
      leaves: () => []
    };
    if (src.children && src.children.length > 0) {
      node.children = src.children.map((ch) => cloneTree(ch, node));
    }
    return node;
  };

  const outRoot = cloneTree(root, null);
  outRoot.x0 = 0;
  outRoot.x1 = sizeX;

  const assignX = (node: MutableRectNode<T>) => {
    if (!node.children || node.children.length === 0) return;
    const span = node.x1 - node.x0;
    const sum = node.children.reduce((acc, c) => acc + Math.max(0, c.value), 0);
    let cursor = node.x0;
    for (let i = 0; i < node.children.length; i++) {
      const ch = node.children[i]!;
      const w = sum > 0 ? (span * Math.max(0, ch.value)) / sum : 0;
      ch.x0 = cursor;
      ch.x1 = i === node.children.length - 1 ? node.x1 : cursor + w;
      cursor = ch.x1;
      assignX(ch);
    }
  };

  assignX(outRoot);

  const applyPad = (node: MutableRectNode<T>) => {
    if (pad > 0) {
      node.x0 = Math.min(node.x1, node.x0 + pad / 2);
      node.x1 = Math.max(node.x0, node.x1 - pad / 2);
      node.y0 = Math.min(node.y1, node.y0 + pad / 2);
      node.y1 = Math.max(node.y0, node.y1 - pad / 2);
    }
    if (round) {
      node.x0 = Math.round(node.x0);
      node.x1 = Math.round(node.x1);
      node.y0 = Math.round(node.y0);
      node.y1 = Math.round(node.y1);
    }
    if (node.children) {
      for (const ch of node.children) applyPad(ch);
    }
  };

  applyPad(outRoot);
  return attachRectTraversal(outRoot);
}

export interface TreeOptions {
  readonly width: number;
  readonly height: number;
  readonly orientation?: "vertical" | "horizontal";
}

export interface TreePointNode<T> {
  readonly data: T;
  readonly depth: number;
  readonly height: number;
  readonly value: number;
  readonly x: number;
  readonly y: number;
  readonly parent: TreePointNode<T> | null;
  readonly children?: readonly TreePointNode<T>[];
  descendants(): readonly TreePointNode<T>[];
  links(): readonly { source: TreePointNode<T>; target: TreePointNode<T> }[];
}

interface MutableTreePointNode<T> {
  data: T;
  depth: number;
  height: number;
  value: number;
  x: number;
  y: number;
  parent: MutableTreePointNode<T> | null;
  children?: MutableTreePointNode<T>[];
  descendants(): readonly TreePointNode<T>[];
  links(): readonly { source: TreePointNode<T>; target: TreePointNode<T> }[];
}

export function treeLayout<T>(root: HierarchyNode<T>, opts: TreeOptions): TreePointNode<T> {
  const orientation = opts.orientation ?? "vertical";
  const breadthSpan = orientation === "vertical" ? opts.width : opts.height;
  const depthSpan = orientation === "vertical" ? opts.height : opts.width;
  const maxDepth = Math.max(1, root.height);

  let leafCounter = 0;
  const totalLeaves = Math.max(1, root.leaves().length);

  const build = (src: HierarchyNode<T>, parent: MutableTreePointNode<T> | null): MutableTreePointNode<T> => {
    const node: MutableTreePointNode<T> = {
      data: src.data,
      depth: src.depth,
      height: src.height,
      value: src.value,
      x: 0,
      y: 0,
      parent,
      descendants: () => [],
      links: () => []
    };

    let breadthPos: number;
    if (src.children && src.children.length > 0) {
      node.children = src.children.map((ch) => build(ch, node));
      const firstChild = node.children[0]!;
      const lastChild = node.children[node.children.length - 1]!;
      const c0 = orientation === "vertical" ? firstChild.x : firstChild.y;
      const c1 = orientation === "vertical" ? lastChild.x : lastChild.y;
      breadthPos = (c0 + c1) / 2;
    } else {
      breadthPos = totalLeaves === 1 ? breadthSpan / 2 : (leafCounter / (totalLeaves - 1)) * breadthSpan;
      leafCounter++;
    }

    const depthPos = root.height === 0 ? depthSpan / 2 : (src.depth / maxDepth) * depthSpan;
    if (orientation === "vertical") {
      node.x = breadthPos;
      node.y = depthPos;
    } else {
      node.x = depthPos;
      node.y = breadthPos;
    }

    return node;
  };

  const outRoot = build(root, null);

  const bindMethods = (node: MutableTreePointNode<T>) => {
    node.descendants = () => {
      const list: TreePointNode<T>[] = [];
      const q: MutableTreePointNode<T>[] = [node];
      while (q.length > 0) {
        const cur = q.shift()!;
        list.push(cur);
        if (cur.children) q.push(...cur.children);
      }
      return list;
    };
    node.links = () => {
      const edges: { source: TreePointNode<T>; target: TreePointNode<T> }[] = [];
      for (const cur of node.descendants()) {
        if (cur.children) {
          for (const ch of cur.children) {
            edges.push({ source: cur, target: ch });
          }
        }
      }
      return edges;
    };
    if (node.children) {
      for (const ch of node.children) bindMethods(ch);
    }
  };

  bindMethods(outRoot);
  return outRoot;
}

export interface PackOptions {
  readonly width: number;
  readonly height: number;
  readonly padding?: number;
}

export interface PackCircleNode<T> {
  readonly data: T;
  readonly depth: number;
  readonly height: number;
  readonly value: number;
  readonly x: number;
  readonly y: number;
  readonly r: number;
  readonly parent: PackCircleNode<T> | null;
  readonly children?: readonly PackCircleNode<T>[];
  descendants(): readonly PackCircleNode<T>[];
  leaves(): readonly PackCircleNode<T>[];
}

interface MutablePackNode<T> {
  data: T;
  depth: number;
  height: number;
  value: number;
  x: number;
  y: number;
  r: number;
  parent: MutablePackNode<T> | null;
  children?: MutablePackNode<T>[];
  descendants(): readonly PackCircleNode<T>[];
  leaves(): readonly PackCircleNode<T>[];
}

export function packLayout<T>(root: HierarchyNode<T>, opts: PackOptions): PackCircleNode<T> {
  const pad = Math.max(0, opts.padding ?? 3);
  const outerRadius = Math.max(1, Math.min(opts.width, opts.height) / 2);
  const cx = opts.width / 2;
  const cy = opts.height / 2;

  const build = (
    src: HierarchyNode<T>,
    parent: MutablePackNode<T> | null,
    centerX: number,
    centerY: number,
    radius: number
  ): MutablePackNode<T> => {
    const node: MutablePackNode<T> = {
      data: src.data,
      depth: src.depth,
      height: src.height,
      value: src.value,
      x: centerX,
      y: centerY,
      r: Math.max(0, radius),
      parent,
      descendants: () => [],
      leaves: () => []
    };

    if (src.children && src.children.length > 0) {
      const m = src.children.length;
      if (m === 1) {
        const chRadius = Math.max(0, radius - pad);
        node.children = [build(src.children[0]!, node, centerX, centerY, chRadius)];
      } else {
        const total = src.children.reduce((acc, c) => acc + Math.max(0.001, c.value), 0);
        // Pack children deterministically along concentric golden-angle spiral inside parent circle
        const availR = Math.max(1, radius - pad);
        const rawCircles = src.children.map((ch, idx) => {
          const weight = Math.max(0.001, ch.value) / total;
          const rChild = Math.sqrt(weight) * availR * 0.72;
          const goldenAngle = idx * 2.399963229728653;
          const dist = m === 2 ? availR * 0.42 : Math.sqrt((idx + 0.5) / m) * (availR - rChild);
          return {
            src: ch,
            x: Math.cos(goldenAngle) * Math.max(0, dist),
            y: Math.sin(goldenAngle) * Math.max(0, dist),
            r: Math.max(1, rChild)
          };
        });

        // Iterative collision separation & boundary containment
        for (let iter = 0; iter < 40; iter++) {
          for (let i = 0; i < m; i++) {
            for (let j = i + 1; j < m; j++) {
              const a = rawCircles[i]!;
              const b = rawCircles[j]!;
              const dx = b.x - a.x;
              const dy = b.y - a.y;
              const dist = Math.hypot(dx, dy) || 1e-6;
              const minDist = a.r + b.r + pad;
              if (dist < minDist) {
                const overlap = ((minDist - dist) / dist) * 0.5;
                a.x -= dx * overlap;
                a.y -= dy * overlap;
                b.x += dx * overlap;
                b.y += dy * overlap;
              }
            }
          }
          // Pull inside enclosing radius
          let maxExtent = 0;
          for (const c of rawCircles) {
            const ext = Math.hypot(c.x, c.y) + c.r;
            if (ext > maxExtent) maxExtent = ext;
          }
          if (maxExtent > availR && maxExtent > 0) {
            const scale = availR / maxExtent;
            for (const c of rawCircles) {
              c.x *= scale;
              c.y *= scale;
              c.r *= scale;
            }
          }
        }

        node.children = rawCircles.map((c) =>
          build(c.src, node, centerX + c.x, centerY + c.y, Math.max(0.5, c.r))
        );
      }
    }

    return node;
  };

  const outRoot = build(root, null, cx, cy, outerRadius);

  const bindTraversal = (node: MutablePackNode<T>) => {
    node.descendants = () => {
      const list: PackCircleNode<T>[] = [];
      const q: MutablePackNode<T>[] = [node];
      while (q.length > 0) {
        const cur = q.shift()!;
        list.push(cur);
        if (cur.children) q.push(...cur.children);
      }
      return list;
    };
    node.leaves = () => {
      const list: PackCircleNode<T>[] = [];
      const walk = (cur: MutablePackNode<T>) => {
        if (!cur.children || cur.children.length === 0) list.push(cur);
        else for (const ch of cur.children) walk(ch);
      };
      walk(node);
      return list;
    };
    if (node.children) {
      for (const ch of node.children) bindTraversal(ch);
    }
  };

  bindTraversal(outRoot);
  return outRoot;
}
