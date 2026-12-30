import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Legend, LineSeries, RadarChart, Tooltip } from "@glimmercn/react";

const MODEL_BENCHMARKS = [
  { axis: "TypeScript", glimmerAgent: 95, baseline: 82 },
  { axis: "Reasoning", glimmerAgent: 91, baseline: 86 },
  { axis: "Tool Calling", glimmerAgent: 96, baseline: 79 },
  { axis: "Latency Score", glimmerAgent: 88, baseline: 92 },
  { axis: "Long Context", glimmerAgent: 90, baseline: 77 },
  { axis: "A11y Compliance", glimmerAgent: 98, baseline: 71 }
];

const meta: Meta<typeof RadarChart> = {
  title: "Radial & Proportional/RadarChart",
  component: RadarChart,
  args: {
    title: "Model Capability Evaluation Radar",
    angleField: "axis",
    width: 680,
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
type Story = StoryObj<typeof RadarChart>;

export const MultiPolygonBenchmark: Story = {
  render: (args) => (
    <RadarChart {...args} data={MODEL_BENCHMARKS}>
      <LineSeries field="glimmerAgent" label="Glimmer-Agent v2" />
      <LineSeries field="baseline" label="Baseline v1" />
      <Tooltip />
      <Legend />
    </RadarChart>
  )
};
