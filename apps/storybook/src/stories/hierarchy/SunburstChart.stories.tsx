import type { Meta, StoryObj } from "@storybook/react-vite";
import { SunburstChart } from "@glimmercn/react";
import type { HierarchyDatum } from "@glimmercn/digest";

const COMPUTE_PARTITION: HierarchyDatum = {
  name: "Cloud Fleet",
  children: [
    {
      name: "AI Workloads",
      children: [
        { name: "Realtime Inference", value: 48 },
        { name: "Batch Embeddings", value: 24 },
        { name: "Eval Pipelines", value: 14 }
      ]
    },
    {
      name: "Core Platform",
      children: [
        { name: "Edge Gateway", value: 22 },
        { name: "Postgres HA", value: 19 },
        { name: "Telemetry Ingest", value: 13 }
      ]
    }
  ]
};

const meta: Meta<typeof SunburstChart> = {
  title: "Hierarchical & Flow/SunburstChart",
  component: SunburstChart,
  args: {
    title: "Multi-Ring Fleet Capacity Partition",
    root: COMPUTE_PARTITION,
    width: 660,
    height: 380
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof SunburstChart>;

export const RadialHierarchySunburst: Story = {};
