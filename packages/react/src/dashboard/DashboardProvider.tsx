import React, { createContext, useCallback, useContext, useMemo, useState } from "react";
import { matchesFilterPredicate, type FilterPredicate } from "@glimmercn/digest";

export interface DashboardSelection {
  readonly field: string;
  readonly value: string | number;
  readonly sourceId?: string;
}

export interface DashboardHover {
  readonly field?: string;
  readonly value: string | number;
  readonly sourceId?: string;
}

export interface FilterRowsOptions {
  readonly excludeField?: string;
  readonly applySelection?: boolean;
  readonly selectionField?: string;
}

export interface ChartDashboardContextValue {
  readonly selection: DashboardSelection | null;
  readonly hoverItem: DashboardHover | null;
  readonly filters: readonly FilterPredicate[];
  readonly ranges: Readonly<Record<string, readonly [number, number] | null>>;
  readonly hiddenSeries: ReadonlySet<string>;
  readonly syncLegend: boolean;
  setSelection(next: DashboardSelection | null): void;
  toggleSelection(field: string, value: string | number, sourceId?: string): void;
  setHoverItem(next: DashboardHover | null): void;
  setFilter(filter: FilterPredicate): void;
  removeFilter(field: string): void;
  clearFilters(): void;
  filterRows<T extends Record<string, unknown>>(
    rows: readonly T[],
    options?: FilterRowsOptions
  ): readonly T[];
  setRange(syncId: string, range: readonly [number, number] | null): void;
  toggleSharedSeries(seriesId: string): void;
  soloSharedSeries(seriesId: string, allSeriesIds: readonly string[]): void;
  showAllSharedSeries(): void;
}

export function dashboardValuesMatch(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (typeof a === "string" && typeof b === "string") {
    return a.toLowerCase() === b.toLowerCase();
  }
  return false;
}

export function clampNormalizedRange(
  range: readonly [number, number] | null | undefined
): readonly [number, number] | null {
  if (!range) return null;
  const a = Number.isFinite(range[0]) ? Math.max(0, Math.min(1, range[0])) : 0;
  const b = Number.isFinite(range[1]) ? Math.max(0, Math.min(1, range[1])) : 1;
  const lo = Math.min(a, b);
  const hi = Math.max(a, b);
  if (hi - lo < 0.001) return [lo, Math.min(1, lo + 0.01)];
  return [lo, hi];
}

const ChartDashboardContext = createContext<ChartDashboardContextValue | null>(null);

export function useChartDashboard(): ChartDashboardContextValue | null {
  return useContext(ChartDashboardContext);
}

export function useRequiredChartDashboard(): ChartDashboardContextValue {
  const ctx = useContext(ChartDashboardContext);
  if (!ctx) {
    throw new Error("useRequiredChartDashboard must be used inside a <ChartDashboardProvider>.");
  }
  return ctx;
}

export interface ChartDashboardProviderProps {
  readonly selection?: DashboardSelection | null;
  readonly defaultSelection?: DashboardSelection | null;
  readonly onSelectionChange?: (selection: DashboardSelection | null) => void;
  readonly filters?: readonly FilterPredicate[];
  readonly defaultFilters?: readonly FilterPredicate[];
  readonly onFiltersChange?: (filters: readonly FilterPredicate[]) => void;
  readonly ranges?: Readonly<Record<string, readonly [number, number] | null>>;
  readonly defaultRanges?: Readonly<Record<string, readonly [number, number] | null>>;
  readonly onRangeChange?: (syncId: string, range: readonly [number, number] | null) => void;
  readonly syncLegend?: boolean;
  readonly children: React.ReactNode;
}

export function ChartDashboardProvider(props: ChartDashboardProviderProps): React.ReactElement {
  const [internalSelection, setInternalSelection] = useState<DashboardSelection | null>(
    props.defaultSelection ?? null
  );
  const [hoverItem, setHoverItem] = useState<DashboardHover | null>(null);
  const [internalFilters, setInternalFilters] = useState<readonly FilterPredicate[]>(
    props.defaultFilters ?? []
  );
  const [internalRanges, setInternalRanges] = useState<
    Readonly<Record<string, readonly [number, number] | null>>
  >(props.defaultRanges ?? {});
  const [hiddenSeries, setHiddenSeries] = useState<ReadonlySet<string>>(() => new Set());

  const selection = props.selection !== undefined ? props.selection : internalSelection;
  const filters = props.filters !== undefined ? props.filters : internalFilters;
  const ranges = props.ranges !== undefined ? props.ranges : internalRanges;
  const syncLegend = props.syncLegend ?? false;

  const setSelection = useCallback(
    (next: DashboardSelection | null) => {
      if (props.selection === undefined) {
        setInternalSelection(next);
      }
      props.onSelectionChange?.(next);
    },
    [props.selection, props.onSelectionChange]
  );

  const toggleSelection = useCallback(
    (field: string, value: string | number, sourceId?: string) => {
      const isSame =
        selection !== null &&
        dashboardValuesMatch(selection.field, field) &&
        dashboardValuesMatch(selection.value, value);
      if (isSame) {
        setSelection(null);
      } else {
        setSelection({ field, value, ...(sourceId ? { sourceId } : {}) });
      }
    },
    [selection, setSelection]
  );

  const setFilter = useCallback(
    (filter: FilterPredicate) => {
      const next = [...filters.filter((f) => f.field !== filter.field), filter];
      if (props.filters === undefined) {
        setInternalFilters(next);
      }
      props.onFiltersChange?.(next);
    },
    [filters, props.filters, props.onFiltersChange]
  );

  const removeFilter = useCallback(
    (field: string) => {
      const next = filters.filter((f) => f.field !== field);
      if (props.filters === undefined) {
        setInternalFilters(next);
      }
      props.onFiltersChange?.(next);
    },
    [filters, props.filters, props.onFiltersChange]
  );

  const clearFilters = useCallback(() => {
    if (props.filters === undefined) {
      setInternalFilters([]);
    }
    props.onFiltersChange?.([]);
    setSelection(null);
  }, [props.filters, props.onFiltersChange, setSelection]);

  const filterRows = useCallback(
    <T extends Record<string, unknown>>(
      rows: readonly T[],
      options?: FilterRowsOptions
    ): readonly T[] => {
      const activeFilters = options?.excludeField
        ? filters.filter((f) => f.field !== options.excludeField)
        : filters;

      let out =
        activeFilters.length > 0
          ? rows.filter((row) => activeFilters.every((f) => matchesFilterPredicate(row, f)))
          : rows;

      if (options?.applySelection && selection) {
        const targetField = options.selectionField ?? selection.field;
        const hasField = out.some((r) => targetField in r);
        if (hasField) {
          out = out.filter((r) => dashboardValuesMatch(r[targetField], selection.value));
        }
      }

      return out;
    },
    [filters, selection]
  );

  const setRange = useCallback(
    (syncId: string, range: readonly [number, number] | null) => {
      const normalized = clampNormalizedRange(range);
      if (props.ranges === undefined) {
        setInternalRanges((prev) => ({ ...prev, [syncId]: normalized }));
      }
      props.onRangeChange?.(syncId, normalized);
    },
    [props.ranges, props.onRangeChange]
  );

  const toggleSharedSeries = useCallback((seriesId: string) => {
    setHiddenSeries((prev) => {
      const next = new Set(prev);
      if (next.has(seriesId)) next.delete(seriesId);
      else next.add(seriesId);
      return next;
    });
  }, []);

  const soloSharedSeries = useCallback(
    (seriesId: string, allSeriesIds: readonly string[]) => {
      setHiddenSeries((prev) => {
        const others = allSeriesIds.filter((id) => id !== seriesId);
        const alreadySolo =
          !prev.has(seriesId) && others.length > 0 && others.every((id) => prev.has(id));
        if (alreadySolo) {
          return new Set();
        }
        return new Set(others);
      });
    },
    []
  );

  const showAllSharedSeries = useCallback(() => {
    setHiddenSeries(new Set());
  }, []);

  const value = useMemo<ChartDashboardContextValue>(
    () => ({
      selection,
      hoverItem,
      filters,
      ranges,
      hiddenSeries,
      syncLegend,
      setSelection,
      toggleSelection,
      setHoverItem,
      setFilter,
      removeFilter,
      clearFilters,
      filterRows,
      setRange,
      toggleSharedSeries,
      soloSharedSeries,
      showAllSharedSeries
    }),
    [
      selection,
      hoverItem,
      filters,
      ranges,
      hiddenSeries,
      syncLegend,
      setSelection,
      toggleSelection,
      setFilter,
      removeFilter,
      clearFilters,
      filterRows,
      setRange,
      toggleSharedSeries,
      soloSharedSeries,
      showAllSharedSeries
    ]
  );

  return (
    <ChartDashboardContext.Provider value={value}>
      {props.children}
    </ChartDashboardContext.Provider>
  );
}
