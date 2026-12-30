import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Grid,
  Legend,
  LineChart,
  LineSeries,
  ReferenceLine,
  Tooltip,
  XAxis,
  YAxis
} from "@glimmercn/react";

const REVENUE_DATA = [
  { month: "Jan", revenue: 118_000, cost: 82_000 },
  { month: "Feb", revenue: 126_500, cost: 84_200 },
  { month: "Mar", revenue: 139_000, cost: 87_000 },
  { month: "Apr", revenue: 134_200, cost: 88_500 },
  { month: "May", revenue: 152_800, cost: 91_000 },
  { month: "Jun", revenue: 168_400, cost: 94_600 },
  { month: "Jul", revenue: 174_900, cost: 96_200 },
  { month: "Aug", revenue: 189_300, cost: 99_800 },
  { month: "Sep", revenue: 204_000, cost: 103_400 },
  { month: "Oct", revenue: 218_600, cost: 106_100 },
  { month: "Nov", revenue: 241_200, cost: 111_500 },
  { month: "Dec", revenue: 264_500, cost: 116_000 }
];

const meta: Meta<typeof LineChart> = {
  title: "Cartesian/LineChart",
  component: LineChart,
  args: {
    title: "Monthly Revenue vs Operating Cost",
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
type Story = StoryObj<typeof LineChart>;

export const MultiSeriesRevenue: Story = {
  render: (args) => (
    <LineChart {...args} data={REVENUE_DATA}>
      <Grid />
      <XAxis field="month" label="Month" />
      <YAxis unit="USD" format="currency-compact" />
      <LineSeries field="revenue" label="Revenue" curve="monotoneX" showDots />
      <LineSeries field="cost" label="Operating Cost" curve="monotoneX" strokeDasharray="5 4" />
      <ReferenceLine y={125_000} label="Target Run-Rate" />
      <Tooltip />
      <Legend />
    </LineChart>
  )
};

export const CurveInterpolators: Story = {
  args: {
    title: "Curve Interpolator Comparison (monotoneX vs stepAfter vs linear)"
  },
  render: (args) => {
    const sample = [
      { step: "T1", smooth: 42, stepped: 36, linear: 30 },
      { step: "T2", smooth: 78, stepped: 68, linear: 59 },
      { step: "T3", smooth: 54, stepped: 48, linear: 41 },
      { step: "T4", smooth: 95, stepped: 84, linear: 74 },
      { step: "T5", smooth: 88, stepped: 79, linear: 70 },
      { step: "T6", smooth: 116, stepped: 104, linear: 92 }
    ];
    return (
      <LineChart {...args} data={sample}>
        <Grid />
        <XAxis field="step" />
        <YAxis format="number" />
        <LineSeries field="smooth" label="monotoneX" curve="monotoneX" showDots />
        <LineSeries field="stepped" label="stepAfter" curve="stepAfter" />
        <LineSeries field="linear" label="linear" curve="linear" strokeDasharray="4 3" />
        <Tooltip />
        <Legend />
      </LineChart>
    );
  }
};

export const NullGapsAndLttbHighDensity: Story = {
  args: {
    title: "1,500-Point Telemetry Stream (Automatic LTTB Downsampling)"
  },
  render: (args) => {
    const dense = Array.from({ length: 1500 }, (_, i) => ({
      tick: `t+${i}`,
      rps: Number((220 + Math.sin(i / 36) * 65 + Math.cos(i / 11) * 18 + i * 0.08).toFixed(1)),
      baseline: i % 240 >= 110 && i % 240 <= 145 ? null : Number((185 + i * 0.06).toFixed(1))
    }));
    return (
      <LineChart {...args} data={dense}>
        <Grid />
        <XAxis field="tick" />
        <YAxis unit="RPS" format="compact" />
        <LineSeries field="rps" label="Live RPS (1,500 pts)" downsample="lttb" />
        <LineSeries field="baseline" label="SLO Baseline (with null gaps)" strokeDasharray="5 3" />
        <Tooltip />
        <Legend />
      </LineChart>
    );
  }
};
