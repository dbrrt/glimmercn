import type { Meta, StoryObj } from "@storybook/react-vite";
import { CirclePackingChart } from "@glimmercn/react";

const MONOREPO_ROOT = {
  name: "glimmercn",
  children: [
    {
      name: "primitives",
      children: [
        { name: "scales", value: 4.2 },
        { name: "shapes", value: 5.1 },
        { name: "oklch", value: 2.8 },
        { name: "layouts", value: 4.9 }
      ]
    },
    {
      name: "react",
      children: [
        { name: "cartesian", value: 6.4 },
        { name: "statistical", value: 5.8 },
        { name: "radial", value: 4.1 },
        { name: "hierarchy", value: 4.6 }
      ]
    },
    {
      name: "digest-cli",
      children: [
        { name: "digest", value: 3.4 },
        { name: "braille", value: 2.6 },
        { name: "mcp", value: 2.1 }
      ]
    }
  ]
};

const meta: Meta<typeof CirclePackingChart> = {
  title: "Hierarchical & Flow/CirclePackingChart",
  component: CirclePackingChart,
  args: {
    title: "Monorepo Module Hierarchy & Bundle Weights (KB)",
    root: MONOREPO_ROOT,
    width: 680,
    height: 400
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof CirclePackingChart>;

export const NestedModuleEnclosures: Story = {};
