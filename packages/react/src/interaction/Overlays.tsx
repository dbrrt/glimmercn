import React from "react";
import type { GlimmerTaggedComponent } from "../axes/Axes.js";
import type {
  ChartContextValue,
  ChartThemeTokens,
  PlotBox,
  TooltipPayloadItem
} from "../context/ChartContext.js";

export interface TooltipProps {
  readonly enabled?: boolean;
  readonly render?: (payload: {
    readonly xLabel: string;
    readonly items: readonly TooltipPayloadItem[];
  }) => React.ReactNode;
}

export interface LegendProps {
  readonly position?: "top" | "bottom";
}

export interface ReferenceLineProps {
  readonly x?: string | number;
  readonly y?: number;
  readonly label?: string;
  readonly color?: string;
  readonly strokeDasharray?: string;
}

export interface ReferenceAreaProps {
  readonly x0?: string | number;
  readonly x1?: string | number;
  readonly y0?: number;
  readonly y1?: number;
  readonly label?: string;
  readonly color?: string;
}

export interface ReferenceDotProps {
  readonly x: string | number;
  readonly y: number;
  readonly label?: string;
  readonly color?: string;
  readonly r?: number;
}

export interface BrushProps {
  readonly syncId?: string;
  readonly defaultRange?: readonly [number, number];
  readonly range?: readonly [number, number] | null;
  readonly height?: number;
  readonly onBrushChange?: (range: readonly [number, number] | null) => void;
}

export const Tooltip: GlimmerTaggedComponent<TooltipProps> = Object.assign(
  function Tooltip(_props: TooltipProps): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "Tooltip" }
);

export const Legend: GlimmerTaggedComponent<LegendProps> = Object.assign(
  function Legend(_props: LegendProps): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "Legend" }
);

export const ReferenceLine: GlimmerTaggedComponent<ReferenceLineProps> = Object.assign(
  function ReferenceLine(_props: ReferenceLineProps): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "ReferenceLine" }
);

export const ReferenceArea: GlimmerTaggedComponent<ReferenceAreaProps> = Object.assign(
  function ReferenceArea(_props: ReferenceAreaProps): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "ReferenceArea" }
);

export const ReferenceDot: GlimmerTaggedComponent<ReferenceDotProps> = Object.assign(
  function ReferenceDot(_props: ReferenceDotProps): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "ReferenceDot" }
);

export const Brush: GlimmerTaggedComponent<BrushProps> = Object.assign(
  function Brush(_props: BrushProps): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "Brush" }
);

export function RenderCrosshair(props: {
  readonly plotBox: PlotBox;
  readonly xCoord: number | null;
  readonly activePoints: readonly { x: number; y: number; color: string }[];
  readonly theme: ChartThemeTokens;
}): React.ReactElement | null {
  if (props.xCoord === null) return null;

  return (
    <g
      data-glimmer-role="crosshair"
      transform={`translate(${props.plotBox.x},${props.plotBox.y})`}
      pointerEvents="none"
    >
      <line
        x1={Number(props.xCoord.toFixed(2))}
        x2={Number(props.xCoord.toFixed(2))}
        y1={0}
        y2={props.plotBox.height}
        stroke={props.theme.crosshairColor}
        strokeWidth={1}
        strokeDasharray="3 3"
      />
      {props.activePoints.map((pt, idx) => (
        <g key={`ch-pt-${idx}`} transform={`translate(${Number(pt.x.toFixed(2))},${Number(pt.y.toFixed(2))})`}>
          <circle r={6} fill={pt.color} fillOpacity={0.22} />
          <circle r={3.5} fill={pt.color} stroke="#ffffff" strokeWidth={1.5} />
        </g>
      ))}
    </g>
  );
}

export function RenderTooltipOverlay(props: {
  readonly ctx: ChartContextValue;
  readonly customRender?: TooltipProps["render"];
}): React.ReactElement | null {
  const { interaction, viewport, theme } = props.ctx;
  if (interaction.mode === "idle" || interaction.items.length === 0) return null;

  const cardWidth = 196;
  const flipLeft = interaction.pointerX + cardWidth + 20 > viewport.width;
  const left = flipLeft
    ? Math.max(8, interaction.pointerX - cardWidth - 12)
    : Math.min(Math.max(8, viewport.width - cardWidth - 8), interaction.pointerX + 12);
  const top = Math.max(8, Math.min(Math.max(8, viewport.height - 84), interaction.pointerY - 18));

  return (
    <div
      data-glimmer-role="tooltip"
      style={{
        position: "absolute",
        left,
        top,
        minWidth: 164,
        maxWidth: 256,
        padding: "8px 10px",
        borderRadius: 8,
        background: theme.tooltipBg,
        border: `1px solid ${theme.tooltipBorder}`,
        boxShadow: "0 8px 24px rgba(0, 0, 0, 0.14)",
        color: theme.foreground,
        fontSize: 12,
        lineHeight: 1.4,
        pointerEvents: "none",
        zIndex: 20,
        fontVariantNumeric: "tabular-nums"
      }}
    >
      {props.customRender ? (
        props.customRender({
          xLabel: interaction.activeXLabel,
          items: interaction.items
        })
      ) : (
        <>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              fontWeight: 600,
              marginBottom: 4,
              paddingBottom: 3,
              borderBottom: `1px solid ${theme.gridColor}`
            }}
          >
            <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {interaction.activeXLabel}
            </span>
            {interaction.mode === "pinned" ? (
              <span style={{ fontSize: 10, opacity: 0.7, flexShrink: 0 }}>Pinned</span>
            ) : null}
          </div>
          {interaction.items.map((item) => (
            <div
              key={item.seriesId}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 14,
                padding: "1.5px 0"
              }}
            >
              <span
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  minWidth: 0,
                  overflow: "hidden"
                }}
              >
                <span
                  style={{
                    width: 8,
                    height: 8,
                    borderRadius: "50%",
                    background: item.color,
                    display: "inline-block",
                    flexShrink: 0
                  }}
                />
                <span
                  style={{
                    color: theme.mutedForeground,
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap"
                  }}
                >
                  {item.label}
                </span>
              </span>
              <span style={{ fontWeight: 600, whiteSpace: "nowrap", flexShrink: 0 }}>
                {item.formattedValue}
              </span>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

export interface LegendItemDescriptor {
  readonly id: string;
  readonly label: string;
  readonly color: string;
}

export function RenderLegendBar(props: {
  readonly items: readonly LegendItemDescriptor[];
  readonly hiddenSeries: ReadonlySet<string>;
  readonly onToggle: (id: string) => void;
  readonly onSolo?: (id: string) => void;
  readonly onShowAll?: () => void;
  readonly onHover: (id: string | null) => void;
  readonly theme: ChartThemeTokens;
}): React.ReactElement | null {
  if (props.items.length === 0) return null;

  return (
    <div
      data-glimmer-role="legend"
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "center",
        gap: "6px 14px",
        padding: "4px 12px 10px 12px",
        fontSize: 12,
        lineHeight: 1.25
      }}
    >
      {props.items.map((item) => {
        const hidden = props.hiddenSeries.has(item.id);
        return (
          <button
            key={item.id}
            type="button"
            data-glimmer-legend-item={item.id}
            aria-pressed={!hidden}
            title={
              props.onSolo
                ? "Click to toggle · Double-click or Alt+Click to solo"
                : "Click to toggle"
            }
            onClick={(e) => {
              if ((e.altKey || e.metaKey || e.shiftKey) && props.onSolo) {
                e.preventDefault();
                props.onSolo(item.id);
                return;
              }
              props.onToggle(item.id);
            }}
            onDoubleClick={(e) => {
              if (!props.onSolo) return;
              e.preventDefault();
              props.onSolo(item.id);
            }}
            onMouseEnter={() => props.onHover(item.id)}
            onMouseLeave={() => props.onHover(null)}
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              background: "transparent",
              border: "none",
              padding: "3px 6px",
              borderRadius: 5,
              cursor: "pointer",
              color: props.theme.foreground,
              opacity: hidden ? 0.42 : 1,
              textDecoration: hidden ? "line-through" : "none",
              fontSize: 12,
              lineHeight: 1.25,
              fontFamily: "inherit"
            }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: 2.5,
                background: item.color,
                display: "inline-block",
                flexShrink: 0
              }}
            />
            <span>{item.label}</span>
          </button>
        );
      })}
      {props.hiddenSeries.size > 0 && props.onShowAll ? (
        <button
          type="button"
          data-glimmer-legend-reset="true"
          onClick={() => props.onShowAll?.()}
          style={{
            background: "transparent",
            border: `1px solid ${props.theme.gridColor}`,
            borderRadius: 4,
            padding: "2px 7px",
            cursor: "pointer",
            color: props.theme.mutedForeground,
            fontSize: 11,
            lineHeight: 1.2,
            fontFamily: "inherit"
          }}
        >
          Show all
        </button>
      ) : null}
    </div>
  );
}

export interface RenderBrushStripProps {
  readonly width: number;
  readonly marginLeft: number;
  readonly marginRight: number;
  readonly height?: number;
  readonly values: readonly (number | null)[];
  readonly range: readonly [number, number];
  readonly color?: string;
  readonly theme: ChartThemeTokens;
  readonly onRangeChange: (next: readonly [number, number]) => void;
  readonly onReset?: () => void;
}

export function RenderBrushStrip(props: RenderBrushStripProps): React.ReactElement | null {
  const trackW = Math.max(40, props.width - props.marginLeft - props.marginRight);
  const stripH = Math.max(24, props.height ?? 36);
  const accent = props.color ?? props.theme.palette[0] ?? "#2563eb";

  const [drag, setDrag] = React.useState<{
    readonly mode: "window" | "left" | "right";
    readonly originX: number;
    readonly origRange: readonly [number, number];
  } | null>(null);

  const lo = Math.max(0, Math.min(1, props.range[0]));
  const hi = Math.max(lo + 0.02, Math.min(1, props.range[1]));
  const winX = lo * trackW;
  const winW = Math.max(8, (hi - lo) * trackW);

  const validVals = props.values.filter((v): v is number => v !== null && Number.isFinite(v));
  const minV = validVals.length > 0 ? Math.min(...validVals) : 0;
  const maxV = validVals.length > 0 ? Math.max(...validVals) : 1;
  const spanV = maxV - minV || 1;

  const pathD = React.useMemo(() => {
    if (props.values.length < 2) return "";
    const pts: string[] = [];
    for (let i = 0; i < props.values.length; i++) {
      const v = props.values[i];
      if (v === null || v === undefined || !Number.isFinite(v)) continue;
      const x = (i / (props.values.length - 1)) * trackW;
      const y = stripH - 4 - ((v - minV) / spanV) * (stripH - 8);
      pts.push(`${pts.length === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return pts.join(" ");
  }, [props.values, trackW, stripH, minV, spanV]);

  return (
    <div
      data-glimmer-role="brush"
      style={{
        padding: `2px ${props.marginRight}px 8px ${props.marginLeft}px`,
        userSelect: "none"
      }}
    >
      <svg
        width={trackW}
        height={stripH}
        viewBox={`0 0 ${trackW} ${stripH}`}
        style={{ display: "block", width: "100%", height: stripH, overflow: "visible" }}
        onDoubleClick={() => {
          props.onRangeChange([0, 1]);
          props.onReset?.();
        }}
        onPointerMove={(e) => {
          if (!drag) return;
          const dxFrac = (e.clientX - drag.originX) / Math.max(1, trackW);
          const [r0, r1] = drag.origRange;
          const minSpan = 0.04;
          if (drag.mode === "window") {
            const w = r1 - r0;
            const next0 = Math.max(0, Math.min(1 - w, r0 + dxFrac));
            props.onRangeChange([Number(next0.toFixed(4)), Number((next0 + w).toFixed(4))]);
          } else if (drag.mode === "left") {
            const next0 = Math.max(0, Math.min(r1 - minSpan, r0 + dxFrac));
            props.onRangeChange([Number(next0.toFixed(4)), r1]);
          } else {
            const next1 = Math.min(1, Math.max(r0 + minSpan, r1 + dxFrac));
            props.onRangeChange([r0, Number(next1.toFixed(4))]);
          }
        }}
        onPointerUp={() => setDrag(null)}
        onPointerLeave={() => setDrag(null)}
      >
        <rect
          x={0}
          y={0}
          width={trackW}
          height={stripH}
          rx={4}
          fill={props.theme.gridColor}
          fillOpacity={0.38}
          stroke={props.theme.gridColor}
        />
        {pathD ? (
          <path
            d={pathD}
            fill="none"
            stroke={accent}
            strokeWidth={1.3}
            strokeOpacity={0.65}
          />
        ) : null}
        <rect
          data-glimmer-brush-handle="window"
          x={winX}
          y={1}
          width={winW}
          height={stripH - 2}
          rx={3}
          fill={accent}
          fillOpacity={0.18}
          stroke={accent}
          strokeWidth={1.2}
          style={{ cursor: "grab" }}
          onPointerDown={(e) => {
            e.stopPropagation();
            setDrag({ mode: "window", originX: e.clientX, origRange: [lo, hi] });
          }}
        />
        <rect
          data-glimmer-brush-handle="left"
          x={Math.max(0, winX - 3)}
          y={4}
          width={6}
          height={stripH - 8}
          rx={2}
          fill={accent}
          style={{ cursor: "ew-resize" }}
          onPointerDown={(e) => {
            e.stopPropagation();
            setDrag({ mode: "left", originX: e.clientX, origRange: [lo, hi] });
          }}
        />
        <rect
          data-glimmer-brush-handle="right"
          x={Math.min(trackW - 6, winX + winW - 3)}
          y={4}
          width={6}
          height={stripH - 8}
          rx={2}
          fill={accent}
          style={{ cursor: "ew-resize" }}
          onPointerDown={(e) => {
            e.stopPropagation();
            setDrag({ mode: "right", originX: e.clientX, origRange: [lo, hi] });
          }}
        />
      </svg>
    </div>
  );
}

export interface ResolvedAnnotation {
  readonly kind: "line" | "area" | "dot";
  readonly px0?: number;
  readonly px1?: number;
  readonly py0?: number;
  readonly py1?: number;
  readonly label?: string;
  readonly color?: string;
}

export function RenderAnnotations(props: {
  readonly plotBox: PlotBox;
  readonly annotations: readonly ResolvedAnnotation[];
  readonly theme: ChartThemeTokens;
}): React.ReactElement | null {
  if (props.annotations.length === 0) return null;

  return (
    <g
      data-glimmer-role="annotations"
      transform={`translate(${props.plotBox.x},${props.plotBox.y})`}
      pointerEvents="none"
    >
      {props.annotations.map((ann, idx) => {
        const color = ann.color ?? "#d97706";
        if (ann.kind === "area") {
          const x0 = ann.px0 ?? 0;
          const x1 = ann.px1 ?? props.plotBox.width;
          const y0 = ann.py0 ?? 0;
          const y1 = ann.py1 ?? props.plotBox.height;
          const rx = Math.min(x0, x1);
          const ry = Math.min(y0, y1);
          const rw = Math.abs(x1 - x0);
          const rh = Math.abs(y1 - y0);
          return (
            <g key={`ann-${idx}`}>
              <rect
                x={Number(rx.toFixed(2))}
                y={Number(ry.toFixed(2))}
                width={Number(rw.toFixed(2))}
                height={Number(rh.toFixed(2))}
                fill={color}
                fillOpacity={0.12}
              />
              {ann.label ? (
                <text
                  x={Number((rx + 6).toFixed(2))}
                  y={Number((ry + 13).toFixed(2))}
                  fill={color}
                  fontSize={10.5}
                  fontWeight={600}
                >
                  {ann.label}
                </text>
              ) : null}
            </g>
          );
        }

        if (ann.kind === "dot" && ann.px0 !== undefined && ann.py0 !== undefined) {
          return (
            <g
              key={`ann-${idx}`}
              transform={`translate(${Number(ann.px0.toFixed(2))},${Number(ann.py0.toFixed(2))})`}
            >
              <circle r={5} fill={color} stroke="#ffffff" strokeWidth={1.5} />
              {ann.label ? (
                <text x={8} y={3} fill={color} fontSize={10.5} fontWeight={600}>
                  {ann.label}
                </text>
              ) : null}
            </g>
          );
        }

        // Reference line (horizontal at py0 or vertical at px0)
        if (ann.py0 !== undefined) {
          const y = Number(ann.py0.toFixed(2));
          return (
            <g key={`ann-${idx}`}>
              <line
                x1={0}
                x2={props.plotBox.width}
                y1={y}
                y2={y}
                stroke={color}
                strokeWidth={1.25}
                strokeDasharray="5 4"
              />
              {ann.label ? (
                <text
                  x={props.plotBox.width - 4}
                  y={Math.max(10, y - 5)}
                  textAnchor="end"
                  fill={color}
                  fontSize={10.5}
                  fontWeight={600}
                >
                  {ann.label}
                </text>
              ) : null}
            </g>
          );
        }

        if (ann.px0 !== undefined) {
          const x = Number(ann.px0.toFixed(2));
          return (
            <g key={`ann-${idx}`}>
              <line
                x1={x}
                x2={x}
                y1={0}
                y2={props.plotBox.height}
                stroke={color}
                strokeWidth={1.25}
                strokeDasharray="5 4"
              />
              {ann.label ? (
                <text x={x + 5} y={12} fill={color} fontSize={10.5} fontWeight={600}>
                  {ann.label}
                </text>
              ) : null}
            </g>
          );
        }

        return null;
      })}
    </g>
  );
}
