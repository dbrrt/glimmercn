import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { GaugeChart } from "@glimmercn/react";

const meta: Meta<typeof GaugeChart> = {
  title: "Radial & Proportional/GaugeChart",
  component: GaugeChart,
  args: {
    title: "Production API Uptime Attainment",
    label: "30-Day Rolling Availability",
    value: 98.4,
    min: 0,
    max: 100,
    target: 95,
    ranges: [60, 85, 100],
    format: "number",
    width: 540,
    height: 290
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    },
    value: { control: { type: "range", min: 0, max: 100, step: 0.5 } },
    target: { control: { type: "range", min: 0, max: 100, step: 1 } }
  }
};

export default meta;
type Story = StoryObj<typeof GaugeChart>;

export const SloAttainmentGauge: Story = {};

export const GpuClusterUtilizationTrio: Story = {
  render: (args) => (
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 16 }}>
      <GaugeChart
        title="H100 Compute Utilization"
        label="Cluster us-east-1"
        value={91.2}
        min={0}
        max={100}
        target={85}
        ranges={[50, 80, 100]}
        width={280}
        height={220}
        theme={args.theme}
      />
      <GaugeChart
        title="KV-Cache Hit Ratio"
        label="Prefix Router"
        value={84.6}
        min={0}
        max={100}
        target={80}
        ranges={[40, 75, 100]}
        width={280}
        height={220}
        theme={args.theme}
      />
    </div>
  )
};
