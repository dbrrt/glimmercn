export interface GraphNodeInput {
  readonly id: string;
  readonly label?: string;
  readonly group?: string;
  readonly value?: number;
  readonly color?: string;
  readonly x?: number | string;
  readonly y?: number | string;
}

export interface GraphLinkInput {
  readonly source: string;
  readonly target: string;
  readonly weight?: number;
  readonly value?: number;
  readonly label?: string;
}

export interface PositionedGraphNode extends Omit<GraphNodeInput, "x" | "y"> {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly degree: number;
}

export interface PositionedGraphLink extends GraphLinkInput {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export function computeForceGraphLayout(
  nodes: readonly GraphNodeInput[],
  links: readonly GraphLinkInput[],
  width: number,
  height: number,
  iterations = 140
): {
  readonly nodes: readonly PositionedGraphNode[];
  readonly links: readonly PositionedGraphLink[];
} {
  if (nodes.length === 0) return { nodes: [], links: [] };

  const degreeMap = new Map<string, number>();
  for (const n of nodes) degreeMap.set(n.id, 0);
  for (const l of links) {
    degreeMap.set(l.source, (degreeMap.get(l.source) ?? 0) + 1);
    degreeMap.set(l.target, (degreeMap.get(l.target) ?? 0) + 1);
  }

  const cx = width / 2;
  const cy = height / 2;
  const initR = Math.min(width, height) * 0.32;

  const state = nodes.map((n, i) => {
    const angle = (i / Math.max(1, nodes.length)) * Math.PI * 2;
    const deg = degreeMap.get(n.id) ?? 0;
    const radius = Math.max(7, Math.min(24, 7 + Math.sqrt(Math.max(1, n.value ?? deg + 1)) * 2.8));
    return {
      ...n,
      degree: deg,
      radius,
      x: cx + Math.cos(angle) * initR,
      y: cy + Math.sin(angle) * initR,
      vx: 0,
      vy: 0
    };
  });

  const idxMap = new Map<string, number>();
  state.forEach((n, idx) => idxMap.set(n.id, idx));

  const area = Math.max(1000, width * height);
  const k = Math.sqrt(area / Math.max(1, nodes.length)) * 0.65;

  for (let iter = 0; iter < iterations; iter++) {
    const alpha = 1 - iter / iterations;
    // Repulsion
    for (let i = 0; i < state.length; i++) {
      const a = state[i]!;
      for (let j = i + 1; j < state.length; j++) {
        const b = state[j]!;
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let dist = Math.hypot(dx, dy);
        if (dist < 0.01) {
          dx = 0.1 * ((i % 3) - 1 || 1);
          dy = 0.1 * ((j % 3) - 1 || 1);
          dist = Math.hypot(dx, dy);
        }
        const minGap = a.radius + b.radius + 14;
        const rep = ((k * k) / dist) * 0.18 + (dist < minGap ? (minGap - dist) * 0.6 : 0);
        const fx = (dx / dist) * rep * alpha;
        const fy = (dy / dist) * rep * alpha;
        a.vx += fx;
        a.vy += fy;
        b.vx -= fx;
        b.vy -= fy;
      }
    }

    // Spring attraction
    for (const l of links) {
      const si = idxMap.get(l.source);
      const ti = idxMap.get(l.target);
      if (si === undefined || ti === undefined || si === ti) continue;
      const a = state[si]!;
      const b = state[ti]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.max(0.01, Math.hypot(dx, dy));
      const targetLen = k * 0.9;
      const force = ((dist - targetLen) * 0.08) * alpha;
      const fx = (dx / dist) * force;
      const fy = (dy / dist) * force;
      a.vx += fx;
      a.vy += fy;
      b.vx -= fx;
      b.vy -= fy;
    }

    // Gravity toward center + clamp
    const pad = 28;
    for (const n of state) {
      n.vx = (n.vx + (cx - n.x) * 0.03 * alpha) * 0.72;
      n.vy = (n.vy + (cy - n.y) * 0.03 * alpha) * 0.72;
      n.x = Math.max(pad + n.radius, Math.min(width - pad - n.radius, n.x + n.vx));
      n.y = Math.max(pad + n.radius, Math.min(height - pad - n.radius, n.y + n.vy));
    }
  }

  const outNodes: PositionedGraphNode[] = state.map(({ vx: _vx, vy: _vy, ...rest }) => rest);
  const posMap = new Map<string, PositionedGraphNode>();
  for (const n of outNodes) posMap.set(n.id, n);

  const outLinks: PositionedGraphLink[] = links
    .map((l) => {
      const s = posMap.get(l.source);
      const t = posMap.get(l.target);
      if (!s || !t) return null;
      return {
        ...l,
        x1: s.x,
        y1: s.y,
        x2: t.x,
        y2: t.y
      };
    })
    .filter((x): x is PositionedGraphLink => x !== null);

  return { nodes: outNodes, links: outLinks };
}

export interface PackedBubbleInput {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly group?: string;
  readonly color?: string;
}

export interface PositionedPackedBubble extends PackedBubbleInput {
  readonly x: number;
  readonly y: number;
  readonly r: number;
}

export function computePackedBubblesLayout(
  items: readonly PackedBubbleInput[],
  width: number,
  height: number
): readonly PositionedPackedBubble[] {
  if (items.length === 0) return [];
  const maxVal = Math.max(...items.map((d) => Math.max(1, d.value)), 1);
  const maxR = Math.max(14, Math.min(width, height) * 0.17);
  const minR = Math.max(8, maxR * 0.28);

  const sorted = [...items].sort((a, b) => b.value - a.value);
  const cx = width / 2;
  const cy = height / 2;
  const nodes = sorted.map((item, i) => {
    const r = minR + Math.sqrt(Math.max(0, item.value) / maxVal) * (maxR - minR);
    const angle = i * 2.3999632; // golden angle
    const dist = Math.sqrt(i) * (minR * 0.9);
    return {
      ...item,
      r,
      x: cx + Math.cos(angle) * dist,
      y: cy + Math.sin(angle) * dist
    };
  });

  // Collision relaxation
  for (let step = 0; step < 90; step++) {
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i]!;
      a.x += (cx - a.x) * 0.04;
      a.y += (cy - a.y) * 0.04;
      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j]!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.max(0.01, Math.hypot(dx, dy));
        const minDist = a.r + b.r + 3;
        if (dist < minDist) {
          const push = ((minDist - dist) / dist) * 0.5;
          a.x -= dx * push;
          a.y -= dy * push;
          b.x += dx * push;
          b.y += dy * push;
        }
      }
      a.x = Math.max(a.r + 6, Math.min(width - a.r - 6, a.x));
      a.y = Math.max(a.r + 6, Math.min(height - a.r - 6, a.y));
    }
  }

  return nodes;
}

export interface OrgNodeInput {
  readonly id: string;
  readonly name: string;
  readonly title?: string;
  readonly color?: string;
  readonly children?: readonly OrgNodeInput[];
}

export interface PositionedOrgNode {
  readonly id: string;
  readonly name: string;
  readonly title?: string;
  readonly color?: string;
  readonly depth: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly parentId: string | null;
}

export function computeOrgChartLayout(
  root: OrgNodeInput,
  width: number,
  height: number
): readonly PositionedOrgNode[] {
  interface TempNode {
    readonly input: OrgNodeInput;
    readonly depth: number;
    readonly parentId: string | null;
    readonly children: TempNode[];
    leafOrder: number;
  }

  let leafCursor = 0;
  let maxDepth = 0;

  function build(node: OrgNodeInput, depth: number, parentId: string | null): TempNode {
    if (depth > maxDepth) maxDepth = depth;
    const kids = (node.children ?? []).map((c) => build(c, depth + 1, node.id));
    const t: TempNode = { input: node, depth, parentId, children: kids, leafOrder: 0 };
    if (kids.length === 0) {
      t.leafOrder = leafCursor++;
    } else {
      t.leafOrder = (kids[0]!.leafOrder + kids[kids.length - 1]!.leafOrder) / 2;
    }
    return t;
  }

  const tree = build(root, 0, null);
  const totalLeaves = Math.max(1, leafCursor);
  const boxW = Math.max(76, Math.min(136, (width - 24) / totalLeaves - 12));
  const boxH = Math.max(36, Math.min(54, (height - 24) / (maxDepth + 1) - 24));
  const xStep = (width - boxW - 24) / Math.max(1, totalLeaves - 1);
  const yStep = (height - boxH - 24) / Math.max(1, maxDepth);

  const out: PositionedOrgNode[] = [];
  function flatten(n: TempNode): void {
    const x =
      totalLeaves === 1
        ? width / 2 - boxW / 2
        : 12 + n.leafOrder * xStep;
    const y = maxDepth === 0 ? height / 2 - boxH / 2 : 12 + n.depth * yStep;
    out.push({
      id: n.input.id,
      name: n.input.name,
      ...(n.input.title !== undefined ? { title: n.input.title } : {}),
      ...(n.input.color !== undefined ? { color: n.input.color } : {}),
      depth: n.depth,
      x,
      y,
      width: boxW,
      height: boxH,
      parentId: n.parentId
    });
    for (const c of n.children) flatten(c);
  }
  flatten(tree);
  return out;
}

export interface VennSetInput {
  readonly sets: readonly string[];
  readonly value: number;
  readonly label?: string;
}

export interface PositionedVennCircle {
  readonly id: string;
  readonly label: string;
  readonly value: number;
  readonly cx: number;
  readonly cy: number;
  readonly r: number;
}

export function computeVennLayout(
  entries: readonly VennSetInput[],
  width: number,
  height: number
): {
  readonly circles: readonly PositionedVennCircle[];
  readonly overlaps: readonly VennSetInput[];
} {
  const singles = entries.filter((e) => e.sets.length === 1);
  const overlaps = entries.filter((e) => e.sets.length > 1);
  if (singles.length === 0) return { circles: [], overlaps };

  const cx = width / 2;
  const cy = height / 2;
  const maxV = Math.max(...singles.map((s) => Math.max(1, s.value)), 1);
  const baseR = Math.min(width, height) * 0.28;

  if (singles.length === 1) {
    const s0 = singles[0]!;
    return {
      circles: [
        {
          id: s0.sets[0]!,
          label: s0.label ?? s0.sets[0]!,
          value: s0.value,
          cx,
          cy,
          r: baseR
        }
      ],
      overlaps
    };
  }

  if (singles.length === 2) {
    const [a, b] = [singles[0]!, singles[1]!];
    const rA = baseR * (0.62 + 0.38 * Math.sqrt(a.value / maxV));
    const rB = baseR * (0.62 + 0.38 * Math.sqrt(b.value / maxV));
    const inter = overlaps.find((o) => o.sets.includes(a.sets[0]!) && o.sets.includes(b.sets[0]!));
    const ratio = inter ? Math.min(0.95, inter.value / Math.max(1, Math.min(a.value, b.value))) : 0.25;
    const dist = (rA + rB) * (1 - 0.52 * ratio);
    return {
      circles: [
        { id: a.sets[0]!, label: a.label ?? a.sets[0]!, value: a.value, cx: cx - dist / 2, cy, r: rA },
        { id: b.sets[0]!, label: b.label ?? b.sets[0]!, value: b.value, cx: cx + dist / 2, cy, r: rB }
      ],
      overlaps
    };
  }

  // 3+ sets placed symmetrically on a ring
  const ringR = baseR * 0.55;
  const circles = singles.slice(0, 5).map((s, idx) => {
    const count = Math.min(singles.length, 5);
    const angle = -Math.PI / 2 + (idx / count) * Math.PI * 2;
    const r = baseR * (0.58 + 0.35 * Math.sqrt(s.value / maxV));
    return {
      id: s.sets[0]!,
      label: s.label ?? s.sets[0]!,
      value: s.value,
      cx: cx + Math.cos(angle) * ringR,
      cy: cy + Math.sin(angle) * ringR,
      r
    };
  });

  return { circles, overlaps };
}

export interface WordCloudInput {
  readonly text: string;
  readonly weight: number;
  readonly color?: string;
}

export interface PositionedWord extends WordCloudInput {
  readonly x: number;
  readonly y: number;
  readonly fontSize: number;
  readonly boxWidth: number;
  readonly boxHeight: number;
}

export function computeWordCloudLayout(
  words: readonly WordCloudInput[],
  width: number,
  height: number
): readonly PositionedWord[] {
  if (words.length === 0) return [];
  const sorted = [...words].sort((a, b) => b.weight - a.weight).slice(0, 80);
  const minW = Math.min(...sorted.map((w) => w.weight));
  const maxW = Math.max(...sorted.map((w) => w.weight));
  const span = Math.max(1e-6, maxW - minW);

  const placed: PositionedWord[] = [];
  const cx = width / 2;
  const cy = height / 2;

  for (const w of sorted) {
    const norm = (w.weight - minW) / span;
    const fontSize = Math.round(12 + norm * Math.min(34, Math.max(18, height * 0.14)));
    const boxWidth = Math.max(18, w.text.length * fontSize * 0.6 + 8);
    const boxHeight = fontSize * 1.18;

    let bestX = cx;
    let bestY = cy;
    let found = false;

    for (let step = 0; step < 320; step++) {
      const t = step * 0.35;
      const rx = 2.4 * t * Math.cos(t);
      const ry = 1.6 * t * Math.sin(t);
      const px = cx + rx;
      const py = cy + ry;
      const left = px - boxWidth / 2;
      const right = px + boxWidth / 2;
      const top = py - boxHeight / 2;
      const bottom = py + boxHeight / 2;

      if (left < 6 || right > width - 6 || top < 6 || bottom > height - 6) continue;

      let collides = false;
      for (const p of placed) {
        if (
          left < p.x + p.boxWidth / 2 &&
          right > p.x - p.boxWidth / 2 &&
          top < p.y + p.boxHeight / 2 &&
          bottom > p.y - p.boxHeight / 2
        ) {
          collides = true;
          break;
        }
      }
      if (!collides) {
        bestX = px;
        bestY = py;
        found = true;
        break;
      }
    }

    if (found || placed.length === 0) {
      placed.push({
        ...w,
        x: bestX,
        y: bestY,
        fontSize,
        boxWidth,
        boxHeight
      });
    }
  }

  return placed;
}

export interface StreamStackLayer {
  readonly key: string;
  readonly points: readonly { readonly y0: number; readonly y1: number }[];
}

export function computeStreamgraphStacks(
  rows: readonly Record<string, unknown>[],
  keys: readonly string[]
): readonly StreamStackLayer[] {
  if (rows.length === 0 || keys.length === 0) return [];
  const totals = rows.map((r) =>
    keys.reduce((acc, k) => {
      const v = Number(r[k] ?? 0);
      return acc + (Number.isFinite(v) && v > 0 ? v : 0);
    }, 0)
  );

  const layers: { key: string; points: { y0: number; y1: number }[] }[] = keys.map((k) => ({
    key: k,
    points: []
  }));

  for (let i = 0; i < rows.length; i++) {
    const total = totals[i] ?? 0;
    let cursor = -total / 2; // silhouette centered baseline
    const row = rows[i]!;
    for (let kIdx = 0; kIdx < keys.length; kIdx++) {
      const raw = Number(row[keys[kIdx]!] ?? 0);
      const val = Number.isFinite(raw) && raw > 0 ? raw : 0;
      layers[kIdx]!.points.push({ y0: cursor, y1: cursor + val });
      cursor += val;
    }
  }

  return layers;
}

export type TilemapShape = "hexagon" | "circle" | "diamond" | "square";

export function computeTilemapCellPath(
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  shape: TilemapShape
): string {
  if (shape === "square") {
    return `M${(cx - rx).toFixed(1)},${(cy - ry).toFixed(1)}h${(rx * 2).toFixed(1)}v${(ry * 2).toFixed(1)}h${(-rx * 2).toFixed(1)}Z`;
  }
  if (shape === "diamond") {
    return `M${cx.toFixed(1)},${(cy - ry).toFixed(1)}L${(cx + rx).toFixed(1)},${cy.toFixed(1)}L${cx.toFixed(1)},${(cy + ry).toFixed(1)}L${(cx - rx).toFixed(1)},${cy.toFixed(1)}Z`;
  }
  if (shape === "circle") {
    const r = Math.min(rx, ry);
    return `M${(cx - r).toFixed(1)},${cy.toFixed(1)}a${r.toFixed(1)},${r.toFixed(1)} 0 1,0 ${(r * 2).toFixed(1)},0a${r.toFixed(1)},${r.toFixed(1)} 0 1,0 ${(-r * 2).toFixed(1)},0`;
  }
  // hexagon (pointy top)
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    pts.push(`${(cx + rx * Math.cos(angle)).toFixed(1)},${(cy + ry * Math.sin(angle)).toFixed(1)}`);
  }
  return `M${pts[0]}L${pts.slice(1).join("L")}Z`;
}

export interface GanttTaskInput {
  readonly id: string;
  readonly name: string;
  readonly start: string | number;
  readonly end: string | number;
  readonly progress?: number; // 0..1
  readonly parentId?: string;
  readonly milestone?: boolean;
  readonly dependency?: string | readonly string[];
  readonly assignee?: string;
  readonly resource?: string;
  readonly color?: string;
  readonly collapsed?: boolean;
}

export interface FlattenedGanttTask {
  readonly task: GanttTaskInput;
  readonly startMs: number;
  readonly endMs: number;
  readonly depth: number;
  readonly rowIndex: number;
  readonly hasChildren: boolean;
  readonly isCollapsed: boolean;
}

function toTimestampMs(v: string | number): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const t = Date.parse(String(v));
  return Number.isFinite(t) ? t : 0;
}

export function flattenGanttTasks(
  tasks: readonly GanttTaskInput[],
  collapsedIds: ReadonlySet<string> = new Set()
): {
  readonly rows: readonly FlattenedGanttTask[];
  readonly minMs: number;
  readonly maxMs: number;
} {
  const byParent = new Map<string | null, GanttTaskInput[]>();
  const idSet = new Set(tasks.map((t) => t.id));
  for (const t of tasks) {
    const pid = t.parentId && idSet.has(t.parentId) ? t.parentId : null;
    const list = byParent.get(pid) ?? [];
    list.push(t);
    byParent.set(pid, list);
  }

  const rows: FlattenedGanttTask[] = [];
  let minMs = Infinity;
  let maxMs = -Infinity;

  function visit(parentId: string | null, depth: number): void {
    const list = byParent.get(parentId) ?? [];
    for (const t of list) {
      const startMs = toTimestampMs(t.start);
      const endMs = Math.max(startMs, toTimestampMs(t.end));
      if (startMs < minMs) minMs = startMs;
      if (endMs > maxMs) maxMs = endMs;
      const children = byParent.get(t.id) ?? [];
      const hasChildren = children.length > 0;
      const isCollapsed = collapsedIds.has(t.id) || Boolean(t.collapsed && !collapsedIds.has(`!${t.id}`));
      rows.push({
        task: t,
        startMs,
        endMs,
        depth,
        rowIndex: rows.length,
        hasChildren,
        isCollapsed
      });
      if (hasChildren && !isCollapsed) {
        visit(t.id, depth + 1);
      }
    }
  }

  visit(null, 0);
  if (!Number.isFinite(minMs)) {
    minMs = Date.now();
    maxMs = minMs + 86_400_000 * 7;
  } else if (maxMs <= minMs) {
    maxMs = minMs + 86_400_000;
  }

  return { rows, minMs, maxMs };
}

export interface GanttResourceTaskItem {
  readonly task: GanttTaskInput;
  readonly startMs: number;
  readonly endMs: number;
  readonly laneIndex: number;
}

export interface GanttResourceRow {
  readonly resource: string;
  readonly rowIndex: number;
  readonly laneCount: number;
  readonly items: readonly GanttResourceTaskItem[];
}

export function groupGanttTasksByResource(
  tasks: readonly GanttTaskInput[],
  options?: { readonly fallbackLabel?: string }
): {
  readonly rows: readonly GanttResourceRow[];
  readonly minMs: number;
  readonly maxMs: number;
} {
  const fallback = options?.fallbackLabel ?? "Unassigned";
  const byRes = new Map<string, { task: GanttTaskInput; startMs: number; endMs: number }[]>();
  let minMs = Infinity;
  let maxMs = -Infinity;

  for (const t of tasks) {
    const startMs = toTimestampMs(t.start);
    const endMs = Math.max(startMs, toTimestampMs(t.end));
    if (startMs < minMs) minMs = startMs;
    if (endMs > maxMs) maxMs = endMs;
    const key = (t.resource ?? t.assignee ?? "").trim() || fallback;
    const list = byRes.get(key) ?? [];
    list.push({ task: t, startMs, endMs });
    byRes.set(key, list);
  }

  if (!Number.isFinite(minMs)) {
    minMs = Date.now();
    maxMs = minMs + 86_400_000 * 7;
  } else if (maxMs <= minMs) {
    maxMs = minMs + 86_400_000;
  }

  const rows: GanttResourceRow[] = [];
  for (const [resource, entries] of byRes.entries()) {
    const sorted = [...entries].sort((a, b) => a.startMs - b.startMs);
    const laneEnds: number[] = [];
    const items: GanttResourceTaskItem[] = [];
    for (const entry of sorted) {
      let laneIndex = laneEnds.findIndex((endT) => endT <= entry.startMs);
      if (laneIndex === -1) {
        laneIndex = laneEnds.length;
        laneEnds.push(entry.endMs);
      } else {
        laneEnds[laneIndex] = entry.endMs;
      }
      items.push({
        task: entry.task,
        startMs: entry.startMs,
        endMs: entry.endMs,
        laneIndex
      });
    }
    rows.push({
      resource,
      rowIndex: rows.length,
      laneCount: Math.max(1, laneEnds.length),
      items
    });
  }

  return { rows, minMs, maxMs };
}

export interface GanttTimeColumn {
  readonly startMs: number;
  readonly endMs: number;
  readonly label: string;
}

export function buildGanttTimeColumns(
  minMs: number,
  maxMs: number,
  maxSubColumns = 10
): {
  readonly superColumns: readonly GanttTimeColumn[];
  readonly subColumns: readonly GanttTimeColumn[];
} {
  const spanMs = Math.max(1, maxMs - minMs);
  const subCount = Math.max(3, Math.min(maxSubColumns, Math.round(maxSubColumns)));
  const subStep = spanMs / subCount;
  const subColumns: GanttTimeColumn[] = [];
  for (let i = 0; i < subCount; i++) {
    const s = minMs + i * subStep;
    const e = minMs + (i + 1) * subStep;
    const d = new Date(s);
    const label =
      spanMs <= 2 * 86_400_000
        ? `${String(d.getUTCHours()).padStart(2, "0")}:00`
        : `${d.toLocaleString("en-US", { month: "short", timeZone: "UTC" })} ${d.getUTCDate()}`;
    subColumns.push({ startMs: s, endMs: e, label });
  }

  const superColumns: GanttTimeColumn[] = [];
  const DAY = 86_400_000;
  if (spanMs <= 21 * DAY) {
    // Group by weeks (7-day buckets)
    const weekMs = 7 * DAY;
    let cur = minMs;
    let wkIdx = 1;
    while (cur < maxMs - 1) {
      const next = Math.min(maxMs, cur + weekMs);
      const d = new Date(cur);
      const m = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
      superColumns.push({
        startMs: cur,
        endMs: next,
        label: `W${wkIdx} · ${m} ${d.getUTCDate()}`
      });
      cur = next;
      wkIdx++;
    }
  } else {
    // Group by UTC calendar months
    let cur = minMs;
    while (cur < maxMs - 1) {
      const d = new Date(cur);
      const nextMonthStart = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1);
      const next = Math.min(maxMs, nextMonthStart);
      const m = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
      superColumns.push({
        startMs: cur,
        endMs: next,
        label: `${m} ${d.getUTCFullYear()}`
      });
      cur = next;
    }
  }

  return { superColumns, subColumns };
}

export type RegressionModelType = "linear" | "polynomial" | "exponential" | "logarithmic";

export interface RegressionResult {
  readonly model: RegressionModelType;
  readonly coefficients: readonly number[];
  readonly rSquared: number;
  readonly equation: string;
  readonly predict: (x: number) => number;
  readonly curvePoints: readonly { readonly x: number; readonly y: number }[];
}

function solveLinearSystem(matrix: number[][], rhs: number[]): number[] {
  const n = rhs.length;
  const aug: number[][] = matrix.map((row, i) => [...row, rhs[i] ?? 0]);

  for (let col = 0; col < n; col++) {
    let pivotRow = col;
    let maxAbs = Math.abs(aug[col]?.[col] ?? 0);
    for (let row = col + 1; row < n; row++) {
      const candidate = Math.abs(aug[row]?.[col] ?? 0);
      if (candidate > maxAbs) {
        maxAbs = candidate;
        pivotRow = row;
      }
    }
    if (pivotRow !== col) {
      const tmp = aug[col]!;
      aug[col] = aug[pivotRow]!;
      aug[pivotRow] = tmp;
    }
    const pivot = aug[col]?.[col] ?? 0;
    if (Math.abs(pivot) < 1e-12) continue;

    for (let j = col; j <= n; j++) {
      aug[col]![j] = (aug[col]?.[j] ?? 0) / pivot;
    }
    for (let row = 0; row < n; row++) {
      if (row === col) continue;
      const factor = aug[row]?.[col] ?? 0;
      if (factor === 0) continue;
      for (let j = col; j <= n; j++) {
        aug[row]![j] = (aug[row]?.[j] ?? 0) - factor * (aug[col]?.[j] ?? 0);
      }
    }
  }

  return aug.map((row) => {
    const v = row[n] ?? 0;
    return Number.isFinite(v) ? v : 0;
  });
}

function fitLeastSquaresLine(xs: readonly number[], ys: readonly number[]): [number, number] {
  const n = xs.length;
  if (n === 0) return [0, 0];
  if (n === 1) return [ys[0] ?? 0, 0];
  let sumX = 0;
  let sumY = 0;
  for (let i = 0; i < n; i++) {
    sumX += xs[i] ?? 0;
    sumY += ys[i] ?? 0;
  }
  const meanX = sumX / n;
  const meanY = sumY / n;
  let num = 0;
  let den = 0;
  for (let i = 0; i < n; i++) {
    const dx = (xs[i] ?? 0) - meanX;
    num += dx * ((ys[i] ?? 0) - meanY);
    den += dx * dx;
  }
  const slope = Math.abs(den) < 1e-12 ? 0 : num / den;
  const intercept = meanY - slope * meanX;
  return [intercept, slope];
}

export function computeRegressionCurve(
  points: readonly { readonly x: number; readonly y: number }[],
  opts?: {
    readonly model?: RegressionModelType;
    readonly degree?: number;
    readonly sampleCount?: number;
    readonly domain?: readonly [number, number];
  }
): RegressionResult {
  const model = opts?.model ?? "linear";
  const degree = Math.max(1, Math.min(6, Math.round(opts?.degree ?? 2)));
  const sampleCount = Math.max(8, Math.min(240, Math.round(opts?.sampleCount ?? 64)));
  const valid = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));

  if (valid.length === 0) {
    return {
      model,
      coefficients: [0, 0],
      rSquared: 0,
      equation: "y = 0",
      predict: () => 0,
      curvePoints: []
    };
  }

  let predict: (x: number) => number;
  let coefficients: number[];
  let equation: string;

  if (model === "exponential") {
    const pos = valid.filter((p) => p.y > 0);
    const usePts = pos.length >= 2 ? pos : valid;
    const xs = usePts.map((p) => p.x);
    const lnYs = usePts.map((p) => Math.log(Math.max(1e-9, Math.abs(p.y))));
    const [lnA, b] = fitLeastSquaresLine(xs, lnYs);
    const a = Math.exp(lnA);
    coefficients = [a, b];
    predict = (x) => a * Math.exp(b * x);
    equation = `y = ${a.toFixed(2)}·e^(${b.toFixed(3)}x)`;
  } else if (model === "logarithmic") {
    const pos = valid.filter((p) => p.x > 0);
    const usePts = pos.length >= 2 ? pos : valid;
    const lnXs = usePts.map((p) => Math.log(Math.max(1e-9, Math.abs(p.x))));
    const ys = usePts.map((p) => p.y);
    const [a, b] = fitLeastSquaresLine(lnXs, ys);
    coefficients = [a, b];
    predict = (x) => a + b * Math.log(Math.max(1e-9, Math.abs(x)));
    const sign = b >= 0 ? "+" : "-";
    equation = `y = ${a.toFixed(2)} ${sign} ${Math.abs(b).toFixed(2)}·ln(x)`;
  } else if (model === "polynomial") {
    const m = degree + 1;
    const xtx: number[][] = Array.from({ length: m }, () => Array.from({ length: m }, () => 0));
    const xty: number[] = Array.from({ length: m }, () => 0);
    for (const p of valid) {
      const xp: number[] = [1];
      for (let k = 1; k < 2 * m; k++) {
        xp.push((xp[k - 1] ?? 1) * p.x);
      }
      for (let r = 0; r < m; r++) {
        for (let c = 0; c < m; c++) {
          xtx[r]![c] = (xtx[r]?.[c] ?? 0) + (xp[r + c] ?? 0);
        }
        xty[r] = (xty[r] ?? 0) + p.y * (xp[r] ?? 0);
      }
    }
    coefficients = solveLinearSystem(xtx, xty);
    predict = (x) => {
      let acc = 0;
      let xPow = 1;
      for (const c of coefficients) {
        acc += c * xPow;
        xPow *= x;
      }
      return acc;
    };
    const terms = coefficients
      .map((c, idx) => {
        if (idx === 0) return c.toFixed(2);
        const sign = c >= 0 ? "+" : "-";
        const absC = Math.abs(c).toFixed(idx >= 2 ? 3 : 2);
        return idx === 1 ? `${sign} ${absC}x` : `${sign} ${absC}x^${idx}`;
      })
      .join(" ");
    equation = `y = ${terms}`;
  } else {
    const [a, b] = fitLeastSquaresLine(
      valid.map((p) => p.x),
      valid.map((p) => p.y)
    );
    coefficients = [a, b];
    predict = (x) => a + b * x;
    const sign = b >= 0 ? "+" : "-";
    equation = `y = ${b.toFixed(2)}x ${sign} ${Math.abs(a).toFixed(2)}`;
  }

  const meanY = valid.reduce((acc, p) => acc + p.y, 0) / valid.length;
  let ssTot = 0;
  let ssRes = 0;
  for (const p of valid) {
    const pred = predict(p.x);
    ssTot += (p.y - meanY) ** 2;
    ssRes += (p.y - pred) ** 2;
  }
  const rSquared = ssTot < 1e-12 ? 1 : Math.max(0, Math.min(1, 1 - ssRes / ssTot));

  let minX = opts?.domain?.[0] ?? Infinity;
  let maxX = opts?.domain?.[1] ?? -Infinity;
  if (!opts?.domain) {
    for (const p of valid) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
    }
  }
  if (model === "logarithmic" && minX <= 0) {
    minX = Math.max(1e-3, Math.min(...valid.filter((p) => p.x > 0).map((p) => p.x), 0.1));
  }
  const spanX = maxX - minX;
  const curvePoints: { readonly x: number; readonly y: number }[] = [];
  if (spanX <= 0) {
    curvePoints.push({ x: minX, y: predict(minX) });
  } else {
    for (let i = 0; i < sampleCount; i++) {
      const x = minX + (i / (sampleCount - 1)) * spanX;
      const y = predict(x);
      if (Number.isFinite(y)) {
        curvePoints.push({ x, y });
      }
    }
  }

  return { model, coefficients, rSquared, equation, predict, curvePoints };
}

export interface HexbinCell<T = unknown> {
  readonly q: number;
  readonly r: number;
  readonly cx: number;
  readonly cy: number;
  readonly count: number;
  readonly totalWeight: number;
  readonly points: readonly T[];
  readonly path: string;
}

export function buildHexagonPath(cx: number, cy: number, radius: number): string {
  const verts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    const vx = cx + radius * Math.cos(angle);
    const vy = cy + radius * Math.sin(angle);
    verts.push(`${i === 0 ? "M" : "L"}${vx.toFixed(2)},${vy.toFixed(2)}`);
  }
  verts.push("Z");
  return verts.join(" ");
}

export function computeHexbinLayout<T>(
  items: readonly T[],
  opts: {
    readonly getX: (item: T, index: number) => number;
    readonly getY: (item: T, index: number) => number;
    readonly getWeight?: (item: T, index: number) => number;
    readonly radius?: number;
    readonly originX?: number;
    readonly originY?: number;
  }
): {
  readonly cells: readonly HexbinCell<T>[];
  readonly maxCount: number;
  readonly maxWeight: number;
  readonly radius: number;
} {
  const radius = Math.max(4, opts.radius ?? 18);
  const ox = opts.originX ?? 0;
  const oy = opts.originY ?? 0;
  const sqrt3 = Math.sqrt(3);

  const buckets = new Map<
    string,
    { q: number; r: number; count: number; totalWeight: number; points: T[] }
  >();

  items.forEach((item, index) => {
    const px = opts.getX(item, index) - ox;
    const py = opts.getY(item, index) - oy;
    if (!Number.isFinite(px) || !Number.isFinite(py)) return;

    // Pointy-top pixel-to-axial conversion + cube rounding
    const qFrac = ((sqrt3 / 3) * px - (1 / 3) * py) / radius;
    const rFrac = ((2 / 3) * py) / radius;
    const sFrac = -qFrac - rFrac;

    let qRound = Math.round(qFrac);
    let rRound = Math.round(rFrac);
    const sRound = Math.round(sFrac);

    const qDiff = Math.abs(qRound - qFrac);
    const rDiff = Math.abs(rRound - rFrac);
    const sDiff = Math.abs(sRound - sFrac);

    if (qDiff > rDiff && qDiff > sDiff) {
      qRound = -rRound - sRound;
    } else if (rDiff > sDiff) {
      rRound = -qRound - sRound;
    }

    const key = `${qRound}:${rRound}`;
    const w = opts.getWeight ? opts.getWeight(item, index) : 1;
    const weight = Number.isFinite(w) ? w : 1;
    const existing = buckets.get(key);
    if (existing) {
      existing.count += 1;
      existing.totalWeight += weight;
      existing.points.push(item);
    } else {
      buckets.set(key, {
        q: qRound,
        r: rRound,
        count: 1,
        totalWeight: weight,
        points: [item]
      });
    }
  });

  let maxCount = 0;
  let maxWeight = 0;
  const cells: HexbinCell<T>[] = [];
  for (const b of buckets.values()) {
    const cx = ox + radius * sqrt3 * (b.q + b.r / 2);
    const cy = oy + radius * 1.5 * b.r;
    if (b.count > maxCount) maxCount = b.count;
    if (b.totalWeight > maxWeight) maxWeight = b.totalWeight;
    cells.push({
      q: b.q,
      r: b.r,
      cx,
      cy,
      count: b.count,
      totalWeight: b.totalWeight,
      points: b.points,
      path: buildHexagonPath(cx, cy, radius * 0.94)
    });
  }

  return { cells, maxCount, maxWeight, radius };
}

export interface Projected3DPoint {
  readonly sx: number;
  readonly sy: number;
  readonly depth: number;
}

export interface Projector3D {
  readonly project: (nx: number, ny: number, nz: number) => Projected3DPoint;
  readonly boxCorners: readonly Projected3DPoint[];
  readonly backEdges: readonly [Projected3DPoint, Projected3DPoint][];
  readonly frontEdges: readonly [Projected3DPoint, Projected3DPoint][];
}

/**
 * Orthographic 3D box projector for normalized coordinates `(nx, ny, nz)` in `[0, 1]`,
 * where `nx` and `ny` span the horizontal floor plane and `nz` is vertical elevation.
 */
export function create3DProjector(opts: {
  readonly centerX: number;
  readonly centerY: number;
  readonly scale: number;
  readonly yawDeg?: number;
  readonly pitchDeg?: number;
  readonly verticalRatio?: number;
}): Projector3D {
  const yaw = ((opts.yawDeg ?? -38) * Math.PI) / 180;
  const pitch = ((opts.pitchDeg ?? 26) * Math.PI) / 180;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);
  const vRatio = opts.verticalRatio ?? 0.82;
  const s = opts.scale;

  const project = (nx: number, ny: number, nz: number): Projected3DPoint => {
    const x = nx - 0.5;
    const y = ny - 0.5;
    const z = (nz - 0.5) * vRatio;

    const rx = x * cosY - y * sinY;
    const ry = x * sinY + y * cosY;

    const screenX = opts.centerX + rx * s;
    const screenY = opts.centerY + (ry * sinP - z * cosP) * s;
    const depth = -(ry * cosP + z * sinP);
    return { sx: screenX, sy: screenY, depth };
  };

  // 8 unit cube vertices: bit0=nx, bit1=ny, bit2=nz
  const corners: Projected3DPoint[] = [
    project(0, 0, 0),
    project(1, 0, 0),
    project(0, 1, 0),
    project(1, 1, 0),
    project(0, 0, 1),
    project(1, 0, 1),
    project(0, 1, 1),
    project(1, 1, 1)
  ];

  const edgePairs: readonly [number, number][] = [
    [0, 1],
    [0, 2],
    [1, 3],
    [2, 3],
    [4, 5],
    [4, 6],
    [5, 7],
    [6, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7]
  ];

  // Nearest corner sits strictly in front of the unit volume; the other 9 edges lie on back faces & silhouette
  let nearestIdx = 0;
  let minDepth = Infinity;
  corners.forEach((c, idx) => {
    if (c.depth < minDepth) {
      minDepth = c.depth;
      nearestIdx = idx;
    }
  });

  const backEdges: [Projected3DPoint, Projected3DPoint][] = [];
  const frontEdges: [Projected3DPoint, Projected3DPoint][] = [];
  for (const [a, b] of edgePairs) {
    const pa = corners[a]!;
    const pb = corners[b]!;
    if (a === nearestIdx || b === nearestIdx) {
      frontEdges.push([pa, pb]);
    } else {
      backEdges.push([pa, pb]);
    }
  }

  return { project, boxCorners: corners, backEdges, frontEdges };
}

export interface GlobeProjectedPoint {
  readonly sx: number;
  readonly sy: number;
  readonly visible: boolean;
  readonly cosC: number;
}

export function projectGlobePoint(
  lonDeg: number,
  latDeg: number,
  opts: {
    readonly cx: number;
    readonly cy: number;
    readonly radius: number;
    readonly centerLonDeg?: number;
    readonly centerLatDeg?: number;
    readonly altitudeRatio?: number;
  }
): GlobeProjectedPoint {
  const deg2rad = Math.PI / 180;
  const lam = lonDeg * deg2rad;
  const phi = latDeg * deg2rad;
  const lam0 = (opts.centerLonDeg ?? 15) * deg2rad;
  const phi0 = (opts.centerLatDeg ?? 20) * deg2rad;
  const r = opts.radius * (1 + (opts.altitudeRatio ?? 0));

  const sinPhi = Math.sin(phi);
  const cosPhi = Math.cos(phi);
  const sinPhi0 = Math.sin(phi0);
  const cosPhi0 = Math.cos(phi0);
  const dLam = lam - lam0;
  const cosDLam = Math.cos(dLam);
  const sinDLam = Math.sin(dLam);

  const cosC = sinPhi0 * sinPhi + cosPhi0 * cosPhi * cosDLam;
  const sx = opts.cx + r * cosPhi * sinDLam;
  const sy = opts.cy - r * (cosPhi0 * sinPhi - sinPhi0 * cosPhi * cosDLam);

  return {
    sx,
    sy,
    visible: cosC >= -0.02,
    cosC
  };
}

export function globeGreatCircleArc(
  fromLonLat: readonly [number, number],
  toLonLat: readonly [number, number],
  opts: {
    readonly cx: number;
    readonly cy: number;
    readonly radius: number;
    readonly centerLonDeg?: number;
    readonly centerLatDeg?: number;
    readonly maxAltitudeRatio?: number;
    readonly steps?: number;
  }
): readonly GlobeProjectedPoint[] {
  const deg2rad = Math.PI / 180;
  const rad2deg = 180 / Math.PI;
  const steps = Math.max(8, Math.min(96, opts.steps ?? 28));
  const maxAlt = opts.maxAltitudeRatio ?? 0.16;

  const toVec = (lonD: number, latD: number): [number, number, number] => {
    const lo = lonD * deg2rad;
    const la = latD * deg2rad;
    return [Math.cos(la) * Math.cos(lo), Math.cos(la) * Math.sin(lo), Math.sin(la)];
  };

  const v0 = toVec(fromLonLat[0], fromLonLat[1]);
  const v1 = toVec(toLonLat[0], toLonLat[1]);
  const dot = Math.max(-1, Math.min(1, v0[0] * v1[0] + v0[1] * v1[1] + v0[2] * v1[2]));
  const omega = Math.acos(dot);
  const sinOmega = Math.sin(omega);

  const out: GlobeProjectedPoint[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let vx: number;
    let vy: number;
    let vz: number;
    if (sinOmega < 1e-6) {
      vx = v0[0] * (1 - t) + v1[0] * t;
      vy = v0[1] * (1 - t) + v1[1] * t;
      vz = v0[2] * (1 - t) + v1[2] * t;
    } else {
      const a = Math.sin((1 - t) * omega) / sinOmega;
      const b = Math.sin(t * omega) / sinOmega;
      vx = a * v0[0] + b * v1[0];
      vy = a * v0[1] + b * v1[1];
      vz = a * v0[2] + b * v1[2];
    }
    const len = Math.hypot(vx, vy, vz) || 1;
    const lat = Math.asin(vz / len) * rad2deg;
    const lon = Math.atan2(vy / len, vx / len) * rad2deg;
    const lift = Math.sin(Math.PI * t) * maxAlt;
    out.push(
      projectGlobePoint(lon, lat, {
        cx: opts.cx,
        cy: opts.cy,
        radius: opts.radius,
        ...(opts.centerLonDeg !== undefined ? { centerLonDeg: opts.centerLonDeg } : {}),
        ...(opts.centerLatDeg !== undefined ? { centerLatDeg: opts.centerLatDeg } : {}),
        altitudeRatio: lift
      })
    );
  }
  return out;
}

export interface StreamlineTrail {
  readonly points: readonly { readonly x: number; readonly y: number; readonly speed: number }[];
  readonly meanSpeed: number;
}

export function computeStreamlineTrails(opts: {
  readonly width: number;
  readonly height: number;
  readonly cols?: number;
  readonly rows?: number;
  readonly steps?: number;
  readonly stepSize?: number;
  readonly sampleVelocity: (nx: number, ny: number) => readonly [number, number];
}): {
  readonly trails: readonly StreamlineTrail[];
  readonly maxSpeed: number;
} {
  const cols = Math.max(4, opts.cols ?? 14);
  const rows = Math.max(3, opts.rows ?? 10);
  const steps = Math.max(4, opts.steps ?? 16);
  const stepSize = Math.max(2, opts.stepSize ?? Math.min(opts.width, opts.height) * 0.022);
  const w = Math.max(1, opts.width);
  const h = Math.max(1, opts.height);

  let maxSpeed = 0;
  const trails: StreamlineTrail[] = [];

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      // Stagger alternate rows for organic fluid coverage
      const jitterX = (r % 2) * 0.5;
      let px = ((c + 0.5 + jitterX * 0.5) / cols) * w;
      let py = ((r + 0.5) / rows) * h;

      const pts: { readonly x: number; readonly y: number; readonly speed: number }[] = [];
      let speedSum = 0;

      for (let s = 0; s < steps; s++) {
        if (px < 0 || px > w || py < 0 || py > h) break;
        const [vx, vy] = opts.sampleVelocity(px / w, py / h);
        const speed = Math.hypot(vx, vy);
        if (!Number.isFinite(speed) || speed < 1e-6) break;
        if (speed > maxSpeed) maxSpeed = speed;
        pts.push({ x: px, y: py, speed });
        speedSum += speed;

        const ux = vx / speed;
        const uy = vy / speed;
        const midX = px + ux * stepSize * 0.5;
        const midY = py + uy * stepSize * 0.5;
        const [mvx, mvy] = opts.sampleVelocity(
          Math.max(0, Math.min(1, midX / w)),
          Math.max(0, Math.min(1, midY / h))
        );
        const mSpeed = Math.hypot(mvx, mvy) || 1;
        px += (mvx / mSpeed) * stepSize;
        py += (mvy / mSpeed) * stepSize;
      }

      if (pts.length >= 2) {
        trails.push({
          points: pts,
          meanSpeed: speedSum / pts.length
        });
      }
    }
  }

  return { trails, maxSpeed: maxSpeed || 1 };
}

export interface ContourSegment {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
}

export interface ContourIsolineLevel {
  readonly level: number;
  readonly normalizedLevel: number;
  readonly segments: readonly ContourSegment[];
}

export interface ContourGridCell {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly value: number;
  readonly normalizedValue: number;
}

export interface ContourIsolineResult {
  readonly levels: readonly ContourIsolineLevel[];
  readonly cells: readonly ContourGridCell[];
  readonly minValue: number;
  readonly maxValue: number;
}

/**
 * Evaluates a 2D scalar field (either from explicit `(x, y, z)` samples via inverse-distance /
 * Gaussian interpolation or from `(x, y)` point-cloud density via 2D Gaussian KDE) and extracts
 * Marching-Squares contour isolines + smooth background grid cells in pixel space `[0..width] × [0..height]`.
 */
export function computeContourIsolines(opts: {
  readonly points: readonly {
    readonly x: number;
    readonly y: number;
    readonly z?: number;
  }[];
  readonly width: number;
  readonly height: number;
  readonly cols?: number;
  readonly rows?: number;
  readonly levelCount?: number;
  readonly mode?: "density" | "scalar";
}): ContourIsolineResult {
  const w = Math.max(1, opts.width);
  const h = Math.max(1, opts.height);
  const cols = Math.max(8, Math.min(64, opts.cols ?? 28));
  const rows = Math.max(8, Math.min(64, opts.rows ?? 22));
  const levelCount = Math.max(2, Math.min(16, opts.levelCount ?? 6));
  const pts = opts.points;

  if (pts.length === 0) {
    return { levels: [], cells: [], minValue: 0, maxValue: 1 };
  }

  const hasExplicitZ =
    opts.mode === "scalar" ||
    (opts.mode !== "density" && pts.some((p) => typeof p.z === "number" && Number.isFinite(p.z)));

  const sigmaX = w * 0.14;
  const sigmaY = h * 0.14;
  const inv2Sx2 = 1 / (2 * sigmaX * sigmaX);
  const inv2Sy2 = 1 / (2 * sigmaY * sigmaY);

  // Sample grid nodes (rows + 1) x (cols + 1)
  const nodeGrid: number[][] = [];
  let minVal = Infinity;
  let maxVal = -Infinity;

  for (let r = 0; r <= rows; r++) {
    const py = (r / rows) * h;
    const rowArr: number[] = [];
    for (let c = 0; c <= cols; c++) {
      const px = (c / cols) * w;
      let val = 0;
      if (hasExplicitZ) {
        let wSum = 0;
        let zSum = 0;
        for (const p of pts) {
          const dx = px - p.x;
          const dy = py - p.y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 0.25) {
            wSum = 1;
            zSum = p.z ?? 0;
            break;
          }
          const wt = Math.exp(-(dx * dx * inv2Sx2 * 1.4 + dy * dy * inv2Sy2 * 1.4)) + 1 / (1 + d2 * 0.01);
          wSum += wt;
          zSum += wt * (p.z ?? 0);
        }
        val = wSum > 0 ? zSum / wSum : 0;
      } else {
        let density = 0;
        for (const p of pts) {
          const dx = px - p.x;
          const dy = py - p.y;
          density += Math.exp(-(dx * dx * inv2Sx2 + dy * dy * inv2Sy2));
        }
        val = density;
      }
      if (val < minVal) minVal = val;
      if (val > maxVal) maxVal = val;
      rowArr.push(val);
    }
    nodeGrid.push(rowArr);
  }

  if (!Number.isFinite(minVal) || !Number.isFinite(maxVal) || maxVal <= minVal) {
    minVal = 0;
    maxVal = 1;
  }
  const span = maxVal - minVal || 1;

  const cellW = w / cols;
  const cellH = h / rows;
  const cells: ContourGridCell[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const v00 = nodeGrid[r]![c]!;
      const v10 = nodeGrid[r]![c + 1]!;
      const v11 = nodeGrid[r + 1]![c + 1]!;
      const v01 = nodeGrid[r + 1]![c]!;
      const avg = (v00 + v10 + v11 + v01) * 0.25;
      cells.push({
        x: c * cellW,
        y: r * cellH,
        width: cellW,
        height: cellH,
        value: avg,
        normalizedValue: Math.max(0, Math.min(1, (avg - minVal) / span))
      });
    }
  }

  const interp = (a: number, b: number, threshold: number): number => {
    const denom = b - a;
    if (Math.abs(denom) < 1e-9) return 0.5;
    return Math.max(0, Math.min(1, (threshold - a) / denom));
  };

  const levels: ContourIsolineLevel[] = [];
  for (let li = 1; li <= levelCount; li++) {
    const norm = li / (levelCount + 1);
    const threshold = minVal + norm * span;
    const segments: ContourSegment[] = [];

    for (let r = 0; r < rows; r++) {
      const y0 = r * cellH;
      const y1 = (r + 1) * cellH;
      for (let c = 0; c < cols; c++) {
        const x0 = c * cellW;
        const x1 = (c + 1) * cellW;

        // Corner ordering: tl (bit 3), tr (bit 2), br (bit 1), bl (bit 0)
        const tl = nodeGrid[r]![c]!;
        const tr = nodeGrid[r]![c + 1]!;
        const br = nodeGrid[r + 1]![c + 1]!;
        const bl = nodeGrid[r + 1]![c]!;

        const idx =
          (tl >= threshold ? 8 : 0) |
          (tr >= threshold ? 4 : 0) |
          (br >= threshold ? 2 : 0) |
          (bl >= threshold ? 1 : 0);

        if (idx === 0 || idx === 15) continue;

        const top: [number, number] = [x0 + interp(tl, tr, threshold) * cellW, y0];
        const right: [number, number] = [x1, y0 + interp(tr, br, threshold) * cellH];
        const bottom: [number, number] = [x0 + interp(bl, br, threshold) * cellW, y1];
        const left: [number, number] = [x0, y0 + interp(tl, bl, threshold) * cellH];

        const addSeg = (pA: [number, number], pB: [number, number]) => {
          segments.push({ x1: pA[0], y1: pA[1], x2: pB[0], y2: pB[1] });
        };

        switch (idx) {
          case 1:
          case 14:
            addSeg(left, bottom);
            break;
          case 2:
          case 13:
            addSeg(bottom, right);
            break;
          case 3:
          case 12:
            addSeg(left, right);
            break;
          case 4:
          case 11:
            addSeg(top, right);
            break;
          case 5: {
            const center = (tl + tr + br + bl) * 0.25;
            if (center >= threshold) {
              addSeg(left, top);
              addSeg(bottom, right);
            } else {
              addSeg(left, bottom);
              addSeg(top, right);
            }
            break;
          }
          case 6:
          case 9:
            addSeg(top, bottom);
            break;
          case 7:
          case 8:
            addSeg(left, top);
            break;
          case 10: {
            const center = (tl + tr + br + bl) * 0.25;
            if (center >= threshold) {
              addSeg(left, bottom);
              addSeg(top, right);
            } else {
              addSeg(left, top);
              addSeg(bottom, right);
            }
            break;
          }
        }
      }
    }

    levels.push({
      level: threshold,
      normalizedLevel: norm,
      segments
    });
  }

  return {
    levels,
    cells,
    minValue: minVal,
    maxValue: maxVal
  };
}

export interface ForceGraph3DNode extends GraphNodeInput {
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  readonly radius: number;
  readonly degree: number;
}

export interface ForceGraph3DLink extends GraphLinkInput {
  readonly sourceIndex: number;
  readonly targetIndex: number;
}

/**
 * Deterministic 3D force-directed graph layout in normalized `[0, 1]^3` coordinates.
 * Seeds vertices on a golden-angle Fibonacci sphere so SSR and terminal Braille remain 100% deterministic.
 */
export function computeForceGraph3DLayout(
  nodes: readonly GraphNodeInput[],
  links: readonly GraphLinkInput[],
  iterations = 75
): {
  readonly nodes: readonly ForceGraph3DNode[];
  readonly links: readonly ForceGraph3DLink[];
} {
  if (nodes.length === 0) return { nodes: [], links: [] };

  const degreeMap = new Map<string, number>();
  for (const n of nodes) degreeMap.set(n.id, 0);
  for (const l of links) {
    degreeMap.set(l.source, (degreeMap.get(l.source) ?? 0) + 1);
    degreeMap.set(l.target, (degreeMap.get(l.target) ?? 0) + 1);
  }

  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  const count = nodes.length;

  const state = nodes.map((n, i) => {
    const ySphere = count === 1 ? 0 : 1 - ((i + 0.5) / count) * 2;
    const rSphere = Math.sqrt(Math.max(0, 1 - ySphere * ySphere));
    const theta = goldenAngle * i;
    const deg = degreeMap.get(n.id) ?? 0;
    const radius = Math.max(5, Math.min(18, 5.5 + Math.sqrt(Math.max(1, n.value ?? deg + 1)) * 2.2));
    return {
      ...n,
      degree: deg,
      radius,
      x: 0.5 + Math.cos(theta) * rSphere * 0.34,
      y: 0.5 + Math.sin(theta) * rSphere * 0.34,
      z: 0.5 + ySphere * 0.34,
      vx: 0,
      vy: 0,
      vz: 0
    };
  });

  const idxMap = new Map<string, number>();
  state.forEach((n, idx) => idxMap.set(n.id, idx));

  const validLinks: ForceGraph3DLink[] = [];
  for (const l of links) {
    const si = idxMap.get(l.source);
    const ti = idxMap.get(l.target);
    if (si !== undefined && ti !== undefined && si !== ti) {
      validLinks.push({ ...l, sourceIndex: si, targetIndex: ti });
    }
  }

  const k = Math.cbrt(1 / Math.max(1, count)) * 0.42;

  for (let iter = 0; iter < iterations; iter++) {
    const alpha = 1 - iter / iterations;

    for (let i = 0; i < count; i++) {
      const a = state[i]!;
      for (let j = i + 1; j < count; j++) {
        const b = state[j]!;
        let dx = a.x - b.x;
        let dy = a.y - b.y;
        let dz = a.z - b.z;
        let dist = Math.hypot(dx, dy, dz);
        if (dist < 1e-4) {
          dx = 0.01 * ((i % 3) - 1 || 1);
          dy = 0.01 * ((j % 3) - 1 || 1);
          dz = 0.01;
          dist = Math.hypot(dx, dy, dz);
        }
        const rep = ((k * k) / dist) * 0.045;
        const fx = (dx / dist) * rep * alpha;
        const fy = (dy / dist) * rep * alpha;
        const fz = (dz / dist) * rep * alpha;
        a.vx += fx;
        a.vy += fy;
        a.vz += fz;
        b.vx -= fx;
        b.vy -= fy;
        b.vz -= fz;
      }
    }

    for (const lk of validLinks) {
      const a = state[lk.sourceIndex]!;
      const b = state[lk.targetIndex]!;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dz = b.z - a.z;
      const dist = Math.hypot(dx, dy, dz) || 1e-4;
      const att = ((dist - k * 0.85) / k) * 0.032 * alpha;
      const fx = (dx / dist) * att;
      const fy = (dy / dist) * att;
      const fz = (dz / dist) * att;
      a.vx += fx;
      a.vy += fy;
      a.vz += fz;
      b.vx -= fx;
      b.vy -= fy;
      b.vz -= fz;
    }

    for (const n of state) {
      n.vx += (0.5 - n.x) * 0.035 * alpha;
      n.vy += (0.5 - n.y) * 0.035 * alpha;
      n.vz += (0.5 - n.z) * 0.035 * alpha;
      n.x = Math.max(0.06, Math.min(0.94, n.x + n.vx));
      n.y = Math.max(0.06, Math.min(0.94, n.y + n.vy));
      n.z = Math.max(0.06, Math.min(0.94, n.z + n.vz));
      n.vx *= 0.6;
      n.vy *= 0.6;
      n.vz *= 0.6;
    }
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const n of state) {
    if (n.x < minX) minX = n.x;
    if (n.x > maxX) maxX = n.x;
    if (n.y < minY) minY = n.y;
    if (n.y > maxY) maxY = n.y;
    if (n.z < minZ) minZ = n.z;
    if (n.z > maxZ) maxZ = n.z;
  }

  const normCoord = (v: number, lo: number, hi: number) =>
    hi - lo < 1e-5 ? 0.5 : 0.12 + ((v - lo) / (hi - lo)) * 0.76;

  return {
    nodes: state.map((n) => ({
      id: n.id,
      ...(n.label !== undefined ? { label: n.label } : {}),
      ...(n.group !== undefined ? { group: n.group } : {}),
      ...(n.value !== undefined ? { value: n.value } : {}),
      ...(n.color !== undefined ? { color: n.color } : {}),
      nx: normCoord(n.x, minX, maxX),
      ny: normCoord(n.y, minY, maxY),
      nz: normCoord(n.z, minZ, maxZ),
      radius: n.radius,
      degree: n.degree
    })),
    links: validLinks
  };
}

export interface Extruded3DFace {
  readonly kind: "wall" | "roof";
  readonly pointsAttr: string;
  readonly depth: number;
  readonly shadeFactor: number;
}

/**
 * Projects a closed 2D footprint polygon (`ring` of `[nx, ny]` in `[0, 1]^2`) extruded from
 * `baseZ` to `topZ` into painter-sortable 3D SVG faces (facade walls + top roof cap).
 */
export function projectExtrudedPolygon3D(
  ring: readonly (readonly [number, number])[],
  baseZ: number,
  topZ: number,
  projector: Projector3D
): readonly Extruded3DFace[] {
  if (ring.length < 3) return [];
  // Strip duplicate closing vertex if present
  const first = ring[0]!;
  const last = ring[ring.length - 1]!;
  const verts =
    ring.length > 3 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-6
      ? ring.slice(0, -1)
      : ring;
  if (verts.length < 3) return [];

  const botPts = verts.map(([nx, ny]) => projector.project(nx, ny, baseZ));
  const topPts = verts.map(([nx, ny]) => projector.project(nx, ny, topZ));

  const faces: Extruded3DFace[] = [];

  if (Math.abs(topZ - baseZ) > 1e-4) {
    for (let i = 0; i < verts.length; i++) {
      const next = (i + 1) % verts.length;
      const b0 = botPts[i]!;
      const b1 = botPts[next]!;
      const t1 = topPts[next]!;
      const t0 = topPts[i]!;

      const v0 = verts[i]!;
      const v1 = verts[next]!;
      const edgeAngle = Math.atan2(v1[1] - v0[1], v1[0] - v0[0]);
      // Directional sun angle from top-left (-2.1 rad)
      const light = 0.72 + 0.2 * Math.cos(edgeAngle + 2.1);

      faces.push({
        kind: "wall",
        pointsAttr: [b0, b1, t1, t0].map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(" "),
        depth: (b0.depth + b1.depth + t1.depth + t0.depth) * 0.25,
        shadeFactor: light
      });
    }
  }

  const roofDepth =
    topPts.reduce((acc, p) => acc + p.depth, 0) / Math.max(1, topPts.length) - 0.002;
  faces.push({
    kind: "roof",
    pointsAttr: topPts.map((p) => `${p.sx.toFixed(1)},${p.sy.toFixed(1)}`).join(" "),
    depth: roofDepth,
    shadeFactor: 1.06
  });

  return faces;
}

/* ============================================================================
 * Waves 57–58: GraphTopologyDigest & Sugiyama Layered DAG Layout
 * ========================================================================== */
export interface GraphHubSummary {
  readonly id: string;
  readonly inDegree: number;
  readonly outDegree: number;
}

export interface GraphTopologyDigest {
  readonly nodeCount: number;
  readonly edgeCount: number;
  readonly componentCount: number;
  readonly isDag: boolean;
  readonly topHubs: readonly GraphHubSummary[];
}

export function computeGraphTopologyDigest(
  nodes: readonly GraphNodeInput[],
  links: readonly GraphLinkInput[]
): GraphTopologyDigest {
  const nodeIds = new Set<string>(nodes.map((n) => n.id));
  for (const l of links) {
    nodeIds.add(l.source);
    nodeIds.add(l.target);
  }
  const allIds = [...nodeIds];
  if (allIds.length === 0) {
    return {
      nodeCount: 0,
      edgeCount: 0,
      componentCount: 0,
      isDag: true,
      topHubs: []
    };
  }

  const inDeg = new Map<string, number>();
  const outDeg = new Map<string, number>();
  const undirected = new Map<string, string[]>();
  const directed = new Map<string, string[]>();

  for (const id of allIds) {
    inDeg.set(id, 0);
    outDeg.set(id, 0);
    undirected.set(id, []);
    directed.set(id, []);
  }

  let validEdges = 0;
  for (const l of links) {
    if (!nodeIds.has(l.source) || !nodeIds.has(l.target)) continue;
    validEdges++;
    outDeg.set(l.source, (outDeg.get(l.source) ?? 0) + 1);
    inDeg.set(l.target, (inDeg.get(l.target) ?? 0) + 1);
    undirected.get(l.source)!.push(l.target);
    undirected.get(l.target)!.push(l.source);
    directed.get(l.source)!.push(l.target);
  }

  // Connected components via BFS on undirected adjacency
  const visited = new Set<string>();
  let componentCount = 0;
  for (const id of allIds) {
    if (visited.has(id)) continue;
    componentCount++;
    const queue = [id];
    visited.add(id);
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const nb of undirected.get(cur) ?? []) {
        if (!visited.has(nb)) {
          visited.add(nb);
          queue.push(nb);
        }
      }
    }
  }

  // Cycle detection via Kahn's topological sort
  const tempIn = new Map<string, number>(inDeg);
  const ready: string[] = [];
  for (const [id, d] of tempIn.entries()) {
    if (d === 0) ready.push(id);
  }
  let processed = 0;
  while (ready.length > 0) {
    const u = ready.shift()!;
    processed++;
    for (const v of directed.get(u) ?? []) {
      const next = (tempIn.get(v) ?? 0) - 1;
      tempIn.set(v, next);
      if (next === 0) ready.push(v);
    }
  }
  const isDag = processed === allIds.length;

  const topHubs: GraphHubSummary[] = allIds
    .map((id) => ({
      id,
      inDegree: inDeg.get(id) ?? 0,
      outDegree: outDeg.get(id) ?? 0
    }))
    .sort((a, b) => b.inDegree + b.outDegree - (a.inDegree + a.outDegree) || a.id.localeCompare(b.id))
    .slice(0, 10);

  return {
    nodeCount: allIds.length,
    edgeCount: validEdges,
    componentCount,
    isDag,
    topHubs
  };
}

export interface DagNodeInput extends GraphNodeInput {
  readonly status?: "ok" | "running" | "warning" | "error";
  readonly durationMs?: number;
  readonly detail?: string;
}

export interface PositionedDagNode extends Omit<DagNodeInput, "x" | "y"> {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly layer: number;
  readonly order: number;
  readonly inDegree: number;
  readonly outDegree: number;
}

export interface PositionedDagEdge extends GraphLinkInput {
  readonly x1: number;
  readonly y1: number;
  readonly x2: number;
  readonly y2: number;
  readonly path: string;
  readonly reversed: boolean;
}

export interface SugiyamaDagLayoutOptions {
  readonly orientation?: "horizontal" | "vertical";
  readonly nodeWidth?: number;
  readonly nodeHeight?: number;
  readonly sweeps?: number;
}

export function sugiyamaDagLayout(
  nodes: readonly DagNodeInput[],
  links: readonly GraphLinkInput[],
  width: number,
  height: number,
  options?: SugiyamaDagLayoutOptions
): {
  readonly nodes: readonly PositionedDagNode[];
  readonly edges: readonly PositionedDagEdge[];
  readonly layerCount: number;
  readonly topology: GraphTopologyDigest;
} {
  const topology = computeGraphTopologyDigest(nodes, links);
  if (nodes.length === 0) {
    return { nodes: [], edges: [], layerCount: 0, topology };
  }

  const orientation = options?.orientation ?? "horizontal";
  const nodeW = options?.nodeWidth ?? (orientation === "horizontal" ? 116 : 108);
  const nodeH = options?.nodeHeight ?? (orientation === "horizontal" ? 42 : 38);
  const sweeps = Math.max(2, Math.min(12, options?.sweeps ?? 6));

  const nodeMap = new Map<string, DagNodeInput>();
  for (const n of nodes) nodeMap.set(n.id, n);

  // Build cycle-broken DAG edges via DFS coloring
  const rawAdj = new Map<string, string[]>();
  for (const n of nodes) rawAdj.set(n.id, []);
  for (const l of links) {
    if (nodeMap.has(l.source) && nodeMap.has(l.target) && l.source !== l.target) {
      rawAdj.get(l.source)!.push(l.target);
    }
  }

  const color = new Map<string, 0 | 1 | 2>();
  for (const n of nodes) color.set(n.id, 0);
  const backEdges = new Set<string>();

  const dfs = (u: string): void => {
    color.set(u, 1);
    for (const v of rawAdj.get(u) ?? []) {
      const c = color.get(v) ?? 0;
      if (c === 1) {
        backEdges.add(`${u}->${v}`);
      } else if (c === 0) {
        dfs(v);
      }
    }
    color.set(u, 2);
  };
  for (const n of nodes) {
    if ((color.get(n.id) ?? 0) === 0) dfs(n.id);
  }

  const dagOut = new Map<string, string[]>();
  const dagIn = new Map<string, string[]>();
  const inDeg = new Map<string, number>();
  const realIn = new Map<string, number>();
  const realOut = new Map<string, number>();
  for (const n of nodes) {
    dagOut.set(n.id, []);
    dagIn.set(n.id, []);
    inDeg.set(n.id, 0);
    realIn.set(n.id, 0);
    realOut.set(n.id, 0);
  }

  for (const l of links) {
    if (!nodeMap.has(l.source) || !nodeMap.has(l.target) || l.source === l.target) continue;
    realOut.set(l.source, (realOut.get(l.source) ?? 0) + 1);
    realIn.set(l.target, (realIn.get(l.target) ?? 0) + 1);
    const isBack = backEdges.has(`${l.source}->${l.target}`);
    const u = isBack ? l.target : l.source;
    const v = isBack ? l.source : l.target;
    dagOut.get(u)!.push(v);
    dagIn.get(v)!.push(u);
    inDeg.set(v, (inDeg.get(v) ?? 0) + 1);
  }

  // Longest-path layer assignment
  const layerOf = new Map<string, number>();
  const queue: string[] = [];
  for (const n of nodes) {
    layerOf.set(n.id, 0);
    if ((inDeg.get(n.id) ?? 0) === 0) queue.push(n.id);
  }
  if (queue.length === 0 && nodes[0]) queue.push(nodes[0].id);

  while (queue.length > 0) {
    const u = queue.shift()!;
    const uLayer = layerOf.get(u) ?? 0;
    for (const v of dagOut.get(u) ?? []) {
      if (uLayer + 1 > (layerOf.get(v) ?? 0)) {
        layerOf.set(v, uLayer + 1);
      }
      const next = (inDeg.get(v) ?? 0) - 1;
      inDeg.set(v, next);
      if (next === 0) queue.push(v);
    }
  }

  let maxLayer = 0;
  for (const l of layerOf.values()) {
    if (l > maxLayer) maxLayer = l;
  }
  const layerCount = maxLayer + 1;
  const layers: string[][] = Array.from({ length: layerCount }, () => []);
  for (const n of nodes) {
    layers[layerOf.get(n.id) ?? 0]!.push(n.id);
  }

  // Barycentric crossing minimization sweeps
  const orderOf = new Map<string, number>();
  const refreshOrders = (): void => {
    for (const layer of layers) {
      layer.forEach((id, idx) => orderOf.set(id, idx));
    }
  };
  refreshOrders();

  for (let sweep = 0; sweep < sweeps; sweep++) {
    if (sweep % 2 === 0) {
      for (let l = 1; l < layerCount; l++) {
        const cur = layers[l]!;
        cur.sort((a, b) => {
          const pa = (dagIn.get(a) ?? []).filter((p) => (layerOf.get(p) ?? 0) < l);
          const pb = (dagIn.get(b) ?? []).filter((p) => (layerOf.get(p) ?? 0) < l);
          const ba =
            pa.length > 0
              ? pa.reduce((acc, p) => acc + (orderOf.get(p) ?? 0), 0) / pa.length
              : orderOf.get(a) ?? 0;
          const bb =
            pb.length > 0
              ? pb.reduce((acc, p) => acc + (orderOf.get(p) ?? 0), 0) / pb.length
              : orderOf.get(b) ?? 0;
          return ba - bb;
        });
        refreshOrders();
      }
    } else {
      for (let l = layerCount - 2; l >= 0; l--) {
        const cur = layers[l]!;
        cur.sort((a, b) => {
          const ca = (dagOut.get(a) ?? []).filter((c) => (layerOf.get(c) ?? 0) > l);
          const cb = (dagOut.get(b) ?? []).filter((c) => (layerOf.get(c) ?? 0) > l);
          const ba =
            ca.length > 0
              ? ca.reduce((acc, c) => acc + (orderOf.get(c) ?? 0), 0) / ca.length
              : orderOf.get(a) ?? 0;
          const bb =
            cb.length > 0
              ? cb.reduce((acc, c) => acc + (orderOf.get(c) ?? 0), 0) / cb.length
              : orderOf.get(b) ?? 0;
          return ba - bb;
        });
        refreshOrders();
      }
    }
  }

  // Coordinate assignment inside plotBox [width x height]
  const safeW = Math.max(nodeW + 24, width);
  const safeH = Math.max(nodeH + 24, height);
  const maxNodesInLayer = Math.max(1, ...layers.map((l) => l.length));
  const effW =
    orientation === "horizontal"
      ? Math.min(nodeW, Math.max(54, (safeW - (layerCount - 1) * 28) / Math.max(1, layerCount)))
      : Math.min(nodeW, Math.max(60, (safeW - (maxNodesInLayer - 1) * 14) / maxNodesInLayer));
  const effH =
    orientation === "horizontal"
      ? Math.min(nodeH, Math.max(26, (safeH - (maxNodesInLayer - 1) * 12) / maxNodesInLayer))
      : Math.min(nodeH, Math.max(26, (safeH - (layerCount - 1) * 28) / Math.max(1, layerCount)));

  const positionedNodes: PositionedDagNode[] = [];
  const posById = new Map<string, PositionedDagNode>();

  for (let l = 0; l < layerCount; l++) {
    const col = layers[l]!;
    const count = col.length;
    for (let idx = 0; idx < count; idx++) {
      const id = col[idx]!;
      const raw = nodeMap.get(id)!;
      let cx: number;
      let cy: number;
      if (orientation === "horizontal") {
        cx =
          layerCount <= 1
            ? safeW / 2
            : effW / 2 + (l / (layerCount - 1)) * Math.max(0, safeW - effW);
        cy =
          count <= 1
            ? safeH / 2
            : effH / 2 + ((idx + 0.5) / count) * Math.max(0, safeH - effH);
      } else {
        cy =
          layerCount <= 1
            ? safeH / 2
            : effH / 2 + (l / (layerCount - 1)) * Math.max(0, safeH - effH);
        cx =
          count <= 1
            ? safeW / 2
            : effW / 2 + ((idx + 0.5) / count) * Math.max(0, safeW - effW);
      }
      const { x: _ox, y: _oy, ...rest } = raw;
      const pNode: PositionedDagNode = {
        ...rest,
        x: cx,
        y: cy,
        width: effW,
        height: effH,
        layer: l,
        order: idx,
        inDegree: realIn.get(id) ?? 0,
        outDegree: realOut.get(id) ?? 0
      };
      positionedNodes.push(pNode);
      posById.set(id, pNode);
    }
  }

  const edges: PositionedDagEdge[] = [];
  for (const l of links) {
    const s = posById.get(l.source);
    const t = posById.get(l.target);
    if (!s || !t) continue;
    const reversed = backEdges.has(`${l.source}->${l.target}`);
    let x1: number;
    let y1: number;
    let x2: number;
    let y2: number;
    let path: string;
    if (orientation === "horizontal") {
      const forward = t.x >= s.x;
      x1 = forward ? s.x + s.width / 2 : s.x - s.width / 2;
      y1 = s.y;
      x2 = forward ? t.x - t.width / 2 : t.x + t.width / 2;
      y2 = t.y;
      const mx = (x1 + x2) / 2;
      path = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${mx.toFixed(1)} ${y1.toFixed(1)}, ${mx.toFixed(1)} ${y2.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    } else {
      const forward = t.y >= s.y;
      x1 = s.x;
      y1 = forward ? s.y + s.height / 2 : s.y - s.height / 2;
      x2 = t.x;
      y2 = forward ? t.y - t.height / 2 : t.y + t.height / 2;
      const my = (y1 + y2) / 2;
      path = `M ${x1.toFixed(1)} ${y1.toFixed(1)} C ${x1.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${my.toFixed(1)}, ${x2.toFixed(1)} ${y2.toFixed(1)}`;
    }
    edges.push({
      ...l,
      x1,
      y1,
      x2,
      y2,
      path,
      reversed
    });
  }

  return {
    nodes: positionedNodes,
    edges,
    layerCount,
    topology
  };
}

export const dagLayout = sugiyamaDagLayout;

/* ============================================================================
 * Wave 65: Statistical & ML Evaluation Suite Math Primitives
 * (ROC / PR AUC + Optimal F1, Calibration Brier / ECE, Confusion Matrix)
 * ========================================================================== */
export interface BinaryClassificationSample {
  readonly label: number | boolean; // 1 / true for positive, 0 / false for negative
  readonly score: number; // predicted probability or score in [0, 1]
}

export interface RocPoint {
  readonly threshold: number;
  readonly fpr: number;
  readonly tpr: number;
}

export interface PrPoint {
  readonly threshold: number;
  readonly recall: number;
  readonly precision: number;
  readonly f1: number;
}

export interface RocPrMetricsResult {
  readonly rocCurve: readonly RocPoint[];
  readonly prCurve: readonly PrPoint[];
  readonly rocAuc: number;
  readonly prAuc: number;
  readonly bestThreshold: number;
  readonly bestF1: number;
  readonly bestPrecision: number;
  readonly bestRecall: number;
  readonly bestFpr: number;
  readonly positiveCount: number;
  readonly negativeCount: number;
}

export function computeRocPrMetrics(
  samples: readonly BinaryClassificationSample[]
): RocPrMetricsResult {
  if (samples.length === 0) {
    return {
      rocCurve: [
        { threshold: 1, fpr: 0, tpr: 0 },
        { threshold: 0, fpr: 1, tpr: 1 }
      ],
      prCurve: [
        { threshold: 1, recall: 0, precision: 1, f1: 0 },
        { threshold: 0, recall: 1, precision: 0, f1: 0 }
      ],
      rocAuc: 0.5,
      prAuc: 0,
      bestThreshold: 0.5,
      bestF1: 0,
      bestPrecision: 0,
      bestRecall: 0,
      bestFpr: 0,
      positiveCount: 0,
      negativeCount: 0
    };
  }

  const normalized = samples
    .map((s) => ({
      pos: s.label === true || s.label === 1 || Number(s.label) > 0,
      score: Number.isFinite(s.score) ? s.score : 0
    }))
    .sort((a, b) => b.score - a.score);

  let totalPos = 0;
  let totalNeg = 0;
  for (const s of normalized) {
    if (s.pos) totalPos++;
    else totalNeg++;
  }

  const rocCurve: RocPoint[] = [{ threshold: 1.0001, fpr: 0, tpr: 0 }];
  const prCurve: PrPoint[] = [{ threshold: 1.0001, recall: 0, precision: 1, f1: 0 }];

  let tp = 0;
  let fp = 0;
  let bestF1 = -1;
  let bestThreshold = 0.5;
  let bestPrecision = 0;
  let bestRecall = 0;
  let bestFpr = 0;

  for (let i = 0; i < normalized.length; i++) {
    const cur = normalized[i]!;
    if (cur.pos) tp++;
    else fp++;

    const next = normalized[i + 1];
    if (next && Math.abs(next.score - cur.score) < 1e-12) continue;

    const tpr = totalPos > 0 ? tp / totalPos : 0;
    const fpr = totalNeg > 0 ? fp / totalNeg : 0;
    const precision = tp + fp > 0 ? tp / (tp + fp) : 1;
    const recall = tpr;
    const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    rocCurve.push({ threshold: cur.score, fpr, tpr });
    prCurve.push({ threshold: cur.score, recall, precision, f1 });

    if (f1 > bestF1) {
      bestF1 = f1;
      bestThreshold = cur.score;
      bestPrecision = precision;
      bestRecall = recall;
      bestFpr = fpr;
    }
  }

  const lastRoc = rocCurve[rocCurve.length - 1]!;
  if (lastRoc.fpr < 1 || lastRoc.tpr < 1) {
    rocCurve.push({ threshold: 0, fpr: 1, tpr: 1 });
  }

  let rocAuc = 0;
  for (let i = 1; i < rocCurve.length; i++) {
    const prev = rocCurve[i - 1]!;
    const cur = rocCurve[i]!;
    rocAuc += (cur.fpr - prev.fpr) * ((prev.tpr + cur.tpr) / 2);
  }

  let prAuc = 0;
  for (let i = 1; i < prCurve.length; i++) {
    const prev = prCurve[i - 1]!;
    const cur = prCurve[i]!;
    prAuc += Math.max(0, cur.recall - prev.recall) * ((prev.precision + cur.precision) / 2);
  }

  return {
    rocCurve,
    prCurve,
    rocAuc: Number(Math.max(0, Math.min(1, rocAuc)).toFixed(4)),
    prAuc: Number(Math.max(0, Math.min(1, prAuc)).toFixed(4)),
    bestThreshold: Number(bestThreshold.toFixed(4)),
    bestF1: Number(Math.max(0, bestF1).toFixed(4)),
    bestPrecision: Number(bestPrecision.toFixed(4)),
    bestRecall: Number(bestRecall.toFixed(4)),
    bestFpr: Number(bestFpr.toFixed(4)),
    positiveCount: totalPos,
    negativeCount: totalNeg
  };
}

export interface CalibrationBin {
  readonly index: number;
  readonly binStart: number;
  readonly binEnd: number;
  readonly count: number;
  readonly meanPredicted: number;
  readonly empiricalRate: number;
  readonly gap: number;
}

export interface CalibrationMetricsResult {
  readonly bins: readonly CalibrationBin[];
  readonly nonEmptyBins: readonly CalibrationBin[];
  readonly brierScore: number;
  readonly ece: number;
  readonly sampleCount: number;
}

export function computeCalibrationBins(
  samples: readonly BinaryClassificationSample[],
  binCount = 10
): CalibrationMetricsResult {
  const k = Math.max(2, Math.min(25, Math.round(binCount)));
  const buckets = Array.from({ length: k }, (_, idx) => ({
    index: idx,
    binStart: idx / k,
    binEnd: (idx + 1) / k,
    count: 0,
    predSum: 0,
    posSum: 0
  }));

  if (samples.length === 0) {
    const emptyBins: CalibrationBin[] = buckets.map((b) => ({
      index: b.index,
      binStart: b.binStart,
      binEnd: b.binEnd,
      count: 0,
      meanPredicted: (b.binStart + b.binEnd) / 2,
      empiricalRate: 0,
      gap: 0
    }));
    return {
      bins: emptyBins,
      nonEmptyBins: [],
      brierScore: 0,
      ece: 0,
      sampleCount: 0
    };
  }

  let brierSum = 0;
  for (const s of samples) {
    const p = Math.max(0, Math.min(1, Number.isFinite(s.score) ? s.score : 0));
    const y = s.label === true || s.label === 1 || Number(s.label) > 0 ? 1 : 0;
    brierSum += (p - y) * (p - y);
    const idx = Math.min(k - 1, Math.floor(p * k));
    const bucket = buckets[idx]!;
    bucket.count++;
    bucket.predSum += p;
    bucket.posSum += y;
  }

  const n = samples.length;
  let eceSum = 0;
  const bins: CalibrationBin[] = buckets.map((b) => {
    const meanPred = b.count > 0 ? b.predSum / b.count : (b.binStart + b.binEnd) / 2;
    const emp = b.count > 0 ? b.posSum / b.count : 0;
    const gap = b.count > 0 ? Math.abs(emp - meanPred) : 0;
    eceSum += (b.count / n) * gap;
    return {
      index: b.index,
      binStart: Number(b.binStart.toFixed(4)),
      binEnd: Number(b.binEnd.toFixed(4)),
      count: b.count,
      meanPredicted: Number(meanPred.toFixed(4)),
      empiricalRate: Number(emp.toFixed(4)),
      gap: Number(gap.toFixed(4))
    };
  });

  return {
    bins,
    nonEmptyBins: bins.filter((b) => b.count > 0),
    brierScore: Number((brierSum / n).toFixed(4)),
    ece: Number(eceSum.toFixed(4)),
    sampleCount: n
  };
}

export interface ConfusionCellInput {
  readonly actual: string;
  readonly predicted: string;
  readonly count: number;
}

export interface ConfusionMatrixCell {
  readonly actual: string;
  readonly predicted: string;
  readonly count: number;
  readonly rowShare: number;
  readonly totalShare: number;
  readonly isDiagonal: boolean;
}

export interface ConfusionMatrixSummary {
  readonly labels: readonly string[];
  readonly cells: readonly ConfusionMatrixCell[];
  readonly total: number;
  readonly correct: number;
  readonly accuracy: number;
  readonly macroPrecision: number;
  readonly macroRecall: number;
  readonly macroF1: number;
  readonly topErrors: readonly {
    readonly actual: string;
    readonly predicted: string;
    readonly count: number;
  }[];
}

export function computeConfusionMatrixSummary(
  inputs: readonly ConfusionCellInput[],
  explicitLabels?: readonly string[]
): ConfusionMatrixSummary {
  const labelSet = new Set<string>(explicitLabels ?? []);
  for (const c of inputs) {
    labelSet.add(c.actual);
    labelSet.add(c.predicted);
  }
  const labels = [...labelSet];
  if (labels.length === 0) {
    return {
      labels: [],
      cells: [],
      total: 0,
      correct: 0,
      accuracy: 0,
      macroPrecision: 0,
      macroRecall: 0,
      macroF1: 0,
      topErrors: []
    };
  }

  const grid = new Map<string, number>();
  let total = 0;
  for (const c of inputs) {
    const v = Number.isFinite(c.count) ? Math.max(0, c.count) : 0;
    const key = `${c.actual}\u0000${c.predicted}`;
    grid.set(key, (grid.get(key) ?? 0) + v);
    total += v;
  }

  const rowSums = new Map<string, number>();
  const colSums = new Map<string, number>();
  for (const a of labels) {
    let rs = 0;
    for (const p of labels) {
      const v = grid.get(`${a}\u0000${p}`) ?? 0;
      rs += v;
      colSums.set(p, (colSums.get(p) ?? 0) + v);
    }
    rowSums.set(a, rs);
  }

  const cells: ConfusionMatrixCell[] = [];
  let correct = 0;
  const offDiag: { actual: string; predicted: string; count: number }[] = [];

  for (const a of labels) {
    const rs = rowSums.get(a) ?? 0;
    for (const p of labels) {
      const count = grid.get(`${a}\u0000${p}`) ?? 0;
      const isDiagonal = a === p;
      if (isDiagonal) correct += count;
      else if (count > 0) offDiag.push({ actual: a, predicted: p, count });
      cells.push({
        actual: a,
        predicted: p,
        count,
        rowShare: rs > 0 ? count / rs : 0,
        totalShare: total > 0 ? count / total : 0,
        isDiagonal
      });
    }
  }

  let precSum = 0;
  let recSum = 0;
  let f1Sum = 0;
  for (const k of labels) {
    const tp = grid.get(`${k}\u0000${k}`) ?? 0;
    const rs = rowSums.get(k) ?? 0;
    const cs = colSums.get(k) ?? 0;
    const prec = cs > 0 ? tp / cs : 0;
    const rec = rs > 0 ? tp / rs : 0;
    const f1 = prec + rec > 0 ? (2 * prec * rec) / (prec + rec) : 0;
    precSum += prec;
    recSum += rec;
    f1Sum += f1;
  }

  offDiag.sort((a, b) => b.count - a.count);

  return {
    labels,
    cells,
    total,
    correct,
    accuracy: total > 0 ? Number((correct / total).toFixed(4)) : 0,
    macroPrecision: Number((precSum / labels.length).toFixed(4)),
    macroRecall: Number((recSum / labels.length).toFixed(4)),
    macroF1: Number((f1Sum / labels.length).toFixed(4)),
    topErrors: offDiag.slice(0, 5)
  };
}

/* ============================================================================
 * Waves 68 & 70: Observability & SRE Telemetry Primitives
 * (Horizon Folded Bands, Tail-Latency Quantile Heatmap, SLO Error-Budget Burn)
 * ========================================================================== */

export interface HorizonBandsOptions {
  readonly bands?: number;
  readonly baseline?: number | "mean";
  readonly maxMagnitude?: number;
}

export interface HorizonBandsResult {
  readonly bands: number;
  readonly baselineValue: number;
  readonly maxMagnitude: number;
  readonly bandStep: number;
  readonly positiveBands: readonly (readonly number[])[];
  readonly negativeBands: readonly (readonly number[])[];
  readonly min: number;
  readonly max: number;
}

export function computeHorizonBands(
  values: readonly number[],
  options?: HorizonBandsOptions
): HorizonBandsResult {
  const bandCount = Math.max(1, Math.min(8, Math.round(options?.bands ?? 3)));
  const finite = values.filter((v) => Number.isFinite(v));
  if (finite.length === 0) {
    return {
      bands: bandCount,
      baselineValue: 0,
      maxMagnitude: 1,
      bandStep: 1 / bandCount,
      positiveBands: Array.from({ length: bandCount }, () => values.map(() => 0)),
      negativeBands: Array.from({ length: bandCount }, () => values.map(() => 0)),
      min: 0,
      max: 0
    };
  }

  const min = Math.min(...finite);
  const max = Math.max(...finite);
  const baselineValue =
    options?.baseline === "mean"
      ? finite.reduce((acc, v) => acc + v, 0) / finite.length
      : typeof options?.baseline === "number" && Number.isFinite(options.baseline)
        ? options.baseline
        : 0;

  let computedMag = 0;
  for (const v of finite) {
    const dev = Math.abs(v - baselineValue);
    if (dev > computedMag) computedMag = dev;
  }
  const maxMagnitude = Math.max(
    1e-9,
    typeof options?.maxMagnitude === "number" && options.maxMagnitude > 0
      ? options.maxMagnitude
      : computedMag || 1
  );
  const bandStep = maxMagnitude / bandCount;

  const positiveBands: number[][] = Array.from({ length: bandCount }, () => []);
  const negativeBands: number[][] = Array.from({ length: bandCount }, () => []);

  for (const raw of values) {
    const v = Number.isFinite(raw) ? raw : baselineValue;
    const delta = v - baselineValue;
    for (let b = 0; b < bandCount; b++) {
      if (delta > 0) {
        const fill = Math.max(0, Math.min(1, (delta - b * bandStep) / bandStep));
        positiveBands[b]!.push(fill);
        negativeBands[b]!.push(0);
      } else if (delta < 0) {
        const fill = Math.max(0, Math.min(1, (-delta - b * bandStep) / bandStep));
        positiveBands[b]!.push(0);
        negativeBands[b]!.push(fill);
      } else {
        positiveBands[b]!.push(0);
        negativeBands[b]!.push(0);
      }
    }
  }

  return {
    bands: bandCount,
    baselineValue,
    maxMagnitude,
    bandStep,
    positiveBands,
    negativeBands,
    min,
    max
  };
}

export interface QuantileLatencySample {
  readonly time: string;
  readonly latency: number;
  readonly count?: number;
}

export interface QuantileHeatmapCell {
  readonly timeIndex: number;
  readonly time: string;
  readonly bucketIndex: number;
  readonly bucketLow: number;
  readonly bucketHigh: number;
  readonly count: number;
  readonly normalizedDensity: number;
}

export interface QuantileSlicePercentiles {
  readonly timeIndex: number;
  readonly time: string;
  readonly count: number;
  readonly p50: number;
  readonly p95: number;
  readonly p99: number;
}

export interface QuantileHeatmapResult {
  readonly times: readonly string[];
  readonly bucketEdges: readonly number[];
  readonly scale: "linear" | "log";
  readonly minLatency: number;
  readonly maxLatency: number;
  readonly maxCellCount: number;
  readonly cells: readonly QuantileHeatmapCell[];
  readonly slices: readonly QuantileSlicePercentiles[];
  readonly overallP50: number;
  readonly overallP95: number;
  readonly overallP99: number;
  /** Maps a latency value into normalized `[0..1]` bucket coordinate (0 = bottom, 1 = top). */
  readonly normalizeLatency: (latency: number) => number;
}

function weightedQuantile(
  sorted: readonly { readonly value: number; readonly weight: number }[],
  q: number
): number {
  if (sorted.length === 0) return 0;
  let totalWeight = 0;
  for (const item of sorted) totalWeight += item.weight;
  if (totalWeight <= 0) return sorted[0]!.value;
  const target = q * totalWeight;
  let acc = 0;
  for (const item of sorted) {
    acc += item.weight;
    if (acc >= target) return item.value;
  }
  return sorted[sorted.length - 1]!.value;
}

export function computeQuantileHeatmap(
  samples: readonly QuantileLatencySample[],
  options?: { readonly buckets?: number; readonly scale?: "linear" | "log" }
): QuantileHeatmapResult {
  const bucketCount = Math.max(4, Math.min(32, Math.round(options?.buckets ?? 12)));
  const valid = samples.filter(
    (s) => Number.isFinite(s.latency) && (s.count === undefined || (Number.isFinite(s.count) && s.count >= 0))
  );

  if (valid.length === 0) {
    const edges = Array.from({ length: bucketCount + 1 }, (_, i) => i);
    return {
      times: [],
      bucketEdges: edges,
      scale: options?.scale ?? "log",
      minLatency: 0,
      maxLatency: 1,
      maxCellCount: 0,
      cells: [],
      slices: [],
      overallP50: 0,
      overallP95: 0,
      overallP99: 0,
      normalizeLatency: () => 0
    };
  }

  let rawMin = Infinity;
  let rawMax = -Infinity;
  const times: string[] = [];
  const byTime = new Map<string, { value: number; weight: number }[]>();
  const allWeighted: { value: number; weight: number }[] = [];

  for (const s of valid) {
    const w = s.count !== undefined ? s.count : 1;
    if (w <= 0) continue;
    if (!byTime.has(s.time)) {
      times.push(s.time);
      byTime.set(s.time, []);
    }
    byTime.get(s.time)!.push({ value: s.latency, weight: w });
    allWeighted.push({ value: s.latency, weight: w });
    if (s.latency < rawMin) rawMin = s.latency;
    if (s.latency > rawMax) rawMax = s.latency;
  }

  if (times.length === 0) {
    const edges = Array.from({ length: bucketCount + 1 }, (_, i) => i);
    return {
      times: [],
      bucketEdges: edges,
      scale: options?.scale ?? "log",
      minLatency: 0,
      maxLatency: 1,
      maxCellCount: 0,
      cells: [],
      slices: [],
      overallP50: 0,
      overallP95: 0,
      overallP99: 0,
      normalizeLatency: () => 0
    };
  }

  const canUseLog = (options?.scale ?? "log") === "log" && rawMin > 0;
  const scale: "linear" | "log" = canUseLog ? "log" : "linear";
  const minLatency = canUseLog ? Math.max(1e-3, rawMin * 0.95) : Math.min(0, rawMin);
  const maxLatency =
    rawMax <= minLatency ? (canUseLog ? minLatency * 10 : minLatency + 1) : rawMax * 1.02;

  const logMin = canUseLog ? Math.log(minLatency) : 0;
  const logMax = canUseLog ? Math.log(maxLatency) : 1;

  const normalizeLatency = (lat: number): number => {
    if (!Number.isFinite(lat)) return 0;
    if (scale === "log") {
      const clamped = Math.max(minLatency, Math.min(maxLatency, lat));
      return (Math.log(clamped) - logMin) / Math.max(1e-9, logMax - logMin);
    }
    return Math.max(0, Math.min(1, (lat - minLatency) / Math.max(1e-9, maxLatency - minLatency)));
  };

  const bucketEdges: number[] = [];
  for (let b = 0; b <= bucketCount; b++) {
    const t = b / bucketCount;
    if (scale === "log") {
      bucketEdges.push(Math.exp(logMin + t * (logMax - logMin)));
    } else {
      bucketEdges.push(minLatency + t * (maxLatency - minLatency));
    }
  }

  const rawCounts: number[][] = times.map(() => Array.from({ length: bucketCount }, () => 0));
  let maxCellCount = 0;
  const slices: QuantileSlicePercentiles[] = [];

  times.forEach((tm, tIdx) => {
    const items = byTime.get(tm) ?? [];
    items.sort((a, b) => a.value - b.value);
    let sliceTotal = 0;
    for (const it of items) {
      sliceTotal += it.weight;
      const norm = normalizeLatency(it.value);
      const bIdx = Math.max(0, Math.min(bucketCount - 1, Math.floor(norm * bucketCount)));
      const nextVal = (rawCounts[tIdx]![bIdx] ?? 0) + it.weight;
      rawCounts[tIdx]![bIdx] = nextVal;
      if (nextVal > maxCellCount) maxCellCount = nextVal;
    }
    slices.push({
      timeIndex: tIdx,
      time: tm,
      count: sliceTotal,
      p50: Number(weightedQuantile(items, 0.5).toFixed(3)),
      p95: Number(weightedQuantile(items, 0.95).toFixed(3)),
      p99: Number(weightedQuantile(items, 0.99).toFixed(3))
    });
  });

  const cells: QuantileHeatmapCell[] = [];
  times.forEach((tm, tIdx) => {
    for (let b = 0; b < bucketCount; b++) {
      const cnt = rawCounts[tIdx]![b] ?? 0;
      cells.push({
        timeIndex: tIdx,
        time: tm,
        bucketIndex: b,
        bucketLow: bucketEdges[b]!,
        bucketHigh: bucketEdges[b + 1]!,
        count: cnt,
        normalizedDensity: maxCellCount > 0 ? cnt / maxCellCount : 0
      });
    }
  });

  allWeighted.sort((a, b) => a.value - b.value);

  return {
    times,
    bucketEdges,
    scale,
    minLatency,
    maxLatency,
    maxCellCount,
    cells,
    slices,
    overallP50: Number(weightedQuantile(allWeighted, 0.5).toFixed(3)),
    overallP95: Number(weightedQuantile(allWeighted, 0.95).toFixed(3)),
    overallP99: Number(weightedQuantile(allWeighted, 0.99).toFixed(3)),
    normalizeLatency
  };
}

export interface SloBurnSampleInput {
  readonly time: string;
  readonly total?: number;
  readonly errors?: number;
  readonly errorRate?: number;
}

export interface SloBurnPoint {
  readonly index: number;
  readonly time: string;
  readonly errorRate: number;
  readonly burnRate: number;
  readonly remainingBudgetPct: number;
}

export type SloHealthStatus = "healthy" | "warning" | "critical" | "exhausted";

export interface SloBurnMetricsResult {
  readonly sloTarget: number;
  readonly allowedErrorRate: number;
  readonly fastBurnThreshold: number;
  readonly slowBurnThreshold: number;
  readonly points: readonly SloBurnPoint[];
  readonly finalRemainingBudgetPct: number;
  readonly peakBurnRate: number;
  readonly currentBurnRate: number;
  readonly breached: boolean;
  readonly breachTime: string | null;
  readonly status: SloHealthStatus;
}

export function computeSloBurnMetrics(
  inputs: readonly SloBurnSampleInput[],
  options?: {
    readonly sloTarget?: number;
    readonly fastBurnThreshold?: number;
    readonly slowBurnThreshold?: number;
  }
): SloBurnMetricsResult {
  const rawTarget = options?.sloTarget ?? 0.999;
  // Normalize percentage input like 99.9 -> 0.999
  const normalizedTarget = rawTarget > 1 ? rawTarget / 100 : rawTarget;
  const sloTarget = Math.max(0.5, Math.min(0.999999, normalizedTarget));
  const allowedErrorRate = Math.max(1e-7, 1 - sloTarget);
  const fastBurnThreshold = options?.fastBurnThreshold ?? 14.4;
  const slowBurnThreshold = options?.slowBurnThreshold ?? 6;

  if (inputs.length === 0) {
    return {
      sloTarget,
      allowedErrorRate,
      fastBurnThreshold,
      slowBurnThreshold,
      points: [],
      finalRemainingBudgetPct: 100,
      peakBurnRate: 0,
      currentBurnRate: 0,
      breached: false,
      breachTime: null,
      status: "healthy"
    };
  }

  const parsed = inputs.map((row) => {
    const total =
      typeof row.total === "number" && Number.isFinite(row.total) && row.total > 0
        ? row.total
        : 10_000;
    const errRate =
      typeof row.errorRate === "number" && Number.isFinite(row.errorRate)
        ? Math.max(0, Math.min(1, row.errorRate > 1 ? row.errorRate / 100 : row.errorRate))
        : typeof row.errors === "number" && Number.isFinite(row.errors)
          ? Math.max(0, Math.min(1, row.errors / total))
          : 0;
    const errors =
      typeof row.errors === "number" && Number.isFinite(row.errors)
        ? Math.max(0, row.errors)
        : errRate * total;
    return { time: row.time, total, errors, errorRate: errRate };
  });

  const windowTotalRequests = parsed.reduce((acc, r) => acc + r.total, 0);
  const totalErrorBudget = Math.max(1e-9, windowTotalRequests * allowedErrorRate);

  let cumulativeErrors = 0;
  let peakBurnRate = 0;
  let breachTime: string | null = null;
  const points: SloBurnPoint[] = [];

  parsed.forEach((p, idx) => {
    cumulativeErrors += p.errors;
    const burnRate = Number((p.errorRate / allowedErrorRate).toFixed(3));
    if (burnRate > peakBurnRate) peakBurnRate = burnRate;
    const consumedFrac = cumulativeErrors / totalErrorBudget;
    const remainingBudgetPct = Number(Math.max(0, (1 - consumedFrac) * 100).toFixed(2));
    if (remainingBudgetPct <= 0 && breachTime === null) {
      breachTime = p.time;
    }
    points.push({
      index: idx,
      time: p.time,
      errorRate: Number(p.errorRate.toFixed(6)),
      burnRate,
      remainingBudgetPct
    });
  });

  const last = points[points.length - 1]!;
  const finalRemainingBudgetPct = last.remainingBudgetPct;
  const currentBurnRate = last.burnRate;
  const breached = finalRemainingBudgetPct <= 0;

  let status: SloHealthStatus = "healthy";
  if (breached) {
    status = "exhausted";
  } else if (currentBurnRate >= fastBurnThreshold || finalRemainingBudgetPct < 15) {
    status = "critical";
  } else if (
    currentBurnRate >= slowBurnThreshold ||
    peakBurnRate >= fastBurnThreshold ||
    finalRemainingBudgetPct < 40
  ) {
    status = "warning";
  }

  return {
    sloTarget,
    allowedErrorRate,
    fastBurnThreshold,
    slowBurnThreshold,
    points,
    finalRemainingBudgetPct,
    peakBurnRate,
    currentBurnRate,
    breached,
    breachTime,
    status
  };
}



