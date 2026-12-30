import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { BoxPlotChart, Grid, LineSeries, Tooltip, XAxis, YAxis } from "@glimmercn/react";

const QUARTILE_DATA = [
  { region: "us-east-1", min: 11, q1: 18, median: 24, q3: 33, max: 49 },
  { region: "us-west-2", min: 14, q1: 21, median: 28, q3: 38, max: 57 },
  { region: "eu-central-1", min: 16, q1: 25, median: 32, q3: 44, max: 66 },
  { region: "ap-northeast-1", min: 22, q1: 34, median: 43, q3: 58, max: 84 }
];

const meta: Meta<typeof BoxPlotChart> = {
  title: "Statistical & Financial/BoxPlotChart",
  component: BoxPlotChart,
  args: {
    title: "Edge Inference Latency Quartiles by Region (ms)",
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
type Story = StoryObj<typeof BoxPlotChart>;

export const RegionalQuartiles: Story = {
  render: (args) => (
    <BoxPlotChart {...args} data={QUARTILE_DATA}>
      <Grid />
      <XAxis field="region" />
      <YAxis unit="ms" format="duration-ms" />
      <LineSeries field="median" label="Latency Distribution" />
      <Tooltip />
    </BoxPlotChart>
  )
};
