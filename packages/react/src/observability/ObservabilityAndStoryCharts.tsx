import React, { useId, useMemo, useState } from "react";
import {
  computeHorizonBands,
  computeQuantileHeatmap,
  computeSloBurnMetrics,
  formatValue,
  interpolateOklch,
  isFiniteNumber,
  scaleLinear,
  type HorizonBandsResult,
  type QuantileLatencySample,
  type SloBurnSampleInput,
  type SloHealthStatus
} from "@glimmercn/primitives";
import {
  computeChartDigest,
  computeDataStoryDigest,
  humanizeKey,
  matchesFilterPredicate,
  type ChartSpec,
  type DataStorySpec,
  type DataStoryStepSpec,
  type DigestOptions,
  type FilterPredicate,
  type SeriesEncoding
} from "@glimmercn/digest";
import {
  ChartRoot,
  resolveThemeTokens,
  solveAutoMargins
} from "../context/ChartContext.js";
import { RenderTooltipOverlay } from "../interaction/Overlays.js";
import { Chart, extractChartSpec } from "../spec/Chart.js";

export interface ObservabilityCommonProps {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}

const POSITIVE_HORIZON_BANDS = [
  "#bae6fd",
  "#38bdf8",
  "#0284c7",
  "#0369a1",
  "#075985",
  "#0c4a6e",
  "#1e3a8a",
  "#172554"
] as const;

const NEGATIVE_HORIZON_BANDS = [
  "#fecdd3",
  "#fda4af",
  "#fb7185",
  "#e11d48",
  "#be123c",
  "#9f1239",
  "#881337",
  "#4c0519"
] as const;

function buildBandAreaPath(
  fills: readonly number[],
  w: number,
  stripHeight: number,
  fromTop: boolean
): string {
  const n = fills.length;
  if (n === 0) return "";
  if (n === 1) {
    const h = (fills[0] ?? 0) * stripHeight;
    if (h <= 0.1) return "";
    const y0 = fromTop ? 0 : stripHeight - h;
    const y1 = fromTop ? h : stripHeight;
    return `M 0 ${y0.toFixed(2)} L ${w.toFixed(2)} ${y0.toFixed(2)} L ${w.toFixed(2)} ${y1.toFixed(2)} L 0 ${y1.toFixed(2)} Z`;
  }
  const hasAny = fills.some((f) => f > 0.001);
  if (!hasAny) return "";

  const pts: string[] = [];
  for (let i = 0; i < n; i++) {
    const x = (i / Math.max(1, n - 1)) * w;
    const h = Math.max(0, Math.min(1, fills[i] ?? 0)) * stripHeight;
    const y = fromTop ? h : stripHeight - h;
    pts.push(`${i === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }
  const baseY = fromTop ? 0 : stripHeight;
  pts.push(`L ${w.toFixed(2)} ${baseY.toFixed(2)} L 0 ${baseY.toFixed(2)} Z`);
  return pts.join(" ");
}

/* ============================================================================
 * 1. Waves 68–69: HorizonChart (Multi-Strip Folded Horizon Telemetry)
 * ========================================================================== */
export interface HorizonChartProps<T = Record<string, unknown>>
  extends ObservabilityCommonProps {
  readonly data: readonly T[];
  readonly xField?: (keyof T & string) | string;
  readonly valueField?: (keyof T & string) | string;
  readonly fields?: readonly ((keyof T & string) | string)[];
  readonly bands?: number;
  readonly baseline?: number | "mean";
  readonly normalizePerStrip?: boolean;
}

export function HorizonChart<T = Record<string, unknown>>(
  props: HorizonChartProps<T>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 720, height: props.height ?? 260 });
  const clipUid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const xField = props.xField ?? props._specOverride?.x?.field ?? "time";
  const bandCount = Math.max(
    1,
    Math.min(8, Math.round(props.bands ?? props._specOverride?.horizonBands ?? 3))
  );
  const baseline = props.baseline ?? props._specOverride?.horizonBaseline ?? 0;

  const stripDefs = useMemo(() => {
    if (props._specOverride && props._specOverride.series.length > 0) {
      return props._specOverride.series.map((s, idx) => {
        const key = typeof s.key === "string" ? s.key : `series_${idx}`;
        return { key, label: s.label ?? humanizeKey(key) };
      });
    }
    if (props.fields && props.fields.length > 0) {
      return props.fields.map((f) => ({ key: String(f), label: humanizeKey(String(f)) }));
    }
    const singleKey = String(props.valueField ?? "value");
    return [{ key: singleKey, label: humanizeKey(singleKey) }];
  }, [props._specOverride, props.fields, props.valueField]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(() => {
    if (props._specOverride) return props._specOverride;
    const series: SeriesEncoding<Record<string, unknown>>[] = stripDefs.map((sd) => ({
      id: sd.key,
      mark: "horizon",
      key: sd.key,
      label: sd.label
    }));
    return {
      ...(props.id ? { id: props.id } : {}),
      kind: "horizon",
      horizonBands: bandCount,
      horizonBaseline: baseline,
      ...(props.title ? { title: props.title } : {}),
      ...(props.description ? { description: props.description } : {}),
      data: rows,
      x: { field: String(xField) },
      series
    };
  }, [props._specOverride, props.id, props.title, props.description, bandCount, baseline, rows, xField, stripDefs]);

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );

  const labelGutter = stripDefs.length > 1 ? 108 : 76;
  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        userMargin: { top: 24, right: 64, bottom: 26, left: labelGutter }
      }),
    [width, height, labelGutter]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  const computedStrips = useMemo(() => {
    const rawSeries = stripDefs.map((sd) =>
      rows.map((r) => {
        const v = r[sd.key];
        return isFiniteNumber(v) ? v : NaN;
      })
    );

    let sharedMaxMag: number | undefined;
    if (!props.normalizePerStrip && rawSeries.length > 1) {
      let maxDev = 0;
      for (const vals of rawSeries) {
        const finite = vals.filter((v) => Number.isFinite(v));
        if (finite.length === 0) continue;
        const base =
          baseline === "mean"
            ? finite.reduce((a, b) => a + b, 0) / finite.length
            : baseline;
        for (const v of finite) {
          const d = Math.abs(v - base);
          if (d > maxDev) maxDev = d;
        }
      }
      if (maxDev > 0) sharedMaxMag = maxDev;
    }

    return stripDefs.map((sd, idx): {
      key: string;
      label: string;
      values: readonly number[];
      horizon: HorizonBandsResult;
      lastVal: number | null;
    } => {
      const vals = rawSeries[idx] ?? [];
      const horizon = computeHorizonBands(vals, {
        bands: bandCount,
        baseline,
        ...(sharedMaxMag !== undefined ? { maxMagnitude: sharedMaxMag } : {})
      });
      let lastVal: number | null = null;
      for (let i = vals.length - 1; i >= 0; i--) {
        if (Number.isFinite(vals[i])) {
          lastVal = vals[i]!;
          break;
        }
      }
      return { key: sd.key, label: sd.label, values: vals, horizon, lastVal };
    });
  }, [stripDefs, rows, bandCount, baseline, props.normalizePerStrip]);

  const stripCount = Math.max(1, computedStrips.length);
  const gap = stripCount > 1 ? 4 : 0;
  const stripHeight = Math.max(18, (ph - gap * (stripCount - 1)) / stripCount);
  const xLabels = useMemo(
    () => rows.map((r, i) => String(r[String(xField)] ?? i)),
    [rows, xField]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="horizon"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={stripCount}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Telemetry Summary Header */}
          <text
            data-glimmer-role="horizon-summary"
            x={pw}
            y={-8}
            textAnchor="end"
            fontSize={10}
            fill={themeTokens.mutedForeground}
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`${bandCount}x folded bands · +above (blue) / −below (rose)`}
          </text>

          {computedStrips.map((st, sIdx) => {
            const yTop = sIdx * (stripHeight + gap);
            const clipId = `glimmer-hz-clip-${clipUid}-${sIdx}`;
            const latestDelta =
              st.lastVal !== null ? st.lastVal - st.horizon.baselineValue : null;

            return (
              <g
                key={`horizon-strip-${st.key}`}
                data-glimmer-role="horizon-strip"
                data-glimmer-series={st.key}
                transform={`translate(0,${yTop.toFixed(2)})`}
              >
                <defs>
                  <clipPath id={clipId}>
                    <rect x={0} y={0} width={pw} height={stripHeight} rx={3} />
                  </clipPath>
                </defs>

                {/* Strip background */}
                <rect
                  x={0}
                  y={0}
                  width={pw}
                  height={stripHeight}
                  rx={3}
                  fill={themeTokens.gridColor}
                  fillOpacity={0.18}
                  stroke={themeTokens.axisColor}
                  strokeOpacity={0.3}
                />

                {/* Folded Positive & Negative Bands */}
                <g clipPath={`url(#${clipId})`}>
                  {st.horizon.positiveBands.map((bandFills, bIdx) => {
                    const d = buildBandAreaPath(bandFills, pw, stripHeight, false);
                    if (!d) return null;
                    return (
                      <path
                        key={`pos-${bIdx}`}
                        data-glimmer-role="horizon-band-positive"
                        data-glimmer-band={bIdx + 1}
                        d={d}
                        fill={
                          POSITIVE_HORIZON_BANDS[bIdx] ??
                          POSITIVE_HORIZON_BANDS[POSITIVE_HORIZON_BANDS.length - 1]
                        }
                        fillOpacity={0.86}
                      />
                    );
                  })}
                  {st.horizon.negativeBands.map((bandFills, bIdx) => {
                    const d = buildBandAreaPath(bandFills, pw, stripHeight, true);
                    if (!d) return null;
                    return (
                      <path
                        key={`neg-${bIdx}`}
                        data-glimmer-role="horizon-band-negative"
                        data-glimmer-band={bIdx + 1}
                        d={d}
                        fill={
                          NEGATIVE_HORIZON_BANDS[bIdx] ??
                          NEGATIVE_HORIZON_BANDS[NEGATIVE_HORIZON_BANDS.length - 1]
                        }
                        fillOpacity={0.84}
                      />
                    );
                  })}
                </g>

                {/* Left Strip Label */}
                <text
                  x={-8}
                  y={stripHeight / 2 + 3.5}
                  textAnchor="end"
                  fontSize={11}
                  fontWeight={500}
                  fill={themeTokens.foreground}
                >
                  {st.label.length > 14 ? `${st.label.slice(0, 13)}…` : st.label}
                </text>

                {/* Right Latest Value Badge */}
                {st.lastVal !== null && (
                  <text
                    x={pw + 6}
                    y={stripHeight / 2 + 3.5}
                    textAnchor="start"
                    fontSize={10.5}
                    fontWeight={600}
                    fill={
                      latestDelta !== null && latestDelta < 0
                        ? "#e11d48"
                        : latestDelta !== null && latestDelta > 0
                          ? "#0284c7"
                          : themeTokens.mutedForeground
                    }
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {`${st.lastVal >= 0 && baseline === 0 ? "+" : ""}${formatValue(st.lastVal, "compact")}`}
                  </text>
                )}
              </g>
            );
          })}

          {/* X-Axis Endpoints */}
          {xLabels.length > 0 && (
            <g transform={`translate(0,${ph + 15})`}>
              <text x={0} y={0} textAnchor="start" fontSize={10} fill={themeTokens.mutedForeground}>
                {xLabels[0]}
              </text>
              {xLabels.length > 2 && (
                <text
                  x={pw / 2}
                  y={0}
                  textAnchor="middle"
                  fontSize={10}
                  fill={themeTokens.mutedForeground}
                >
                  {xLabels[Math.floor(xLabels.length / 2)]}
                </text>
              )}
              {xLabels.length > 1 && (
                <text
                  x={pw}
                  y={0}
                  textAnchor="end"
                  fontSize={10}
                  fill={themeTokens.mutedForeground}
                >
                  {xLabels[xLabels.length - 1]}
                </text>
              )}
            </g>
          )}

          {/* Hover Scrubbing Hit Rects */}
          {rows.length > 0 &&
            rows.map((_, idx) => {
              const colW = pw / Math.max(1, rows.length);
              const colX = idx * colW;
              return (
                <rect
                  key={`hz-hit-${idx}`}
                  data-glimmer-role="datum"
                  x={colX}
                  y={0}
                  width={colW}
                  height={ph}
                  fill="transparent"
                  onPointerLeave={() =>
                    ctx.setInteraction({
                      mode: "idle",
                      activeIndex: -1,
                      focusedSeriesIndex: 0,
                      activeXLabel: "",
                      pointerX: 0,
                      pointerY: 0,
                      items: []
                    })
                  }
                  onPointerMove={() =>
                    ctx.setInteraction({
                      mode: "hovering",
                      activeIndex: idx,
                      focusedSeriesIndex: 0,
                      activeXLabel: xLabels[idx] ?? String(idx),
                      pointerX: viewport.plotBox.x + colX + colW / 2,
                      pointerY: viewport.plotBox.y + 16,
                      items: computedStrips.map((st) => {
                        const val = st.values[idx];
                        const isNeg = isFiniteNumber(val) && val < st.horizon.baselineValue;
                        return {
                          seriesId: st.key,
                          label: st.label,
                          color: isNeg ? "#e11d48" : "#0284c7",
                          value: isFiniteNumber(val) ? val : null,
                          formattedValue: isFiniteNumber(val) ? formatValue(val, "compact") : "—"
                        };
                      })
                    })
                  }
                />
              );
            })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 2. Wave 69: EventStrip / StatusTimelineChart (Incident & Deployment Lanes)
 * ========================================================================== */
export interface EventStripProps<T = Record<string, unknown>>
  extends ObservabilityCommonProps {
  readonly data: readonly T[];
  readonly startField?: (keyof T & string) | string;
  readonly endField?: (keyof T & string) | string;
  readonly laneField?: (keyof T & string) | string;
  readonly severityField?: (keyof T & string) | string;
  readonly labelField?: (keyof T & string) | string;
}

function resolveSeverityColor(severity: string): string {
  const norm = severity.toLowerCase();
  if (norm === "critical" || norm === "error" || norm === "outage" || norm === "sev1") {
    return "#ef4444";
  }
  if (norm === "warning" || norm === "warn" || norm === "degraded" || norm === "sev2") {
    return "#f59e0b";
  }
  if (norm === "ok" || norm === "healthy" || norm === "resolved" || norm === "success") {
    return "#10b981";
  }
  return "#0ea5e9";
}

export function EventStrip<T = Record<string, unknown>>(
  props: EventStripProps<T>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 720, height: props.height ?? 240 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const startField = String(props.startField ?? props._specOverride?.x?.field ?? "start");
  const endField = String(props.endField ?? props._specOverride?.eventEndField ?? "end");
  const laneField = String(
    props.laneField ??
      props._specOverride?.series[0]?.yField ??
      props._specOverride?.series[0]?.categoryKey ??
      "lane"
  );
  const severityField = String(
    props.severityField ?? props._specOverride?.eventSeverityField ?? "severity"
  );
  const labelField = String(props.labelField ?? "label");

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "eventStrip",
        eventEndField: endField,
        eventSeverityField: severityField,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        x: { field: startField },
        series: [
          {
            id: startField,
            mark: "eventStrip",
            key: startField,
            yField: laneField,
            label: humanizeKey(startField)
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      rows,
      startField,
      endField,
      laneField,
      severityField
    ]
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
        userMargin: { top: 26, right: 20, bottom: 28, left: 112 }
      }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  const parsedEvents = useMemo(() => {
    const lanes: string[] = [];
    const laneSet = new Set<string>();
    const items = rows.map((r, idx) => {
      const lane = String(r[laneField] ?? "default");
      if (!laneSet.has(lane)) {
        laneSet.add(lane);
        lanes.push(lane);
      }
      const rawStart = r[startField];
      const rawEnd = r[endField];
      const startNum = isFiniteNumber(rawStart)
        ? rawStart
        : typeof rawStart === "string" && !Number.isNaN(Date.parse(rawStart))
          ? Date.parse(rawStart)
          : idx;
      const endNum = isFiniteNumber(rawEnd)
        ? Math.max(startNum, rawEnd)
        : typeof rawEnd === "string" && !Number.isNaN(Date.parse(rawEnd))
          ? Math.max(startNum, Date.parse(rawEnd))
          : startNum;
      const severity = String(r[severityField] ?? r["status"] ?? "info");
      const label = String(r[labelField] ?? `${lane} (${severity})`);
      return {
        idx,
        lane,
        startNum,
        endNum,
        rawStartLabel: String(rawStart ?? idx),
        rawEndLabel: rawEnd !== undefined ? String(rawEnd) : null,
        severity,
        label,
        color: resolveSeverityColor(severity)
      };
    });

    let minT = Infinity;
    let maxT = -Infinity;
    for (const ev of items) {
      if (ev.startNum < minT) minT = ev.startNum;
      if (ev.endNum > maxT) maxT = ev.endNum;
    }
    if (!Number.isFinite(minT) || !Number.isFinite(maxT)) {
      minT = 0;
      maxT = 1;
    } else if (maxT <= minT) {
      maxT = minT + 1;
    } else {
      const pad = (maxT - minT) * 0.04;
      minT -= pad;
      maxT += pad;
    }

    return { lanes: lanes.length > 0 ? lanes : ["default"], items, minT, maxT };
  }, [rows, laneField, startField, endField, severityField, labelField]);

  const xScale = useMemo(
    () => scaleLinear({ domain: [parsedEvents.minT, parsedEvents.maxT], range: [0, pw] }),
    [parsedEvents.minT, parsedEvents.maxT, pw]
  );

  const laneHeight = ph / Math.max(1, parsedEvents.lanes.length);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="eventStrip"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={rows.length}
      seriesCount={parsedEvents.lanes.length}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Severity Legend Strip */}
          <text
            data-glimmer-role="event-strip-summary"
            x={pw}
            y={-8}
            textAnchor="end"
            fontSize={10}
            fill={themeTokens.mutedForeground}
          >
            {`${parsedEvents.items.length} events · ${parsedEvents.lanes.length} lane(s)`}
          </text>

          {/* Lane Tracks */}
          {parsedEvents.lanes.map((lane, lIdx) => {
            const ly = lIdx * laneHeight;
            return (
              <g key={`event-lane-${lane}`} data-glimmer-role="event-lane" data-glimmer-lane={lane}>
                <rect
                  x={0}
                  y={ly + 2}
                  width={pw}
                  height={Math.max(10, laneHeight - 4)}
                  rx={4}
                  fill={themeTokens.gridColor}
                  fillOpacity={lIdx % 2 === 0 ? 0.2 : 0.1}
                />
                <text
                  x={-10}
                  y={ly + laneHeight / 2 + 3.5}
                  textAnchor="end"
                  fontSize={11}
                  fontWeight={500}
                  fill={themeTokens.foreground}
                >
                  {lane.length > 15 ? `${lane.slice(0, 14)}…` : lane}
                </text>
              </g>
            );
          })}

          {/* Event Span & Point Marks */}
          {parsedEvents.items.map((ev) => {
            const lIdx = Math.max(0, parsedEvents.lanes.indexOf(ev.lane));
            const cy = lIdx * laneHeight + laneHeight / 2;
            const x0 = xScale(ev.startNum);
            const x1 = xScale(ev.endNum);
            const barH = Math.min(24, Math.max(10, laneHeight * 0.62));
            const rawW = x1 - x0;
            const isPoint = rawW < 4;
            const barW = Math.max(8, rawW);
            const barX = isPoint ? x0 - barW / 2 : x0;

            return (
              <g
                key={`event-item-${ev.idx}`}
                data-glimmer-role="datum"
                data-glimmer-severity={ev.severity.toLowerCase()}
                style={{ cursor: "pointer" }}
                onPointerLeave={() =>
                  ctx.setInteraction({
                    mode: "idle",
                    activeIndex: -1,
                    focusedSeriesIndex: 0,
                    activeXLabel: "",
                    pointerX: 0,
                    pointerY: 0,
                    items: []
                  })
                }
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: ev.idx,
                    focusedSeriesIndex: lIdx,
                    activeXLabel: ev.label,
                    pointerX: viewport.plotBox.x + barX + barW / 2,
                    pointerY: viewport.plotBox.y + cy - barH / 2,
                    items: [
                      {
                        seriesId: ev.lane,
                        label: `${ev.lane} (${ev.severity})`,
                        color: ev.color,
                        value: ev.startNum,
                        formattedValue: ev.rawEndLabel
                          ? `${ev.rawStartLabel} → ${ev.rawEndLabel}`
                          : ev.rawStartLabel
                      }
                    ]
                  })
                }
              >
                <rect
                  x={barX}
                  y={cy - barH / 2}
                  width={barW}
                  height={barH}
                  rx={isPoint ? barH / 2 : 4}
                  fill={ev.color}
                  fillOpacity={0.88}
                  stroke={themeTokens.background}
                  strokeWidth={1.25}
                />
                {barW >= 58 && (
                  <text
                    x={barX + 6}
                    y={cy + 3.5}
                    fontSize={10}
                    fontWeight={600}
                    fill="#ffffff"
                    pointerEvents="none"
                  >
                    {ev.label.length > Math.floor((barW - 10) / 6)
                      ? `${ev.label.slice(0, Math.max(3, Math.floor((barW - 10) / 6) - 1))}…`
                      : ev.label}
                  </text>
                )}
              </g>
            );
          })}

          {/* X-Axis Ticks */}
          <g transform={`translate(0,${ph + 16})`}>
            {[0, 0.25, 0.5, 0.75, 1].map((t) => {
              const val = parsedEvents.minT + t * (parsedEvents.maxT - parsedEvents.minT);
              return (
                <text
                  key={`ev-tick-${t}`}
                  x={t * pw}
                  y={0}
                  textAnchor={t === 0 ? "start" : t === 1 ? "end" : "middle"}
                  fontSize={10}
                  fill={themeTokens.mutedForeground}
                  style={{ fontVariantNumeric: "tabular-nums" }}
                >
                  {formatValue(Number(val.toFixed(1)), "compact")}
                </text>
              );
            })}
          </g>
        </g>
      )}
    </ChartRoot>
  );
}

export const StatusTimelineChart = EventStrip;

/* ============================================================================
 * 3. Wave 70: QuantileHeatmap (Tail-Latency Distribution + p50/p95/p99 Contours)
 * ========================================================================== */
export interface QuantileHeatmapProps<T = Record<string, unknown>>
  extends ObservabilityCommonProps {
  readonly data: readonly T[];
  readonly xField?: (keyof T & string) | string;
  readonly latencyField?: (keyof T & string) | string;
  readonly countField?: (keyof T & string) | string;
  readonly buckets?: number;
  readonly scale?: "linear" | "log";
  readonly unit?: string;
}

export function QuantileHeatmap<T = Record<string, unknown>>(
  props: QuantileHeatmapProps<T>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 720, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const xField = String(props.xField ?? props._specOverride?.x?.field ?? "time");
  const latencyField = String(
    props.latencyField ??
      (typeof props._specOverride?.series[0]?.key === "string"
        ? props._specOverride.series[0].key
        : "latency")
  );
  const countField = String(
    props.countField ?? props._specOverride?.series[0]?.sizeKey ?? "count"
  );
  const buckets = props.buckets ?? props._specOverride?.quantileBuckets ?? 12;
  const scaleMode = props.scale ?? props._specOverride?.quantileScale ?? "log";
  const unit = props.unit ?? props._specOverride?.series[0]?.unit ?? "ms";

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "quantileHeatmap",
        quantileBuckets: buckets,
        quantileScale: scaleMode,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        x: { field: xField },
        series: [
          {
            id: latencyField,
            mark: "quantileHeatmap",
            key: latencyField,
            sizeKey: countField,
            unit,
            label: humanizeKey(latencyField)
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      buckets,
      scaleMode,
      rows,
      xField,
      latencyField,
      countField,
      unit
    ]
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
        userMargin: { top: 28, right: 24, bottom: 28, left: 60 }
      }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  const qh = useMemo(() => {
    const samples: QuantileLatencySample[] = [];
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i]!;
      const lat = r[latencyField];
      if (isFiniteNumber(lat)) {
        const cnt = r[countField];
        samples.push({
          time: String(r[xField] ?? i),
          latency: lat,
          ...(isFiniteNumber(cnt) ? { count: cnt } : {})
        });
      }
    }
    return computeQuantileHeatmap(samples, { buckets, scale: scaleMode });
  }, [rows, xField, latencyField, countField, buckets, scaleMode]);

  const timeCount = Math.max(1, qh.times.length);
  const bucketCount = Math.max(1, qh.bucketEdges.length - 1);
  const cellW = pw / timeCount;
  const cellH = ph / bucketCount;

  const lowColor = themeTokens.background === "#09090b" ? "#172554" : "#e0f2fe";
  const highColor = "#4f46e5";
  const heatInterp = useMemo(
    () => interpolateOklch(lowColor, highColor, "hex"),
    [lowColor, highColor]
  );

  const buildPercentilePath = (pick: (s: (typeof qh.slices)[number]) => number): string => {
    if (qh.slices.length === 0) return "";
    return qh.slices
      .map((sl, idx) => {
        const cx = (idx + 0.5) * cellW;
        const norm = qh.normalizeLatency(pick(sl));
        const cy = ph - norm * ph;
        return `${idx === 0 ? "M" : "L"} ${cx.toFixed(2)} ${cy.toFixed(2)}`;
      })
      .join(" ");
  };

  const p50Path = buildPercentilePath((s) => s.p50);
  const p95Path = buildPercentilePath((s) => s.p95);
  const p99Path = buildPercentilePath((s) => s.p99);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="quantileHeatmap"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={qh.cells.length}
      seriesCount={3}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Tail Telemetry Summary Header */}
          <text
            data-glimmer-role="quantile-summary"
            x={pw}
            y={-10}
            textAnchor="end"
            fontSize={10.5}
            fill={themeTokens.mutedForeground}
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`p50 ${formatValue(qh.overallP50, "compact")}${unit} · p95 ${formatValue(qh.overallP95, "compact")}${unit} · p99 ${formatValue(qh.overallP99, "compact")}${unit} (${qh.scale})`}
          </text>

          {/* Density Heatmap Grid */}
          {qh.cells.map((cell) => {
            const x = cell.timeIndex * cellW;
            const y = ph - (cell.bucketIndex + 1) * cellH;
            const fill =
              cell.count <= 0
                ? "transparent"
                : heatInterp(Math.pow(cell.normalizedDensity, 0.65));

            return (
              <rect
                key={`qh-cell-${cell.timeIndex}-${cell.bucketIndex}`}
                data-glimmer-role="heatmap-cell"
                x={x}
                y={y}
                width={Math.max(1, cellW - 0.8)}
                height={Math.max(1, cellH - 0.8)}
                rx={1.5}
                fill={fill}
                fillOpacity={cell.count > 0 ? 0.92 : 0}
              />
            );
          })}

          {/* Plot Border */}
          <rect
            x={0}
            y={0}
            width={pw}
            height={ph}
            fill="none"
            stroke={themeTokens.axisColor}
            strokeOpacity={0.35}
          />

          {/* Overlaid Percentile Contours */}
          {p50Path && (
            <path
              data-glimmer-role="quantile-contour-p50"
              d={p50Path}
              fill="none"
              stroke="#10b981"
              strokeWidth={2}
            />
          )}
          {p95Path && (
            <path
              data-glimmer-role="quantile-contour-p95"
              d={p95Path}
              fill="none"
              stroke="#f59e0b"
              strokeWidth={2}
              strokeDasharray="5 3"
            />
          )}
          {p99Path && (
            <path
              data-glimmer-role="quantile-contour-p99"
              d={p99Path}
              fill="none"
              stroke="#f43f5e"
              strokeWidth={2.25}
            />
          )}

          {/* Y-Axis Bucket Edge Labels */}
          {[0, Math.floor(bucketCount / 2), bucketCount].map((bIdx) => {
            const edgeVal = qh.bucketEdges[bIdx];
            if (edgeVal === undefined) return null;
            const yPos = ph - (bIdx / bucketCount) * ph;
            return (
              <text
                key={`qh-ytick-${bIdx}`}
                x={-8}
                y={yPos + 3.5}
                textAnchor="end"
                fontSize={10}
                fill={themeTokens.mutedForeground}
                style={{ fontVariantNumeric: "tabular-nums" }}
              >
                {`${formatValue(Number(edgeVal.toFixed(1)), "compact")}${unit}`}
              </text>
            );
          })}

          {/* X-Axis Time Labels */}
          {qh.times.map((tm, idx) => {
            const stride = Math.max(1, Math.ceil(qh.times.length / 6));
            if (idx % stride !== 0 && idx !== qh.times.length - 1) return null;
            return (
              <text
                key={`qh-xtick-${tm}-${idx}`}
                x={(idx + 0.5) * cellW}
                y={ph + 16}
                textAnchor="middle"
                fontSize={10}
                fill={themeTokens.mutedForeground}
              >
                {tm}
              </text>
            );
          })}

          {/* Slice Hit Targets */}
          {qh.slices.map((sl) => {
            const colX = sl.timeIndex * cellW;
            return (
              <rect
                key={`qh-slice-hit-${sl.timeIndex}`}
                data-glimmer-role="datum"
                x={colX}
                y={0}
                width={cellW}
                height={ph}
                fill="transparent"
                onPointerLeave={() =>
                  ctx.setInteraction({
                    mode: "idle",
                    activeIndex: -1,
                    focusedSeriesIndex: 0,
                    activeXLabel: "",
                    pointerX: 0,
                    pointerY: 0,
                    items: []
                  })
                }
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: sl.timeIndex,
                    focusedSeriesIndex: 0,
                    activeXLabel: `${sl.time} (${formatValue(sl.count, "compact")} reqs)`,
                    pointerX: viewport.plotBox.x + colX + cellW / 2,
                    pointerY: viewport.plotBox.y + 18,
                    items: [
                      {
                        seriesId: "p99",
                        label: "p99 Tail",
                        color: "#f43f5e",
                        value: sl.p99,
                        formattedValue: `${formatValue(sl.p99, "compact")}${unit}`
                      },
                      {
                        seriesId: "p95",
                        label: "p95",
                        color: "#f59e0b",
                        value: sl.p95,
                        formattedValue: `${formatValue(sl.p95, "compact")}${unit}`
                      },
                      {
                        seriesId: "p50",
                        label: "p50 Median",
                        color: "#10b981",
                        value: sl.p50,
                        formattedValue: `${formatValue(sl.p50, "compact")}${unit}`
                      }
                    ]
                  })
                }
              />
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 4. Wave 70: SloBurnChart (Error-Budget Burn-Down + 6x/14.4x Burn Thresholds)
 * ========================================================================== */
export interface SloBurnChartProps<T = Record<string, unknown>>
  extends ObservabilityCommonProps {
  readonly data: readonly T[];
  readonly xField?: (keyof T & string) | string;
  readonly errorRateField?: (keyof T & string) | string;
  readonly errorsField?: (keyof T & string) | string;
  readonly totalField?: (keyof T & string) | string;
  readonly sloTarget?: number;
  readonly fastBurnThreshold?: number;
  readonly slowBurnThreshold?: number;
}

const SLO_STATUS_COLOR: Readonly<Record<SloHealthStatus, string>> = {
  healthy: "#10b981",
  warning: "#f59e0b",
  critical: "#ef4444",
  exhausted: "#be123c"
};

export function SloBurnChart<T = Record<string, unknown>>(
  props: SloBurnChartProps<T>
): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 720, height: props.height ?? 340 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const rows = (props._specOverride?.data ?? props.data ?? []) as readonly Record<string, unknown>[];
  const xField = String(props.xField ?? props._specOverride?.x?.field ?? "time");
  const primaryField = String(
    props.errorRateField ??
      props.errorsField ??
      (typeof props._specOverride?.series[0]?.key === "string"
        ? props._specOverride.series[0].key
        : "errorRate")
  );
  const totalField = String(
    props.totalField ?? props._specOverride?.series[0]?.sizeKey ?? "total"
  );
  const sloTarget = props.sloTarget ?? props._specOverride?.sloTarget ?? 0.999;
  const fastBurn = props.fastBurnThreshold ?? props._specOverride?.fastBurnThreshold ?? 14.4;
  const slowBurn = props.slowBurnThreshold ?? props._specOverride?.slowBurnThreshold ?? 6;

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "sloBurn",
        sloTarget,
        fastBurnThreshold: fastBurn,
        slowBurnThreshold: slowBurn,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: rows,
        x: { field: xField },
        series: [
          {
            id: primaryField,
            mark: "sloBurn",
            key: primaryField,
            sizeKey: totalField,
            label: humanizeKey(primaryField)
          }
        ]
      },
    [
      props._specOverride,
      props.id,
      props.title,
      props.description,
      sloTarget,
      fastBurn,
      slowBurn,
      rows,
      xField,
      primaryField,
      totalField
    ]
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
        userMargin: { top: 28, right: 24, bottom: 28, left: 54 }
      }),
    [width, height]
  );

  const pw = viewport.plotBox.width;
  const ph = viewport.plotBox.height;

  const slo = useMemo(() => {
    const samples: SloBurnSampleInput[] = rows.map((r, i) => {
      const rawPrimary = r[primaryField];
      const rawTotal = r[totalField];
      const rawErrors = r["errors"];
      const rawRate = r["errorRate"];
      const isErrors = primaryField === "errors" || props.errorsField !== undefined;
      return {
        time: String(r[xField] ?? i),
        ...(isFiniteNumber(rawTotal) ? { total: rawTotal } : {}),
        ...(isErrors && isFiniteNumber(rawPrimary)
          ? { errors: rawPrimary }
          : isFiniteNumber(rawErrors)
            ? { errors: rawErrors }
            : {}),
        ...(!isErrors && isFiniteNumber(rawPrimary)
          ? { errorRate: rawPrimary }
          : isFiniteNumber(rawRate)
            ? { errorRate: rawRate }
            : {})
      };
    });
    return computeSloBurnMetrics(samples, {
      sloTarget,
      fastBurnThreshold: fastBurn,
      slowBurnThreshold: slowBurn
    });
  }, [rows, xField, primaryField, totalField, props.errorsField, sloTarget, fastBurn, slowBurn]);

  const topH = ph * 0.54;
  const panelGap = ph * 0.1;
  const botY = topH + panelGap;
  const botH = ph - botY;

  const n = slo.points.length;
  const xFor = (i: number): number => (n <= 1 ? pw / 2 : (i / (n - 1)) * pw);

  const budgetY = scaleLinear({ domain: [0, 100], range: [topH, 0] });
  const maxBurnDomain = Math.max(fastBurn * 1.15, slo.peakBurnRate * 1.08, 2);
  const burnY = scaleLinear({ domain: [0, maxBurnDomain], range: [botH, 0] });

  const budgetLinePath = slo.points
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(2)} ${budgetY(pt.remainingBudgetPct).toFixed(2)}`)
    .join(" ");
  const budgetAreaPath =
    n > 0
      ? `${budgetLinePath} L ${xFor(n - 1).toFixed(2)} ${topH.toFixed(2)} L ${xFor(0).toFixed(2)} ${topH.toFixed(2)} Z`
      : "";

  const burnLinePath = slo.points
    .map((pt, i) => `${i === 0 ? "M" : "L"} ${xFor(i).toFixed(2)} ${burnY(pt.burnRate).toFixed(2)}`)
    .join(" ");

  const statusColor = SLO_STATUS_COLOR[slo.status];

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="sloBurn"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={slo.points.length}
      seriesCount={2}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}>
          {/* Status Telemetry Badge */}
          <text
            data-glimmer-role="slo-status-badge"
            data-glimmer-slo-status={slo.status}
            x={pw}
            y={-10}
            textAnchor="end"
            fontSize={10.5}
            fontWeight={600}
            fill={statusColor}
            style={{ fontVariantNumeric: "tabular-nums" }}
          >
            {`SLO ${Number((slo.sloTarget * 100).toFixed(3))}% · ${slo.status.toUpperCase()} · ${slo.finalRemainingBudgetPct.toFixed(1)}% left · ${slo.currentBurnRate.toFixed(1)}x burn`}
          </text>

          {/* Top Panel: Error-Budget Remaining (100% -> 0%) */}
          <g data-glimmer-role="slo-budget-panel">
            {[0, 50, 100].map((pct) => {
              const y = budgetY(pct);
              return (
                <g key={`slo-bgrid-${pct}`}>
                  <line
                    x1={0}
                    y1={y}
                    x2={pw}
                    y2={y}
                    stroke={pct === 0 ? "#ef4444" : themeTokens.gridColor}
                    strokeDasharray={pct === 0 ? "4 3" : undefined}
                    strokeOpacity={pct === 0 ? 0.7 : 0.45}
                  />
                  <text
                    x={-8}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize={9.5}
                    fill={themeTokens.mutedForeground}
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {`${pct}%`}
                  </text>
                </g>
              );
            })}
            {budgetAreaPath && (
              <path d={budgetAreaPath} fill={statusColor} fillOpacity={0.16} />
            )}
            {budgetLinePath && (
              <path
                data-glimmer-role="slo-budget-curve"
                d={budgetLinePath}
                fill="none"
                stroke={statusColor}
                strokeWidth={2.25}
              />
            )}
          </g>

          {/* Bottom Panel: Multi-Window Burn Rate Multiples */}
          <g data-glimmer-role="slo-burn-rate-panel" transform={`translate(0,${botY.toFixed(2)})`}>
            {/* Slow Burn (6x) & Fast Burn (14.4x) Alert Lines */}
            {[
              { val: 1, label: "1x", color: themeTokens.mutedForeground },
              { val: slowBurn, label: `${slowBurn}x slow`, color: "#f59e0b" },
              { val: fastBurn, label: `${fastBurn}x fast`, color: "#ef4444" }
            ].map((th) => {
              if (th.val > maxBurnDomain) return null;
              const y = burnY(th.val);
              return (
                <g key={`slo-th-${th.label}`}>
                  <line
                    data-glimmer-role="slo-burn-threshold"
                    x1={0}
                    y1={y}
                    x2={pw}
                    y2={y}
                    stroke={th.color}
                    strokeDasharray="4 3"
                    strokeOpacity={0.75}
                  />
                  <text
                    x={-8}
                    y={y + 3.5}
                    textAnchor="end"
                    fontSize={9.5}
                    fill={th.color}
                    style={{ fontVariantNumeric: "tabular-nums" }}
                  >
                    {th.label}
                  </text>
                </g>
              );
            })}

            {burnLinePath && (
              <path
                data-glimmer-role="slo-burn-rate-curve"
                d={burnLinePath}
                fill="none"
                stroke={themeTokens.palette[0] ?? "#3b82f6"}
                strokeWidth={2}
              />
            )}
          </g>

          {/* X-Axis Labels */}
          {slo.points.map((pt, idx) => {
            const stride = Math.max(1, Math.ceil(slo.points.length / 6));
            if (idx % stride !== 0 && idx !== slo.points.length - 1) return null;
            return (
              <text
                key={`slo-xtick-${pt.time}-${idx}`}
                x={xFor(idx)}
                y={ph + 16}
                textAnchor={idx === 0 ? "start" : idx === slo.points.length - 1 ? "end" : "middle"}
                fontSize={10}
                fill={themeTokens.mutedForeground}
              >
                {pt.time}
              </text>
            );
          })}

          {/* Hover Scrubbing Targets */}
          {slo.points.map((pt, idx) => {
            const colW = pw / Math.max(1, slo.points.length);
            const colX = idx * colW;
            return (
              <rect
                key={`slo-hit-${idx}`}
                data-glimmer-role="datum"
                x={colX}
                y={0}
                width={colW}
                height={ph}
                fill="transparent"
                onPointerLeave={() =>
                  ctx.setInteraction({
                    mode: "idle",
                    activeIndex: -1,
                    focusedSeriesIndex: 0,
                    activeXLabel: "",
                    pointerX: 0,
                    pointerY: 0,
                    items: []
                  })
                }
                onPointerMove={() =>
                  ctx.setInteraction({
                    mode: "hovering",
                    activeIndex: idx,
                    focusedSeriesIndex: 0,
                    activeXLabel: pt.time,
                    pointerX: viewport.plotBox.x + xFor(idx),
                    pointerY: viewport.plotBox.y + budgetY(pt.remainingBudgetPct),
                    items: [
                      {
                        seriesId: "budget",
                        label: "Budget Remaining",
                        color: statusColor,
                        value: pt.remainingBudgetPct,
                        formattedValue: `${pt.remainingBudgetPct.toFixed(1)}%`
                      },
                      {
                        seriesId: "burnRate",
                        label: "Burn Rate",
                        color: pt.burnRate >= fastBurn ? "#ef4444" : pt.burnRate >= slowBurn ? "#f59e0b" : "#3b82f6",
                        value: pt.burnRate,
                        formattedValue: `${pt.burnRate.toFixed(2)}x`
                      }
                    ]
                  })
                }
              />
            );
          })}
        </g>
      )}
    </ChartRoot>
  );
}

/* ============================================================================
 * 5. Waves 72–73: DataStory & StoryStep (Stepped Narrative + Semantic Diffing)
 * ========================================================================== */
export interface StoryStepProps<TDatum = Record<string, unknown>> {
  readonly id: string;
  readonly title: string;
  readonly callout: string;
  readonly spec?: ChartSpec<TDatum>;
  readonly highlightValues?: readonly (string | number)[];
  readonly filters?: readonly FilterPredicate[];
  readonly children?: React.ReactNode;
}

export function StoryStep<TDatum = Record<string, unknown>>(
  _props: StoryStepProps<TDatum>
): React.ReactElement | null {
  return null;
}

export interface DataStoryProps<TDatum = Record<string, unknown>> {
  readonly id?: string;
  readonly title?: string;
  readonly subtitle?: string;
  readonly story?: DataStorySpec<TDatum>;
  readonly defaultStep?: number;
  readonly activeStep?: number;
  readonly onStepChange?: (stepIndex: number) => void;
  readonly showTransitions?: boolean;
  readonly height?: number;
  readonly children?: React.ReactNode;
}

interface InternalStoryStep {
  readonly id: string;
  readonly title: string;
  readonly callout: string;
  readonly spec?: ChartSpec<Record<string, unknown>>;
  readonly highlightValues: readonly (string | number)[];
  readonly filters: readonly FilterPredicate[];
  readonly element?: React.ReactNode;
}

export function DataStory<TDatum = Record<string, unknown>>(
  props: DataStoryProps<TDatum>
): React.ReactElement {
  const [uncontrolledStep, setUncontrolledStep] = useState(props.defaultStep ?? 0);

  const steps = useMemo<readonly InternalStoryStep[]>(() => {
    if (props.story) {
      return props.story.steps.map((s) => ({
        id: s.id,
        title: s.title,
        callout: s.callout,
        spec: s.spec as unknown as ChartSpec<Record<string, unknown>>,
        highlightValues: s.highlightValues ?? [],
        filters: s.filters ?? []
      }));
    }
    const collected: InternalStoryStep[] = [];
    React.Children.forEach(props.children, (child) => {
      if (!React.isValidElement(child)) return;
      if (child.type === StoryStep) {
        const sp = child.props as StoryStepProps<Record<string, unknown>>;
        const extractedSpec =
          sp.spec ??
          (React.isValidElement(sp.children) ? extractChartSpec(sp.children) ?? undefined : undefined);
        collected.push({
          id: sp.id,
          title: sp.title,
          callout: sp.callout,
          ...(extractedSpec ? { spec: extractedSpec } : {}),
          highlightValues: sp.highlightValues ?? [],
          filters: sp.filters ?? [],
          ...(sp.children ? { element: sp.children } : {})
        });
      }
    });
    return collected;
  }, [props.story, props.children]);

  const storyId = props.story?.id ?? props.id ?? "glimmer-data-story";
  const storyTitle = props.story?.title ?? props.title ?? "Data Story";
  const storySubtitle = props.story?.subtitle ?? props.subtitle;

  const storyDigest = useMemo(() => {
    const specSteps: DataStoryStepSpec<Record<string, unknown>>[] = steps
      .filter((s): s is InternalStoryStep & { spec: ChartSpec<Record<string, unknown>> } => Boolean(s.spec))
      .map((s) => ({
        id: s.id,
        title: s.title,
        callout: s.callout,
        spec: s.spec,
        highlightValues: s.highlightValues,
        filters: s.filters
      }));
    if (specSteps.length === 0) return null;
    return computeDataStoryDigest({
      id: storyId,
      title: storyTitle,
      ...(storySubtitle ? { subtitle: storySubtitle } : {}),
      steps: specSteps
    });
  }, [steps, storyId, storyTitle, storySubtitle]);

  const activeIdx = Math.max(
    0,
    Math.min(Math.max(0, steps.length - 1), props.activeStep ?? uncontrolledStep)
  );
  const currentStep = steps[activeIdx];
  const currentDigestStep = storyDigest?.steps.find((s) => s.id === currentStep?.id) ?? null;

  const selectStep = (next: number): void => {
    const clamped = Math.max(0, Math.min(Math.max(0, steps.length - 1), next));
    if (props.activeStep === undefined) {
      setUncontrolledStep(clamped);
    }
    props.onStepChange?.(clamped);
  };

  const activeEffectiveSpec = useMemo(() => {
    if (!currentStep?.spec) return null;
    let rows = currentStep.spec.data;
    if (currentStep.filters.length > 0 && Array.isArray(rows) && rows.length > 0) {
      rows = rows.filter((r) => currentStep.filters.every((f) => matchesFilterPredicate(r, f)));
    }
    return {
      ...currentStep.spec,
      data: rows
    };
  }, [currentStep]);

  return (
    <section
      data-glimmer-story="true"
      data-glimmer-story-id={storyId}
      data-glimmer-story-step={currentStep?.id ?? "none"}
      aria-label={storyTitle}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 12,
        padding: 16,
        borderRadius: 12,
        border: "1px solid rgba(148, 163, 184, 0.28)",
        fontFamily: "system-ui, -apple-system, sans-serif"
      }}
    >
      {storyDigest && (
        <script
          type="application/glimmer-story+json"
          data-glimmer-story-digest="true"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(storyDigest) }}
        />
      )}

      {/* Header & Step Navigation Controls */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10
        }}
      >
        <div>
          <div style={{ fontSize: 16, fontWeight: 700 }}>{storyTitle}</div>
          {storySubtitle && (
            <div style={{ fontSize: 12.5, opacity: 0.72, marginTop: 2 }}>{storySubtitle}</div>
          )}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }} role="tablist">
          <button
            type="button"
            data-glimmer-story-nav="prev"
            disabled={activeIdx <= 0}
            onClick={() => selectStep(activeIdx - 1)}
            style={{
              padding: "4px 10px",
              fontSize: 12,
              borderRadius: 6,
              border: "1px solid rgba(148, 163, 184, 0.35)",
              background: "transparent",
              cursor: activeIdx <= 0 ? "not-allowed" : "pointer",
              opacity: activeIdx <= 0 ? 0.45 : 1
            }}
          >
            Prev
          </button>
          {steps.map((st, idx) => {
            const isActive = idx === activeIdx;
            return (
              <button
                key={st.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                data-glimmer-story-tab={st.id}
                onClick={() => selectStep(idx)}
                style={{
                  padding: "4px 10px",
                  fontSize: 12,
                  fontWeight: isActive ? 600 : 400,
                  borderRadius: 999,
                  border: isActive
                    ? "1px solid #2563eb"
                    : "1px solid rgba(148, 163, 184, 0.35)",
                  background: isActive ? "rgba(37, 99, 235, 0.12)" : "transparent",
                  cursor: "pointer"
                }}
              >
                {`${idx + 1}. ${st.title}`}
              </button>
            );
          })}
          <button
            type="button"
            data-glimmer-story-nav="next"
            disabled={activeIdx >= steps.length - 1}
            onClick={() => selectStep(activeIdx + 1)}
            style={{
              padding: "4px 10px",
              fontSize: 12,
              borderRadius: 6,
              border: "1px solid rgba(148, 163, 184, 0.35)",
              background: "transparent",
              cursor: activeIdx >= steps.length - 1 ? "not-allowed" : "pointer",
              opacity: activeIdx >= steps.length - 1 ? 0.45 : 1
            }}
          >
            Next
          </button>
        </div>
      </div>

      {/* Narrative Takeaway Callout Banner */}
      {currentStep && (
        <div
          data-glimmer-role="story-callout"
          style={{
            padding: "10px 14px",
            borderRadius: 8,
            background: "rgba(37, 99, 235, 0.07)",
            borderLeft: "3px solid #2563eb",
            fontSize: 13.5,
            lineHeight: 1.45
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: 2 }}>
            {`Step ${activeIdx + 1} of ${steps.length}: ${currentStep.title}`}
          </div>
          <div>{currentStep.callout}</div>

          {currentStep.highlightValues.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
              {currentStep.highlightValues.map((hv) => (
                <span
                  key={String(hv)}
                  data-glimmer-role="story-highlight-chip"
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: "2px 8px",
                    borderRadius: 999,
                    background: "rgba(37, 99, 235, 0.14)"
                  }}
                >
                  {`Focus: ${String(hv)}`}
                </span>
              ))}
            </div>
          )}

          {props.showTransitions !== false &&
            currentDigestStep?.transitionFromPrev &&
            currentDigestStep.transitionFromPrev.summary !== "No semantic differences detected." && (
              <div
                data-glimmer-role="story-transition-diff"
                style={{
                  marginTop: 6,
                  fontSize: 11.5,
                  opacity: 0.82
                }}
              >
                {`Δ vs previous step: ${currentDigestStep.transitionFromPrev.summary}`}
              </div>
            )}
        </div>
      )}

      {/* Active Visual Stage */}
      <div data-glimmer-role="story-stage">
        {activeEffectiveSpec ? (
          <Chart
            spec={{
              ...activeEffectiveSpec,
              ...(props.height ? { height: props.height } : {})
            }}
          />
        ) : (
          currentStep?.element ?? null
        )}
      </div>
    </section>
  );
}
