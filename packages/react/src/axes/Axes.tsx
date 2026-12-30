import React from "react";
import type { ScaleKind } from "@glimmercn/digest";
import type { ValueFormatPreset } from "@glimmercn/primitives";
import type { ChartThemeTokens, PlotBox } from "../context/ChartContext.js";

export interface XAxisProps<TDatum = Record<string, unknown>> {
  readonly field?: (keyof TDatum & string) | string;
  readonly label?: string;
  readonly unit?: string;
  readonly format?: ValueFormatPreset;
  readonly scale?: ScaleKind;
  readonly domain?: readonly [number | string, number | string];
  readonly tickCount?: number;
  readonly hide?: boolean;
}

export interface YAxisProps<TDatum = Record<string, unknown>> {
  readonly id?: "left" | "right";
  readonly orientation?: "left" | "right";
  readonly field?: (keyof TDatum & string) | string;
  readonly label?: string;
  readonly unit?: string;
  readonly format?: ValueFormatPreset;
  readonly scale?: ScaleKind;
  readonly domain?: readonly [number, number];
  readonly tickCount?: number;
  readonly nice?: boolean;
  readonly hide?: boolean;
}

export interface GridProps {
  readonly horizontal?: boolean;
  readonly vertical?: boolean;
  readonly strokeDasharray?: string;
}

export interface GlimmerTaggedComponent<P> extends React.FC<P> {
  glimmerNodeType: string;
}

export const XAxis: GlimmerTaggedComponent<XAxisProps<never>> = Object.assign(
  function XAxis(_props: XAxisProps<never>): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "XAxis" }
);

export const YAxis: GlimmerTaggedComponent<YAxisProps<never>> = Object.assign(
  function YAxis(_props: YAxisProps<never>): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "YAxis" }
);

export const Grid: GlimmerTaggedComponent<GridProps> = Object.assign(
  function Grid(_props: GridProps): React.ReactElement | null {
    return null;
  },
  { glimmerNodeType: "Grid" }
);

export interface ComputedTick {
  readonly key: string;
  readonly coord: number; // relative to plotBox (0..width or 0..height)
  readonly label: string;
}

export function filterTicksByPixelDistance(
  ticks: readonly ComputedTick[],
  minGapPx: number
): readonly ComputedTick[] {
  if (ticks.length <= 1 || minGapPx <= 0) return ticks;
  const accepted: ComputedTick[] = [];
  for (let i = 0; i < ticks.length; i++) {
    const candidate = ticks[i]!;
    if (accepted.length === 0) {
      accepted.push(candidate);
      continue;
    }
    const prev = accepted[accepted.length - 1]!;
    if (Math.abs(candidate.coord - prev.coord) >= minGapPx) {
      accepted.push(candidate);
    } else if (i === ticks.length - 1 && accepted.length >= 2) {
      // Preserve terminal tick by replacing penultimate tick if safe from the one before it
      const beforePrev = accepted[accepted.length - 2]!;
      if (Math.abs(candidate.coord - beforePrev.coord) >= minGapPx) {
        accepted[accepted.length - 1] = candidate;
      }
    }
  }
  return accepted;
}

export function planCollisionFreeTicks(
  ticks: readonly ComputedTick[],
  axisLengthPx: number
): {
  readonly visibleTicks: readonly ComputedTick[];
  readonly rotateDegrees: number;
} {
  if (ticks.length <= 1 || axisLengthPx <= 0) {
    return { visibleTicks: ticks, rotateDegrees: 0 };
  }

  const maxChars = ticks.reduce((m, t) => Math.max(m, t.label.length), 1);
  const estLabelPx = maxChars * 6.8 + 14;
  const avgStep = axisLengthPx / Math.max(1, ticks.length - 1);

  if (estLabelPx <= avgStep) {
    return {
      visibleTicks: filterTicksByPixelDistance(ticks, Math.max(20, maxChars * 6.2 + 8)),
      rotateDegrees: 0
    };
  }

  // If mild overflow and <= 14 categories, tilt -32deg before dropping labels
  if (ticks.length <= 14 && estLabelPx * 0.58 <= avgStep) {
    return {
      visibleTicks: filterTicksByPixelDistance(ticks, 18),
      rotateDegrees: -32
    };
  }

  // Stride-skip ticks so horizontal labels maintain >= 12px breathing room
  const stride = Math.max(2, Math.ceil(estLabelPx / Math.max(12, avgStep)));
  const filtered = ticks.filter((_, idx) => idx % stride === 0);
  return {
    visibleTicks: filterTicksByPixelDistance(filtered, Math.max(20, maxChars * 6.2 + 8)),
    rotateDegrees: 0
  };
}

export function RenderGrid(props: {
  readonly plotBox: PlotBox;
  readonly xTicks: readonly ComputedTick[];
  readonly yTicks: readonly ComputedTick[];
  readonly horizontal?: boolean;
  readonly vertical?: boolean;
  readonly strokeDasharray?: string;
  readonly theme: ChartThemeTokens;
}): React.ReactElement {
  const showH = props.horizontal !== false;
  const showV = props.vertical ?? false;
  const dash = props.strokeDasharray ?? "3 3";

  return (
    <g
      data-glimmer-role="grid"
      transform={`translate(${props.plotBox.x},${props.plotBox.y})`}
      pointerEvents="none"
    >
      {showH
        ? props.yTicks.map((t) => (
            <line
              key={`gy-${t.key}`}
              x1={0}
              x2={props.plotBox.width}
              y1={Number(t.coord.toFixed(2))}
              y2={Number(t.coord.toFixed(2))}
              stroke={props.theme.gridColor}
              strokeWidth={1}
              strokeDasharray={dash}
            />
          ))
        : null}
      {showV
        ? props.xTicks.map((t) => (
            <line
              key={`gx-${t.key}`}
              x1={Number(t.coord.toFixed(2))}
              x2={Number(t.coord.toFixed(2))}
              y1={0}
              y2={props.plotBox.height}
              stroke={props.theme.gridColor}
              strokeWidth={1}
              strokeDasharray={dash}
            />
          ))
        : null}
    </g>
  );
}

export function RenderXAxis(props: {
  readonly plotBox: PlotBox;
  readonly ticks: readonly ComputedTick[];
  readonly domainLabel: string;
  readonly axisLabel?: string;
  readonly theme: ChartThemeTokens;
}): React.ReactElement {
  const { visibleTicks, rotateDegrees } = planCollisionFreeTicks(
    props.ticks,
    props.plotBox.width
  );
  const yBase = props.plotBox.y + props.plotBox.height;

  return (
    <g
      data-glimmer-role="x-axis"
      data-glimmer-domain={props.domainLabel}
      transform={`translate(${props.plotBox.x},${yBase})`}
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      <line
        x1={0}
        x2={props.plotBox.width}
        y1={0}
        y2={0}
        stroke={props.theme.axisColor}
        strokeWidth={1}
      />
      {visibleTicks.map((t) => {
        const x = Number(t.coord.toFixed(2));
        return (
          <g key={`xt-${t.key}`} transform={`translate(${x},0)`}>
            <line y1={0} y2={4} stroke={props.theme.axisColor} strokeWidth={1} />
            <text
              x={0}
              y={rotateDegrees !== 0 ? 12 : 16}
              textAnchor={rotateDegrees !== 0 ? "end" : "middle"}
              transform={rotateDegrees !== 0 ? `rotate(${rotateDegrees}, 0, 12)` : undefined}
              fill={props.theme.mutedForeground}
              fontSize={11}
            >
              {t.label}
            </text>
          </g>
        );
      })}
      {props.axisLabel ? (
        <text
          x={props.plotBox.width / 2}
          y={rotateDegrees !== 0 ? 44 : 30}
          textAnchor="middle"
          fill={props.theme.mutedForeground}
          fontSize={11}
          fontWeight={500}
        >
          {props.axisLabel}
        </text>
      ) : null}
    </g>
  );
}

export function RenderYAxis(props: {
  readonly plotBox: PlotBox;
  readonly orientation: "left" | "right";
  readonly ticks: readonly ComputedTick[];
  readonly domainLabel: string;
  readonly axisLabel?: string;
  readonly theme: ChartThemeTokens;
}): React.ReactElement {
  const isRight = props.orientation === "right";
  const xBase = isRight ? props.plotBox.x + props.plotBox.width : props.plotBox.x;

  // Vertical pixel-distance collision guard (keep >= 17px between any two tick labels)
  const visibleTicks = filterTicksByPixelDistance(props.ticks, 17);

  return (
    <g
      data-glimmer-role="y-axis"
      data-glimmer-orientation={props.orientation}
      data-glimmer-domain={props.domainLabel}
      transform={`translate(${xBase},${props.plotBox.y})`}
      style={{ fontVariantNumeric: "tabular-nums" }}
    >
      <line
        x1={0}
        x2={0}
        y1={0}
        y2={props.plotBox.height}
        stroke={props.theme.axisColor}
        strokeWidth={1}
      />
      {visibleTicks.map((t) => {
        const y = Number(t.coord.toFixed(2));
        return (
          <g key={`yt-${t.key}`} transform={`translate(0,${y})`}>
            <line
              x1={0}
              x2={isRight ? 4 : -4}
              stroke={props.theme.axisColor}
              strokeWidth={1}
            />
            <text
              x={isRight ? 8 : -8}
              y={3.5}
              textAnchor={isRight ? "start" : "end"}
              fill={props.theme.mutedForeground}
              fontSize={11}
            >
              {t.label}
            </text>
          </g>
        );
      })}
    </g>
  );
}
