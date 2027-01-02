import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import type { TopoJsonTopology } from "@glimmercn/primitives";
import {
  BubbleMap,
  CalibrationChart,
  ChoroplethMap,
  ConfusionMatrix,
  DagChart,
  ExecutionGraph,
  RocPrChart
} from "@glimmercn/react";

const CONTINENTS_TOPOJSON: TopoJsonTopology = {
  type: "Topology",
  transform: { scale: [1, 1], translate: [-140, -55] },
  arcs: [
    [
      [0, 115],
      [70, 10],
      [10, -45],
      [-75, -5],
      [-5, 40]
    ],
    [
      [60, 65],
      [30, -5],
      [5, -45],
      [-30, -5],
      [-5, 55]
    ],
    [
      [130, 120],
      [45, 5],
      [5, -30],
      [-50, -5],
      [0, 30]
    ],
    [
      [135, 85],
      [45, 0],
      [5, -55],
      [-45, 0],
      [-5, 55]
    ],
    [
      [185, 115],
      [85, 5],
      [5, -50],
      [-85, -5],
      [-5, 50]
    ],
    [
      [255, 45],
      [45, 0],
      [0, -30],
      [-45, 0],
      [0, 30]
    ]
  ],
  objects: {
    continents: {
      type: "GeometryCollection",
      geometries: [
        { type: "Polygon", id: "NA", properties: { code: "NA", name: "North America" }, arcs: [[0]] },
        { type: "Polygon", id: "SA", properties: { code: "SA", name: "South America" }, arcs: [[1]] },
        { type: "Polygon", id: "EU", properties: { code: "EU", name: "Europe" }, arcs: [[2]] },
        { type: "Polygon", id: "AF", properties: { code: "AF", name: "Africa" }, arcs: [[3]] },
        { type: "Polygon", id: "AS", properties: { code: "AS", name: "Asia" }, arcs: [[4]] },
        { type: "Polygon", id: "OC", properties: { code: "OC", name: "Oceania" }, arcs: [[5]] }
      ]
    }
  }
};

const US_REGIONS_TOPOJSON: TopoJsonTopology = {
  type: "Topology",
  transform: { scale: [0.5, 0.5], translate: [-125, 25] },
  arcs: [
    // Shared interior boundary between West & Central: (-105, 49) -> (-105, 31)
    [
      [40, 48],
      [0, -36]
    ],
    // West outer loop: (-105, 31) -> (-124, 31) -> (-124, 49) -> (-105, 49)
    [
      [40, 12],
      [-38, 0],
      [0, 36],
      [38, 0]
    ],
    // Shared interior boundary between Central & East: (-85, 49) -> (-85, 29)
    [
      [80, 48],
      [0, -40]
    ],
    // Central south + north arcs closing with ~0 and 2
    [
      [80, 8],
      [-40, 4]
    ],
    [
      [40, 48],
      [40, 0]
    ],
    // East outer loop closing with ~2
    [
      [80, 48],
      [36, -4],
      [-6, -36],
      [-30, 0]
    ]
  ],
  objects: {
    regions: {
      type: "GeometryCollection",
      geometries: [
        { type: "Polygon", id: "WEST", properties: { code: "WEST", name: "US West" }, arcs: [[0, 1]] },
        {
          type: "Polygon",
          id: "CENTRAL",
          properties: { code: "CENTRAL", name: "US Central" },
          arcs: [[4, 2, 3, ~0]]
        },
        { type: "Polygon", id: "EAST", properties: { code: "EAST", name: "US East" }, arcs: [[5, ~2]] }
      ]
    }
  }
};

const DAG_NODES = [
  { id: "ingest", label: "Kafka Ingest", status: "ok" as const, durationMs: 42 },
  { id: "clean", label: "Deduplicate", status: "ok" as const, durationMs: 118 },
  { id: "embed", label: "GPU Embeddings", status: "running" as const, durationMs: 640 },
  { id: "features", label: "Feature Store", status: "ok" as const, durationMs: 95 },
  { id: "ranker", label: "XGBoost Ranker", status: "ok" as const, durationMs: 210 },
  { id: "calibrate", label: "Isotonic Calib", status: "warning" as const, durationMs: 55 },
  { id: "serve", label: "Edge Gateway", status: "ok" as const, durationMs: 19 }
];

const DAG_LINKS = [
  { source: "ingest", target: "clean", value: 1200 },
  { source: "ingest", target: "features", value: 1200 },
  { source: "clean", target: "embed", value: 980 },
  { source: "embed", target: "ranker", value: 980 },
  { source: "features", target: "ranker", value: 1200 },
  { source: "ranker", target: "calibrate", value: 980 },
  { source: "calibrate", target: "serve", value: 980 }
];

const CLASSIFIER_SAMPLES = [
  { label: 1, score: 0.97 },
  { label: 1, score: 0.94 },
  { label: 1, score: 0.91 },
  { label: 1, score: 0.88 },
  { label: 0, score: 0.84 },
  { label: 1, score: 0.81 },
  { label: 1, score: 0.77 },
  { label: 1, score: 0.73 },
  { label: 0, score: 0.69 },
  { label: 1, score: 0.65 },
  { label: 1, score: 0.61 },
  { label: 0, score: 0.57 },
  { label: 1, score: 0.53 },
  { label: 0, score: 0.48 },
  { label: 0, score: 0.44 },
  { label: 1, score: 0.39 },
  { label: 0, score: 0.35 },
  { label: 0, score: 0.29 },
  { label: 0, score: 0.24 },
  { label: 0, score: 0.19 },
  { label: 0, score: 0.14 },
  { label: 0, score: 0.09 },
  { label: 0, score: 0.05 },
  { label: 0, score: 0.02 }
];

const CONFUSION_DATA = [
  { actual: "Benign", predicted: "Benign", count: 412 },
  { actual: "Benign", predicted: "Suspect", count: 24 },
  { actual: "Benign", predicted: "Fraud", count: 6 },
  { actual: "Suspect", predicted: "Benign", count: 19 },
  { actual: "Suspect", predicted: "Suspect", count: 168 },
  { actual: "Suspect", predicted: "Fraud", count: 15 },
  { actual: "Fraud", predicted: "Benign", count: 4 },
  { actual: "Fraud", predicted: "Suspect", count: 11 },
  { actual: "Fraud", predicted: "Fraud", count: 141 }
];

const meta: Meta<typeof DagChart> = {
  title: "Products/Cartography, Execution DAG & ML Evaluation",
  component: DagChart,
  args: {
    title: "ML Feature & Inference Execution DAG",
    width: 760,
    height: 380,
    nodes: DAG_NODES,
    links: DAG_LINKS,
    orientation: "horizontal"
  }
};

export default meta;
type Story = StoryObj<typeof DagChart>;

export const MlPipelineExecutionDag: Story = {};

export const VerticalExecutionGraphWithCycleBreaking: Story = {
  render: () => (
    <ExecutionGraph
      title="Agentic Feedback Loop (Cycle-Broken Sugiyama Layout)"
      width={680}
      height={420}
      orientation="vertical"
      nodes={[
        { id: "prompt", label: "User Prompt", status: "ok", durationMs: 12 },
        { id: "plan", label: "Planner LLM", status: "ok", durationMs: 420 },
        { id: "tool", label: "SQL + Sandbox", status: "running", durationMs: 310 },
        { id: "verify", label: "Critic Guard", status: "warning", durationMs: 185 },
        { id: "answer", label: "Final Response", status: "ok", durationMs: 65 }
      ]}
      links={[
        { source: "prompt", target: "plan" },
        { source: "plan", target: "tool" },
        { source: "tool", target: "verify" },
        { source: "verify", target: "plan" },
        { source: "verify", target: "answer" }
      ]}
    />
  )
};

export const EqualEarthTopoJsonChoropleth: Story = {
  render: () => (
    <ChoroplethMap
      title="Global Cloud Renewable Share (TopoJSON + Equal Earth Projection)"
      width={760}
      height={400}
      topology={CONTINENTS_TOPOJSON}
      topologyObject="continents"
      projection="equalEarth"
      joinBy="code"
      valueField="renewablePct"
      data={[
        { code: "NA", renewablePct: 78 },
        { code: "SA", renewablePct: 86 },
        { code: "EU", renewablePct: 91 },
        { code: "AF", renewablePct: 64 },
        { code: "AS", renewablePct: 72 },
        { code: "OC", renewablePct: 83 }
      ]}
    />
  )
};

export const AlbersUsaTopoJsonRegionalMap: Story = {
  render: () => (
    <ChoroplethMap
      title="CONUS Inference Throughput by Stitched TopoJSON Mesh (Albers USA)"
      width={720}
      height={380}
      topology={US_REGIONS_TOPOJSON}
      topologyObject="regions"
      projection="albersUsa"
      joinBy="code"
      valueField="rps"
      data={[
        { code: "WEST", rps: 18400 },
        { code: "CENTRAL", rps: 12900 },
        { code: "EAST", rps: 22150 }
      ]}
    />
  )
};

export const EqualEarthBubbleMap: Story = {
  render: () => (
    <BubbleMap
      title="Edge PoP Active GPU Clusters (Equal Earth BubbleMap)"
      width={760}
      height={390}
      topology={CONTINENTS_TOPOJSON}
      projection="equalEarth"
      valueField="gpus"
      data={[
        { name: "us-west", lon: -122.4, lat: 37.8, gpus: 1024 },
        { name: "us-east", lon: -77.0, lat: 38.9, gpus: 1536 },
        { name: "eu-central", lon: 8.7, lat: 50.1, gpus: 1280 },
        { name: "ap-northeast", lon: 139.7, lat: 35.7, gpus: 896 },
        { name: "sa-east", lon: -46.6, lat: -23.5, gpus: 512 }
      ]}
    />
  )
};

export const RocAndPrecisionRecallEvaluation: Story = {
  render: () => (
    <RocPrChart
      title="Fraud Classifier ROC & Precision-Recall Evaluation"
      width={760}
      height={380}
      data={CLASSIFIER_SAMPLES}
      labelField="label"
      scoreField="score"
      mode="both"
    />
  )
};

export const ProbabilityCalibrationReliability: Story = {
  render: () => (
    <CalibrationChart
      title="Isotonic Probability Calibration & Brier/ECE Reliability"
      width={680}
      height={400}
      data={CLASSIFIER_SAMPLES}
      labelField="label"
      scoreField="score"
      bins={8}
    />
  )
};

export const MultiClassConfusionMatrix: Story = {
  render: () => (
    <ConfusionMatrix
      title="Risk Triage Multi-Class Confusion Matrix (Row-Normalized)"
      width={640}
      height={420}
      data={CONFUSION_DATA}
      actualField="actual"
      predictedField="predicted"
      countField="count"
      classLabels={["Benign", "Suspect", "Fraud"]}
      normalize="row"
    />
  )
};
