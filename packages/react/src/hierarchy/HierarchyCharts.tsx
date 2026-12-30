import React, { useMemo, useState } from "react";
import {
  accessibleForeground,
  arcPath,
  formatValue,
  hierarchy,
  partitionLayout,
  sankeyLayout,
  sankeyLinkPath,
  treemapLayout,
  type SankeyInputLink,
  type SankeyInputNode
} from "@glimmercn/primitives";
import {
  computeChartDigest,
  type ChartSpec,
  type DigestOptions,
  type HierarchyDatum
} from "@glimmercn/digest";
import {
  ChartRoot,
  IDLE_INTERACTION,
  resolveThemeTokens,
  solveAutoMargins
} from "../context/ChartContext.js";
import { RenderTooltipOverlay } from "../interaction/Overlays.js";

export interface HierarchyChartProps {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly root?: HierarchyDatum;
  readonly data?: readonly Record<string, unknown>[];
  readonly categoryField?: string;
  readonly valueField?: string;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}

function resolveHierarchyRoot(props: HierarchyChartProps): HierarchyDatum {
  if (props.root) return props.root;
  if (props._specOverride?.hierarchyRoot) return props._specOverride.hierarchyRoot;
  const rows = props.data ?? props._specOverride?.data ?? [];
  const catField = props.categoryField ?? props._specOverride?.x?.field ?? "name";
  const valField =
    props.valueField ??
    (typeof props._specOverride?.series[0]?.key === "string"
      ? props._specOverride.series[0].key
      : "value");

  return {
    name: props.title ?? "root",
    children: rows.map((r, i) => ({
      name: String(r[catField] ?? `Item ${i + 1}`),
      value: typeof r[valField] === "number" ? (r[valField] as number) : 0
    }))
  };
}

export function TreemapChart(props: HierarchyChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const treeData = useMemo(() => resolveHierarchyRoot(props), [
    props.root,
    props._specOverride,
    props.data,
    props.categoryField,
    props.valueField,
    props.title
  ]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "treemap",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: [],
        hierarchyRoot: treeData,
        series: [{ id: "value", mark: "treemap", key: "value", label: "Value" }]
      },
    [props._specOverride, props.id, props.title, props.description, treeData]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 8, right: 12, bottom: 12, left: 12 } }),
    [width, height]
  );

  const rootNode = useMemo(
    () =>
      hierarchy(treeData)
        .sum((d) => (d.children && d.children.length > 0 ? 0 : d.value ?? 0))
        .sort((a, b) => b.value - a.value),
    [treeData]
  );

  const laidOut = useMemo(
    () =>
      treemapLayout(rootNode, {
        width: viewport.plotBox.width,
        height: viewport.plotBox.height,
        paddingInner: 3,
        paddingOuter: 2
      }),
    [rootNode, viewport.plotBox.width, viewport.plotBox.height]
  );

  const leaves = laidOut.leaves();
  const topBranches = laidOut.children ?? [];
  const branchIndexMap = new Map(topBranches.map((b, i) => [b, i]));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="treemap"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={leaves.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g
          data-glimmer-role="plot-area"
          data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
        >
          <g data-glimmer-role="series" data-glimmer-series="treemap" data-glimmer-mark="treemap">
            {leaves.map((leaf, idx) => {
              let ancestor = leaf;
              while (ancestor.parent && ancestor.parent.depth > 0) {
                ancestor = ancestor.parent;
              }
              const colorIdx = branchIndexMap.get(ancestor) ?? idx;
              const fill =
                leaf.data.color ??
                themeTokens.palette[colorIdx % themeTokens.palette.length] ??
                "#2563eb";
              const fg = accessibleForeground(fill);
              const w = Math.max(0, leaf.x1 - leaf.x0);
              const h = Math.max(0, leaf.y1 - leaf.y0);

              return (
                <g
                  key={`${leaf.data.name}-${idx}`}
                  onPointerMove={() =>
                    ctx.setInteraction({
                      mode: "hovering",
                      activeIndex: idx,
                      focusedSeriesIndex: 0,
                      activeXLabel: leaf.data.name,
                      pointerX: viewport.plotBox.x + leaf.x0 + w / 2,
                      pointerY: viewport.plotBox.y + leaf.y0 + h / 2,
                      items: [
                        {
                          seriesId: "treemap",
                          label: leaf.parent && leaf.parent.depth > 0 ? `${leaf.parent.data.name} / ${leaf.data.name}` : leaf.data.name,
                          color: fill,
                          value: leaf.value,
                          formattedValue: formatValue(leaf.value, "compact")
                        }
                      ]
                    })
                  }
                  onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                >
                  <rect
                    data-glimmer-role="datum"
                    data-glimmer-series="treemap"
                    data-glimmer-index={idx}
                    data-glimmer-x={leaf.data.name}
                    data-glimmer-y={leaf.value}
                    x={Number(leaf.x0.toFixed(2))}
                    y={Number(leaf.y0.toFixed(2))}
                    width={Number(w.toFixed(2))}
                    height={Number(h.toFixed(2))}
                    rx={4}
                    fill={fill}
                  />
                  {w >= 46 && h >= 24 ? (
                    <text
                      x={Number((leaf.x0 + 7).toFixed(2))}
                      y={Number((leaf.y0 + 16).toFixed(2))}
                      fill={fg}
                      fontSize={11}
                      fontWeight={600}
                      pointerEvents="none"
                    >
                      {leaf.data.name.slice(0, Math.max(3, Math.floor((w - 12) / 6.5)))}
                    </text>
                  ) : null}
                  {w >= 54 && h >= 38 ? (
                    <text
                      x={Number((leaf.x0 + 7).toFixed(2))}
                      y={Number((leaf.y0 + 30).toFixed(2))}
                      fill={fg}
                      fillOpacity={0.86}
                      fontSize={10.5}
                      pointerEvents="none"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {formatValue(leaf.value, "compact")}
                    </text>
                  ) : null}
                </g>
              );
            })}
          </g>
        </g>
      )}
    </ChartRoot>
  );
}

export function SunburstChart(props: HierarchyChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const treeData = useMemo(() => resolveHierarchyRoot(props), [
    props.root,
    props._specOverride,
    props.data,
    props.categoryField,
    props.valueField,
    props.title
  ]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "sunburst",
        ...(props.title ? { title: props.title } : {}),
        data: [],
        hierarchyRoot: treeData,
        series: [{ id: "value", mark: "sunburst", key: "value", label: "Value" }]
      },
    [props._specOverride, props.id, props.title, treeData]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? "auto"), [props.theme]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 12, right: 16, bottom: 16, left: 16 } }),
    [width, height]
  );

  const radius = Math.max(24, Math.min(viewport.plotBox.width, viewport.plotBox.height) * 0.46);
  const partRoot = useMemo(() => {
    const h = hierarchy(treeData)
      .sum((d) => (d.children && d.children.length > 0 ? 0 : d.value ?? 0))
      .sort((a, b) => b.value - a.value);
    return partitionLayout(h, { size: [Math.PI * 2, radius] });
  }, [treeData, radius]);

  const nodes = partRoot.descendants().filter((n) => n.depth > 0);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="sunburst"
      {...(spec.title ? { title: spec.title } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={nodes.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => {
        const cx = viewport.plotBox.x + viewport.plotBox.width / 2;
        const cy = viewport.plotBox.y + viewport.plotBox.height / 2;

        return (
          <g
            data-glimmer-role="plot-area"
            data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
            transform={`translate(${Number(cx.toFixed(1))},${Number(cy.toFixed(1))})`}
          >
            <g data-glimmer-role="series" data-glimmer-series="sunburst" data-glimmer-mark="sunburst">
              {nodes.map((n, idx) => {
                const col =
                  n.data.color ??
                  themeTokens.palette[idx % themeTokens.palette.length] ??
                  "#2563eb";
                const d = arcPath({
                  innerRadius: Math.max(8, n.y0 + 1),
                  outerRadius: Math.max(10, n.y1 - 1),
                  startAngle: n.x0,
                  endAngle: n.x1,
                  padAngle: 0.01
                });

                return (
                  <path
                    key={`${n.data.name}-${idx}`}
                    data-glimmer-role="datum"
                    data-glimmer-series="sunburst"
                    data-glimmer-index={idx}
                    data-glimmer-x={n.data.name}
                    data-glimmer-y={n.value}
                    d={d}
                    fill={col}
                    fillOpacity={n.depth === 1 ? 0.95 : 0.76}
                    onPointerMove={() =>
                      ctx.setInteraction({
                        mode: "hovering",
                        activeIndex: idx,
                        focusedSeriesIndex: 0,
                        activeXLabel: n.data.name,
                        pointerX: cx,
                        pointerY: cy - radius * 0.35,
                        items: [
                          {
                            seriesId: "sunburst",
                            label: n.data.name,
                            color: col,
                            value: n.value,
                            formattedValue: formatValue(n.value, "compact")
                          }
                        ]
                      })
                    }
                    onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                  />
                );
              })}
            </g>
          </g>
        );
      }}
    </ChartRoot>
  );
}

export interface SankeyChartProps {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly nodes?: readonly SankeyInputNode[];
  readonly links?: readonly SankeyInputLink[];
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}

export function SankeyChart(props: SankeyChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 320 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const sankeyData = useMemo(
    () => ({
      nodes: props.nodes ?? props._specOverride?.sankey?.nodes ?? [],
      links: props.links ?? props._specOverride?.sankey?.links ?? []
    }),
    [props.nodes, props.links, props._specOverride]
  );

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "sankey",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: [],
        sankey: sankeyData,
        series: [{ id: "flow", mark: "sankey", key: "value", label: "Flow" }]
      },
    [props._specOverride, props.id, props.title, props.description, sankeyData]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 14, right: 24, bottom: 16, left: 24 } }),
    [width, height]
  );

  const graph = useMemo(
    () =>
      sankeyLayout(sankeyData, {
        width: viewport.plotBox.width,
        height: viewport.plotBox.height,
        nodeWidth: 16,
        nodePadding: 14
      }),
    [sankeyData, viewport.plotBox.width, viewport.plotBox.height]
  );

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="sankey"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={graph.links.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g
          data-glimmer-role="plot-area"
          data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
        >
          <g data-glimmer-role="series" data-glimmer-series="sankey-links" data-glimmer-mark="sankey">
            {graph.links.map((link, idx) => {
              const srcColor =
                link.source.data.color ??
                themeTokens.palette[link.source.index % themeTokens.palette.length] ??
                "#2563eb";
              const d = sankeyLinkPath(link);
              const flowLabel = `${link.source.label} → ${link.target.label}`;

              return (
                <path
                  key={`link-${idx}`}
                  data-glimmer-role="datum"
                  data-glimmer-series="sankey-links"
                  data-glimmer-index={idx}
                  data-glimmer-x={flowLabel}
                  data-glimmer-y={link.value}
                  d={d}
                  fill="none"
                  stroke={link.data.color ?? srcColor}
                  strokeOpacity={0.32}
                  strokeWidth={Number(link.width.toFixed(2))}
                  onPointerMove={() =>
                    ctx.setInteraction({
                      mode: "hovering",
                      activeIndex: idx,
                      focusedSeriesIndex: 0,
                      activeXLabel: flowLabel,
                      pointerX: viewport.plotBox.x + (link.source.x1 + link.target.x0) / 2,
                      pointerY: viewport.plotBox.y + (link.y0 + link.y1) / 2,
                      items: [
                        {
                          seriesId: "flow",
                          label: "Volume",
                          color: srcColor,
                          value: link.value,
                          formattedValue: formatValue(link.value, "compact")
                        }
                      ]
                    })
                  }
                  onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                />
              );
            })}
          </g>

          <g data-glimmer-role="sankey-nodes">
            {graph.nodes.map((node) => {
              const col =
                node.data.color ??
                themeTokens.palette[node.index % themeTokens.palette.length] ??
                "#2563eb";
              const isRightHalf = node.x0 > viewport.plotBox.width / 2;
              return (
                <g key={node.id}>
                  <rect
                    x={Number(node.x0.toFixed(2))}
                    y={Number(node.y0.toFixed(2))}
                    width={Number((node.x1 - node.x0).toFixed(2))}
                    height={Number(Math.max(2, node.y1 - node.y0).toFixed(2))}
                    rx={3}
                    fill={col}
                  />
                  <text
                    x={isRightHalf ? Number((node.x0 - 6).toFixed(2)) : Number((node.x1 + 6).toFixed(2))}
                    y={Number(((node.y0 + node.y1) / 2 + 4).toFixed(2))}
                    textAnchor={isRightHalf ? "end" : "start"}
                    fill={themeTokens.foreground}
                    fontSize={11.5}
                    fontWeight={500}
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </g>
        </g>
      )}
    </ChartRoot>
  );
}
