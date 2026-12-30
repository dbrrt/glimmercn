import type { Meta, StoryObj } from "@storybook/react-vite";
import { BubbleChart } from "@glimmercn/react";

const SAAS_PORTFOLIO = [
  { name: "Core Cloud", growthPct: 38, fcfMargin: 28, arrM: 420, segment: "Platform" },
  { name: "AI Copilot", growthPct: 84, fcfMargin: 12, arrM: 185, segment: "AI" },
  { name: "Security Suite", growthPct: 46, fcfMargin: 31, arrM: 290, segment: "Security" },
  { name: "Edge Runtime", growthPct: 62, fcfMargin: 19, arrM: 140, segment: "Platform" },
  { name: "Observability", growthPct: 33, fcfMargin: 35, arrM: 355, segment: "Security" },
  { name: "Vector DB", growthPct: 74, fcfMargin: 8, arrM: 115, segment: "AI" },
  { name: "Agent Gateway", growthPct: 92, fcfMargin: 16, arrM: 160, segment: "AI" }
];

const meta: Meta<typeof BubbleChart> = {
  title: "Cartesian/BubbleChart",
  component: BubbleChart,
  args: {
    title: "SaaS Rule-of-40 Growth vs FCF Margin (Sized by ARR $M)",
    data: SAAS_PORTFOLIO,
    xField: "growthPct",
    yField: "fcfMargin",
    sizeField: "arrM",
    categoryField: "segment",
    labelField: "name",
    xLabel: "YoY ARR Growth (%)",
    yLabel: "Free Cash Flow Margin (%)",
    xFormat: "number",
    yFormat: "number",
    width: 720,
    height: 370
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    },
    minRadius: { control: { type: "range", min: 3, max: 12, step: 1 } },
    maxRadius: { control: { type: "range", min: 16, max: 42, step: 2 } }
  }
};

export default meta;
type Story = StoryObj<typeof BubbleChart>;

export const MultivariatePortfolioBubbles: Story = {};
