import type { Meta, StoryObj } from "@storybook/react-vite";
import { FunnelChart } from "@glimmercn/react";

const ONBOARDING_STAGES = [
  { stage: "Docs Landing", users: 12_000 },
  { stage: "CLI Install", users: 7_400 },
  { stage: "First Chart Rendered", users: 5_600 },
  { stage: "Production Deploy", users: 3_150 }
];

const meta: Meta<typeof FunnelChart> = {
  title: "Radial & Proportional/FunnelChart",
  component: FunnelChart,
  args: {
    title: "Self-Serve Developer Onboarding Funnel",
    data: ONBOARDING_STAGES,
    categoryField: "stage",
    valueField: "users",
    width: 680,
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
type Story = StoryObj<typeof FunnelChart>;

export const DeveloperConversionFunnel: Story = {};
