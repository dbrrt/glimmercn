import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  Bar3DGridChart,
  BarRaceChart,
  BumpChart,
  CalendarPieChart,
  CartesianGraphChart,
  CircularGraphChart,
  ContourChart,
  CyclePlotChart,
  EffectScatterChart,
  ErrorBarChart,
  FlowFieldChart,
  Globe3DChart,
  GradeGaugeChart,
  Graph3DChart,
  HalfDonutChart,
  HexbinChart,
  Line3DChart,
  LinesChart,
  LiquidFillChart,
  Map3DChart,
  MatrixChart,
  NestedPieChart,
  OrthogonalTreeChart,
  PictorialBarChart,
  PolarHeatmapChart,
  PolarLineChart,
  Polygons3DChart,
  ProfileChart,
  ProfitChart,
  RadialTreeChart,
  RingGaugeChart,
  Scatter3DChart,
  ScatterMatrixChart,
  ScatterRegressionChart,
  SegmentedDonutChart,
  SingleAxisScatterChart,
  SpeedometerGaugeChart,
  StageChart,
  Surface3DChart,
  ThemeRiverChart
} from "@glimmercn/react";

const BUMP_DATA = [
  { year: "2021", Glimmer: 4, ECharts: 1, Vega: 2, D3: 3 },
  { year: "2022", Glimmer: 3, ECharts: 1, Vega: 2, D3: 4 },
  { year: "2023", Glimmer: 2, ECharts: 1, Vega: 3, D3: 4 },
  { year: "2024", Glimmer: 1, ECharts: 2, Vega: 4, D3: 3 },
  { year: "2025", Glimmer: 1, ECharts: 2, Vega: 3, D3: 4 }
];

const meta: Meta<typeof BumpChart> = {
  title: "Products/Apache ECharts & ECharts-GL Gallery Parity",
  component: BumpChart,
  args: {
    title: "Multi-Period Ranking Trajectory (Bump Chart)",
    width: 720,
    height: 360,
    data: BUMP_DATA,
    xField: "year"
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof BumpChart>;

export const BumpAndBarRace: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 18 }}>
      <BumpChart {...args} />
      <BarRaceChart
        title="Animated Bar Race (GPU Inference Share 2023–2025)"
        width={720}
        height={340}
        theme={args.theme}
        frameField="year"
        categoryField="engine"
        valueField="throughput"
        data={[
          { year: "2023", engine: "Glimmer RT", throughput: 420 },
          { year: "2023", engine: "TensorFlow", throughput: 610 },
          { year: "2023", engine: "ONNX", throughput: 540 },
          { year: "2024", engine: "Glimmer RT", throughput: 790 },
          { year: "2024", engine: "TensorFlow", throughput: 660 },
          { year: "2024", engine: "ONNX", throughput: 710 },
          { year: "2025", engine: "Glimmer RT", throughput: 1120 },
          { year: "2025", engine: "TensorFlow", throughput: 740 },
          { year: "2025", engine: "ONNX", throughput: 890 }
        ]}
      />
    </div>
  )
};

export const CustomSeriesProfileStageErrorProfit: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 18 }}>
      <ProfileChart
        title="CPU Execution Swimlane Profiler (custom-profile)"
        width={720}
        height={280}
        theme={args.theme}
        unit="ms"
        data={[
          { category: "Main Thread", start: 0, end: 14, group: "Hydrate", name: "JSX Parse" },
          { category: "Main Thread", start: 18, end: 36, group: "Layout", name: "AutoMargin" },
          { category: "Worker #1", start: 4, end: 29, group: "Compute", name: "MarchingSquares" },
          { category: "Worker #2", start: 10, end: 38, group: "Compute", name: "Force3D" },
          { category: "GPU Queue", start: 26, end: 46, group: "Composite", name: "SVG Commit" }
        ]}
      />
      <StageChart
        title="ECharts v6 Multi-Tier Sleep Stage Capsule Timeline"
        width={720}
        height={280}
        theme={args.theme}
        data={[
          { stage: "Awake", start: 0, end: 0.5 },
          { stage: "Core", start: 0.5, end: 2.1 },
          { stage: "Deep", start: 2.1, end: 3.5 },
          { stage: "REM", start: 3.5, end: 4.6 },
          { stage: "Core", start: 4.6, end: 6.3 },
          { stage: "REM", start: 6.3, end: 7.5 }
        ]}
      />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <ErrorBarChart
          title="Latency & 95% Confidence Whiskers"
          width={352}
          height={290}
          theme={args.theme}
          primaryMark="bar"
          xField="engine"
          valueField="mean"
          lowField="low"
          highField="high"
          data={[
            { engine: "Glimmer", mean: 18, low: 14, high: 22 },
            { engine: "Canvas2D", mean: 34, low: 27, high: 43 },
            { engine: "WebGL", mean: 26, low: 20, high: 33 }
          ]}
        />
        <ProfitChart
          title="Variable-Width Profit & Loss Profile"
          width={352}
          height={290}
          theme={args.theme}
          categoryField="segment"
          profitField="profit"
          widthField="volume"
          data={[
            { segment: "Cloud", profit: 44, volume: 310 },
            { segment: "Edge", profit: 26, volume: 185 },
            { segment: "Legacy", profit: -18, volume: 140 },
            { segment: "AI", profit: 38, volume: 245 }
          ]}
        />
      </div>
    </div>
  )
};

export const ContourLinesHexbinAndRegression: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 18 }}>
      <LinesChart
        title="2D Curved Geo Airline Trajectories (geo-lines)"
        width={720}
        height={340}
        theme={args.theme}
        mode="geo"
        data={[
          { route: "SFO → TYO", fromLon: -122.4, fromLat: 37.7, toLon: 139.7, toLat: 35.7, value: 96, hub: "Pacific" },
          { route: "NYC → LON", fromLon: -74.0, fromLat: 40.7, toLon: -0.1, toLat: 51.5, value: 91, hub: "Atlantic" },
          { route: "LON → SIN", fromLon: -0.1, fromLat: 51.5, toLon: 103.8, toLat: 1.35, value: 82, hub: "Eurasia" },
          { route: "FRA → GRU", fromLon: 8.7, fromLat: 50.1, toLon: -46.6, toLat: -23.5, value: 68, hub: "South" }
        ]}
        categoryField="hub"
      />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <ContourChart
          title="ECharts v6 Marching-Squares Contour"
          width={352}
          height={310}
          theme={args.theme}
          levels={6}
          showPoints
          zField="z"
          data={[
            { x: 18, y: 22, z: 30 },
            { x: 25, y: 28, z: 52 },
            { x: 54, y: 58, z: 94 },
            { x: 62, y: 64, z: 98 },
            { x: 42, y: 40, z: 58 },
            { x: 76, y: 28, z: 36 }
          ]}
        />
        <ScatterRegressionChart
          title="Polynomial Regression & Equation"
          width={352}
          height={310}
          theme={args.theme}
          model="polynomial"
          degree={2}
          data={[
            { x: 1, y: 12 },
            { x: 2, y: 19 },
            { x: 3, y: 31 },
            { x: 4, y: 48 },
            { x: 5, y: 71 },
            { x: 6, y: 98 }
          ]}
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <HexbinChart
          title="Spatial Hexagonal Binning"
          width={352}
          height={300}
          theme={args.theme}
          hexRadius={18}
          data={Array.from({ length: 48 }, (_, i) => ({
            x: Math.cos(i * 0.7) * 28 + 50 + (i % 5) * 3,
            y: Math.sin(i * 0.9) * 24 + 50 + (i % 4) * 3
          }))}
        />
        <EffectScatterChart
          title="Effect Scatter Ripple Beacons"
          width={352}
          height={300}
          theme={args.theme}
          data={[
            { x: 15, y: 32, size: 18 },
            { x: 42, y: 74, size: 32 },
            { x: 68, y: 48, size: 24 },
            { x: 85, y: 82, size: 38 }
          ]}
        />
      </div>
    </div>
  )
};

export const GaugesLiquidAndRadial: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 18 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <SpeedometerGaugeChart
          title="240° Automotive Speedometer Dial"
          width={352}
          height={310}
          theme={args.theme}
          value={174}
          min={0}
          max={240}
          unit="req/s"
        />
        <GradeGaugeChart
          title="Multi-Band Security Grade Gauge"
          width={352}
          height={310}
          theme={args.theme}
          value={89}
          min={0}
          max={100}
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14 }}>
        <LiquidFillChart
          title="Liquid Fill Wave Gauge"
          width={230}
          height={260}
          theme={args.theme}
          value={0.68}
          shape="circle"
        />
        <SegmentedDonutChart
          title="Segmented Pill Donut"
          width={230}
          height={260}
          theme={args.theme}
          value={78}
          max={100}
          segmentCount={24}
          centerLabel="Quota"
        />
        <RingGaugeChart
          title="Multi-Ring Progress"
          width={230}
          height={260}
          theme={args.theme}
          data={[
            { name: "SLO", value: 98 },
            { name: "Cache", value: 84 },
            { name: "GPU", value: 71 }
          ]}
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <HalfDonutChart
          title="180° Half Donut"
          width={352}
          height={260}
          theme={args.theme}
          data={[
            { name: "Organic", value: 52 },
            { name: "Direct", value: 28 },
            { name: "Referral", value: 20 }
          ]}
        />
        <NestedPieChart
          title="Two-Ring Nested Pie"
          width={352}
          height={260}
          theme={args.theme}
          groupField="tier"
          categoryField="service"
          valueField="spend"
          data={[
            { tier: "Compute", service: "GPU", spend: 64 },
            { tier: "Compute", service: "CPU", spend: 36 },
            { tier: "Storage", service: "NVMe", spend: 42 },
            { tier: "Storage", service: "Object", spend: 28 }
          ]}
        />
      </div>
    </div>
  )
};

export const GraphsTreesMatricesAndCalendarPie: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 18 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <CartesianGraphChart
          title="Cartesian Coordinate Directed Graph"
          width={352}
          height={310}
          theme={args.theme}
          nodes={[
            { id: "src", label: "Ingest", x: 0, y: 2, group: "Edge", value: 28 },
            { id: "val", label: "Validate", x: 1, y: 3, group: "Core", value: 22 },
            { id: "enr", label: "Enrich", x: 1, y: 1, group: "Core", value: 24 },
            { id: "out", label: "Publish", x: 2, y: 2, group: "Sink", value: 32 }
          ]}
          links={[
            { source: "src", target: "val", value: 14 },
            { source: "src", target: "enr", value: 14 },
            { source: "val", target: "out", value: 14 },
            { source: "enr", target: "out", value: 14 }
          ]}
        />
        <CircularGraphChart
          title="Circular Chord Topology"
          width={352}
          height={310}
          theme={args.theme}
          nodes={[
            { id: "gw", label: "Gateway", group: "Ingress", value: 32 },
            { id: "auth", label: "Auth", group: "Core", value: 24 },
            { id: "bill", label: "Billing", group: "Core", value: 20 },
            { id: "db", label: "Ledger DB", group: "Data", value: 30 }
          ]}
          links={[
            { source: "gw", target: "auth", value: 22 },
            { source: "gw", target: "bill", value: 16 },
            { source: "bill", target: "db", value: 16 },
            { source: "auth", target: "db", value: 12 }
          ]}
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <OrthogonalTreeChart
          title="Orthogonal Elbow Tree"
          width={352}
          height={310}
          theme={args.theme}
          orientation="horizontal"
          root={{
            name: "glimmercn",
            children: [
              { name: "primitives", children: [{ name: "layout" }, { name: "scale" }] },
              { name: "digest", children: [{ name: "schema" }, { name: "fixtures" }] },
              { name: "react", children: [{ name: "echarts" }, { name: "spec" }] }
            ]
          }}
        />
        <RadialTreeChart
          title="360° Radial Tree"
          width={352}
          height={310}
          theme={args.theme}
          root={{
            name: "Runtime",
            children: [
              { name: "SSR", children: [{ name: "SVG" }, { name: "Digest" }] },
              { name: "CLI", children: [{ name: "Braille" }, { name: "MCP" }] }
            ]
          }}
        />
      </div>
      <CalendarPieChart
        title="Calendar Matrix with Embedded Multi-Slice Daily Pies"
        width={720}
        height={270}
        theme={args.theme}
        data={Array.from({ length: 14 }, (_, idx) => ({
          date: `2026-03-${String(idx + 1).padStart(2, "0")}`,
          Compute: 4 + (idx % 3),
          Network: 2 + ((idx + 1) % 2),
          Storage: 1 + (idx % 2)
        }))}
      />
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <MatrixChart
          title="ECharts v6 Correlation Matrix"
          width={352}
          height={300}
          theme={args.theme}
          cellMark="bubble"
          data={[
            { row: "CPU", col: "CPU", value: 1 },
            { row: "CPU", col: "RAM", value: 0.76 },
            { row: "RAM", col: "CPU", value: 0.76 },
            { row: "RAM", col: "RAM", value: 1 }
          ]}
        />
        <ScatterMatrixChart
          title="SPLOM Pairwise Scatter Matrix"
          width={352}
          height={300}
          theme={args.theme}
          dimensions={["cpu", "ram", "io"]}
          data={[
            { cpu: 22, ram: 35, io: 14 },
            { cpu: 48, ram: 55, io: 29 },
            { cpu: 71, ram: 78, io: 54 },
            { cpu: 88, ram: 91, io: 76 }
          ]}
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <PolarLineChart
          title="Polar Coordinate Rose Curve"
          width={352}
          height={280}
          theme={args.theme}
          data={Array.from({ length: 25 }, (_, i) => {
            const deg = i * 15;
            return { angle: deg, radius: 40 + 30 * Math.cos((deg * 3 * Math.PI) / 180) };
          })}
        />
        <PolarHeatmapChart
          title="Polar Sector Heatmap"
          width={352}
          height={280}
          theme={args.theme}
          data={[
            { angle: "N", radius: "Inner", value: 18 },
            { angle: "E", radius: "Inner", value: 34 },
            { angle: "S", radius: "Outer", value: 52 },
            { angle: "W", radius: "Outer", value: 41 }
          ]}
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <PictorialBarChart
          title="Pictorial Hill Peaks"
          width={352}
          height={260}
          theme={args.theme}
          variant="hill"
          data={[
            { name: "Q1", value: 85 },
            { name: "Q2", value: 124 },
            { name: "Q3", value: 108 },
            { name: "Q4", value: 152 }
          ]}
        />
        <CyclePlotChart
          title="Seasonal Cycle Plot"
          width={352}
          height={260}
          theme={args.theme}
          data={[
            { month: "Jan", year: "2024", value: 42 },
            { month: "Jan", year: "2025", value: 54 },
            { month: "Feb", year: "2024", value: 47 },
            { month: "Feb", year: "2025", value: 61 },
            { month: "Mar", year: "2024", value: 53 },
            { month: "Mar", year: "2025", value: 70 }
          ]}
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <ThemeRiverChart
          title="ThemeRiver Event Stream"
          width={352}
          height={260}
          theme={args.theme}
          data={[
            { date: "W1", Agents: 30, Charts: 45, CLI: 18 },
            { date: "W2", Agents: 52, Charts: 50, CLI: 24 },
            { date: "W3", Agents: 78, Charts: 62, CLI: 31 },
            { date: "W4", Agents: 96, Charts: 70, CLI: 39 }
          ]}
        />
        <SingleAxisScatterChart
          title="Single-Axis Bubble Strip"
          width={352}
          height={260}
          theme={args.theme}
          xField="hour"
          valueField="events"
          data={[
            { hour: "06:00", events: 14 },
            { hour: "09:00", events: 48 },
            { hour: "12:00", events: 62 },
            { hour: "15:00", events: 55 },
            { hour: "18:00", events: 29 }
          ]}
        />
      </div>
    </div>
  )
};

export const EChartsGL3DSpatialSuite: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 18 }}>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <Globe3DChart
          title="3D Orthographic Globe & Great-Circle Flights"
          width={352}
          height={340}
          theme={args.theme}
          centerLonDeg={-20}
          centerLatDeg={28}
          data={[
            { city: "NYC", lon: -74.0, lat: 40.7, traffic: 95 },
            { city: "LON", lon: -0.1, lat: 51.5, traffic: 89 },
            { city: "FRA", lon: 8.7, lat: 50.1, traffic: 78 },
            { city: "TYO", lon: 139.7, lat: 35.7, traffic: 92 }
          ]}
          flights={[
            { from: [-74.0, 40.7], to: [-0.1, 51.5], value: 95 },
            { from: [-0.1, 51.5], to: [8.7, 50.1], value: 82 },
            { from: [8.7, 50.1], to: [139.7, 35.7], value: 74 }
          ]}
        />
        <Map3DChart
          title="3D Extruded Prism Choropleth (map3D)"
          width={352}
          height={340}
          theme={args.theme}
          data={[
            { code: "NA", value: 420 },
            { code: "EU", value: 350 },
            { code: "AS", value: 490 },
            { code: "SA", value: 170 },
            { code: "AF", value: 135 },
            { code: "OC", value: 195 }
          ]}
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <Polygons3DChart
          title="3D Extruded Urban Building Prisms (polygons3D)"
          width={352}
          height={340}
          theme={args.theme}
          polygons={[
            {
              id: "t1",
              label: "Tower A",
              vertices: [
                [10, 12],
                [34, 12],
                [34, 36],
                [10, 36]
              ],
              height: 150,
              category: "HQ"
            },
            {
              id: "t2",
              label: "Compute Hub",
              vertices: [
                [46, 16],
                [78, 14],
                [82, 42],
                [48, 40]
              ],
              height: 95,
              category: "DC"
            },
            {
              id: "t3",
              label: "North Spire",
              vertices: [
                [24, 52],
                [56, 52],
                [52, 84],
                [20, 80]
              ],
              height: 190,
              category: "HQ"
            }
          ]}
          data={[
            { label: "Tower A", height: 150 },
            { label: "Compute Hub", height: 95 },
            { label: "North Spire", height: 190 }
          ]}
        />
        <Graph3DChart
          title="3D Force-Directed Network (graphGL)"
          width={352}
          height={340}
          theme={args.theme}
          nodes={[
            { id: "gw", label: "Gateway", group: "Edge", value: 38 },
            { id: "rt", label: "Router", group: "Core", value: 32 },
            { id: "w1", label: "Worker 1", group: "GPU", value: 24 },
            { id: "w2", label: "Worker 2", group: "GPU", value: 24 },
            { id: "kv", label: "KV Store", group: "Data", value: 28 }
          ]}
          links={[
            { source: "gw", target: "rt", value: 30 },
            { source: "rt", target: "w1", value: 18 },
            { source: "rt", target: "w2", value: 18 },
            { source: "w1", target: "kv", value: 14 },
            { source: "w2", target: "kv", value: 14 }
          ]}
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <Surface3DChart
          title="3D Standing Wave Surface"
          width={352}
          height={330}
          theme={args.theme}
          data={Array.from({ length: 49 }, (_, idx) => {
            const ix = (idx % 7) - 3;
            const iy = Math.floor(idx / 7) - 3;
            const r = Math.hypot(ix, iy);
            return { x: ix, y: iy, z: Number((Math.cos(r * 0.9) * Math.exp(-r * 0.2)).toFixed(3)) };
          })}
        />
        <Bar3DGridChart
          title="3D Cartesian Column Grid (bar3D)"
          width={352}
          height={330}
          theme={args.theme}
          data={[
            { x: "Mon", y: "Morning", z: 24 },
            { x: "Mon", y: "Evening", z: 42 },
            { x: "Tue", y: "Morning", z: 36 },
            { x: "Tue", y: "Evening", z: 58 },
            { x: "Wed", y: "Morning", z: 31 },
            { x: "Wed", y: "Evening", z: 49 }
          ]}
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 14 }}>
        <Scatter3DChart
          title="3D Scatter Cloud"
          width={230}
          height={270}
          theme={args.theme}
          data={Array.from({ length: 18 }, (_, i) => ({
            x: Math.cos(i * 0.8) * 10,
            y: Math.sin(i * 0.8) * 10,
            z: i * 3
          }))}
        />
        <Line3DChart
          title="3D Helix Trajectory"
          width={230}
          height={270}
          theme={args.theme}
          data={Array.from({ length: 24 }, (_, i) => ({
            x: Number(Math.cos(i * 0.45).toFixed(3)),
            y: Number(Math.sin(i * 0.45).toFixed(3)),
            z: i
          }))}
        />
        <FlowFieldChart
          title="FlowGL Streamlines"
          width={230}
          height={270}
          theme={args.theme}
          data={[
            { x: 0, y: 0, vx: 1, vy: 0.6 },
            { x: 1, y: 0, vx: -0.4, vy: 1 },
            { x: 0, y: 1, vx: 0.8, vy: -0.5 },
            { x: 1, y: 1, vx: -1, vy: -0.4 }
          ]}
        />
      </div>
    </div>
  )
};
