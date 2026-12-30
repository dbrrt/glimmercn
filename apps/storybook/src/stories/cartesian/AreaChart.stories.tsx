import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  AreaChart,
  AreaSeries,
  Grid,
  Legend,
  Tooltip,
  XAxis,
  YAxis
} from "@glimmercn/react";

const CLOUD_WORKLOAD_DATA = [
  { quarter: "Q1 '25", inference: 42_000, training: 31_000, storage: 12_000 },
  { quarter: "Q2 '25", inference: 51_000, training: 36_000, storage: 13_500 },
  { quarter: "Q3 '25", inference: 64_000, training: 34_000, storage: 15_000 },
  { quarter: "Q4 '25", inference: 79_000, training: 45_000, storage: 16_800 },
  { quarter: "Q1 '26", inference: 94_000, training: 42_000, storage: 18_200 },
  { quarter: "Q2 '26", inference: 112_000, training: 48_000, storage: 20_100 }
];

const meta: Meta<typeof AreaChart> = {
  title: "Cartesian/AreaChart",
  component: AreaChart,
  args: {
    title: "Cloud Compute Spend by Workload",
    width: 720,
    height: 350
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    },
    width: { control: { type: "range", min: 320, max: 1080, step: 20 } },
    height: { control: { type: "range", min: 220, max: 540, step: 10 } }
  }
};

export default meta;
type Story = StoryObj<typeof AreaChart>;

export const StackedWorkloads: Story = {
  render: (args) => (
    <AreaChart {...args} data={CLOUD_WORKLOAD_DATA}>
      <Grid />
      <XAxis field="quarter" />
      <YAxis unit="USD" format="currency-compact" />
      <AreaSeries field="inference" label="AI Inference" stackId="spend" curve="monotoneX" />
      <AreaSeries field="training" label="Model Training" stackId="spend" curve="monotoneX" />
      <AreaSeries field="storage" label="Vector Storage" stackId="spend" curve="monotoneX" />
      <Tooltip />
      <Legend />
    </AreaChart>
  )
};

export const SingleMetricArea: Story = {
  args: {
    title: "AI Inference Quarterly Spend"
  },
  render: (args) => (
    <AreaChart {...args} data={CLOUD_WORKLOAD_DATA}>
      <Grid />
      <XAxis field="quarter" />
      <YAxis unit="USD" format="currency-compact" />
      <AreaSeries field="inference" label="AI Inference" curve="monotoneX" fillOpacity={0.28} />
      <Tooltip />
    </AreaChart>
  )
};

export const Normalized100PercentMix: Story = {
  args: {
    title: "100% Normalized Workload Share (stackOffset='expand')"
  },
  render: (args) => (
    <AreaChart {...args} data={CLOUD_WORKLOAD_DATA}>
      <Grid />
      <XAxis field="quarter" />
      <YAxis format="percent" />
      <AreaSeries field="inference" label="AI Inference" stackId="mix" stackOffset="expand" />
      <AreaSeries field="training" label="Model Training" stackId="mix" stackOffset="expand" />
      <AreaSeries field="storage" label="Vector Storage" stackId="mix" stackOffset="expand" />
      <Tooltip />
      <Legend />
    </AreaChart>
  )
};
