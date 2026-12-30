import type { Meta, StoryObj } from "@storybook/react-vite";
import { TreeChart } from "@glimmercn/react";

const AGENT_TOPOLOGY = {
  name: "Orchestrator",
  children: [
    {
      name: "Data Profiler",
      children: [
        { name: "SQL Query", value: 14 },
        { name: "Schema Scan", value: 6 },
        { name: "Outlier Filter", value: 8 }
      ]
    },
    {
      name: "Chart Synthesizer",
      children: [
        { name: "Spec Validate", value: 5 },
        { name: "SSR SVG Preview", value: 15 },
        { name: "TSX Codegen", value: 9 }
      ]
    },
    {
      name: "Verifier",
      children: [
        { name: "WCAG Contrast", value: 4 },
        { name: "Digest Assert", value: 7 }
      ]
    }
  ]
};

const meta: Meta<typeof TreeChart> = {
  title: "Hierarchical & Flow/TreeChart",
  component: TreeChart,
  args: {
    title: "Multi-Agent Tool Execution Call Topology",
    root: AGENT_TOPOLOGY,
    orientation: "horizontal",
    width: 740,
    height: 360
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    },
    orientation: {
      control: "radio",
      options: ["horizontal", "vertical"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof TreeChart>;

export const HorizontalExecutionTree: Story = {};

export const VerticalHierarchyDendrogram: Story = {
  args: {
    title: "Vertical Top-Down Organization Tree",
    orientation: "vertical",
    height: 380
  }
};
