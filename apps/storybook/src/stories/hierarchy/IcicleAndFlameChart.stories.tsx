import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { FlameChart, IcicleChart } from "@glimmercn/react";
import type { HierarchyDatum } from "@glimmercn/digest";

const CALL_PROFILE: HierarchyDatum = {
  name: "renderChartFrame",
  children: [
    {
      name: "layoutEngine",
      children: [
        { name: "solveAutoMargins", value: 14 },
        { name: "computeNiceTicks", value: 18 },
        { name: "kernelDensityEstimate", value: 28 }
      ]
    },
    {
      name: "svgCommit",
      children: [
        { name: "buildSeriesPaths", value: 24 },
        { name: "a11yDigest", value: 12 },
        { name: "paintOverlay", value: 20 }
      ]
    }
  ]
};

const meta: Meta<typeof IcicleChart> = {
  title: "Hierarchical & Flow/IcicleChart & FlameChart",
  component: IcicleChart,
  args: {
    title: "Click-to-Zoom Runtime Call Partition (ms)",
    root: CALL_PROFILE,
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
type Story = StoryObj<typeof IcicleChart>;

export const TopDownIcicle: Story = {};

export const BottomUpFlameGraph: Story = {
  render: (args) => (
    <FlameChart
      title="Bottom-Up CPU Flame Graph (ms)"
      root={CALL_PROFILE}
      width={args.width}
      height={args.height}
      theme={args.theme}
    />
  )
};
