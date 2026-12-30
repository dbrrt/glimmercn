import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  BarChart,
  BarSeries,
  Grid,
  Legend,
  Tooltip,
  XAxis,
  YAxis
} from "@glimmercn/react";

const REGIONAL_ARR = [
  { region: "North America", fy25: 420_000, fy26: 585_000 },
  { region: "Europe", fy25: 290_000, fy26: 392_000 },
  { region: "APAC", fy25: 215_000, fy26: 334_000 },
  { region: "LATAM", fy25: 110_000, fy26: 168_000 }
];

const EIGHT_CATEGORY_RANKING = [
  { framework: "glimmercn", score: 98 },
  { framework: "Observable Plot", score: 86 },
  { framework: "Visx", score: 82 },
  { framework: "ECharts", score: 79 },
  { framework: "Nivo", score: 74 },
  { framework: "Chart.js", score: 71 },
  { framework: "Victory", score: 66 },
  { framework: "Recharts", score: 61 }
];

const meta: Meta<typeof BarChart> = {
  title: "Cartesian/BarChart",
  component: BarChart,
  args: {
    title: "Regional ARR Bookings (YoY)",
    width: 720,
    height: 350
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    },
    layout: {
      control: "radio",
      options: ["vertical", "horizontal"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof BarChart>;

export const GroupedVerticalBars: Story = {
  render: (args) => (
    <BarChart {...args} data={REGIONAL_ARR}>
      <Grid />
      <XAxis field="region" />
      <YAxis unit="USD" format="currency-compact" />
      <BarSeries field="fy25" label="FY 2025" radius={4} />
      <BarSeries field="fy26" label="FY 2026" radius={4} />
      <Tooltip />
      <Legend />
    </BarChart>
  )
};

export const StackedRegionalBars: Story = {
  args: {
    title: "Stacked Regional Bookings"
  },
  render: (args) => (
    <BarChart {...args} data={REGIONAL_ARR}>
      <Grid />
      <XAxis field="region" />
      <YAxis unit="USD" format="currency-compact" />
      <BarSeries field="fy25" label="Base ARR" stackId="arr" />
      <BarSeries field="fy26" label="Expansion ARR" stackId="arr" radius={4} />
      <Tooltip />
      <Legend />
    </BarChart>
  )
};

export const HorizontalRankedComparison: Story = {
  args: {
    title: "8-Category Ranked Benchmark (Perceptual Alternative to >6-Slice Pie)",
    layout: "horizontal",
    height: 360
  },
  render: (args) => (
    <BarChart {...args} data={EIGHT_CATEGORY_RANKING} layout="horizontal">
      <Grid />
      <XAxis field="framework" />
      <YAxis format="integer" />
      <BarSeries field="score" label="DX & Agent Telemetry Score" radius={4} />
      <Tooltip />
    </BarChart>
  )
};
