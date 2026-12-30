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
            onClick={() => props.onToggle(item.id)}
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
