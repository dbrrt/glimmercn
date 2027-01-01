export interface GraphNodeInput {
  readonly id: string;
  readonly label?: string;
  readonly group?: string;
  readonly value?: number;
  readonly color?: string;
}

export interface GraphLinkInput {
  readonly source: string;
  readonly target: string;
  readonly weight?: number;
  readonly label?: string;
}

export interface PositionedGraphNode extends GraphNodeInput {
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

