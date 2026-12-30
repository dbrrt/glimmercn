import type { Meta, StoryObj } from "@storybook/react-vite";
import { LollipopChart } from "@glimmercn/react";

const SSR_THROUGHPUT = [
  { engine: "glimmercn", opsPerSec: 4_850 },
  { engine: "Hand-tuned SVG", opsPerSec: 4_410 },
  { engine: "Visx Primitives", opsPerSec: 1_920 },
  { engine: "Nivo SSR", opsPerSec: 1_180 },
  { engine: "Recharts", opsPerSec: 740 }
];

const meta: Meta<typeof LollipopChart> = {
  title: "Cartesian/LollipopChart",
  component: LollipopChart,
  args: {
    title: "Headless SSR Render Throughput (Charts / sec)",
    data: SSR_THROUGHPUT,
    categoryField: "engine",
    valueField: "opsPerSec",
    layout: "horizontal",
    format: "integer",
    width: 700,
    height: 320
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    },
    layout: {
      control: "radio",
      options: ["horizontal", "vertical"]
    },
    dotRadius: { control: { type: "range", min: 3, max: 10, step: 0.5 } }
  }
};

export default meta;
type Story = StoryObj<typeof LollipopChart>;

export const HorizontalRankedLollipop: Story = {};

export const VerticalStemLollipop: Story = {
  args: {
    title: "Vertical Lollipop Comparison",
    layout: "vertical",
    height: 340
  }
};
