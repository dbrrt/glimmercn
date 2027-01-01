import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  BarSeries,
  ConeFunnelChart,
  Grid,
  HlcChart,
  HollowCandlestickChart,
  HorizontalBarChart,
  HorizontalBoxPlotChart,
  HorizontalRangeBarChart,
  HorizontalWaterfallChart,
  Legend,
  LineSeries,
  LinearGaugeChart,
  MapLineChart,
  MapMarkerChart,
  MapShapeChart,
  NightingaleChart,
  QuadrantChart,
  RadarAreaChart,
  RadarLineChart,
  RadialBarChart,
  RadialColumnChart,
  RangeAreaChart,
  RangeBarChart,
  Tooltip,
  XAxis,
  YAxis
} from "@glimmercn/react";

const VENDOR_QUADRANT_DATA = [
  { vendor: "Glimmer", vision: 88, execution: 91, arr: 145, segment: "Platform" },
  { vendor: "NovaBI", vision: 82, execution: 64, arr: 82, segment: "Cloud" },
  { vendor: "ApexGrid", vision: 45, execution: 79, arr: 190, segment: "Enterprise" },
  { vendor: "PulseViz", vision: 34, execution: 38, arr: 42, segment: "Startup" },
  { vendor: "VectorIO", vision: 74, execution: 77, arr: 118, segment: "Platform" },
  { vendor: "Strata", vision: 29, execution: 68, arr: 96, segment: "Enterprise" }
];

const meta: Meta<typeof QuadrantChart> = {
  title: "Products/AG Charts Gallery Parity",
  component: QuadrantChart,
  args: {
    title: "Enterprise Analytics Magic Quadrant",
    width: 720,
    height: 400,
    data: VENDOR_QUADRANT_DATA,
    xField: "vision",
    yField: "execution",
    sizeField: "arr",
    categoryField: "segment",
    labelField: "vendor",
    xThreshold: 55,
    yThreshold: 60,
    showLabels: true
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof QuadrantChart>;

export const QuadrantStrategicMatrix: Story = {};

export const RangeBarsAndInvertedRangeArea: Story = {
  render: (args) => {
    const tempRanges = [
      { month: "Jan", low24: -2, high24: 7, low25: 0, high25: 9 },
      { month: "Feb", low24: 0, high24: 10, low25: 2, high25: 12 },
      { month: "Mar", low24: 4, high24: 15, low25: 5, high25: 17 },
      { month: "Apr", low24: 8, high24: 19, low25: 9, high25: 21 },
      { month: "May", low24: 12, high24: 24, low25: 14, high25: 26 }
    ];
    const diffData = [
      { month: "Jan", actual: 120, forecast: 105 },
      { month: "Feb", actual: 112, forecast: 128 },
      { month: "Mar", actual: 98, forecast: 132 },
      { month: "Apr", actual: 145, forecast: 130 },
      { month: "May", actual: 168, forecast: 142 }
    ];
    return (
      <div style={{ display: "grid", gap: 18 }}>
        <RangeBarChart
          title="Grouped Vertical Range Bar (2024 vs 2025 Temperature Band)"
          width={720}
          height={320}
          theme={args.theme}
          data={tempRanges}
          xField="month"
          showLabels
          rangeSeries={[
            { id: "y24", label: "2024 Range", lowField: "low24", highField: "high24" },
            { id: "y25", label: "2025 Range", lowField: "low25", highField: "high25" }
          ]}
        />
        <HorizontalRangeBarChart
          title="Horizontal Range Bar (Deployment Window)"
          width={720}
          height={300}
          theme={args.theme}
          data={[
            { service: "Auth Edge", startDay: 1, endDay: 8 },
            { service: "Query Engine", startDay: 5, endDay: 18 },
            { service: "Stream Sync", startDay: 12, endDay: 25 },
            { service: "Audit Vault", startDay: 19, endDay: 30 }
          ]}
          xField="service"
          lowField="startDay"
          highField="endDay"
          showLabels
        />
        <RangeAreaChart
          title="Range Area with Inverted Difference (Actual vs Forecast Crossover)"
          width={720}
          height={300}
          theme={args.theme}
          data={diffData}
          xField="month"
          lowField="forecast"
          highField="actual"
          invertedDifference
          showLabels
        />
      </div>
    );
  }
};

export const HorizontalStackedWaterfallAndBoxPlot: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 18 }}>
      <HorizontalBarChart
        title="Horizontal Stacked Regional Revenue"
        width={720}
        height={300}
        theme={args.theme}
        data={[
          { region: "North America", cloud: 240, enterprise: 180, services: 65 },
          { region: "Europe", cloud: 190, enterprise: 140, services: 52 },
          { region: "Asia Pacific", cloud: 210, enterprise: 115, services: 48 }
        ]}
      >
        <Grid />
        <XAxis field="region" />
        <YAxis format="currency-compact" />
        <BarSeries field="cloud" label="Cloud" stackId="rev" />
        <BarSeries field="enterprise" label="Enterprise" stackId="rev" />
        <BarSeries field="services" label="Services" stackId="rev" />
        <Tooltip />
        <Legend />
      </HorizontalBarChart>
      <HorizontalWaterfallChart
        title="Horizontal Operating Profit Bridge"
        width={720}
        height={300}
        theme={args.theme}
        data={[
          { step: "Gross ARR", delta: 420 },
          { step: "Expansion", delta: 95 },
          { step: "Churn", delta: -48 },
          { step: "COGS", delta: -112 },
          { step: "R&D", delta: -135 }
        ]}
      >
        <Grid />
        <XAxis field="step" />
        <YAxis format="compact" />
        <BarSeries field="delta" label="Bridge Delta" />
        <Tooltip />
      </HorizontalWaterfallChart>
      <HorizontalBoxPlotChart
        title="Horizontal Multi-Series Latency Distribution (ms)"
        width={720}
        height={300}
        theme={args.theme}
        data={[
          { cluster: "us-east", p50GroupA: [12, 16, 19, 22, 31], p50GroupB: [18, 22, 26, 33, 45] },
          { cluster: "eu-west", p50GroupA: [15, 20, 24, 29, 38], p50GroupB: [21, 27, 32, 39, 52] },
          { cluster: "ap-south", p50GroupA: [19, 25, 30, 36, 49], p50GroupB: [24, 31, 38, 46, 61] }
        ]}
      >
        <Grid />
        <XAxis field="cluster" />
        <YAxis />
        <LineSeries field="p50GroupA" label="gRPC Edge" />
        <LineSeries field="p50GroupB" label="REST Gateway" />
        <Tooltip />
        <Legend />
      </HorizontalBoxPlotChart>
    </div>
  )
};

export const PolarRadarNightingaleAndRadialColumn: Story = {
  render: (args) => {
    const polarMetrics = [
      { quarter: "Q1", cloud: 78, edge: 52, ai: 64 },
      { quarter: "Q2", cloud: 86, edge: 61, ai: 79 },
      { quarter: "Q3", cloud: 92, edge: 70, ai: 88 },
      { quarter: "Q4", cloud: 98, edge: 74, ai: 95 },
      { quarter: "Q5", cloud: 84, edge: 68, ai: 90 },
      { quarter: "Q6", cloud: 91, edge: 79, ai: 96 }
    ];
    return (
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 18 }}>
        <RadarLineChart
          title="Radar Line"
          width={360}
          height={320}
          theme={args.theme}
          data={polarMetrics}
          angleField="quarter"
          valueField="cloud"
        />
        <RadarAreaChart
          title="Radar Area"
          width={360}
          height={320}
          theme={args.theme}
          data={polarMetrics}
          angleField="quarter"
          valueField="ai"
        />
        <NightingaleChart
          title="Stacked Nightingale Rose (Reversed)"
          width={360}
          height={320}
          theme={args.theme}
          data={polarMetrics}
          categoryField="quarter"
          seriesFields={["cloud", "edge", "ai"]}
          stackMode="stacked"
          reversed
        />
        <RadialColumnChart
          title="Grouped Radial Column"
          width={360}
          height={320}
          theme={args.theme}
          data={polarMetrics}
          categoryField="quarter"
          seriesFields={["cloud", "ai"]}
          stackMode="grouped"
        />
        <RadialBarChart
          title="Stacked Radial Bar"
          width={360}
          height={320}
          theme={args.theme}
          data={polarMetrics.slice(0, 4)}
          categoryField="quarter"
          seriesFields={["cloud", "edge", "ai"]}
          stackMode="stacked"
        />
        <RadialColumnChart
          title="100% Normalized Radial Column"
          width={360}
          height={320}
          theme={args.theme}
          data={polarMetrics}
          categoryField="quarter"
          seriesFields={["cloud", "edge", "ai"]}
          stackMode="normalized"
        />
      </div>
    );
  }
};

export const ConeFunnelAndLinearGauges: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 18 }}>
      <ConeFunnelChart
        title="Spline Cone Funnel (Vertical Conversion)"
        width={680}
        height={320}
        theme={args.theme}
        data={[
          { stage: "Visitors", count: 12000 },
          { stage: "Signups", count: 6400 },
          { stage: "Activated", count: 3800 },
          { stage: "Paid Pro", count: 1650 },
          { stage: "Enterprise", count: 520 }
        ]}
        categoryField="stage"
        valueField="count"
      />
      <ConeFunnelChart
        title="Spline Cone Funnel (Horizontal Pipeline)"
        width={680}
        height={240}
        theme={args.theme}
        layout="horizontal"
        data={[
          { stage: "Ingest", count: 9500 },
          { stage: "Enrich", count: 7200 },
          { stage: "Index", count: 5400 },
          { stage: "Serve", count: 4900 }
        ]}
        categoryField="stage"
        valueField="count"
      />
      <div style={{ display: "flex", gap: 24, alignItems: "center", flexWrap: "wrap" }}>
        <LinearGaugeChart
          title="Cluster GPU Utilization"
          width={500}
          height={120}
          theme={args.theme}
          value={78}
          min={0}
          max={100}
          target={85}
          ranges={[60, 85, 100]}
        />
        <LinearGaugeChart
          title="Thermal Headroom"
          layout="vertical"
          width={180}
          height={280}
          theme={args.theme}
          value={64}
          min={0}
          max={100}
          target={80}
          ranges={[50, 75, 100]}
        />
      </div>
    </div>
  )
};

export const FinancialHlcHollowAndMaps: Story = {
  render: (args) => {
    const ohlc = [
      { date: "2026-03-01", open: 142, high: 149, low: 139, close: 147 },
      { date: "2026-03-02", open: 147, high: 153, low: 145, close: 146 },
      { date: "2026-03-03", open: 146, high: 156, low: 144, close: 154 },
      { date: "2026-03-04", open: 154, high: 159, low: 150, close: 158 },
      { date: "2026-03-05", open: 158, high: 161, low: 151, close: 153 }
    ];
    const regionMetrics = [
      { code: "NA", value: 420 },
      { code: "EU", value: 310 },
      { code: "AS", value: 380 },
      { code: "SA", value: 145 }
    ];
    return (
      <div style={{ display: "grid", gap: 18 }}>
        <HollowCandlestickChart
          title="Hollow Candlestick Price Action"
          width={720}
          height={320}
          theme={args.theme}
          data={ohlc}
        />
        <HlcChart
          title="High-Low-Close (HLC) Series"
          width={720}
          height={320}
          theme={args.theme}
          data={ohlc}
        />
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 12 }}>
          <MapShapeChart
            title="Map Shape"
            width={235}
            height={220}
            theme={args.theme}
            data={regionMetrics}
          />
          <MapLineChart
            title="Map Line"
            width={235}
            height={220}
            theme={args.theme}
            data={regionMetrics}
          />
          <MapMarkerChart
            title="Map Marker"
            width={235}
            height={220}
            theme={args.theme}
            data={regionMetrics}
          />
        </div>
      </div>
    );
  }
};
