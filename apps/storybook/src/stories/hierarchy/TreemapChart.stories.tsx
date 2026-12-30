import type { Meta, StoryObj } from "@storybook/react-vite";
import { TreemapChart } from "@glimmercn/react";
import type { HierarchyDatum } from "@glimmercn/digest";

const BUNDLE_TREE: HierarchyDatum = {
  name: "glimmercn",
  children: [
    {
      name: "primitives",
      children: [
        { name: "scale", value: 4.2 },
        { name: "shape", value: 5.1 },
        { name: "color-oklch", value: 2.8 },
        { name: "hierarchy-flow", value: 4.9 }
      ]
    },
    {
      name: "react",
      children: [
        { name: "cartesian", value: 6.4 },
        { name: "radial", value: 3.6 },
        { name: "a11y-overlays", value: 3.1 }
      ]
    },
    {
      name: "digest",
      children: [
        { name: "stats-caption", value: 2.7 },
        { name: "diagnostics", value: 2.2 }
      ]
    }
  ]
};

const meta: Meta<typeof TreemapChart> = {
  title: "Hierarchical & Flow/TreemapChart",
  component: TreemapChart,
  args: {
    title: "Zero-Bloat Package Bundle Footprint (KB)",
    root: BUNDLE_TREE,
    width: 720,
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
type Story = StoryObj<typeof TreemapChart>;

export const SquarifiedBundleTree: Story = {};
