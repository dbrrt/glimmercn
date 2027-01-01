import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { BeeswarmChart, RaincloudChart } from "@glimmercn/react";

const LATENCY_SAMPLES = [
  { service: "Auth Edge", samples: [11, 13, 14, 15, 16, 16, 17, 18, 20, 22, 25, 29] },
  { service: "Search Index", samples: [24, 28, 30, 32, 33, 35, 36, 39, 43, 49, 56, 64] },
  { service: "LLM Router", samples: [42, 46, 49, 52, 54, 57, 59, 63, 69, 76, 84, 96] }
];

const BENCHMARK_SCORES = [
  { model: "Glimmer-Agent v2", scores: [78, 82, 84, 86, 87, 89, 90, 92, 93, 95, 96] },
  { model: "Compact-S", scores: [69, 73, 75, 77, 78, 80, 81, 83, 85, 87, 89] },
  { model: "Baseline v1", scores: [58, 62, 64, 67, 69, 71, 72, 75, 77, 80, 83] }
];

const meta: Meta<typeof BeeswarmChart> = {
  title: "Statistical & Financial/BeeswarmChart & RaincloudChart",
  component: BeeswarmChart,
  args: {
    title: "API Latency Swarm by Service (ms)",
    data: LATENCY_SAMPLES,
    categoryField: "service",
    valueField: "samples",
    format: "duration-ms",
    width: 720,
    height: 360
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    },
    layout: {
      control: "select",
      options: ["vertical", "horizontal"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof BeeswarmChart>;

export const BeeswarmDistribution: Story = {};

export const RaincloudHalfViolinWithIqr: Story = {
  render: (args) => (
    <RaincloudChart
      title="Agent Benchmark Raincloud Distributions"
      data={BENCHMARK_SCORES}
      categoryField="model"
      valueField="scores"
      layout="horizontal"
      width={args.width}
      height={380}
      theme={args.theme}
    />
  )
};
