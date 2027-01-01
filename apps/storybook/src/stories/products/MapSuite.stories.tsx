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

export const ClusteredMarkersAndSteppedColorAxis: Story = {
  render: (args) => (
    <MapChart
      title="Clustered Edge POPs & Stepped Color Scale"
      mode="mappoint"
      clusterMarkers
      colorAxisScale="stepped"
      colorAxisSteps={5}
      projection={args.projection ?? "naturalEarth"}
      data={[
        { lon: -74.0, lat: 40.7, name: "New York", value: 140 },
        { lon: -71.06, lat: 42.36, name: "Boston", value: 95 },
        { lon: -77.04, lat: 38.9, name: "Washington DC", value: 110 },
        { lon: 2.35, lat: 48.85, name: "Paris", value: 130 },
        { lon: -0.13, lat: 51.51, name: "London", value: 165 },
        { lon: 4.9, lat: 52.37, name: "Amsterdam", value: 120 },
        { lon: 139.69, lat: 35.68, name: "Tokyo", value: 210 },
        { lon: 126.98, lat: 37.56, name: "Seoul", value: 155 }
      ]}
      width={args.width}
      height={args.height}
      theme={args.theme}
    />
  )
};

export const InterpolatedGeoHeatmapAndLogScale: Story = {
  render: (args) => (
    <MapChart
      title="Interpolated Geo Heatmap (IDW) — Log Color Axis"
      mode="interpolatedHeatmap"
      colorAxisScale="log"
      projection={args.projection ?? "naturalEarth"}
      data={[
        { lon: -74.0, lat: 40.7, name: "New York", value: 12 },
        { lon: -122.4, lat: 37.8, name: "San Francisco", value: 45 },
        { lon: 2.35, lat: 48.85, name: "Paris", value: 120 },
        { lon: 13.4, lat: 52.52, name: "Berlin", value: 240 },
        { lon: 139.69, lat: 35.68, name: "Tokyo", value: 850 },
        { lon: 103.8, lat: 1.35, name: "Singapore", value: 1400 }
      ]}
      width={args.width}
      height={args.height}
      theme={args.theme}
    />
  )
};

export const SpiderMap: Story = {
  render: (args) => (
    <MapChart
      title="Hub-and-Spoke & Spiderfied Overlapping Hubs"
      mode="spiderMap"
      projection={args.projection ?? "naturalEarth"}
      data={[
        { lon: 2.35, lat: 48.85, name: "Paris Hub", value: 320, hub: true },
        { lon: -74.0, lat: 40.7, name: "New York", value: 190 },
        { lon: -74.1, lat: 40.75, name: "Newark", value: 110 },
        { lon: -73.95, lat: 40.68, name: "Brooklyn", value: 95 },
        { lon: 139.69, lat: 35.68, name: "Tokyo", value: 210 },
        { lon: 103.8, lat: 1.35, name: "Singapore", value: 160 }
      ]}
      width={args.width}
      height={args.height}
      theme={args.theme}
    />
  )
};
