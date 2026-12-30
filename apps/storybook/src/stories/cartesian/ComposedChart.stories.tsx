import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  BarSeries,
  ComposedChart,
  Grid,
  Legend,
  LineSeries,
  ReferenceArea,
  Tooltip,
  XAxis,
  YAxis
} from "@glimmercn/react";

const DUAL_AXIS_DATA = [
  { month: "Jan", revenue: 118_000, marginPct: 30.5 },
  { month: "Feb", revenue: 126_500, marginPct: 33.4 },
  { month: "Mar", revenue: 139_000, marginPct: 37.4 },
  { month: "Apr", revenue: 134_200, marginPct: 34.1 },
  { month: "May", revenue: 152_800, marginPct: 40.4 },
  { month: "Jun", revenue: 168_400, marginPct: 43.8 },
  { month: "Jul", revenue: 174_900, marginPct: 45.0 },
  { month: "Aug", revenue: 189_300, marginPct: 47.3 },
  { month: "Sep", revenue: 204_000, marginPct: 49.3 },
  { month: "Oct", revenue: 218_600, marginPct: 51.5 },
  { month: "Nov", revenue: 241_200, marginPct: 53.8 },
  { month: "Dec", revenue: 264_500, marginPct: 56.1 }
];

const meta: Meta<typeof ComposedChart> = {
  title: "Cartesian/ComposedChart",
  component: ComposedChart,
  args: {
    title: "Revenue Bars (Left USD) + Gross Margin % Curve (Right %)",
    width: 740,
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
type Story = StoryObj<typeof ComposedChart>;

export const DualAxisRevenueAndMargin: Story = {
  render: (args) => (
    <ComposedChart {...args} data={DUAL_AXIS_DATA}>
      <Grid />
      <XAxis field="month" />
      <YAxis id="left" orientation="left" unit="USD" format="currency-compact" />
      <YAxis id="right" orientation="right" unit="%" format="number" />
      <ReferenceArea x0="Oct" x1="Dec" label="Q4 Expansion" />
      <BarSeries field="revenue" label="Revenue" yAxisId="left" radius={4} />
      <LineSeries
        field="marginPct"
        label="Gross Margin %"
        yAxisId="right"
        curve="monotoneX"
        showDots
      />
      <Tooltip />
      <Legend />
    </ComposedChart>
  )
};
