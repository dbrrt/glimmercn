import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  DrilldownChart,
  NetworkGraph,
  OrganizationChart,
  PackedBubbleChart,
  StreamgraphChart,
  VennChart,
  WordCloudChart
} from "@glimmercn/react";

const meta: Meta<typeof StreamgraphChart> = {
  title: "Products/Highcharts Core Parity",
  component: StreamgraphChart,
  args: {
    title: "Compute Workload Streamgraph",
    width: 740,
    height: 320,
    data: [
      { month: "Jan", inference: 42, training: 28, evals: 16 },
      { month: "Feb", inference: 54, training: 34, evals: 22 },
      { month: "Mar", inference: 68, training: 30, evals: 29 },
      { month: "Apr", inference: 82, training: 44, evals: 36 },
      { month: "May", inference: 95, training: 38, evals: 42 }
    ],
    xField: "month",
    seriesFields: ["inference", "training", "evals"]
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof StreamgraphChart>;

export const Streamgraph: Story = {};

export const NetworkAndOrganizationAndVenn: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 18 }}>
      <NetworkGraph
        title="Service Mesh Topology"
        width={740}
        height={320}
        theme={args.theme}
        nodes={[
          { id: "gateway", label: "Gateway", group: "edge" },
          { id: "auth", label: "Auth", group: "core" },
          { id: "billing", label: "Billing", group: "core" },
          { id: "search", label: "Search", group: "ai" }
        ]}
        links={[
          { source: "gateway", target: "auth" },
          { source: "gateway", target: "search" },
          { source: "auth", target: "billing" }
        ]}
      />
      <OrganizationChart
        title="Engineering Org"
        width={740}
        height={300}
        theme={args.theme}
        root={{
          id: "cto",
          name: "CTO",
          title: "Platform",
          children: [
            { id: "infra", name: "VP Infra", title: "Core" },
            { id: "ai", name: "VP AI", title: "Models" }
          ]
        }}
      />
      <VennChart
        title="Product Capability Overlap"
        width={680}
        height={300}
        theme={args.theme}
        sets={[
          { sets: ["Charts"], value: 40 },
          { sets: ["Agents"], value: 32 },
          { sets: ["Charts", "Agents"], value: 14 }
        ]}
      />
    </div>
  )
};

export const PackedBubbleAndWordCloudAndDrilldown: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 18 }}>
      <PackedBubbleChart
        title="Package Footprint"
        width={700}
        height={320}
        theme={args.theme}
        data={[
          { name: "Core", value: 85, group: "Runtime" },
          { name: "Stock", value: 60, group: "Finance" },
          { name: "Maps", value: 72, group: "Geo" },
          { name: "Gantt", value: 48, group: "Planning" }
        ]}
      />
      <WordCloudChart
        title="Telemetry Keywords"
        width={700}
        height={260}
        theme={args.theme}
        data={[
          { text: "glimmercn", weight: 95 },
          { text: "accessibility", weight: 78 },
          { text: "typescript", weight: 72 },
          { text: "oklch", weight: 64 },
          { text: "digest", weight: 58 }
        ]}
      />
      <DrilldownChart
        width={700}
        height={300}
        theme={args.theme}
        spec={{
          kind: "cartesian",
          title: "Regional Sales (Click Bar to Drill Down)",
          data: [
            { region: "North", revenue: 180 },
            { region: "South", revenue: 140 }
          ],
          x: { field: "region" },
          series: [{ id: "revenue", mark: "bar", key: "revenue" }],
          drilldown: {
            North: {
              title: "North Cities",
              data: [
                { region: "NYC", revenue: 110 },
                { region: "Boston", revenue: 70 }
              ]
            },
            South: {
              title: "South Cities",
              data: [
                { region: "Austin", revenue: 85 },
                { region: "Atlanta", revenue: 55 }
              ]
            }
          }
        }}
      />
    </div>
  )
};
