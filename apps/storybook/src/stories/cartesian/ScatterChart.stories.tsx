import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  CanvasSeries,
  Grid,
  Legend,
  ScatterChart,
  ScatterSeries,
  Tooltip,
  XAxis,
  YAxis
} from "@glimmercn/react";

const ENDPOINT_LATENCY = [
  { rps: 120, latencyMs: 18, service: "auth" },
  { rps: 260, latencyMs: 24, service: "users" },
  { rps: 410, latencyMs: 31, service: "catalog" },
  { rps: 580, latencyMs: 39, service: "cart" },
  { rps: 740, latencyMs: 46, service: "checkout" },
  { rps: 890, latencyMs: 55, service: "ledger" },
  { rps: 1050, latencyMs: 63, service: "feed" },
  { rps: 1240, latencyMs: 184, service: "search-outlier" }
];

const meta: Meta<typeof ScatterChart> = {
  title: "Cartesian/ScatterChart",
  component: ScatterChart,
  args: {
    title: "API P99 Latency vs Throughput (2D Spatial Hit-Testing)",
    width: 720,
    height: 350
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof ScatterChart>;

export const SpatialLatencyOutliers: Story = {
  render: (args) => (
    <ScatterChart {...args} data={ENDPOINT_LATENCY}>
      <Grid />
      <XAxis field="rps" label="Requests / sec" scale="linear" format="integer" />
      <YAxis unit="ms" format="duration-ms" />
      <ScatterSeries field="latencyMs" label="P99 Latency" symbol="circle" size={76} />
      <Tooltip />
      <Legend />
    </ScatterChart>
  )
};

export const HybridCanvas2500Points: Story = {
  args: {
    title: "Hybrid HTML5 CanvasSeries (2,500 Points + SVG Axes & Crosshair)"
  },
  render: (args) => {
    const cloud = Array.from({ length: 2500 }, (_, i) => ({
      x: i,
      y: Number((50 + Math.sin(i / 80) * 28 + ((i * 73) % 31) - 15).toFixed(2))
    }));
    return (
      <ScatterChart {...args} data={cloud}>
        <Grid />
        <XAxis field="x" scale="linear" format="integer" />
        <YAxis format="number" />
        <CanvasSeries field="y" label="High-Density Telemetry (Canvas)" pointRadius={2.2} />
        <Tooltip />
      </ScatterChart>
    );
  }
};
