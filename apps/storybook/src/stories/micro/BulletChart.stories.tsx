import type { Meta, StoryObj } from "@storybook/react-vite";
import { BulletChart } from "@glimmercn/react";

const meta: Meta<typeof BulletChart> = {
  title: "Micro & Multi-Chart/BulletChart",
  component: BulletChart,
  args: {
    title: "Quarterly API Reliability Budget Attainment",
    data: [{ metric: "SLO Attainment", score: 97.4 }],
    field: "score",
    target: 95,
    ranges: [60, 85, 100],
    width: 680,
    height: 110
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    },
    target: { control: { type: "range", min: 50, max: 100, step: 1 } }
  }
};

export default meta;
type Story = StoryObj<typeof BulletChart>;

export const SloTargetBullet: Story = {};
