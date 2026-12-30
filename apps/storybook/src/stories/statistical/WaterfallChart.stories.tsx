import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { BarSeries, Grid, Tooltip, WaterfallChart, XAxis, YAxis } from "@glimmercn/react";

const CASHFLOW_BRIDGE = [
  { step: "Gross ARR", delta: 480_000 },
  { step: "Net Expansion", delta: 95_000 },
  { step: "Logo Churn", delta: -38_000 },
  { step: "Cloud COGS", delta: -112_000 },
  { step: "R&D Opex", delta: -165_000 }
];

const meta: Meta<typeof WaterfallChart> = {
  title: "Statistical & Financial/WaterfallChart",
  component: WaterfallChart,
  args: {
    title: "Quarterly Operating Cash Flow Bridge",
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
type Story = StoryObj<typeof WaterfallChart>;

export const OperatingCashBridge: Story = {
  render: (args) => (
    <WaterfallChart {...args} data={CASHFLOW_BRIDGE}>
      <Grid />
      <XAxis field="step" />
      <YAxis unit="USD" format="currency-compact" />
      <BarSeries field="delta" label="Cash Impact" />
      <Tooltip />
    </WaterfallChart>
  )
};
