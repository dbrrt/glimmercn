import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { PolarAreaChart, UnitChart, WaffleChart } from "@glimmercn/react";

const PILLAR_SCORES = [
  { pillar: "Traces", score: 92 },
  { pillar: "Metrics", score: 86 },
  { pillar: "Logs", score: 78 },
  { pillar: "Profiles", score: 68 },
  { pillar: "Synthetics", score: 74 }
];

const BUDGET_SHARES = [
  { area: "Core Runtime", share: 44 },
  { area: "AI Tooling", share: 31 },
  { area: "Reliability", share: 16 },
  { area: "Docs & DX", share: 9 }
];

const PARLIAMENT_SEATS = [
  { party: "Progressive", seats: 48 },
  { party: "Civic Union", seats: 36 },
  { party: "Green Alliance", seats: 22 },
  { party: "Independent", seats: 14 }
];

const meta: Meta<typeof PolarAreaChart> = {
  title: "Radial & Proportional/PolarArea, Waffle & UnitChart",
  component: PolarAreaChart,
  args: {
    title: "Telemetry Coverage Polar Area",
    data: PILLAR_SCORES,
    categoryField: "pillar",
    valueField: "score",
    width: 680,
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
type Story = StoryObj<typeof PolarAreaChart>;

export const NightingalePolarArea: Story = {};

export const WaffleUnitMatrix: Story = {
  render: (args) => (
    <WaffleChart
      title="Engineering Capacity Allocation (%)"
      data={BUDGET_SHARES}
      categoryField="area"
      valueField="share"
      width={args.width}
      height={args.height}
      theme={args.theme}
    />
  )
};

export const PictogramAndParliamentUnitCharts: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 18 }}>
      <UnitChart
        title="Team Allocation Pictogram"
        variant="pictogram"
        data={BUDGET_SHARES}
        categoryField="area"
        valueField="share"
        width={args.width}
        height={320}
        theme={args.theme}
      />
      <UnitChart
        title="Council Seat Distribution (Parliament)"
        variant="parliament"
        data={PARLIAMENT_SEATS}
        categoryField="party"
        valueField="seats"
        width={args.width}
        height={340}
        theme={args.theme}
      />
    </div>
  )
};
