import type { Meta, StoryObj } from "@storybook/react-vite";
import { RadialBarChart } from "@glimmercn/react";

const QUOTA_ATTAINMENT = [
  { tier: "Enterprise Cloud", pct: 92 },
  { tier: "Team Plan", pct: 78 },
  { tier: "Self-Serve Pro", pct: 64 },
  { tier: "Partner Channel", pct: 49 }
];

const meta: Meta<typeof RadialBarChart> = {
  title: "Radial & Proportional/RadialBarChart",
  component: RadialBarChart,
  args: {
    title: "Quarterly Quota Attainment by Segment (%)",
    data: QUOTA_ATTAINMENT,
    categoryField: "tier",
    valueField: "pct",
    width: 640,
    height: 340
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof RadialBarChart>;

export const ConcentricQuotaGauges: Story = {};
