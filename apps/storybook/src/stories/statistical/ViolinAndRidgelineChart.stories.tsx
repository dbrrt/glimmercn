import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { RidgelineChart, ViolinChart } from "@glimmercn/react";

const TTFT_SAMPLES = [
  { tier: "H100 NVLink", samples: [18, 20, 21, 22, 23, 24, 25, 26, 27, 29, 31, 35, 41] },
  { tier: "A100 PCIe", samples: [30, 34, 36, 38, 40, 41, 43, 45, 48, 52, 57, 64, 72] },
  { tier: "L40S Edge", samples: [42, 47, 51, 54, 56, 58, 60, 63, 67, 73, 81, 92, 106] },
  { tier: "CPU Fallback", samples: [85, 96, 106, 112, 118, 123, 129, 136, 144, 154, 166, 182] }
];

const REGIONAL_DENSITIES = [
  { region: "us-east (IAD)", latencies: [11, 13, 14, 15, 16, 17, 18, 20, 23, 28] },
  { region: "eu-central (FRA)", latencies: [16, 19, 21, 22, 23, 25, 27, 30, 35, 42] },
  { region: "ap-northeast (NRT)", latencies: [22, 26, 28, 30, 32, 35, 38, 43, 50, 60] },
  { region: "sa-east (GRU)", latencies: [34, 39, 43, 46, 49, 53, 58, 64, 73, 86] }
];

const meta: Meta<typeof ViolinChart> = {
  title: "Statistical & Financial/ViolinChart & RidgelineChart",
  component: ViolinChart,
  args: {
    title: "Token First-Byte Latency KDE Distributions by Cluster Tier (ms)",
    data: TTFT_SAMPLES,
    categoryField: "tier",
    valueField: "samples",
    format: "duration-ms",
    width: 720,
    height: 360
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof ViolinChart>;

export const MirroredKdeViolinWithIqr: Story = {};

export const OverlappingJoyplotRidgelines: Story = {
  render: (args) => (
    <RidgelineChart
      title="Global Edge Response Time Density Waveforms (ms)"
      data={REGIONAL_DENSITIES}
      categoryField="region"
      valueField="latencies"
      format="duration-ms"
      overlap={0.65}
      width={args.width}
      height={350}
      theme={args.theme}
    />
  )
};
