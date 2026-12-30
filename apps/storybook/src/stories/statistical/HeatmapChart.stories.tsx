import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { BarSeries, HeatmapChart, Tooltip, XAxis, YAxis } from "@glimmercn/react";

const DEPLOY_CADENCE = [
  { day: "Mon", slot: "Morning", deploys: 14 },
  { day: "Mon", slot: "Afternoon", deploys: 22 },
  { day: "Mon", slot: "Evening", deploys: 6 },
  { day: "Tue", slot: "Morning", deploys: 19 },
  { day: "Tue", slot: "Afternoon", deploys: 28 },
  { day: "Tue", slot: "Evening", deploys: 9 },
  { day: "Wed", slot: "Morning", deploys: 17 },
  { day: "Wed", slot: "Afternoon", deploys: 31 },
  { day: "Wed", slot: "Evening", deploys: 11 },
  { day: "Thu", slot: "Morning", deploys: 16 },
  { day: "Thu", slot: "Afternoon", deploys: 25 },
  { day: "Thu", slot: "Evening", deploys: 7 },
  { day: "Fri", slot: "Morning", deploys: 12 },
  { day: "Fri", slot: "Afternoon", deploys: 8 },
  { day: "Fri", slot: "Evening", deploys: 2 }
];

const meta: Meta<typeof HeatmapChart> = {
  title: "Statistical & Financial/HeatmapChart",
  component: HeatmapChart,
  args: {
    title: "Service Deployment Intensity Matrix (OKLCH + Auto-Contrast Text)",
    width: 720,
    height: 320
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof HeatmapChart>;

export const DeploymentIntensityMatrix: Story = {
  render: (args) => (
    <HeatmapChart {...args} data={DEPLOY_CADENCE}>
      <XAxis field="day" />
      <YAxis field="slot" />
      <BarSeries field="deploys" label="Deploys" />
      <Tooltip />
    </HeatmapChart>
  )
};
