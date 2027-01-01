import React, {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState
} from "react";
import { PALETTE_CVD_SAFE, PALETTE_DEFAULT } from "@glimmercn/primitives";
import type { ChartDigest, ChartKind, ChartStatus } from "@glimmercn/digest";
import { useChartDashboard } from "../dashboard/DashboardProvider.js";

export interface Margin {
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly left: number;
}

export interface PlotBox {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export interface CoordinateViewport {
  readonly width: number;
  readonly height: number;
  readonly margin: Margin;
  readonly plotBox: PlotBox;
}

export interface TooltipPayloadItem {
  readonly seriesId: string;
  readonly label: string;
  readonly color: string;
  readonly value: number | string | null;
  readonly formattedValue: string;
  readonly unit?: string | null;
}

export interface InteractionState {
  readonly mode: "idle" | "hovering" | "keyboard-focused" | "pinned";
  readonly activeIndex: number;
  readonly focusedSeriesIndex: number;
  readonly activeXLabel: string;
  readonly pointerX: number;
  readonly pointerY: number;
  readonly items: readonly TooltipPayloadItem[];
}

export interface ChartThemeTokens {
  readonly background: string;
  readonly foreground: string;
  readonly mutedForeground: string;
  readonly gridColor: string;
  readonly axisColor: string;
  readonly tooltipBg: string;
  readonly tooltipBorder: string;
  readonly crosshairColor: string;
  readonly palette: readonly string[];
}

export function resolveThemeTokens(
  theme: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe" = "auto"
): ChartThemeTokens {
  if (theme === "dark") {
    return {
      background: "#09090b",
      foreground: "#fafafa",
      mutedForeground: "#a1a1aa",
      gridColor: "rgba(255,255,255,0.09)",
      axisColor: "rgba(255,255,255,0.24)",
      tooltipBg: "rgba(24,24,27,0.96)",
      tooltipBorder: "rgba(255,255,255,0.16)",
      crosshairColor: "rgba(255,255,255,0.38)",
      palette: PALETTE_DEFAULT
    };
  }
  if (theme === "high-contrast") {
    return {
      background: "#000000",
      foreground: "#ffffff",
      mutedForeground: "#e4e4e7",
      gridColor: "rgba(255,255,255,0.28)",
      axisColor: "#ffffff",
      tooltipBg: "#000000",
      tooltipBorder: "#ffffff",
      crosshairColor: "#ffff00",
      palette: ["#38bdf8", "#facc15", "#4ade80", "#fb7185", "#c084fc", "#fb923c"]
    };
  }
  return {
    background: "var(--glimmer-bg, #ffffff)",
    foreground: "var(--glimmer-fg, #09090b)",
    mutedForeground: "var(--glimmer-muted-fg, #52525b)",
    gridColor: "var(--glimmer-grid, rgba(9,9,11,0.08))",
    axisColor: "var(--glimmer-axis, rgba(9,9,11,0.22))",
    tooltipBg: "var(--glimmer-tooltip-bg, rgba(255,255,255,0.97))",
    tooltipBorder: "var(--glimmer-tooltip-border, rgba(9,9,11,0.14))",
    crosshairColor: "var(--glimmer-crosshair, rgba(9,9,11,0.32))",
    palette: theme === "cvd-safe" ? PALETTE_CVD_SAFE : PALETTE_DEFAULT
  };
}

export interface AutoMarginInput {
  readonly width: number;
  readonly height: number;
  readonly hasLeftAxis?: boolean;
  readonly hasRightAxis?: boolean;
  readonly hasBottomAxis?: boolean;
  readonly hasBottomAxisLabel?: boolean;
  readonly maxLeftTickChars?: number;
  readonly maxRightTickChars?: number;
  readonly rotatedBottomTicks?: boolean;
  readonly maxBottomTickChars?: number;
  readonly userMargin?: Partial<Margin>;
}

export function solveAutoMargins(input: AutoMarginInput): CoordinateViewport {
  const width = Math.max(0, Number.isFinite(input.width) ? input.width : 640);
  const height = Math.max(0, Number.isFinite(input.height) ? input.height : 360);

  const charPx = 6.8;
  const autoLeft = input.hasLeftAxis
    ? Math.max(40, Math.min(96, Math.ceil((input.maxLeftTickChars ?? 5) * charPx + 16)))
    : 16;
  const autoRight = input.hasRightAxis
    ? Math.max(40, Math.min(96, Math.ceil((input.maxRightTickChars ?? 5) * charPx + 16)))
    : 18;
  const labelExtra = input.hasBottomAxisLabel ? 14 : 0;
  const autoBottom = input.hasBottomAxis
    ? (input.rotatedBottomTicks
        ? Math.max(42, Math.min(84, Math.ceil((input.maxBottomTickChars ?? 8) * 4.8 + 18)))
        : 28) + labelExtra
    : 14;
  const autoTop = 16;

  let left = input.userMargin?.left ?? autoLeft;
  let right = input.userMargin?.right ?? autoRight;
  let top = input.userMargin?.top ?? autoTop;
  let bottom = input.userMargin?.bottom ?? autoBottom;

  if (width >= 64 && left + right >= width - 24) {
    const scale = (width - 24) / Math.max(1, left + right);
    left = Math.floor(left * scale);
    right = Math.floor(right * scale);
  }
  if (height >= 64 && top + bottom >= height - 24) {
    const scale = (height - 24) / Math.max(1, top + bottom);
    top = Math.floor(top * scale);
    bottom = Math.floor(bottom * scale);
  }

  const margin: Margin = {
    top: Math.max(0, top),
    right: Math.max(0, right),
    bottom: Math.max(0, bottom),
    left: Math.max(0, left)
  };

  const plotBox: PlotBox = {
    x: margin.left,
    y: margin.top,
    width: Math.max(0, width - margin.left - margin.right),
    height: Math.max(0, height - margin.top - margin.bottom)
  };

  return { width, height, margin, plotBox };
}

export function useResponsiveViewport(
  containerRef: React.RefObject<HTMLDivElement | null>,
  explicitWidth?: number,
  explicitHeight?: number,
  aspectRatio?: number
): { readonly width: number; readonly height: number } {
  const defaultW = explicitWidth ?? 640;
  const defaultH =
    explicitHeight ?? (aspectRatio && aspectRatio > 0 ? Math.round(defaultW / aspectRatio) : 320);

  const [measuredWidth, setMeasuredWidth] = useState<number>(defaultW);
  const [measuredHeight, setMeasuredHeight] = useState<number>(defaultH);

  useEffect(() => {
    if (explicitWidth !== undefined && explicitHeight !== undefined) {
      setMeasuredWidth(explicitWidth);
      setMeasuredHeight(explicitHeight);
      return;
    }

    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;

    let rafId = 0;
    const observer = new ResizeObserver((entries) => {
      const entry = entries[0];
      if (!entry) return;
      const boxW = Math.round(entry.contentRect.width);
      const boxH = Math.round(entry.contentRect.height);
      if (boxW <= 0) return;

      const schedule = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (cb: () => void) => window.setTimeout(cb, 0);
      if (rafId && typeof cancelAnimationFrame === "function") cancelAnimationFrame(rafId);
      rafId = schedule(() => {
        const nextW = explicitWidth ?? boxW;
        const nextH =
          explicitHeight ??
          (aspectRatio && aspectRatio > 0
            ? Math.round(nextW / aspectRatio)
            : defaultH);
        setMeasuredWidth(nextW);
        setMeasuredHeight(nextH);
      });
    });

    observer.observe(el);
    return () => {
      if (rafId && typeof cancelAnimationFrame === "function") cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [containerRef, explicitWidth, explicitHeight, aspectRatio, defaultH]);

  return {
    width: explicitWidth ?? measuredWidth,
    height: explicitHeight ?? measuredHeight
  };
}

export interface ChartContextValue {
  readonly chartId: string;
  readonly kind: ChartKind;
  readonly status: ChartStatus;
  readonly viewport: CoordinateViewport;
  readonly theme: ChartThemeTokens;
  readonly digest: ChartDigest;
  readonly hiddenSeries: ReadonlySet<string>;
  readonly highlightedSeriesId: string | null;
  readonly interaction: InteractionState;
  toggleSeries(seriesId: string): void;
  soloSeries(seriesId: string, allSeriesIds: readonly string[]): void;
  showAllSeries(): void;
  setHighlightedSeriesId(seriesId: string | null): void;
  setInteraction(next: InteractionState): void;
}

const ChartContext = createContext<ChartContextValue | null>(null);

export function useChartContext(): ChartContextValue {
  const ctx = useContext(ChartContext);
  if (!ctx) {
    throw new Error("Glimmer chart child components must be rendered inside a Glimmer chart root.");
  }
  return ctx;
}

export interface ChartRootProps {
  readonly id?: string;
  readonly kind: ChartKind;
  readonly title?: string;
  readonly description?: string;
  readonly width?: number;
  readonly height?: number;
  readonly aspectRatio?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly viewport: CoordinateViewport;
  readonly digest: ChartDigest;
  readonly emitDigest?: boolean;
  readonly itemCount: number;
  readonly seriesCount: number;
  readonly resolveKeyboardItems?: (
    datumIndex: number,
    seriesIndex: number
  ) => { xLabel: string; px: number; py: number; items: readonly TooltipPayloadItem[] } | null;
  readonly headerSlot?: React.ReactNode | ((ctx: ChartContextValue) => React.ReactNode);
  readonly footerSlot?: React.ReactNode | ((ctx: ChartContextValue) => React.ReactNode);
  readonly htmlOverlaySlot?: (ctx: ChartContextValue) => React.ReactNode;
  readonly children: (ctx: ChartContextValue) => React.ReactNode;
  readonly className?: string;
  readonly style?: React.CSSProperties;
  readonly onContainerMeasure?: (size: { width: number; height: number }) => void;
}

export const IDLE_INTERACTION: InteractionState = {
  mode: "idle",
  activeIndex: -1,
  focusedSeriesIndex: 0,
  activeXLabel: "",
  pointerX: 0,
  pointerY: 0,
  items: []
};

export function ChartRoot(props: ChartRootProps): React.ReactElement {
  const reactId = useId().replace(/:/g, "");
  const chartId = props.id ?? props.digest.chartId ?? `glimmer-${reactId}`;
  const titleId = `${chartId}-title`;
  const descId = `${chartId}-desc`;

  const containerRef = useRef<HTMLDivElement | null>(null);
  const measured = useResponsiveViewport(
    containerRef,
    props.width,
    props.height,
    props.aspectRatio
  );

  useEffect(() => {
    props.onContainerMeasure?.(measured);
  }, [measured.width, measured.height]);

  const dashboard = useChartDashboard();
  const [localHiddenSeries, setLocalHiddenSeries] = useState<ReadonlySet<string>>(() => new Set());
  const [highlightedSeriesId, setHighlightedSeriesId] = useState<string | null>(null);
  const [interaction, setInteraction] = useState<InteractionState>(IDLE_INTERACTION);

  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? "auto"), [props.theme]);

  const useSharedLegend = Boolean(dashboard?.syncLegend);
  const hiddenSeries = useSharedLegend ? dashboard!.hiddenSeries : localHiddenSeries;

  const toggleSeries = (seriesId: string) => {
    if (useSharedLegend) {
      dashboard!.toggleSharedSeries(seriesId);
      return;
    }
    setLocalHiddenSeries((prev) => {
      const next = new Set(prev);
      if (next.has(seriesId)) next.delete(seriesId);
      else next.add(seriesId);
      return next;
    });
  };

  const soloSeries = (seriesId: string, allSeriesIds: readonly string[]) => {
    if (useSharedLegend) {
      dashboard!.soloSharedSeries(seriesId, allSeriesIds);
      return;
    }
    setLocalHiddenSeries((prev) => {
      const others = allSeriesIds.filter((id) => id !== seriesId);
      const alreadySolo =
        !prev.has(seriesId) && others.length > 0 && others.every((id) => prev.has(id));
      if (alreadySolo) {
        return new Set();
      }
      return new Set(others);
    });
  };

  const showAllSeries = () => {
    if (useSharedLegend) {
      dashboard!.showAllSharedSeries();
      return;
    }
    setLocalHiddenSeries(new Set());
  };

  const ctxValue: ChartContextValue = {
    chartId,
    kind: props.kind,
    status: props.digest.status,
    viewport: props.viewport,
    theme: themeTokens,
    digest: { ...props.digest, chartId },
    hiddenSeries,
    highlightedSeriesId,
    interaction,
    toggleSeries,
    soloSeries,
    showAllSeries,
    setHighlightedSeriesId,
    setInteraction
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (props.itemCount <= 0 || !props.resolveKeyboardItems) return;

    let nextDatum = interaction.activeIndex < 0 ? 0 : interaction.activeIndex;
    let nextSeries = interaction.focusedSeriesIndex;
    let handled = false;

    if (e.key === "ArrowRight") {
      nextDatum = Math.min(props.itemCount - 1, interaction.activeIndex < 0 ? 0 : interaction.activeIndex + 1);
      handled = true;
    } else if (e.key === "ArrowLeft") {
      nextDatum = Math.max(0, interaction.activeIndex <= 0 ? 0 : interaction.activeIndex - 1);
      handled = true;
    } else if (e.key === "Home") {
      nextDatum = 0;
      handled = true;
    } else if (e.key === "End") {
      nextDatum = props.itemCount - 1;
      handled = true;
    } else if (e.key === "ArrowDown" && props.seriesCount > 1) {
      nextSeries = (nextSeries + 1) % props.seriesCount;
      handled = true;
    } else if (e.key === "ArrowUp" && props.seriesCount > 1) {
      nextSeries = (nextSeries - 1 + props.seriesCount) % props.seriesCount;
      handled = true;
    } else if (e.key === "Enter" || e.key === " ") {
      if (interaction.activeIndex >= 0) {
        setInteraction({
          ...interaction,
          mode: interaction.mode === "pinned" ? "keyboard-focused" : "pinned"
        });
        e.preventDefault();
      }
      return;
    } else if (e.key === "Escape") {
      setInteraction(IDLE_INTERACTION);
      e.preventDefault();
      return;
    }

    if (handled) {
      e.preventDefault();
      const resolved = props.resolveKeyboardItems(nextDatum, nextSeries);
      if (resolved) {
        setInteraction({
          mode: "keyboard-focused",
          activeIndex: nextDatum,
          focusedSeriesIndex: nextSeries,
          activeXLabel: resolved.xLabel,
          pointerX: resolved.px,
          pointerY: resolved.py,
          items: resolved.items
        });
      }
    }
  };

  const liveAnnouncement =
    interaction.activeIndex >= 0 && interaction.items.length > 0
      ? `${interaction.activeXLabel}: ${interaction.items
          .map((it) => `${it.label} ${it.formattedValue}`)
          .join(", ")}`
      : "";

  const safeDigestJson = useMemo(() => {
    const payload = { ...props.digest, chartId };
    return JSON.stringify(payload).replace(/</g, "\\u003c");
  }, [props.digest, chartId]);

  const errorDiagnostics = props.digest.diagnostics.filter((d) => d.severity === "error");
  const resolvedHeader =
    typeof props.headerSlot === "function" ? props.headerSlot(ctxValue) : props.headerSlot;
  const resolvedFooter =
    typeof props.footerSlot === "function" ? props.footerSlot(ctxValue) : props.footerSlot;

  const srOnlyStyle: React.CSSProperties = {
    position: "absolute",
    width: 1,
    height: 1,
    padding: 0,
    margin: -1,
    overflow: "hidden",
    clip: "rect(0, 0, 0, 0)",
    whiteSpace: "nowrap",
    border: 0
  };

  return (
    <ChartContext.Provider value={ctxValue}>
      <div
        ref={containerRef}
        data-glimmer-chart={chartId}
        data-glimmer-kind={props.kind}
        data-glimmer-status={props.digest.status}
        tabIndex={0}
        onKeyDown={handleKeyDown}
        className={props.className}
        style={{
          position: "relative",
          width: props.width !== undefined ? `${props.width}px` : "100%",
          fontFamily:
            "var(--glimmer-font-sans, ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif)",
          color: themeTokens.foreground,
          background: themeTokens.background,
          borderRadius: 10,
          outlineOffset: 2,
          boxSizing: "border-box",
          userSelect: "none",
          ...props.style
        }}
      >
        {/* Accessible chart title & caption referenced by aria-labelledby without SVG <title> native OS hover tooltips */}
        <span id={titleId} style={srOnlyStyle}>
          {props.title ?? `${props.kind} chart`}
        </span>
        <span id={descId} style={srOnlyStyle}>
          {props.description ?? props.digest.caption}
        </span>

        {props.title ? (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "8px 12px 2px 12px",
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: "-0.01em"
            }}
          >
            <span>{props.title}</span>
            {resolvedHeader}
          </div>
        ) : (
          resolvedHeader
        )}

        {errorDiagnostics.length > 0 ? (
          <div
            role="alert"
            data-glimmer-role="diagnostic-banner"
            style={{
              margin: "6px 12px 4px 12px",
              padding: "8px 12px",
              borderRadius: 8,
              background: "rgba(225, 29, 72, 0.1)",
              border: "1px solid rgba(225, 29, 72, 0.42)",
              color: themeTokens.foreground,
              fontSize: 12,
              lineHeight: 1.45,
              pointerEvents: "auto"
            }}
          >
            <div style={{ fontWeight: 700, color: "#f43f5e", marginBottom: 2 }}>
              Glimmer Diagnostic ({errorDiagnostics[0]!.code})
            </div>
            <div>{errorDiagnostics[0]!.message}</div>
            <div style={{ opacity: 0.85, marginTop: 2 }}>{errorDiagnostics[0]!.suggestion}</div>
          </div>
        ) : null}

        <div style={{ position: "relative", width: "100%", height: props.viewport.height }}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width={props.viewport.width}
            height={props.viewport.height}
            viewBox={`0 0 ${props.viewport.width} ${props.viewport.height}`}
            role="graphics-document"
            aria-roledescription="chart"
            aria-labelledby={`${titleId} ${descId}`}
            style={{ display: "block", width: "100%", height: "100%", overflow: "visible" }}
          >
            {props.children(ctxValue)}
          </svg>

          {errorDiagnostics.length === 0 && props.digest.status === "empty" ? (
            <div
              data-glimmer-role="empty-state"
              style={{
                position: "absolute",
                inset: 0,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                color: themeTokens.mutedForeground,
                fontSize: 12,
                pointerEvents: "none"
              }}
            >
              No data available to display
            </div>
          ) : null}

          {props.htmlOverlaySlot?.(ctxValue)}
        </div>

        {resolvedFooter}

        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          style={srOnlyStyle}
        >
          {liveAnnouncement}
        </div>

        {props.emitDigest !== false ? (
          <script
            type="application/glimmer+json"
            data-glimmer-digest={chartId}
            dangerouslySetInnerHTML={{ __html: safeDigestJson }}
          />
        ) : null}
      </div>
    </ChartContext.Provider>
  );
}
