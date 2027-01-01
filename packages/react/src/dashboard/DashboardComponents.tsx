import React, { useMemo, useState } from "react";
import { formatValue, isFiniteNumber, type ValueFormatPreset } from "@glimmercn/primitives";
import { humanizeKey } from "@glimmercn/digest";
import { resolveThemeTokens } from "../context/ChartContext.js";
import { Sparkline } from "../micro/MicroCharts.js";
import { dashboardValuesMatch, useChartDashboard } from "./DashboardProvider.js";

export interface KpiCardProps {
  readonly id?: string;
  readonly title: string;
  readonly value: number | string;
  readonly format?: ValueFormatPreset;
  readonly delta?: number;
  readonly deltaLabel?: string;
  readonly target?: number;
  readonly sparklineData?: readonly (number | Record<string, unknown>)[];
  readonly sparklineField?: string;
  readonly color?: string;
  readonly linkField?: string;
  readonly linkValue?: string | number;
  readonly onClick?: () => void;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly className?: string;
  readonly style?: React.CSSProperties;
}

export function KpiCard(props: KpiCardProps): React.ReactElement {
  const dashboard = useChartDashboard();
  const theme = useMemo(() => resolveThemeTokens(props.theme ?? "auto"), [props.theme]);
  const accent = props.color ?? theme.palette[0] ?? "#2563eb";
  const isSelected = Boolean(
    props.linkField &&
      props.linkValue !== undefined &&
      dashboard?.selection &&
      dashboardValuesMatch(dashboard.selection.field, props.linkField) &&
      dashboardValuesMatch(dashboard.selection.value, props.linkValue)
  );
  const formattedValue =
    typeof props.value === "number"
      ? formatValue(props.value, props.format ?? "compact")
      : props.value;

  const hasDelta = props.delta !== undefined && Number.isFinite(props.delta);
  const deltaPositive = (props.delta ?? 0) > 0;
  const deltaNegative = (props.delta ?? 0) < 0;
  const deltaColor = deltaPositive ? "#10b981" : deltaNegative ? "#ef4444" : theme.mutedForeground;

  const progressPct =
    typeof props.value === "number" &&
    typeof props.target === "number" &&
    props.target > 0
      ? Math.max(0, Math.min(100, (props.value / props.target) * 100))
      : null;

  const sparkRows = useMemo(() => {
    if (!props.sparklineData) return [];
    const key = props.sparklineField ?? "value";
    return props.sparklineData.map((d, i) =>
      typeof d === "number" ? { index: i, [key]: d } : d
    );
  }, [props.sparklineData, props.sparklineField]);

  const interactive = Boolean(props.onClick || (props.linkField && props.linkValue !== undefined));

  return (
    <div
      data-glimmer-role="kpi-card"
      data-glimmer-selected={isSelected ? "true" : undefined}
      {...(props.id ? { id: props.id } : {})}
      className={props.className}
      onClick={
        interactive
          ? () => {
              props.onClick?.();
              if (props.linkField && props.linkValue !== undefined && dashboard) {
                dashboard.toggleSelection(props.linkField, props.linkValue, props.id ?? "kpi");
              }
            }
          : undefined
      }
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 8,
        minWidth: 0,
        padding: "14px 16px",
        borderRadius: 10,
        background: theme.background,
        color: theme.foreground,
        border: `1.5px solid ${isSelected ? accent : theme.gridColor}`,
        cursor: interactive ? "pointer" : undefined,
        fontFamily: "system-ui, -apple-system, sans-serif",
        ...props.style
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 600, color: theme.mutedForeground }}>
          {props.title}
        </span>
        {hasDelta ? (
          <span
            data-glimmer-role="kpi-delta"
            style={{
              fontSize: 11.5,
              fontWeight: 600,
              color: deltaColor,
              fontVariantNumeric: "tabular-nums"
            }}
          >
            {deltaPositive ? "▲ +" : deltaNegative ? "▼ " : "— "}
            {props.delta!.toFixed(1)}%
            {props.deltaLabel ? ` ${props.deltaLabel}` : ""}
          </span>
        ) : null}
      </div>

      <div
        data-glimmer-role="kpi-value"
        style={{
          fontSize: 26,
          fontWeight: 700,
          lineHeight: 1.1,
          fontVariantNumeric: "tabular-nums"
        }}
      >
        {formattedValue}
      </div>

      {progressPct !== null ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 3 }}>
          <div
            style={{
              height: 6,
              borderRadius: 3,
              background: theme.gridColor,
              overflow: "hidden"
            }}
          >
            <div
              data-glimmer-role="kpi-target-bar"
              style={{
                width: `${progressPct.toFixed(1)}%`,
                height: "100%",
                background: accent,
                borderRadius: 3
              }}
            />
          </div>
          <span style={{ fontSize: 10.5, color: theme.mutedForeground }}>
            {progressPct.toFixed(0)}% of target ({formatValue(props.target!, props.format ?? "compact")})
          </span>
        </div>
      ) : null}

      {sparkRows.length > 1 ? (
        <div data-glimmer-role="kpi-sparkline" style={{ marginTop: 2 }}>
          <Sparkline
            data={sparkRows}
            field={props.sparklineField ?? "value"}
            color={accent}
            width={220}
            height={44}
            digest={false}
            {...(props.theme ? { theme: props.theme } : {})}
          />
        </div>
      ) : null}
    </div>
  );
}

export interface DataGridColumn<TDatum = Record<string, unknown>> {
  readonly key: (keyof TDatum & string) | string;
  readonly header?: string;
  readonly align?: "left" | "right" | "center";
  readonly format?: ValueFormatPreset;
  readonly cellType?: "text" | "bar" | "sparkline";
  readonly render?: (value: unknown, row: TDatum, rowIndex: number) => React.ReactNode;
}

export interface DataGridProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly data: readonly TDatum[];
  readonly columns?: readonly DataGridColumn<TDatum>[];
  readonly pageSize?: number;
  readonly searchable?: boolean;
  readonly sortable?: boolean;
  readonly selectedRowIndex?: number | null;
  readonly linkField?: string;
  readonly filterByDashboard?: boolean;
  readonly onRowClick?: (row: TDatum, index: number) => void;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly className?: string;
  readonly style?: React.CSSProperties;
}

export function DataGrid<TDatum = Record<string, unknown>>(
  props: DataGridProps<TDatum>
): React.ReactElement {
  const dashboard = useChartDashboard();
  const theme = useMemo(() => resolveThemeTokens(props.theme ?? "auto"), [props.theme]);
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [page, setPage] = useState(0);

  const pageSize = Math.max(1, props.pageSize ?? 10);
  const rawRows = props.data as readonly Record<string, unknown>[];
  const rows = useMemo(() => {
    if (!dashboard || props.filterByDashboard === false) return rawRows;
    const gridId = props.id ?? "grid";
    const shouldApplySelection = Boolean(
      dashboard.selection &&
        props.filterByDashboard &&
        dashboard.selection.sourceId !== gridId
    );
    return dashboard.filterRows(rawRows, {
      applySelection: shouldApplySelection,
      ...(props.linkField ? { selectionField: props.linkField } : {})
    });
  }, [rawRows, dashboard, props.filterByDashboard, props.linkField, props.id]);

  const columns = useMemo<readonly DataGridColumn<Record<string, unknown>>[]>(() => {
    if (props.columns && props.columns.length > 0) {
      return props.columns as readonly DataGridColumn<Record<string, unknown>>[];
    }
    const first = rows[0];
    if (!first) return [];
    return Object.keys(first).map((key) => ({
      key,
      header: humanizeKey(key),
      align: isFiniteNumber(first[key]) ? "right" : "left"
    }));
  }, [props.columns, rows]);

  // Max value per numeric bar column for relative bar lengths
  const barMaxByCol = useMemo(() => {
    const map = new Map<string, number>();
    for (const col of columns) {
      if (col.cellType !== "bar") continue;
      let max = 1;
      for (const r of rows) {
        const v = r[col.key];
        if (isFiniteNumber(v) && Math.abs(v) > max) max = Math.abs(v);
      }
      map.set(col.key, max);
    }
    return map;
  }, [columns, rows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const indexed = rows.map((row, originalIndex) => ({ row, originalIndex }));
    if (!q) return indexed;
    return indexed.filter(({ row }) =>
      columns.some((col) => {
        const val = row[col.key];
        return val !== null && val !== undefined && String(val).toLowerCase().includes(q);
      })
    );
  }, [rows, columns, search]);

  const sorted = useMemo(() => {
    if (!sortKey) return filtered;
    const copy = [...filtered];
    copy.sort((a, b) => {
      const va = a.row[sortKey];
      const vb = b.row[sortKey];
      let cmp = 0;
      if (isFiniteNumber(va) && isFiniteNumber(vb)) {
        cmp = va - vb;
      } else {
        cmp = String(va ?? "").localeCompare(String(vb ?? ""));
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
    return copy;
  }, [filtered, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, totalPages - 1);
  const pageRows = sorted.slice(safePage * pageSize, (safePage + 1) * pageSize);
  const accent = theme.palette[0] ?? "#2563eb";

  const handleSort = (key: string): void => {
    if (props.sortable === false) return;
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
    setPage(0);
  };

  return (
    <div
      data-glimmer-role="data-grid"
      {...(props.id ? { id: props.id } : {})}
      className={props.className}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 8,
        minWidth: 0,
        padding: 12,
        borderRadius: 10,
        background: theme.background,
        color: theme.foreground,
        border: `1px solid ${theme.gridColor}`,
        fontFamily: "system-ui, -apple-system, sans-serif",
        fontSize: 12.5,
        ...props.style
      }}
    >
      {(props.title || props.searchable !== false) ? (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12
          }}
        >
          {props.title ? (
            <div style={{ fontSize: 14, fontWeight: 700 }}>{props.title}</div>
          ) : (
            <div />
          )}
          {props.searchable !== false ? (
            <input
              type="search"
              data-glimmer-grid-search="true"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(0);
              }}
              placeholder="Filter rows…"
              aria-label="Filter table rows"
              style={{
                padding: "4px 8px",
                borderRadius: 6,
                border: `1px solid ${theme.gridColor}`,
                background: "transparent",
                color: theme.foreground,
                fontSize: 12,
                minWidth: 160
              }}
            />
          ) : null}
        </div>
      ) : null}

      <div style={{ overflowX: "auto" }}>
        <table
          style={{
            width: "100%",
            borderCollapse: "collapse",
            fontVariantNumeric: "tabular-nums"
          }}
        >
          <thead>
            <tr>
              {columns.map((col) => {
                const isSorted = sortKey === col.key;
                return (
                  <th
                    key={col.key}
                    data-glimmer-grid-sort={col.key}
                    onClick={() => handleSort(col.key)}
                    style={{
                      textAlign: col.align ?? "left",
                      padding: "7px 10px",
                      borderBottom: `1px solid ${theme.axisColor}`,
                      color: theme.mutedForeground,
                      fontWeight: 600,
                      fontSize: 11.5,
                      cursor: props.sortable !== false ? "pointer" : "default",
                      userSelect: "none",
                      whiteSpace: "nowrap"
                    }}
                  >
                    {col.header ?? humanizeKey(col.key)}
                    {isSorted ? (sortDir === "asc" ? " ▲" : " ▼") : ""}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td
                  colSpan={Math.max(1, columns.length)}
                  style={{
                    padding: 16,
                    textAlign: "center",
                    color: theme.mutedForeground
                  }}
                >
                  No matching rows
                </td>
              </tr>
            ) : (
              pageRows.map(({ row, originalIndex }) => {
                const isDashboardSelected = Boolean(
                  props.linkField &&
                    dashboard?.selection &&
                    dashboardValuesMatch(dashboard.selection.field, props.linkField) &&
                    dashboardValuesMatch(dashboard.selection.value, row[props.linkField])
                );
                const isSelected = props.selectedRowIndex === originalIndex || isDashboardSelected;
                return (
                  <tr
                    key={`row-${originalIndex}`}
                    data-glimmer-grid-row={originalIndex}
                    data-glimmer-selected={isSelected ? "true" : undefined}
                    onClick={() => {
                      props.onRowClick?.(row as unknown as TDatum, originalIndex);
                      if (props.linkField && dashboard) {
                        const val = row[props.linkField];
                        if (typeof val === "string" || typeof val === "number") {
                          dashboard.toggleSelection(props.linkField, val, props.id ?? "grid");
                        }
                      }
                    }}
                    style={{
                      background: isSelected ? "rgba(37, 99, 235, 0.12)" : "transparent",
                      cursor: props.onRowClick || props.linkField ? "pointer" : "default",
                      borderBottom: `1px solid ${theme.gridColor}`
                    }}
                  >
                    {columns.map((col) => {
                      const val = row[col.key];
                      let content: React.ReactNode;
                      if (col.render) {
                        content = col.render(val, row, originalIndex);
                      } else if (col.cellType === "sparkline" && Array.isArray(val)) {
                        const pts = val
                          .filter((n): n is number => isFiniteNumber(n))
                          .map((v, i) => ({ i, value: v }));
                        content =
                          pts.length > 1 ? (
                            <Sparkline
                              data={pts}
                              field="value"
                              width={90}
                              height={24}
                              digest={false}
                              color={accent}
                            />
                          ) : (
                            "—"
                          );
                      } else if (col.cellType === "bar" && isFiniteNumber(val)) {
                        const max = barMaxByCol.get(col.key) ?? 1;
                        const pct = Math.max(0, Math.min(100, (Math.abs(val) / max) * 100));
                        content = (
                          <div style={{ display: "flex", alignItems: "center", gap: 6, justifyContent: "flex-end" }}>
                            <div
                              style={{
                                width: 64,
                                height: 6,
                                borderRadius: 3,
                                background: theme.gridColor,
                                overflow: "hidden"
                              }}
                            >
                              <div
                                style={{
                                  width: `${pct.toFixed(1)}%`,
                                  height: "100%",
                                  background: accent
                                }}
                              />
                            </div>
                            <span>{formatValue(val, col.format ?? "compact")}</span>
                          </div>
                        );
                      } else if (isFiniteNumber(val)) {
                        content = formatValue(val, col.format ?? "number");
                      } else {
                        content = val !== null && val !== undefined ? String(val) : "—";
                      }

                      return (
                        <td
                          key={col.key}
                          style={{
                            textAlign: col.align ?? "left",
                            padding: "7px 10px"
                          }}
                        >
                          {content}
                        </td>
                      );
                    })}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {totalPages > 1 ? (
        <div
          data-glimmer-role="grid-pagination"
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 11.5,
            color: theme.mutedForeground,
            paddingTop: 2
          }}
        >
          <span>
            Page {safePage + 1} of {totalPages} ({sorted.length} rows)
          </span>
          <div style={{ display: "flex", gap: 6 }}>
            <button
              type="button"
              data-glimmer-grid-page="prev"
              disabled={safePage === 0}
              onClick={() => setPage((p) => Math.max(0, p - 1))}
              style={{
                padding: "2px 8px",
                borderRadius: 4,
                border: `1px solid ${theme.gridColor}`,
                background: "transparent",
                color: theme.foreground,
                cursor: safePage === 0 ? "not-allowed" : "pointer",
                opacity: safePage === 0 ? 0.45 : 1
              }}
            >
              Prev
            </button>
            <button
              type="button"
              data-glimmer-grid-page="next"
              disabled={safePage >= totalPages - 1}
              onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
              style={{
                padding: "2px 8px",
                borderRadius: 4,
                border: `1px solid ${theme.gridColor}`,
                background: "transparent",
                color: theme.foreground,
                cursor: safePage >= totalPages - 1 ? "not-allowed" : "pointer",
                opacity: safePage >= totalPages - 1 ? 0.45 : 1
              }}
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
