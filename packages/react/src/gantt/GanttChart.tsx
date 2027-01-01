import React, { useMemo, useState } from "react";
import {
  accessibleForeground,
  flattenGanttTasks,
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

export interface GanttChartProps {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly tasks?: readonly GanttTaskInput[];
  readonly data?: readonly Record<string, unknown>[];
  readonly todayMarker?: string | number | boolean;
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
    ...(typeof r.color === "string" ? { color: r.color } : {}),
    ...(typeof r.collapsed === "boolean" ? { collapsed: r.collapsed } : {})
  }));
}

export function GanttChart(props: GanttChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 760, height: props.height ?? 380 });
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(() => new Set());

  const tasks = useMemo(
    () => normalizeTasks(props.tasks ?? props._specOverride?.ganttTasks, props.data ?? props._specOverride?.data),
    [props.tasks, props._specOverride?.ganttTasks, props.data, props._specOverride?.data]
  );

  const flattened = useMemo(() => flattenGanttTasks(tasks, collapsedIds), [tasks, collapsedIds]);
  const rowCount = flattened.rows.length;
  const width = props.width ?? size.width;
  const height = props.height ?? Math.max(220, Math.max(size.height, rowCount * 30 + 70));

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "gantt",
        ...(props.title ? { title: props.title } : {}),
        data: [],
        ganttTasks: tasks,
        series: [{ id: "gantt", mark: "gantt", key: "progress" }]
      },
    [props._specOverride, props.id, props.title, tasks]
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
        userMargin: { top: 30, right: 20, bottom: 16, left: 16 }
      }),
    [width, height]
  );

  const railWidth = Math.min(220, Math.max(130, viewport.plotBox.width * 0.28));
  const timelineX = railWidth + 8;
  const timelineW = Math.max(80, viewport.plotBox.width - timelineX);
  const rowH = Math.max(24, Math.min(34, viewport.plotBox.height / Math.max(1, rowCount)));

  const timeScale = useMemo(
    () =>
      scaleLinear({
        domain: [flattened.minMs, flattened.maxMs],
        range: [timelineX, timelineX + timelineW]
      }),
    [flattened.minMs, flattened.maxMs, timelineX, timelineW]
  );

  const tickCount = Math.max(3, Math.min(7, Math.floor(timelineW / 90)));
  const tickValues = useMemo(() => {
    const out: number[] = [];
    const span = flattened.maxMs - flattened.minMs;
    for (let i = 0; i <= tickCount; i++) {
      out.push(flattened.minMs + (span * i) / tickCount);
    }
    return out;
  }, [flattened.minMs, flattened.maxMs, tickCount]);

  const rowById = useMemo(() => {
    const map = new Map<string, (typeof flattened.rows)[number]>();
    for (const r of flattened.rows) map.set(r.task.id, r);
    return map;
  }, [flattened.rows]);

  const toggleCollapse = (taskId: string, currentlyCollapsed: boolean, defaultCollapsed?: boolean): void => {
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
    return now >= flattened.minMs && now <= flattened.maxMs ? now : null;
  }, [props.todayMarker, flattened.minMs, flattened.maxMs]);

  const markerId = `gantt-arrow-${props.id ?? "default"}`;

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
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g
          data-glimmer-role="plot-area"
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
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
          </defs>

          {/* Timeline header */}
          <g data-glimmer-role="gantt-timeline-header">
            <text x={4} y={-10} fontSize={11} fontWeight={600} fill={themeTokens.mutedForeground}>
              Task
            </text>
            {tickValues.map((ms, i) => {
              const x = timeScale(ms);
              return (
                <g key={`gt-${i}`}>
                  <line
                    x1={x}
                    y1={0}
                    x2={x}
                    y2={rowCount * rowH}
                    stroke={themeTokens.gridColor}
                    strokeDasharray="3 3"
                  />
                  <text
                    x={x}
                    y={-10}
                    textAnchor={i === 0 ? "start" : i === tickValues.length - 1 ? "end" : "middle"}
                    fontSize={10.5}
                    fill={themeTokens.mutedForeground}
                  >
                    {formatShortDate(ms)}
                  </text>
                </g>
              );
            })}
          </g>

          {/* Row bands and TreeGrid labels */}
          {flattened.rows.map((row, rIdx) => {
            const y = rIdx * rowH;
            const indent = row.depth * 14;
            const barColor =
              row.task.color ??
              themeTokens.palette[row.depth % themeTokens.palette.length] ??
              "#2563eb";
            const x0 = timeScale(row.startMs);
            const x1 = timeScale(row.endMs);
            const barW = Math.max(6, x1 - x0);
            const barH = Math.max(12, rowH * 0.58);
            const barY = y + (rowH - barH) / 2;
            const progress = Math.max(0, Math.min(1, row.task.progress ?? 0));
            const isMilestone = Boolean(row.task.milestone) || row.startMs === row.endMs;
            const fg = accessibleForeground(barColor);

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
                    onClick={() => toggleCollapse(row.task.id, row.isCollapsed, row.task.collapsed)}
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
                  {row.task.name.length > 22 ? `${row.task.name.slice(0, 21)}…` : row.task.name}
                </text>

                {/* Task bar or Milestone diamond */}
                {isMilestone ? (
                  <polygon
                    data-glimmer-role="datum"
                    data-glimmer-task-id={row.task.id}
                    points={`${x0},${y + rowH / 2 - 7} ${x0 + 7},${y + rowH / 2} ${x0},${y + rowH / 2 + 7} ${x0 - 7},${y + rowH / 2}`}
                    fill={barColor}
                    stroke={themeTokens.background}
                    strokeWidth={1.2}
                    onPointerMove={() =>
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: rIdx,
                        focusedSeriesIndex: 0,
                        activeXLabel: row.task.name,
                        pointerX: viewport.plotBox.x + x0,
                        pointerY: viewport.plotBox.y + y + rowH / 2,
                        items: [
                          {
                            seriesId: "milestone",
                            label: "Milestone",
                            color: barColor,
                            value: formatShortDate(row.startMs),
                            formattedValue: formatShortDate(row.startMs)
                          }
                        ]
                      })
                    }
                  />
                ) : (
                  <g
                    data-glimmer-role="datum"
                    data-glimmer-task-id={row.task.id}
                    onPointerMove={() =>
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
                      })
                    }
                  >
                    <rect
                      x={x0}
                      y={barY}
                      width={barW}
                      height={barH}
                      rx={4}
                      fill={barColor}
                      fillOpacity={0.32}
                      stroke={barColor}
                      strokeWidth={1}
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
                        fontSize={10}
                        fontWeight={600}
                        fill={progress > 0.5 ? fg : themeTokens.foreground}
                      >
                        {`${Math.round(progress * 100)}%`}
                      </text>
                    ) : null}
                  </g>
                )}
              </g>
            );
          })}

          {/* Dependency connector arrows */}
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

          {/* Today vertical marker */}
          {todayMs !== null ? (
            <g data-glimmer-role="gantt-today">
              <line
                x1={timeScale(todayMs)}
                y1={0}
                x2={timeScale(todayMs)}
                y2={rowCount * rowH}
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

          {/* Divider between TreeGrid rail and Timeline */}
          <line
            x1={railWidth}
            y1={-16}
            x2={railWidth}
            y2={rowCount * rowH}
            stroke={themeTokens.axisColor}
          />
        </g>
      )}
    </ChartRoot>
  );
}
