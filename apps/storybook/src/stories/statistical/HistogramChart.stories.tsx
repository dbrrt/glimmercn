import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { BarSeries, Grid, HistogramChart, Tooltip, YAxis } from "@glimmercn/react";

// Deterministic pseudo-normal sample latencies (ms)
const LATENCY_SAMPLES = Array.from({ length: 160 }, (_, i) => ({
  sampleId: i,
  latencyMs: Number(
    (
      42 +
      Math.sin(i * 1.7) * 14 +
      Math.cos(i * 0.63) * 11 +
      ((i * 19) % 17) -
      8
    ).toFixed(1)
  )
}));

const meta: Meta<typeof HistogramChart> = {
  title: "Statistical & Financial/HistogramChart",
  component: HistogramChart,
  args: {
    title: "Request Latency Frequency Distribution (Auto-Binned)",
    width: 720,
    height: 340
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof HistogramChart>;

export const AutoBinnedLatencies: Story = {
  render: (args) => (
    <HistogramChart {...args} data={LATENCY_SAMPLES}>
      <Grid />
      <YAxis format="integer" label="Count" />
      <BarSeries field="latencyMs" label="Requests" radius={3} />
      <Tooltip />
    </HistogramChart>
  )
};
