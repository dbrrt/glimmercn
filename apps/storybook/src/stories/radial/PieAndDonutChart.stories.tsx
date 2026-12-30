import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { DonutChart, PieChart } from "@glimmercn/react";

const TRAFFIC_CHANNELS = [
  { channel: "Organic Search", visits: 58_400 },
  { channel: "Direct & CLI", visits: 39_200 },
  { channel: "Developer Docs", visits: 27_600 },
  { channel: "GitHub Referrals", visits: 15_800 },
  { channel: "Paid Social", visits: 7_200 }
];

const meta: Meta<typeof DonutChart> = {
  title: "Radial & Proportional/PieChart & DonutChart",
  component: DonutChart,
  args: {
    title: "Acquisition Traffic Mix",
    data: TRAFFIC_CHANNELS,
    categoryField: "channel",
    valueField: "visits",
    centerLabel: "Total Visits",
    centerValue: "148.2K",
    showLabels: true,
    width: 680,
    height: 340
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    },
    showLabels: { control: "boolean" }
  }
};

export default meta;
type Story = StoryObj<typeof DonutChart>;

export const DonutWithSpiderLabelsAndCenterKpi: Story = {};

export const ClassicPieChart: Story = {
  args: {
    title: "Proportional PieChart"
  },
  render: (args) => (
    <PieChart
      data={TRAFFIC_CHANNELS}
      categoryField="channel"
      valueField="visits"
      title={args.title}
      showLabels={args.showLabels}
      width={args.width}
      height={args.height}
      theme={args.theme}
    />
  )
};
