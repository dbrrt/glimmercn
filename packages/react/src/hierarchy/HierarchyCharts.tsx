import React, { useMemo, useState } from "react";
import {
  accessibleForeground,
  arcPath,
  chordLayout,
  chordRibbonPath,
  formatValue,
  hierarchy,
  isFiniteNumber,
  packLayout,
  partitionLayout,
  sankeyLayout,
  sankeyLinkPath,
  treeLayout,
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

export function CirclePackingChart(props: HierarchyChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 360 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const treeData = useMemo(
    () => resolveHierarchyRoot(props),
    [props.root, props._specOverride, props.data, props.categoryField, props.valueField, props.title]
  );

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "pack",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: [],
        hierarchyRoot: treeData,
        series: [{ id: "value", mark: "pack", key: "value", label: "Value" }]
      },
    [props._specOverride, props.id, props.title, props.description, treeData]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 10, right: 16, bottom: 12, left: 16 } }),
    [width, height]
  );

  const rootNode = useMemo(
    () =>
      hierarchy(treeData)
        .sum((d) => (d.children && d.children.length > 0 ? 0 : d.value ?? 1))
        .sort((a, b) => b.value - a.value),
    [treeData]
  );

  const packed = useMemo(
    () =>
      packLayout(rootNode, {
        width: viewport.plotBox.width,
        height: viewport.plotBox.height,
        padding: 5
      }),
    [rootNode, viewport.plotBox.width, viewport.plotBox.height]
  );

  const allNodes = packed.descendants().filter((n) => n.depth > 0);
  const topBranches = packed.children ?? [];
  const branchMap = new Map(topBranches.map((b, i) => [b, i]));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="pack"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={allNodes.length}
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
          <g data-glimmer-role="series" data-glimmer-series="pack" data-glimmer-mark="pack">
            {allNodes.map((node, idx) => {
              let branch = node;
              while (branch.parent && branch.parent.depth > 0) {
                branch = branch.parent;
              }
              const branchIdx = branchMap.get(branch) ?? idx;
              const baseColor =
                node.data.color ??
                themeTokens.palette[branchIdx % themeTokens.palette.length] ??
                "#2563eb";
              const isLeaf = !node.children || node.children.length === 0;
              const fg = accessibleForeground(baseColor);

              return (
                <g
                  key={`${node.data.name}-${idx}`}
                  onPointerMove={() =>
                    ctx.setInteraction({
                      mode: "hovering",
                      activeIndex: idx,
                      focusedSeriesIndex: 0,
                      activeXLabel: node.data.name,
                      pointerX: viewport.plotBox.x + node.x,
                      pointerY: viewport.plotBox.y + node.y,
                      items: [
                        {
                          seriesId: "pack",
                          label:
                            node.parent && node.parent.depth > 0
                              ? `${node.parent.data.name} / ${node.data.name}`
                              : node.data.name,
                          color: baseColor,
                          value: node.value,
                          formattedValue: formatValue(node.value, "compact")
                        }
                      ]
                    })
                  }
                  onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                >
                  <circle
                    data-glimmer-role={isLeaf ? "datum" : "pack-group"}
                    data-glimmer-series="pack"
                    data-glimmer-index={idx}
                    data-glimmer-x={node.data.name}
                    data-glimmer-y={node.value}
                    cx={Number(node.x.toFixed(2))}
                    cy={Number(node.y.toFixed(2))}
                    r={Number(Math.max(1.5, node.r).toFixed(2))}
                    fill={baseColor}
                    fillOpacity={isLeaf ? 0.88 : 0.14}
                    stroke={baseColor}
                    strokeOpacity={isLeaf ? 1 : 0.55}
                    strokeWidth={isLeaf ? 1 : 1.25}
                  />
                  {isLeaf && node.r >= 18 ? (
                    <text
                      x={Number(node.x.toFixed(2))}
                      y={Number((node.y + (node.r >= 28 ? -2 : 3.5)).toFixed(2))}
                      textAnchor="middle"
                      fill={fg}
                      fontSize={10.5}
                      fontWeight={600}
                      pointerEvents="none"
                    >
                      {node.data.name.slice(0, Math.max(3, Math.floor((node.r * 1.8) / 6.2)))}
                    </text>
                  ) : null}
                  {isLeaf && node.r >= 28 ? (
                    <text
                      x={Number(node.x.toFixed(2))}
                      y={Number((node.y + 11).toFixed(2))}
                      textAnchor="middle"
                      fill={fg}
                      fillOpacity={0.85}
                      fontSize={9.5}
                      pointerEvents="none"
                      style={{ fontVariantNumeric: "tabular-nums" }}
                    >
                      {formatValue(node.value, "compact")}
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

export const PackChart = CirclePackingChart;

export interface TreeChartProps extends HierarchyChartProps {
  readonly orientation?: "horizontal" | "vertical";
}

export function TreeChart(props: TreeChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 360 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;
  const orientation =
    props.orientation ??
    (props._specOverride?.layout === "vertical" ? "vertical" : "horizontal");

  const treeData = useMemo(
    () => resolveHierarchyRoot(props),
    [props.root, props._specOverride, props.data, props.categoryField, props.valueField, props.title]
  );

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "tree",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        layout: orientation,
        data: [],
        hierarchyRoot: treeData,
        series: [{ id: "value", mark: "tree", key: "value", label: "Nodes" }]
      },
    [props._specOverride, props.id, props.title, props.description, orientation, treeData]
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
        userMargin:
          orientation === "horizontal"
            ? { top: 20, right: 112, bottom: 20, left: 96 }
            : { top: 28, right: 32, bottom: 32, left: 32 }
      }),
    [width, height, orientation]
  );

  const rootNode = useMemo(
    () => hierarchy(treeData).sum((d) => (d.children && d.children.length > 0 ? 0 : d.value ?? 1)),
    [treeData]
  );

  const laidOut = useMemo(
    () =>
      treeLayout(rootNode, {
        width: viewport.plotBox.width,
        height: viewport.plotBox.height,
        orientation
      }),
    [rootNode, viewport.plotBox.width, viewport.plotBox.height, orientation]
  );

  const nodes = laidOut.descendants();
  const links = laidOut.links();
  const topBranches = laidOut.children ?? [];
  const branchMap = new Map(topBranches.map((b, i) => [b, i]));

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="tree"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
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
      {(ctx) => (
        <g
          data-glimmer-role="plot-area"
          data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
        >
          {/* Smooth cubic Bezier tree links */}
          <g data-glimmer-role="tree-links" pointerEvents="none">
            {links.map((lk, idx) => {
              const sx = lk.source.x;
              const sy = lk.source.y;
              const tx = lk.target.x;
              const ty = lk.target.y;
              const d =
                orientation === "horizontal"
                  ? `M${sx.toFixed(1)},${sy.toFixed(1)}C${((sx + tx) / 2).toFixed(1)},${sy.toFixed(1)} ${((sx + tx) / 2).toFixed(1)},${ty.toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`
                  : `M${sx.toFixed(1)},${sy.toFixed(1)}C${sx.toFixed(1)},${((sy + ty) / 2).toFixed(1)} ${tx.toFixed(1)},${((sy + ty) / 2).toFixed(1)} ${tx.toFixed(1)},${ty.toFixed(1)}`;
              return (
                <path
                  key={`tl-${idx}`}
                  d={d}
                  fill="none"
                  stroke={themeTokens.axisColor}
                  strokeWidth={1.5}
                />
              );
            })}
          </g>

          <g data-glimmer-role="series" data-glimmer-series="tree" data-glimmer-mark="tree">
            {nodes.map((node, idx) => {
              let branch = node;
              while (branch.parent && branch.parent.depth > 0) {
                branch = branch.parent;
              }
              const bIdx = node.depth === 0 ? 0 : (branchMap.get(branch) ?? idx);
              const color =
                node.data.color ??
                themeTokens.palette[bIdx % themeTokens.palette.length] ??
                "#2563eb";
              const isLeaf = !node.children || node.children.length === 0;

              const labelX =
                orientation === "horizontal"
                  ? isLeaf
                    ? node.x + 9
                    : node.x - 9
                  : node.x;
              const labelY =
                orientation === "horizontal"
                  ? node.y + 3.8
                  : isLeaf
                    ? node.y + 16
                    : node.y - 10;
              const anchor =
                orientation === "horizontal"
                  ? isLeaf
                    ? "start"
                    : "end"
                  : "middle";

              return (
                <g
                  key={`tn-${idx}`}
                  onPointerMove={() =>
                    ctx.setInteraction({
                      mode: "hovering",
                      activeIndex: idx,
                      focusedSeriesIndex: 0,
                      activeXLabel: node.data.name,
                      pointerX: viewport.plotBox.x + node.x,
                      pointerY: viewport.plotBox.y + node.y,
                      items: [
                        {
                          seriesId: "tree",
                          label: isLeaf ? "Leaf Value" : `Subtree (${node.children?.length ?? 0} children)`,
                          color,
                          value: node.value,
                          formattedValue: formatValue(node.value, "compact")
                        }
                      ]
                    })
                  }
                  onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                >
                  <circle
                    data-glimmer-role="datum"
                    data-glimmer-series="tree"
                    data-glimmer-index={idx}
                    data-glimmer-x={node.data.name}
                    data-glimmer-y={node.value}
                    cx={Number(node.x.toFixed(2))}
                    cy={Number(node.y.toFixed(2))}
                    r={isLeaf ? 4.5 : 5.5}
                    fill={isLeaf ? color : themeTokens.background}
                    stroke={color}
                    strokeWidth={2.2}
                  />
                  <text
                    x={Number(labelX.toFixed(1))}
                    y={Number(labelY.toFixed(1))}
                    textAnchor={anchor}
                    fill={themeTokens.foreground}
                    fontSize={11}
                    fontWeight={isLeaf ? 400 : 600}
                    pointerEvents="none"
                  >
                    {node.data.name}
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

export interface ChordChartProps {
  readonly id?: string;
  readonly title?: string;
  readonly description?: string;
  readonly names?: readonly string[];
  readonly matrix?: readonly (readonly number[])[];
  readonly data?: readonly Record<string, unknown>[];
  readonly sourceField?: string;
  readonly targetField?: string;
  readonly valueField?: string;
  readonly width?: number;
  readonly height?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly digest?: boolean | DigestOptions;
  readonly _specOverride?: ChartSpec<Record<string, unknown>>;
}

export function ChordChart(props: ChordChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 640, height: props.height ?? 380 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const resolvedChord = useMemo(() => {
    if (props.names && props.matrix) {
      return { names: props.names, matrix: props.matrix };
    }
    if (props._specOverride?.chord) {
      return props._specOverride.chord;
    }
    const rows = props.data ?? props._specOverride?.data ?? [];
    const srcField = props.sourceField ?? "source";
    const tgtField = props.targetField ?? "target";
    const valField =
      props.valueField ??
      (typeof props._specOverride?.series[0]?.key === "string"
        ? props._specOverride.series[0].key
        : "value");

    const nameList: string[] = [];
    const idxOf = (name: string) => {
      let i = nameList.indexOf(name);
      if (i < 0) {
        i = nameList.length;
        nameList.push(name);
      }
      return i;
    };

    for (const r of rows) {
      if (r[srcField] !== undefined) idxOf(String(r[srcField]));
      if (r[tgtField] !== undefined) idxOf(String(r[tgtField]));
    }
    const n = nameList.length;
    const mat: number[][] = Array.from({ length: n }, () => new Array<number>(n).fill(0));
    for (const r of rows) {
      const si = nameList.indexOf(String(r[srcField]));
      const ti = nameList.indexOf(String(r[tgtField]));
      const rawV = r[valField];
      if (si >= 0 && ti >= 0 && isFiniteNumber(rawV) && rawV > 0) {
        mat[si]![ti] = (mat[si]![ti] ?? 0) + rawV;
      }
    }
    return { names: nameList, matrix: mat };
  }, [
    props.names,
    props.matrix,
    props._specOverride,
    props.data,
    props.sourceField,
    props.targetField,
    props.valueField
  ]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "chord",
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: [],
        chord: resolvedChord,
        series: [{ id: "flow", mark: "chord", key: "value", label: "Relational Flow" }]
      },
    [props._specOverride, props.id, props.title, props.description, resolvedChord]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(
    () => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"),
    [props.theme, spec.theme]
  );
  const viewport = useMemo(
    () => solveAutoMargins({ width, height, userMargin: { top: 24, right: 44, bottom: 24, left: 44 } }),
    [width, height]
  );

  const graph = useMemo(
    () => chordLayout(resolvedChord.matrix, { padAngle: 0.045 }),
    [resolvedChord.matrix]
  );

  const cx = viewport.plotBox.x + viewport.plotBox.width / 2;
  const cy = viewport.plotBox.y + viewport.plotBox.height / 2;
  const outerR = Math.max(32, Math.min(viewport.plotBox.width, viewport.plotBox.height) * 0.39);
  const innerR = Math.max(24, outerR - 13);

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="chord"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
      {...(props.width !== undefined ? { width: props.width } : {})}
      {...(props.height !== undefined ? { height: props.height } : {})}
      {...(props.theme ? { theme: props.theme } : {})}
      viewport={viewport}
      digest={digest}
      emitDigest={props.digest !== false}
      itemCount={graph.chords.length}
      seriesCount={1}
      onContainerMeasure={setSize}
      htmlOverlaySlot={(ctx) => <RenderTooltipOverlay ctx={ctx} />}
    >
      {(ctx) => (
        <g
          data-glimmer-role="plot-area"
          data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
          transform={`translate(${Number(cx.toFixed(2))},${Number(cy.toFixed(2))})`}
        >
          {/* Inner flow ribbons */}
          <g data-glimmer-role="series" data-glimmer-series="chord-ribbons" data-glimmer-mark="chord">
            {graph.chords.map((ch, idx) => {
              const srcName = resolvedChord.names[ch.source.index] ?? `Group ${ch.source.index + 1}`;
              const tgtName = resolvedChord.names[ch.target.index] ?? `Group ${ch.target.index + 1}`;
              const srcColor =
                themeTokens.palette[ch.source.index % themeTokens.palette.length] ?? "#2563eb";
              const tgtColor =
                themeTokens.palette[ch.target.index % themeTokens.palette.length] ?? "#0d9488";
              const isActive = ctx.interaction.activeIndex === idx;
              const isDimmed = ctx.interaction.mode !== "idle" && !isActive;

              return (
                <path
                  key={`ribbon-${idx}`}
                  data-glimmer-role="datum"
                  data-glimmer-series="chord-ribbons"
                  data-glimmer-index={idx}
                  data-glimmer-x={`${srcName} ↔ ${tgtName}`}
                  data-glimmer-y={ch.source.value + ch.target.value}
                  d={chordRibbonPath(ch, innerR - 2.5)}
                  fill={srcColor}
                  fillOpacity={isActive ? 0.62 : isDimmed ? 0.14 : 0.34}
                  stroke={srcColor}
                  strokeOpacity={isActive ? 0.9 : 0.45}
                  strokeWidth={1}
                  style={{ cursor: "pointer" }}
                  onPointerMove={() =>
                    ctx.setInteraction({
                      mode: "hovering",
                      activeIndex: idx,
                      focusedSeriesIndex: 0,
                      activeXLabel: `${srcName} ↔ ${tgtName}`,
                      pointerX: cx,
                      pointerY: cy - innerR * 0.25,
                      items: [
                        {
                          seriesId: "src-to-tgt",
                          label: `${srcName} → ${tgtName}`,
                          color: srcColor,
                          value: ch.source.value,
                          formattedValue: formatValue(ch.source.value, "compact")
                        },
                        ...(ch.source.index !== ch.target.index
                          ? [
                              {
                                seriesId: "tgt-to-src",
                                label: `${tgtName} → ${srcName}`,
                                color: tgtColor,
                                value: ch.target.value,
                                formattedValue: formatValue(ch.target.value, "compact")
                              }
                            ]
                          : [])
                      ]
                    })
                  }
                  onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                />
              );
            })}
          </g>

          {/* Outer entity arcs & labels */}
          <g data-glimmer-role="chord-groups">
            {graph.groups.map((grp) => {
              const name = resolvedChord.names[grp.index] ?? `Group ${grp.index + 1}`;
              const color = themeTokens.palette[grp.index % themeTokens.palette.length] ?? "#2563eb";
              const midAng = (grp.startAngle + grp.endAngle) / 2 - Math.PI / 2;
              const lx = Math.cos(midAng) * (outerR + 11);
              const ly = Math.sin(midAng) * (outerR + 11);
              const anchor = Math.abs(lx) < 8 ? "middle" : lx > 0 ? "start" : "end";

              return (
                <g key={`grp-${grp.index}`}>
                  <path
                    d={arcPath({
                      innerRadius: innerR,
                      outerRadius: outerR,
                      startAngle: grp.startAngle,
                      endAngle: grp.endAngle
                    })}
                    fill={color}
                  />
                  <text
                    x={Number(lx.toFixed(1))}
                    y={Number((ly + 3.8).toFixed(1))}
                    textAnchor={anchor}
                    fill={themeTokens.foreground}
                    fontSize={11}
                    fontWeight={600}
                  >
                    {name}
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

/* ============================================================================
 * 7. IcicleChart (plus Flame Graph mode via mode="flame" / bottom-up)
 * ========================================================================== */

export interface IcicleChartProps extends HierarchyChartProps {
  readonly mode?: "icicle" | "flame";
  readonly orientation?: "top-down" | "bottom-up";
  readonly padding?: number;
}

const FLAME_PALETTE = [
  "#f59e0b",
  "#f97316",
  "#ef4444",
  "#fb923c",
  "#fbbf24",
  "#ea580c",
  "#dc2626",
  "#d97706"
] as const;

export function IcicleChart(props: IcicleChartProps): React.ReactElement {
  const [size, setSize] = useState({ width: props.width ?? 680, height: props.height ?? 360 });
  const width = props.width ?? size.width;
  const height = props.height ?? size.height;

  const mode = props.mode ?? props._specOverride?.icicleMode ?? "icicle";
  const orientation = props.orientation ?? (mode === "flame" ? "bottom-up" : "top-down");
  const isFlame = mode === "flame" || orientation === "bottom-up";
  const padding = props.padding ?? 2;

  const treeData = useMemo(() => resolveHierarchyRoot(props), [
    props.root,
    props._specOverride,
    props.data,
    props.categoryField,
    props.valueField,
    props.title
  ]);

  const [zoomPath, setZoomPath] = useState<readonly number[]>([]);

  const activeSubtree = useMemo(() => {
    let curr: HierarchyDatum = treeData;
    for (const childIdx of zoomPath) {
      const next = curr.children?.[childIdx];
      if (!next) break;
      curr = next;
    }
    return curr;
  }, [treeData, zoomPath]);

  const spec = useMemo<ChartSpec<Record<string, unknown>>>(
    () =>
      props._specOverride ?? {
        ...(props.id ? { id: props.id } : {}),
        kind: "icicle",
        icicleMode: mode,
        ...(props.title ? { title: props.title } : {}),
        ...(props.description ? { description: props.description } : {}),
        data: [],
        hierarchyRoot: treeData,
        series: [{ id: "value", mark: "icicle", key: "value", label: "Value" }]
      },
    [props._specOverride, props.id, mode, props.title, props.description, treeData]
  );

  const digest = useMemo(() => computeChartDigest(spec), [spec]);
  const themeTokens = useMemo(() => resolveThemeTokens(props.theme ?? spec.theme ?? "auto"), [
    props.theme,
    spec.theme
  ]);
  const viewport = useMemo(
    () =>
      solveAutoMargins({
        width,
        height,
        userMargin: { top: zoomPath.length > 0 ? 28 : 10, right: 12, bottom: 12, left: 12 }
      }),
    [width, height, zoomPath.length]
  );

  const rootNode = useMemo(
    () =>
      hierarchy(activeSubtree)
        .sum((d) => (d.children && d.children.length > 0 ? 0 : d.value ?? 0))
        .sort((a, b) => b.value - a.value),
    [activeSubtree]
  );

  const laidOut = useMemo(
    () =>
      partitionLayout(rootNode, {
        size: [viewport.plotBox.width, viewport.plotBox.height],
        padding
      }),
    [rootNode, viewport.plotBox.width, viewport.plotBox.height, padding]
  );

  const nodes = laidOut.descendants();
  const topBranches = laidOut.children ?? [];
  const branchIndexMap = new Map(topBranches.map((b, i) => [b, i]));
  const totalValue = Math.max(1e-9, laidOut.value);
  const activeTheme = props.theme ?? spec.theme ?? "auto";
  const useFlamePalette = isFlame && activeTheme !== "high-contrast" && activeTheme !== "cvd-safe";
  const palette = useFlamePalette ? FLAME_PALETTE : themeTokens.palette;

  const findZoomPathForNode = (target: typeof nodes[number]): number[] => {
    const chain: typeof nodes[number][] = [];
    let cur: typeof nodes[number] | null = target;
    while (cur && cur.parent) {
      chain.unshift(cur);
      cur = cur.parent;
    }
    const added: number[] = [];
    let datumCursor: HierarchyDatum = activeSubtree;
    for (const step of chain) {
      const idx = datumCursor.children?.findIndex((c) => c === step.data) ?? -1;
      if (idx < 0) break;
      added.push(idx);
      datumCursor = datumCursor.children![idx]!;
    }
    return [...zoomPath, ...added];
  };

  return (
    <ChartRoot
      {...(props.id ? { id: props.id } : {})}
      kind="icicle"
      {...(spec.title ? { title: spec.title } : {})}
      {...(spec.description ? { description: spec.description } : {})}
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
      {(ctx) => (
        <g
          data-glimmer-role="plot-area"
          data-glimmer-bbox={`${viewport.plotBox.x},${viewport.plotBox.y},${viewport.plotBox.width},${viewport.plotBox.height}`}
          transform={`translate(${viewport.plotBox.x},${viewport.plotBox.y})`}
        >
          {zoomPath.length > 0 ? (
            <g
              style={{ cursor: "pointer" }}
              onClick={() => setZoomPath((prev) => prev.slice(0, -1))}
            >
              <rect
                x={0}
                y={-22}
                width={150}
                height={18}
                rx={4}
                fill={themeTokens.gridColor}
              />
              <text
                x={8}
                y={-9}
                fontSize={10.5}
                fontWeight={600}
                fill={themeTokens.foreground}
              >
                {`← Back (${activeSubtree.name})`}
              </text>
            </g>
          ) : null}

          <g data-glimmer-role="series" data-glimmer-series="icicle" data-glimmer-mark="icicle">
            {nodes.map((node, idx) => {
              let ancestor = node;
              while (ancestor.parent && ancestor.parent.depth > 0) {
                ancestor = ancestor.parent;
              }
              const colorIdx =
                node.depth === 0
                  ? 0
                  : isFlame
                    ? (idx + node.depth) % palette.length
                    : (branchIndexMap.get(ancestor) ?? idx);
              const fill =
                node.data.color ??
                (node.depth === 0 && !isFlame
                  ? themeTokens.gridColor
                  : (palette[colorIdx % palette.length] ?? "#2563eb"));
              const fg = accessibleForeground(fill);
              const w = Math.max(0, node.x1 - node.x0);
              const h = Math.max(0, node.y1 - node.y0);
              if (w < 0.8 || h < 0.8) return null;

              const yTop = isFlame ? viewport.plotBox.height - node.y1 : node.y0;
              const pct = ((node.value / totalValue) * 100).toFixed(1);

              const breadcrumb: string[] = [];
              let p: typeof node | null = node;
              while (p) {
                breadcrumb.unshift(p.data.name);
                p = p.parent;
              }

              return (
                <g
                  key={`${node.data.name}-${node.depth}-${idx}`}
                  style={{ cursor: node.children && node.children.length > 0 ? "pointer" : "default" }}
                  onClick={() => {
                    if (node.depth === 0 && zoomPath.length > 0) {
                      setZoomPath((prev) => prev.slice(0, -1));
                    } else if (node.children && node.children.length > 0) {
                      setZoomPath(findZoomPathForNode(node));
                    }
                  }}
                  onPointerMove={() =>
                    ctx.setInteraction({
                      mode: "hovering",
                      activeIndex: idx,
                      focusedSeriesIndex: 0,
                      activeXLabel: breadcrumb.join(" / "),
                      pointerX: viewport.plotBox.x + node.x0 + w / 2,
                      pointerY: viewport.plotBox.y + yTop + h / 2,
                      items: [
                        {
                          seriesId: "icicle",
                          label: node.data.name,
                          color: fill,
                          value: node.value,
                          formattedValue: `${formatValue(node.value, "compact")} (${pct}%)`
                        }
                      ]
                    })
                  }
                  onPointerLeave={() => ctx.setInteraction(IDLE_INTERACTION)}
                >
                  <rect
                    data-glimmer-role="datum"
                    data-glimmer-series="icicle"
                    data-glimmer-index={idx}
                    data-glimmer-x={node.data.name}
                    data-glimmer-y={node.value}
                    x={Number(node.x0.toFixed(2))}
                    y={Number(yTop.toFixed(2))}
                    width={Number(w.toFixed(2))}
                    height={Number(h.toFixed(2))}
                    rx={2.5}
                    fill={fill}
                    stroke={themeTokens.background}
                    strokeWidth={0.8}
                  />
                  {w >= 38 && h >= 16 ? (
                    <text
                      x={Number((node.x0 + 5).toFixed(2))}
                      y={Number((yTop + Math.min(14, h * 0.65)).toFixed(2))}
                      fill={fg}
                      fontSize={10.5}
                      fontWeight={600}
                      pointerEvents="none"
                    >
                      {w >= 86
                        ? `${node.data.name.slice(0, Math.max(3, Math.floor((w - 46) / 6.2)))} (${pct}%)`
                        : node.data.name.slice(0, Math.max(2, Math.floor((w - 8) / 6.2)))}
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

export function FlameChart(props: Omit<IcicleChartProps, "mode">): React.ReactElement {
  return <IcicleChart {...props} mode="flame" />;
}
