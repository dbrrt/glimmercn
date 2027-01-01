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
