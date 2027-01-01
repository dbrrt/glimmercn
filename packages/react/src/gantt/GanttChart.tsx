import React, { useMemo, useState } from "react";
import {
  accessibleForeground,
  buildGanttTimeColumns,
  flattenGanttTasks,
  groupGanttTasksByResource,
  scaleLinear,
  type GanttTaskInput
} from "@glimmercn/primitives";
import {
  computeChartDigest,
  type ChartSpec,
  type DigestOptions
} from "@glimmercn/digest";
import {
  ChartRoot,
  resolveThemeTokens,
  solveAutoMargins
} from "../context/ChartContext.js";
import { RenderTooltipOverlay } from "../interaction/Overlays.js";
import {
  clampNormalizedRange,
  dashboardValuesMatch,
  useChartDashboard
} from "../dashboard/DashboardProvider.js";

export type GanttViewMode = "tree" | "resource";

export interface GanttChartProps {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly tasks?: readonly GanttTaskInput[];
  readonly data?: readonly Record<string, unknown>[];
  readonly todayMarker?: string | number | boolean;
  readonly viewMode?: GanttViewMode;
  readonly showNavigator?: boolean;
  readonly showControls?: boolean;
  readonly editable?: boolean;
  readonly linkField?: string;
  readonly rangeSyncId?: string;
  readonly selectedTaskId?: string | null;
  readonly onTaskClick?: (task: GanttTaskInput) => void;
  readonly onTaskChange?: (
    updatedTask: GanttTaskInput,
    allTasks: readonly GanttTaskInput[]
  ) => void;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}

function formatShortDate(ms: number): string {
  const d = new Date(ms);
  const m = d.toLocaleString("en-US", { month: "short", timeZone: "UTC" });
  return `${m} ${d.getUTCDate()}`;
}

function formatTaskBoundary(ms: number, template: string | number): string | number {
  if (!Number.isFinite(ms)) return template;
  if (typeof template === "number") return Math.round(ms);
  const iso = new Date(ms).toISOString();
  if (template.includes("T") || template.includes(":")) return iso;
  return iso.slice(0, 10);
}

function toMs(v: string | number): number {
  if (typeof v === "number" && Number.isFinite(v)) return v;
  const parsed = Date.parse(String(v));
  return Number.isFinite(parsed) ? parsed : 0;
}

function normalizeTasks(
  tasks?: readonly GanttTaskInput[],
  data?: readonly Record<string, unknown>[]
): readonly GanttTaskInput[] {
  if (tasks && tasks.length > 0) return tasks;
  if (!data || data.length === 0) return [];
  return data.map((r, i) => ({
    id: String(r.id ?? `task-${i + 1}`),
    name: String(r.name ?? r.title ?? `Task ${i + 1}`),
    start: (r.start as string | number) ?? Date.now(),
    end: (r.end as string | number) ?? Date.now() + 86_400_000,
    ...(typeof r.progress === "number" ? { progress: r.progress } : {}),
    ...(typeof r.parentId === "string" ? { parentId: r.parentId } : {}),
    ...(typeof r.milestone === "boolean" ? { milestone: r.milestone } : {}),
    ...(typeof r.dependency === "string" || Array.isArray(r.dependency)
      ? { dependency: r.dependency as string | readonly string[] }
      : {}),
    ...(typeof r.assignee === "string" ? { assignee: r.assignee } : {}),
    ...(typeof r.resource === "string" ? { resource: r.resource } : {}),
    ...(typeof r.color === "string" ? { color: r.color } : {}),
    ...(typeof r.collapsed === "boolean" ? { collapsed: r.collapsed } : {})
  }));
}

type DragAction =
  | {
      readonly kind: "task";
      readonly taskId: string;
      readonly mode: "move" | "resize-start" | "resize-end";
      readonly originX: number;
      readonly origStartMs: number;
      readonly origEndMs: number;
    }
  | {
      readonly kind: "nav";
      readonly mode: "window" | "left" | "right";
      readonly originX: number;
      readonly origRange: readonly [number, number];
    };

export function GanttChart(props: GanttChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 760, height: props.height ?? 380 });
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [internalViewMode, setInternalViewMode] = useState<GanttViewMode>(
    props._specOverride?.ganttViewMode ?? "tree"
  );
  const dashboard = useChartDashboard();
  const effectiveLinkField = props.linkField ?? props._specOverride?.linkField;
  const effectiveRangeSyncId = props.rangeSyncId ?? props._specOverride?.rangeSyncId;
  const [localNavRange, setLocalNavRange] = useState<readonly [number, number]>([0, 1]);
  const navRange: readonly [number, number] = useMemo(() => {
    if (effectiveRangeSyncId && dashboard?.ranges[effectiveRangeSyncId]) {
      return clampNormalizedRange(dashboard.ranges[effectiveRangeSyncId]) ?? [0, 1];
    }
    return localNavRange;
  }, [effectiveRangeSyncId, dashboard?.ranges, localNavRange]);

  const setNavRange = (next: readonly [number, number]) => {
    const clamped = clampNormalizedRange(next) ?? [0, 1];
    if (effectiveRangeSyncId && dashboard) {
      dashboard.setRange(effectiveRangeSyncId, clamped);
    } else {
      setLocalNavRange(clamped);
    }
  };

  const [taskOverrides, setTaskOverrides] = useState<
    Readonly<Record<string, { readonly startMs: number; readonly endMs: number }>>
  >({});
  const [dragAction, setDragAction] = useState<DragAction | null>(null);

  const viewMode: GanttViewMode =
    props.viewMode ?? props._specOverride?.ganttViewMode ?? internalViewMode;
  const showNavigator = props.showNavigator ?? props._specOverride?.showNavigator ?? true;
  const editable = props.editable ?? true;

  const baseTasks = useMemo(
    () =>
      normalizeTasks(
        props.tasks ?? props._specOverride?.ganttTasks,
        props.data ?? props._specOverride?.data
      ),
    [props.tasks, props._specOverride?.ganttTasks, props.data, props._specOverride?.data]
  );

  const effectiveTasks = useMemo(
    () =>
      baseTasks.map((t) => {
        const ov = taskOverrides[t.id];
        if (!ov) return t;
        return {
          ...t,
          start: formatTaskBoundary(ov.startMs, t.start),
          end: formatTaskBoundary(ov.endMs, t.end)
        };
      }),
    [baseTasks, taskOverrides]
  );

  const flattened = useMemo(
    () => flattenGanttTasks(effectiveTasks, collapsedIds),
    [effectiveTasks, collapsedIds]
  );
  const resourceGrouped = useMemo(
    () => groupGanttTasksByResource(effectiveTasks),
    [effectiveTasks]
  );

  const rowCount =
    viewMode === "resource" ? resourceGrouped.rows.length : flattened.rows.length;
  const fullMinMs = viewMode === "resource" ? resourceGrouped.minMs : flattened.minMs;
  const fullMaxMs = viewMode === "resource" ? resourceGrouped.maxMs : flattened.maxMs;
  const fullSpanMs = Math.max(1, fullMaxMs - fullMinMs);

  const visibleMinMs = fullMinMs + navRange[0] * fullSpanMs;
  const visibleMaxMs = Math.max(visibleMinMs + 60_000, fullMinMs + navRange[1] * fullSpanMs);
  const visibleSpanMs = Math.max(1, visibleMaxMs - visibleMinMs);

  const navHeight = showNavigator ? 36 : 0;
  const width = props.width ?? size.width;
  const height =
    props.height ?? Math.max(240, Math.max(size.height, rowCount * 32 + 92 + navHeight));

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "gantt",
        ...(props.title ? { title: props.title } : {}),
        data: [],
        ganttTasks: effectiveTasks,
        ...(viewMode !== "tree" ? { ganttViewMode: viewMode } : {}),
        ...(showNavigator === false ? { showNavigator: false } : {}),
        series: [{ id: "gantt", mark: "gantt", key: "progress" }]
      },
    [props._specOverride, props.id, props.title, effectiveTasks, viewMode, showNavigator]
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
        userMargin: { top: 42, right: 20, bottom: 16 + navHeight, left: 16 }
      }),
    [width, height, navHeight]
  );

  const railWidth = Math.min(230, Math.max(140, viewport.plotBox.width * 0.28));
  const timelineX = railWidth + 8;
  const timelineW = Math.max(80, viewport.plotBox.width - timelineX);
  const rowH = Math.max(24, Math.min(40, viewport.plotBox.height / Math.max(1, rowCount)));
  const bodyHeight = Math.max(rowH, rowCount * rowH);

  const timeScale = useMemo(
    () =>
      scaleLinear({
        domain: [visibleMinMs, visibleMaxMs],
        range: [timelineX, timelineX + timelineW]
      }),
    [visibleMinMs, visibleMaxMs, timelineX, timelineW]
  );

  const navScale = useMemo(
    () =>
      scaleLinear({
        domain: [fullMinMs, fullMaxMs],
        range: [timelineX, timelineX + timelineW]
      }),
    [fullMinMs, fullMaxMs, timelineX, timelineW]
  );

  const { superColumns, subColumns } = useMemo(
    () =>
      buildGanttTimeColumns(
        visibleMinMs,
        visibleMaxMs,
        Math.max(4, Math.min(10, Math.floor(timelineW / 72)))
      ),
    [visibleMinMs, visibleMaxMs, timelineW]
  );

  const rowById = useMemo(() => {
    const map = new Map<string, (typeof flattened.rows)[number]>();
    for (const r of flattened.rows) map.set(r.task.id, r);
    return map;
  }, [flattened.rows]);

  const toggleCollapse = (
    taskId: string,
    currentlyCollapsed: boolean,
    defaultCollapsed?: boolean
  ): void => {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (defaultCollapsed) {
        if (currentlyCollapsed) {
          next.add(`!${taskId}`);
          next.delete(taskId);
        } else {
          next.delete(`!${taskId}`);
          next.add(taskId);
        }
      } else {
        if (currentlyCollapsed) next.delete(taskId);
        else next.add(taskId);
      }
      return next;
    });
  };

  const todayMs: number | null = useMemo(() => {
    if (props.todayMarker === false) return null;
    if (typeof props.todayMarker === "number") return props.todayMarker;
    if (typeof props.todayMarker === "string") {
      const parsed = Date.parse(props.todayMarker);
      return Number.isFinite(parsed) ? parsed : null;
    }
    const now = Date.now();
    return now >= fullMinMs && now <= fullMaxMs ? now : null;
  }, [props.todayMarker, fullMinMs, fullMaxMs]);

  const hasResources = baseTasks.some((t) => Boolean(t.resource || t.assignee));
  const markerId = `gantt-arrow-${props.id ?? "default"}`;
  const clipId = `gantt-clip-${props.id ?? "default"}`;

  const startTaskDrag = (
    e: React.PointerEvent,
    task: GanttTaskInput,
    mode: "move" | "resize-start" | "resize-end"
  ) => {
    if (!editable) return;
    e.stopPropagation();
    const originX = Number.isFinite(e.clientX) ? e.clientX : 0;
    const origStartMs = toMs(task.start);
    const origEndMs = Math.max(origStartMs, toMs(task.end));
    setDragAction({
      kind: "task",
      taskId: task.id,
      mode,
      originX,
      origStartMs,
      origEndMs
    });
  };

  const handlePlotPointerMove = (e: React.PointerEvent) => {
    if (!dragAction) return;
    const clientX = Number.isFinite(e.clientX) ? e.clientX : dragAction.originX;
    const dx = clientX - dragAction.originX;
    if (!Number.isFinite(dx)) return;
    if (dragAction.kind === "task") {
      const deltaMs = (dx / timelineW) * visibleSpanMs;
      const minDur = Math.max(3_600_000, Math.round(fullSpanMs * 0.02));
      let nextStart = dragAction.origStartMs;
      let nextEnd = dragAction.origEndMs;
      if (dragAction.mode === "move") {
        nextStart = dragAction.origStartMs + deltaMs;
        nextEnd = dragAction.origEndMs + deltaMs;
      } else if (dragAction.mode === "resize-start") {
        nextStart = Math.min(dragAction.origEndMs - minDur, dragAction.origStartMs + deltaMs);
      } else {
        nextEnd = Math.max(dragAction.origStartMs + minDur, dragAction.origEndMs + deltaMs);
      }
      setTaskOverrides((prev) => ({
        ...prev,
        [dragAction.taskId]: { startMs: nextStart, endMs: nextEnd }
      }));
      return;
    }

    // Navigator drag
    const deltaFrac = dx / timelineW;
    const [r0, r1] = dragAction.origRange;
    const minFrac = 0.08;
    if (dragAction.mode === "window") {
      const span = r1 - r0;
      const clamped0 = Math.max(0, Math.min(1 - span, r0 + deltaFrac));
      setNavRange([clamped0, clamped0 + span]);
    } else if (dragAction.mode === "left") {
      const next0 = Math.max(0, Math.min(r1 - minFrac, r0 + deltaFrac));
      setNavRange([next0, r1]);
    } else {
      const next1 = Math.min(1, Math.max(r0 + minFrac, r1 + deltaFrac));
      setNavRange([r0, next1]);
    }
  };

  const finishDrag = () => {
    if (!dragAction) return;
    if (dragAction.kind === "task" && props.onTaskChange) {
      const ov = taskOverrides[dragAction.taskId];
      if (ov) {
        const updatedList = effectiveTasks;
        const updated = updatedList.find((t) => t.id === dragAction.taskId);
        if (updated) {
          props.onTaskChange(updated, updatedList);
        }
      }
    }
    setDragAction(null);
  };

  const renderTaskBar = (
    task: GanttTaskInput,
    startMs: number,
    endMs: number,
    barY: number,
    barH: number,
    rowIdx: number,
    colorFallback: string,
    showLabelInside = false
  ) => {
    const x0 = timeScale(startMs);
    const x1 = timeScale(endMs);
    const barW = Math.max(6, x1 - x0);
    const barColor = task.color ?? colorFallback;
    const progress = Math.max(0, Math.min(1, task.progress ?? 0));
    const isMilestone = Boolean(task.milestone) || startMs === endMs;
    const fg = accessibleForeground(barColor);
    const taskLinkVal =
      effectiveLinkField === "resource"
        ? (task.resource ?? task.assignee ?? task.id)
        : effectiveLinkField === "assignee"
          ? (task.assignee ?? task.resource ?? task.id)
          : effectiveLinkField === "name"
            ? task.name
            : task.id;
    const isTaskSelected =
      (props.selectedTaskId !== undefined && props.selectedTaskId === task.id) ||
      Boolean(
        effectiveLinkField &&
          dashboard?.selection &&
          dashboardValuesMatch(dashboard.selection.field, effectiveLinkField) &&
          dashboardValuesMatch(dashboard.selection.value, taskLinkVal)
      );
    const hasLinkFilter = Boolean(
      effectiveLinkField &&
        dashboard?.selection &&
        dashboardValuesMatch(dashboard.selection.field, effectiveLinkField)
    );
    const handleBarClick = () => {
      props.onTaskClick?.(task);
      if (effectiveLinkField && dashboard) {
        dashboard.toggleSelection(effectiveLinkField, taskLinkVal, props.id ?? "gantt");
      }
    };

    if (isMilestone) {
      return (
        <polygon
          key={`task-ms-${task.id}`}
          data-glimmer-role="datum"
          data-glimmer-task-id={task.id}
          data-glimmer-selected={isTaskSelected ? "true" : undefined}
          points={`${x0},${barY + barH / 2 - 7} ${x0 + 7},${barY + barH / 2} ${x0},${barY + barH / 2 + 7} ${x0 - 7},${barY + barH / 2}`}
          fill={barColor}
          fillOpacity={hasLinkFilter && !isTaskSelected ? 0.32 : 1}
          stroke={isTaskSelected ? themeTokens.foreground : themeTokens.background}
          strokeWidth={isTaskSelected ? 2 : 1.2}
          style={{ cursor: editable ? "grab" : props.onTaskClick || effectiveLinkField ? "pointer" : "default" }}
          onPointerDown={(e) => startTaskDrag(e, task, "move")}
          onClick={handleBarClick}
          onPointerMove={() =>
            void 0
          }
        />
      );
    }

    return (
      <g
        key={`task-bar-${task.id}`}
        data-glimmer-role="datum"
        data-glimmer-task-id={task.id}
        data-glimmer-row-index={rowIdx}
        data-glimmer-selected={isTaskSelected ? "true" : undefined}
        opacity={hasLinkFilter && !isTaskSelected ? 0.35 : 1}
        style={{ cursor: editable ? "grab" : props.onTaskClick || effectiveLinkField ? "pointer" : "default" }}
        onPointerDown={(e) => startTaskDrag(e, task, "move")}
        onClick={handleBarClick}
      >
        <rect
          x={x0}
          y={barY}
          width={barW}
          height={barH}
          rx={4}
          fill={barColor}
          fillOpacity={0.32}
          stroke={isTaskSelected ? themeTokens.foreground : barColor}
          strokeWidth={isTaskSelected ? 2 : 1}
        />
        {progress > 0 ? (
          <rect
            x={x0}
            y={barY}
            width={Math.max(2, barW * progress)}
            height={barH}
            rx={4}
            fill={barColor}
          />
        ) : null}
        {barW >= 34 ? (
          <text
            x={x0 + barW / 2}
            y={barY + barH / 2 + 3.5}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={600}
            fill={progress > 0.5 ? fg : themeTokens.foreground}
            style={{ pointerEvents: "none" }}
          >
            {showLabelInside && barW >= 72
              ? `${task.name.slice(0, 10)} (${Math.round(progress * 100)}%)`
              : `${Math.round(progress * 100)}%`}
          </text>
        ) : null}
        {editable ? (
          <>
            <rect
              data-glimmer-gantt-resize="start"
              data-glimmer-task-id={task.id}
              x={x0}
              y={barY}
              width={6}
              height={barH}
              fill="transparent"
              style={{ cursor: "ew-resize" }}
              onPointerDown={(e) => startTaskDrag(e, task, "resize-start")}
            />
            <rect
              data-glimmer-gantt-resize="end"
              data-glimmer-task-id={task.id}
              x={x0 + barW - 6}
              y={barY}
              width={6}
              height={barH}
              fill="transparent"
              style={{ cursor: "ew-resize" }}
              onPointerDown={(e) => startTaskDrag(e, task, "resize-end")}
            />
          </>
        ) : null}
      </g>
    );
  };

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="gantt"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.description ? { description: spec.description ?? props.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rowCount}
      seriesCount={1}
      onContainerMeasure={setSize}
      headerSlot={
        props.showControls !== false && (hasResources || props.viewMode !== undefined) ? (
          <div
            data-glimmer-role="gantt-controls"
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
              {formatShortDate(visibleMinMs)} – {formatShortDate(visibleMaxMs)}
            </span>
            <button
              type="button"
              data-glimmer-gantt-view="tree"
              onClick={() => setInternalViewMode("tree")}
              style={{
                padding: "2px 8px",
                borderRadius: 4,
                border: `1px solid ${themeTokens.gridColor}`,
                background: viewMode === "tree" ? themeTokens.palette[0] : "transparent",
                color: viewMode === "tree" ? "#fff" : themeTokens.foreground,
                cursor: "pointer"
              }}
            >
              Tree
            </button>
            <button
              type="button"
              data-glimmer-gantt-view="resource"
              onClick={() => setInternalViewMode("resource")}
              style={{
                padding: "2px 8px",
                borderRadius: 4,
                border: `1px solid ${themeTokens.gridColor}`,
                background: viewMode === "resource" ? themeTokens.palette[0] : "transparent",
                color: viewMode === "resource" ? "#fff" : themeTokens.foreground,
                cursor: "pointer"
              }}
            >
              Resource
            </button>
          </div>
        ) : null
      }
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g
          data-glimmer-role="plot-area"
          data-glimmer-gantt-view-mode={viewMode}
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
          onPointerMove={handlePlotPointerMove}
          onPointerUp={finishDrag}
          onPointerLeave={finishDrag}
        >
          <defs>
            <marker
              id={markerId}
              viewBox="0 0 8 8"
              refX="7"
              refY="4"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M0,1 L7,4 L0,7 Z" fill={themeTokens.mutedForeground} />
            </marker>
            <clipPath id={clipId}>
              <rect x={timelineX} y={0} width={timelineW} height={bodyHeight} />
            </clipPath>
          </defs>

          {/* Multi-column grid axis header */}
          <g data-glimmer-role="gantt-timeline-header">
            {/* Left rail multi-column header */}
            <rect
              x={0}
              y={-36}
              width={railWidth}
              height={18}
              fill={themeTokens.gridColor}
              fillOpacity={0.28}
              stroke={themeTokens.gridColor}
            />
            <text x={6} y={-23} fontSize={10} fontWeight={600} fill={themeTokens.mutedForeground}>
              Schedule
            </text>
            <rect
              x={0}
              y={-18}
              width={railWidth >= 180 ? railWidth - 52 : railWidth}
              height={18}
              fill="transparent"
              stroke={themeTokens.gridColor}
            />
            <text x={6} y={-5} fontSize={10.5} fontWeight={600} fill={themeTokens.foreground}>
              {viewMode === "resource" ? "Resource" : "Task"}
            </text>
            {railWidth >= 180 ? (
              <>
                <rect
                  x={railWidth - 52}
                  y={-18}
                  width={52}
                  height={18}
                  fill="transparent"
                  stroke={themeTokens.gridColor}
                />
                <text
                  x={railWidth - 26}
                  y={-5}
                  textAnchor="middle"
                  fontSize={10}
                  fontWeight={600}
                  fill={themeTokens.mutedForeground}
                >
                  {viewMode === "resource" ? "Tasks" : "Done"}
                </text>
              </>
            ) : null}

            {/* Tier 1: Super-header columns (Months / Weeks) */}
            <g data-glimmer-role="gantt-super-header">
              {superColumns.map((col, idx) => {
                const cx0 = Math.max(timelineX, timeScale(col.startMs));
                const cx1 = Math.min(timelineX + timelineW, timeScale(col.endMs));
                const cw = Math.max(0, cx1 - cx0);
                if (cw <= 1) return null;
                return (
                  <g key={`sup-${idx}`}>
                    <rect
                      x={cx0}
                      y={-36}
                      width={cw}
                      height={18}
                      fill={themeTokens.gridColor}
                      fillOpacity={0.28}
                      stroke={themeTokens.gridColor}
                    />
                    {cw >= 36 ? (
                      <text
                        x={cx0 + cw / 2}
                        y={-23}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight={600}
                        fill={themeTokens.foreground}
                      >
                        {col.label}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>

            {/* Tier 2: Sub-header columns (Days / Ticks) + vertical grid lines */}
            <g data-glimmer-role="gantt-sub-header">
              {subColumns.map((col, idx) => {
                const cx0 = timeScale(col.startMs);
                const cx1 = timeScale(col.endMs);
                const cw = Math.max(0, cx1 - cx0);
                return (
                  <g key={`sub-${idx}`}>
                    <rect
                      x={cx0}
                      y={-18}
                      width={cw}
                      height={18}
                      fill="transparent"
                      stroke={themeTokens.gridColor}
                    />
                    <line
                      x1={cx0}
                      y1={0}
                      x2={cx0}
                      y2={bodyHeight}
                      stroke={themeTokens.gridColor}
                      strokeDasharray="3 3"
                    />
                    {cw >= 32 ? (
                      <text
                        x={cx0 + cw / 2}
                        y={-5}
                        textAnchor="middle"
                        fontSize={10}
                        fill={themeTokens.mutedForeground}
                      >
                        {col.label}
                      </text>
                    ) : null}
                  </g>
                );
              })}
            </g>
          </g>

          {/* Rows: Resource View or TreeGrid View */}
          {viewMode === "resource"
            ? resourceGrouped.rows.map((rRow, rIdx) => {
                const y = rIdx * rowH;
                const laneH = Math.max(12, (rowH - 6) / rRow.laneCount);
                return (
                  <g
                    key={`gantt-res-${rRow.resource}`}
                    data-glimmer-role="gantt-row"
                    data-glimmer-resource={rRow.resource}
                  >
                    <rect
                      x={0}
                      y={y}
                      width={viewport.plotBox.width}
                      height={rowH}
                      fill={rIdx % 2 === 0 ? "transparent" : themeTokens.gridColor}
                      fillOpacity={0.22}
                    />
                    <text
                      x={8}
                      y={y + rowH / 2 + 4}
                      fontSize={11.5}
                      fontWeight={600}
                      fill={themeTokens.foreground}
                    >
                      {rRow.resource.length > 18
                        ? `${rRow.resource.slice(0, 17)}…`
                        : rRow.resource}
                    </text>
                    {railWidth >= 180 ? (
                      <text
                        x={railWidth - 26}
                        y={y + rowH / 2 + 4}
                        textAnchor="middle"
                        fontSize={10.5}
                        fill={themeTokens.mutedForeground}
                      >
                        {rRow.items.length}
                      </text>
                    ) : null}
                    <g clipPath={`url(#${clipId})`}>
                      {rRow.items.map((item, idx) => {
                        const itemY = y + 3 + item.laneIndex * laneH;
                        const barH = Math.max(10, laneH - 2);
                        const colorFallback =
                          themeTokens.palette[idx % themeTokens.palette.length] ?? "#2563eb";
                        return (
                          <g
                            key={`res-item-${item.task.id}`}
                            onPointerMove={() => {
                              if (dragAction) return;
                              const cx = (timeScale(item.startMs) + timeScale(item.endMs)) / 2;
                              ctx.setInteraction({
                                mode: "hovering",
                                activeIndex: rIdx,
                                focusedSeriesIndex: idx,
                                activeXLabel: `${rRow.resource} · ${item.task.name}`,
                                pointerX: viewport.plotBox.x + cx,
                                pointerY: viewport.plotBox.y + itemY,
                                items: [
                                  {
                                    seriesId: item.task.id,
                                    label: item.task.name,
                                    color: item.task.color ?? colorFallback,
                                    value: Math.round((item.task.progress ?? 0) * 100),
                                    formattedValue: `${formatShortDate(item.startMs)} – ${formatShortDate(item.endMs)}`
                                  }
                                ]
                              });
                            }}
                          >
                            {renderTaskBar(
                              item.task,
                              item.startMs,
                              item.endMs,
                              itemY,
                              barH,
                              rIdx,
                              colorFallback,
                              true
                            )}
                          </g>
                        );
                      })}
                    </g>
                  </g>
                );
              })
            : flattened.rows.map((row, rIdx) => {
                const y = rIdx * rowH;
                const indent = row.depth * 14;
                const barColor =
                  row.task.color ??
                  themeTokens.palette[row.depth % themeTokens.palette.length] ??
                  "#2563eb";
                const barH = Math.max(12, rowH * 0.58);
                const barY = y + (rowH - barH) / 2;
                const progress = Math.max(0, Math.min(1, row.task.progress ?? 0));

                return (
                  <g key={`gantt-row-${row.task.id}`} data-glimmer-role="gantt-row">
                    <rect
                      x={0}
                      y={y}
                      width={viewport.plotBox.width}
                      height={rowH}
                      fill={rIdx % 2 === 0 ? "transparent" : themeTokens.gridColor}
                      fillOpacity={0.22}
                    />

                    {/* TreeGrid Expand/Collapse */}
                    {row.hasChildren ? (
                      <g
                        data-glimmer-gantt-toggle={row.task.id}
                        style={{ cursor: "pointer" }}
                        onClick={() =>
                          toggleCollapse(row.task.id, row.isCollapsed, row.task.collapsed)
                        }
                      >
                        <rect x={indent} y={y + 4} width={16} height={rowH - 8} fill="transparent" />
                        <text
                          x={indent + 7}
                          y={y + rowH / 2 + 4}
                          textAnchor="middle"
                          fontSize={11}
                          fill={themeTokens.foreground}
                        >
                          {row.isCollapsed ? "▸" : "▾"}
                        </text>
                      </g>
                    ) : null}

                    <text
                      x={indent + (row.hasChildren ? 18 : 6)}
                      y={y + rowH / 2 + 4}
                      fontSize={11.5}
                      fontWeight={row.hasChildren ? 600 : 400}
                      fill={themeTokens.foreground}
                    >
                      {row.task.name.length > 18 ? `${row.task.name.slice(0, 17)}…` : row.task.name}
                    </text>

                    {railWidth >= 180 ? (
                      <text
                        x={railWidth - 26}
                        y={y + rowH / 2 + 4}
                        textAnchor="middle"
                        fontSize={10}
                        fill={themeTokens.mutedForeground}
                      >
                        {`${Math.round(progress * 100)}%`}
                      </text>
                    ) : null}

                    <g
                      clipPath={`url(#${clipId})`}
                      onPointerMove={() => {
                        if (dragAction) return;
                        const x0 = timeScale(row.startMs);
                        const x1 = timeScale(row.endMs);
                        ctx.setInteraction({
                          mode: "hovering",
                          activeIndex: rIdx,
                          focusedSeriesIndex: 0,
                          activeXLabel: row.task.name,
                          pointerX: viewport.plotBox.x + (x0 + x1) / 2,
                          pointerY: viewport.plotBox.y + barY,
                          items: [
                            {
                              seriesId: "dates",
                              label: "Window",
                              color: barColor,
                              value: `${formatShortDate(row.startMs)} – ${formatShortDate(row.endMs)}`,
                              formattedValue: `${formatShortDate(row.startMs)} – ${formatShortDate(row.endMs)}`
                            },
                            {
                              seriesId: "progress",
                              label: "Progress",
                              color: barColor,
                              value: Math.round(progress * 100),
                              formattedValue: `${Math.round(progress * 100)}%`
                            }
                          ]
                        });
                      }}
                    >
                      {renderTaskBar(
                        row.task,
                        row.startMs,
                        row.endMs,
                        barY,
                        barH,
                        rIdx,
                        barColor,
                        false
                      )}
                    </g>
                  </g>
                );
              })}

          {/* Dependency connector arrows (Tree view) */}
          {viewMode === "tree" ? (
            <g clipPath={`url(#${clipId})`}>
              {flattened.rows.map((row) => {
                if (!row.task.dependency) return null;
                const deps = Array.isArray(row.task.dependency)
                  ? row.task.dependency
                  : [row.task.dependency];
                return deps.map((depId) => {
                  const pred = rowById.get(depId);
                  if (!pred) return null;
                  const startX = timeScale(pred.endMs);
                  const startY = pred.rowIndex * rowH + rowH / 2;
                  const endX = timeScale(row.startMs);
                  const endY = row.rowIndex * rowH + rowH / 2;
                  const midX = startX + 10;
                  const d =
                    endX >= startX + 8
                      ? `M${startX},${startY}H${(startX + endX) / 2}V${endY}H${endX}`
                      : `M${startX},${startY}H${midX}V${(startY + endY) / 2}H${endX - 10}V${endY}H${endX}`;
                  return (
                    <path
                      key={`dep-${pred.task.id}-${row.task.id}`}
                      data-glimmer-role="gantt-dependency"
                      d={d}
                      fill="none"
                      stroke={themeTokens.mutedForeground}
                      strokeWidth={1.2}
                      markerEnd={`url(#${markerId})`}
                    />
                  );
                });
              })}
            </g>
          ) : null}

          {/* Today vertical marker */}
          {todayMs !== null ? (
            <g data-glimmer-role="gantt-today" clipPath={`url(#${clipId})`}>
              <line
                x1={timeScale(todayMs)}
                y1={0}
                x2={timeScale(todayMs)}
                y2={bodyHeight}
                stroke="#ef4444"
                strokeWidth={1.5}
                strokeDasharray="4 2"
              />
              <text
                x={timeScale(todayMs) + 4}
                y={10}
                fontSize={9.5}
                fontWeight={600}
                fill="#ef4444"
              >
                Today
              </text>
            </g>
          ) : null}

          {/* Divider between rail and timeline */}
          <line
            x1={railWidth}
            y1={-36}
            x2={railWidth}
            y2={bodyHeight}
            stroke={themeTokens.axisColor}
          />

          {/* Gantt Navigator minimap & range selector */}
          {showNavigator ? (
            <g
              data-glimmer-role="gantt-navigator"
              transform={`translate(0,${bodyHeight + 10})`}
              onDoubleClick={() => setNavRange([0, 1])}
            >
              <text
                x={6}
                y={17}
                fontSize={10}
                fontWeight={600}
                fill={themeTokens.mutedForeground}
              >
                Navigator
              </text>
              <rect
                x={timelineX}
                y={0}
                width={timelineW}
                height={24}
                rx={3}
                fill={themeTokens.gridColor}
                fillOpacity={0.22}
                stroke={themeTokens.gridColor}
              />
              {/* Mini bars */}
              {effectiveTasks.slice(0, 12).map((t, idx) => {
                const sx = navScale(toMs(t.start));
                const ex = Math.max(sx + 3, navScale(toMs(t.end)));
                const my = 3 + (idx % 4) * 5;
                return (
                  <rect
                    key={`nav-bar-${t.id}`}
                    x={sx}
                    y={my}
                    width={ex - sx}
                    height={3}
                    rx={1.5}
                    fill={t.color ?? themeTokens.palette[0] ?? "#2563eb"}
                    fillOpacity={0.55}
                  />
                );
              })}
              {/* Selected window */}
              {(() => {
                const wx0 = timelineX + navRange[0] * timelineW;
                const wx1 = timelineX + navRange[1] * timelineW;
                const ww = Math.max(12, wx1 - wx0);
                return (
                  <>
                    <rect
                      data-glimmer-gantt-nav="window"
                      x={wx0}
                      y={0}
                      width={ww}
                      height={24}
                      fill={themeTokens.palette[0] ?? "#2563eb"}
                      fillOpacity={0.14}
                      stroke={themeTokens.palette[0] ?? "#2563eb"}
                      strokeWidth={1.2}
                      style={{ cursor: "grab" }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDragAction({
                          kind: "nav",
                          mode: "window",
                          originX: Number.isFinite(e.clientX) ? e.clientX : 0,
                          origRange: navRange
                        });
                      }}
                    />
                    <rect
                      data-glimmer-gantt-nav="left"
                      x={wx0 - 3}
                      y={2}
                      width={6}
                      height={20}
                      rx={2}
                      fill={themeTokens.palette[0] ?? "#2563eb"}
                      style={{ cursor: "ew-resize" }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDragAction({
                          kind: "nav",
                          mode: "left",
                          originX: Number.isFinite(e.clientX) ? e.clientX : 0,
                          origRange: navRange
                        });
                      }}
                    />
                    <rect
                      data-glimmer-gantt-nav="right"
                      x={wx0 + ww - 3}
                      y={2}
                      width={6}
                      height={20}
                      rx={2}
                      fill={themeTokens.palette[0] ?? "#2563eb"}
                      style={{ cursor: "ew-resize" }}
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        setDragAction({
                          kind: "nav",
                          mode: "right",
                          originX: Number.isFinite(e.clientX) ? e.clientX : 0,
                          origRange: navRange
                        });
                      }}
                    />
                  </>
                );
              })()}
            </g>
          ) : null}
        </g>
      )}
    </ChartRoot>
  );
}
