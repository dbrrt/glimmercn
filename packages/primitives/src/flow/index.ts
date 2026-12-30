export interface SankeyInputNode {
  readonly id: string;
  readonly label?: string;
  readonly color?: string;
}

export interface SankeyInputLink {
  readonly source: string;
  readonly target: string;
  readonly value: number;
  readonly color?: string;
}

export interface SankeyInput<
  N extends SankeyInputNode = SankeyInputNode,
  L extends SankeyInputLink = SankeyInputLink
> {
  readonly nodes: readonly N[];
  readonly links: readonly L[];
}

export interface SankeyOptions {
  readonly width: number;
  readonly height: number;
  readonly nodeWidth?: number;
  readonly nodePadding?: number;
  readonly iterations?: number;
}

export interface SankeyNode<N extends SankeyInputNode = SankeyInputNode> {
  readonly id: string;
  readonly label: string;
  readonly data: N;
  readonly index: number;
  readonly column: number;
  readonly value: number;
  readonly x0: number;
  readonly x1: number;
  readonly y0: number;
  readonly y1: number;
}

export interface SankeyLink<
  N extends SankeyInputNode = SankeyInputNode,
  L extends SankeyInputLink = SankeyInputLink
> {
  readonly data: L;
  readonly index: number;
  readonly source: SankeyNode<N>;
  readonly target: SankeyNode<N>;
  readonly value: number;
  readonly width: number;
  readonly y0: number;
  readonly y1: number;
  readonly circular: boolean;
}

export interface SankeyGraph<
  N extends SankeyInputNode = SankeyInputNode,
  L extends SankeyInputLink = SankeyInputLink
> {
  readonly nodes: readonly SankeyNode<N>[];
  readonly links: readonly SankeyLink<N, L>[];
  readonly columns: number;
}

interface InternalNode<N extends SankeyInputNode> {
  id: string;
  label: string;
  data: N;
  index: number;
  column: number;
  inValue: number;
  outValue: number;
  value: number;
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  outLinks: InternalLink<N, SankeyInputLink>[];
  inLinks: InternalLink<N, SankeyInputLink>[];
}

interface InternalLink<N extends SankeyInputNode, L extends SankeyInputLink> {
  data: L;
  index: number;
  source: InternalNode<N>;
  target: InternalNode<N>;
  value: number;
  width: number;
  y0: number;
  y1: number;
  circular: boolean;
}

function fmt(n: number): string {
  return Number(n.toFixed(2)).toString();
}

export function sankeyLinkPath<N extends SankeyInputNode, L extends SankeyInputLink>(
  link: Pick<SankeyLink<N, L>, "source" | "target" | "y0" | "y1" | "circular">
): string {
  const x0 = link.source.x1;
  const x1 = link.target.x0;
  const y0 = link.y0;
  const y1 = link.y1;

  if (link.circular || x1 < x0) {
    const loopDrop = Math.max(24, Math.abs(y1 - y0) * 0.5 + 24);
    const botY = Math.max(link.source.y1, link.target.y1) + loopDrop;
    return `M${fmt(x0)},${fmt(y0)}C${fmt(x0 + 32)},${fmt(botY)} ${fmt(x1 - 32)},${fmt(botY)} ${fmt(x1)},${fmt(y1)}`;
  }

  const midX = (x0 + x1) / 2;
  return `M${fmt(x0)},${fmt(y0)}C${fmt(midX)},${fmt(y0)} ${fmt(midX)},${fmt(y1)} ${fmt(x1)},${fmt(y1)}`;
}

export function sankeyLayout<
  N extends SankeyInputNode = SankeyInputNode,
  L extends SankeyInputLink = SankeyInputLink
>(graph: SankeyInput<N, L>, opts: SankeyOptions): SankeyGraph<N, L> {
  const width = Math.max(1, opts.width);
  const height = Math.max(1, opts.height);
  const nodeWidth = Math.max(4, Math.min(width / 4, opts.nodeWidth ?? 16));
  const nodePadding = Math.max(2, opts.nodePadding ?? 12);
  const iterations = Math.max(0, Math.min(64, opts.iterations ?? 16));

  const nodeMap = new Map<string, InternalNode<N>>();
  const nodes: InternalNode<N>[] = [];

  for (let i = 0; i < graph.nodes.length; i++) {
    const raw = graph.nodes[i]!;
    if (nodeMap.has(raw.id)) continue;
    const node: InternalNode<N> = {
      id: raw.id,
      label: raw.label ?? raw.id,
      data: raw,
      index: nodes.length,
      column: 0,
      inValue: 0,
      outValue: 0,
      value: 0,
      x0: 0,
      x1: 0,
      y0: 0,
      y1: 0,
      outLinks: [],
      inLinks: []
    };
    nodeMap.set(raw.id, node);
    nodes.push(node);
  }

  const links: InternalLink<N, L>[] = [];
  for (let i = 0; i < graph.links.length; i++) {
    const raw = graph.links[i]!;
    const val = Number.isFinite(raw.value) ? Math.max(0, raw.value) : 0;
    if (val <= 0) continue;
    const src = nodeMap.get(raw.source);
    const tgt = nodeMap.get(raw.target);
    if (!src || !tgt) continue;

    const link: InternalLink<N, L> = {
      data: raw,
      index: links.length,
      source: src,
      target: tgt,
      value: val,
      width: 0,
      y0: 0,
      y1: 0,
      circular: src.id === tgt.id
    };
    links.push(link);
    src.outValue += val;
    tgt.inValue += val;
    src.outLinks.push(link as unknown as InternalLink<N, SankeyInputLink>);
    tgt.inLinks.push(link as unknown as InternalLink<N, SankeyInputLink>);
  }

  if (nodes.length === 0) {
    return { nodes: [], links: [], columns: 0 };
  }

  for (const n of nodes) {
    n.value = Math.max(n.inValue, n.outValue);
  }

  // Detect back-edges via DFS coloring so cyclic flows never infinite-loop
  const color = new Uint8Array(nodes.length); // 0=white, 1=gray, 2=black
  const dfsVisit = (u: InternalNode<N>) => {
    color[u.index] = 1;
    for (const l of u.outLinks) {
      const v = l.target;
      if (color[v.index] === 1) {
        l.circular = true;
      } else if (color[v.index] === 0) {
        dfsVisit(v);
      }
    }
    color[u.index] = 2;
  };
  for (const n of nodes) {
    if (color[n.index] === 0 && n.inLinks.length === 0) {
      dfsVisit(n);
    }
  }
  for (const n of nodes) {
    if (color[n.index] === 0) {
      dfsVisit(n);
    }
  }

  // Longest-path column assignment over non-circular DAG edges
  let changed = true;
  let guard = 0;
  while (changed && guard < nodes.length + 2) {
    changed = false;
    guard++;
    for (const l of links) {
      if (l.circular) continue;
      if (l.target.column < l.source.column + 1) {
        l.target.column = l.source.column + 1;
        changed = true;
      }
    }
  }

  let maxCol = 0;
  for (const n of nodes) {
    if (n.column > maxCol) maxCol = n.column;
  }

  // Justify sink nodes (no non-circular outgoing links) to the rightmost column
  if (maxCol > 0) {
    for (const n of nodes) {
      const hasForwardOut = n.outLinks.some((l) => !l.circular);
      if (!hasForwardOut && n.inLinks.length > 0) {
        n.column = maxCol;
      }
    }
  }

  const numCols = maxCol + 1;
  const colStep = numCols > 1 ? (width - nodeWidth) / (numCols - 1) : 0;

  const byCol: InternalNode<N>[][] = Array.from({ length: numCols }, () => []);
  for (const n of nodes) {
    n.x0 = numCols === 1 ? (width - nodeWidth) / 2 : n.column * colStep;
    n.x1 = n.x0 + nodeWidth;
    byCol[n.column]!.push(n);
  }

  // Compute global vertical scale ky (pixels per unit value)
  let ky = Infinity;
  for (const colNodes of byCol) {
    if (colNodes.length === 0) continue;
    const sumVal = colNodes.reduce((acc, n) => acc + n.value, 0);
    const availH = Math.max(8, height - Math.max(0, colNodes.length - 1) * nodePadding);
    if (sumVal > 0) {
      ky = Math.min(ky, availH / sumVal);
    }
  }
  if (!Number.isFinite(ky) || ky <= 0) ky = 1;

  const resolveCollisions = (colNodes: InternalNode<N>[]) => {
    if (colNodes.length === 0) return;
    colNodes.sort((a, b) => a.y0 - b.y0 || a.index - b.index);
    const effPad =
      colNodes.length > 1
        ? Math.min(
            nodePadding,
            Math.max(1, (height - colNodes.reduce((s, n) => s + (n.y1 - n.y0), 0)) / (colNodes.length - 1))
          )
        : 0;

    // Push down overlaps
    let yCursor = 0;
    for (const n of colNodes) {
      const h = n.y1 - n.y0;
      const dy = yCursor - n.y0;
      if (dy > 0) {
        n.y0 += dy;
        n.y1 = n.y0 + h;
      }
      yCursor = n.y1 + effPad;
    }

    // Push up if bottom overflows height
    const last = colNodes[colNodes.length - 1]!;
    let overflow = last.y1 - height;
    if (overflow > 0) {
      last.y0 -= overflow;
      last.y1 -= overflow;
      for (let i = colNodes.length - 2; i >= 0; i--) {
        const curr = colNodes[i]!;
        const next = colNodes[i + 1]!;
        const overlap = curr.y1 + effPad - next.y0;
        if (overlap > 0) {
          curr.y0 -= overlap;
          curr.y1 -= overlap;
        }
      }
      if (colNodes[0]!.y0 < 0) {
        overflow = -colNodes[0]!.y0;
        for (const n of colNodes) {
          n.y0 += overflow;
          n.y1 += overflow;
        }
      }
    }
  };

  // Initial vertical placement
  for (const colNodes of byCol) {
    let cursor = 0;
    for (const n of colNodes) {
      const h = Math.max(2, n.value * ky);
      n.y0 = cursor;
      n.y1 = cursor + h;
      cursor = n.y1 + nodePadding;
    }
    resolveCollisions(colNodes);
  }

  const computeLinkHeights = () => {
    for (const l of links) {
      l.width = Math.max(1, l.value * ky);
    }
    for (const n of nodes) {
      n.outLinks.sort((a, b) => a.target.y0 - b.target.y0 || a.index - b.index);
      n.inLinks.sort((a, b) => a.source.y0 - b.source.y0 || a.index - b.index);

      let sy = n.y0;
      for (const l of n.outLinks) {
        l.y0 = sy + l.width / 2;
        sy += l.width;
      }
      let ty = n.y0;
      for (const l of n.inLinks) {
        l.y1 = ty + l.width / 2;
        ty += l.width;
      }
    }
  };

  computeLinkHeights();

  // Iterative barycenter relaxation
  for (let iter = 0; iter < iterations; iter++) {
    const alpha = 0.99 ** iter * 0.65;

    // Left-to-right pass
    for (let c = 1; c < numCols; c++) {
      const colNodes = byCol[c]!;
      for (const n of colNodes) {
        if (n.inLinks.length === 0) continue;
        let weightedY = 0;
        let totalW = 0;
        for (const l of n.inLinks) {
          if (l.circular) continue;
          const centerSrc = (l.source.y0 + l.source.y1) / 2;
          weightedY += centerSrc * l.value;
          totalW += l.value;
        }
        if (totalW > 0) {
          const targetCenter = weightedY / totalW;
          const currCenter = (n.y0 + n.y1) / 2;
          const delta = (targetCenter - currCenter) * alpha;
          n.y0 += delta;
          n.y1 += delta;
        }
      }
      resolveCollisions(colNodes);
    }
    computeLinkHeights();

    // Right-to-left pass
    for (let c = numCols - 2; c >= 0; c--) {
      const colNodes = byCol[c]!;
      for (const n of colNodes) {
        if (n.outLinks.length === 0) continue;
        let weightedY = 0;
        let totalW = 0;
        for (const l of n.outLinks) {
          if (l.circular) continue;
          const centerTgt = (l.target.y0 + l.target.y1) / 2;
          weightedY += centerTgt * l.value;
          totalW += l.value;
        }
        if (totalW > 0) {
          const targetCenter = weightedY / totalW;
          const currCenter = (n.y0 + n.y1) / 2;
          const delta = (targetCenter - currCenter) * alpha;
          n.y0 += delta;
          n.y1 += delta;
        }
      }
      resolveCollisions(colNodes);
    }
    computeLinkHeights();
  }

  const publicNodes: SankeyNode<N>[] = nodes.map((n) => ({
    id: n.id,
    label: n.label,
    data: n.data,
    index: n.index,
    column: n.column,
    value: n.value,
    x0: n.x0,
    x1: n.x1,
    y0: n.y0,
    y1: n.y1
  }));

  const publicNodeByIdx = publicNodes;

  const publicLinks: SankeyLink<N, L>[] = links.map((l) => ({
    data: l.data,
    index: l.index,
    source: publicNodeByIdx[l.source.index]!,
    target: publicNodeByIdx[l.target.index]!,
    value: l.value,
    width: l.width,
    y0: l.y0,
    y1: l.y1,
    circular: l.circular
  }));

  return {
    nodes: publicNodes,
    links: publicLinks,
    columns: numCols
  };
}

export interface ChordOptions {
  readonly padAngle?: number;
}

export interface ChordGroup {
  readonly index: number;
  readonly startAngle: number;
  readonly endAngle: number;
  readonly value: number;
}

export interface ChordSubgroup {
  readonly index: number;
  readonly startAngle: number;
  readonly endAngle: number;
  readonly value: number;
}

export interface ChordRibbon {
  readonly source: ChordSubgroup;
  readonly target: ChordSubgroup;
}

export interface ChordGraph {
  readonly groups: readonly ChordGroup[];
  readonly chords: readonly ChordRibbon[];
}

export function chordLayout(
  matrix: readonly (readonly number[])[],
  opts?: ChordOptions
): ChordGraph {
  const n = matrix.length;
  if (n === 0) return { groups: [], chords: [] };

  const padAngle = Math.max(0, opts?.padAngle ?? 0.04);
  const groupSums: number[] = new Array<number>(n).fill(0);
  let grandTotal = 0;

  for (let i = 0; i < n; i++) {
    const row = matrix[i] ?? [];
    let s = 0;
    for (let j = 0; j < n; j++) {
      const v = row[j] ?? 0;
      if (Number.isFinite(v) && v > 0) s += v;
    }
    groupSums[i] = s;
    grandTotal += s;
  }

  if (grandTotal <= 0) {
    return {
      groups: groupSums.map((_, index) => ({ index, startAngle: 0, endAngle: 0, value: 0 })),
      chords: []
    };
  }

  const availAngle = Math.max(0, Math.PI * 2 - padAngle * n);
  const k = availAngle / grandTotal;

  const groups: ChordGroup[] = [];
  const subgroups: ChordSubgroup[][] = Array.from({ length: n }, () =>
    new Array<ChordSubgroup>(n)
  );

  let angleCursor = 0;
  for (let i = 0; i < n; i++) {
    const start = angleCursor;
    const row = matrix[i] ?? [];
    for (let j = 0; j < n; j++) {
      const v = Math.max(0, Number.isFinite(row[j]) ? (row[j] ?? 0) : 0);
      const a0 = angleCursor;
      const a1 = a0 + v * k;
      angleCursor = a1;
      subgroups[i]![j] = {
        index: i,
        startAngle: a0,
        endAngle: a1,
        value: v
      };
    }
    groups.push({
      index: i,
      startAngle: start,
      endAngle: angleCursor,
      value: groupSums[i]!
    });
    angleCursor += padAngle;
  }

  const chords: ChordRibbon[] = [];
  for (let i = 0; i < n; i++) {
    for (let j = i; j < n; j++) {
      const sgIJ = subgroups[i]![j]!;
      const sgJI = subgroups[j]![i]!;
      if (sgIJ.value > 0 || sgJI.value > 0) {
        chords.push(
          sgIJ.value >= sgJI.value
            ? { source: sgIJ, target: sgJI }
            : { source: sgJI, target: sgIJ }
        );
      }
    }
  }

  return { groups, chords };
}

export function chordRibbonPath(chord: ChordRibbon, radius: number): string {
  const r = Math.max(1, radius);
  const polar = (ang: number) => ({
    x: r * Math.cos(ang - Math.PI / 2),
    y: r * Math.sin(ang - Math.PI / 2)
  });

  const s0 = polar(chord.source.startAngle);
  const s1 = polar(chord.source.endAngle);
  const sLarge = chord.source.endAngle - chord.source.startAngle > Math.PI ? 1 : 0;

  if (
    chord.source.index === chord.target.index &&
    Math.abs(chord.source.startAngle - chord.target.startAngle) < 1e-9
  ) {
    return `M${fmt(s0.x)},${fmt(s0.y)}A${fmt(r)},${fmt(r)} 0 ${sLarge},1 ${fmt(s1.x)},${fmt(s1.y)}Q0,0 ${fmt(s0.x)},${fmt(s0.y)}Z`;
  }

  const t0 = polar(chord.target.startAngle);
  const t1 = polar(chord.target.endAngle);
  const tLarge = chord.target.endAngle - chord.target.startAngle > Math.PI ? 1 : 0;

  return (
    `M${fmt(s0.x)},${fmt(s0.y)}` +
    `A${fmt(r)},${fmt(r)} 0 ${sLarge},1 ${fmt(s1.x)},${fmt(s1.y)}` +
    `Q0,0 ${fmt(t0.x)},${fmt(t0.y)}` +
    `A${fmt(r)},${fmt(r)} 0 ${tLarge},1 ${fmt(t1.x)},${fmt(t1.y)}` +
    `Q0,0 ${fmt(s0.x)},${fmt(s0.y)}Z`
  );
}
