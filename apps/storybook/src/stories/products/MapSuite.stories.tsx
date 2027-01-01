import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Chart, MapChart } from "@glimmercn/react";

const meta: Meta<typeof MapChart> = {
  title: "Products/Highcharts Maps",
  component: MapChart,
  args: {
    title: "Global ARR by Macro-Region",
    width: 760,
    height: 380,
    projection: "naturalEarth",
    data: [
      { code: "NA", value: 480 },
      { code: "SA", value: 145 },
      { code: "EU", value: 360 },
      { code: "AF", value: 92 },
      { code: "AS", value: 520 },
      { code: "OC", value: 118 }
    ]
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    },
    projection: {
      control: "select",
      options: ["naturalEarth", "equirectangular", "mercator", "orthographic"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof MapChart>;

export const WorldChoropleth: Story = {};

export const FlowAndPointMap: Story = {
  render: (args) => (
    <Chart
      spec={{
        kind: "map",
        title: "Global Edge Routing & Hubs",
        projection: args.projection ?? "naturalEarth",
        data: [
          { from: "NA", to: "EU", value: 180 },
          { from: "EU", to: "AS", value: 240 },
          { from: "NA", to: "AS", value: 150 },
          { lon: -74, lat: 40.7, name: "New York", value: 95 },
          { lon: 2.35, lat: 48.85, name: "Paris", value: 82 },
          { lon: 139.69, lat: 35.68, name: "Tokyo", value: 90 }
        ],
        series: [{ id: "value", mark: "flowmap", key: "value" }]
      }}
      width={args.width}
      height={args.height}
      theme={args.theme}
    />
  )
};
