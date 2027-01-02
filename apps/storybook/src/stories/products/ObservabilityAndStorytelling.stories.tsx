import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  DataStory,
  EventStrip,
  HorizonChart,
  QuantileHeatmap,
  SloBurnChart,
  StoryStep
} from "@glimmercn/react";

const HORIZON_FLEET_DATA = [
  { time: "10:00", apiGateway: 4, llmRouter: 16, vectorDb: -11, authEdge: -3, billingSync: 2 },
  { time: "10:05", apiGateway: 12, llmRouter: 32, vectorDb: -19, authEdge: 5, billingSync: -6 },
  { time: "10:10", apiGateway: 26, llmRouter: 54, vectorDb: -8, authEdge: 9, billingSync: 4 },
  { time: "10:15", apiGateway: 42, llmRouter: 63, vectorDb: 14, authEdge: -7, billingSync: -11 },
  { time: "10:20", apiGateway: 18, llmRouter: 41, vectorDb: 27, authEdge: -16, billingSync: -18 },
  { time: "10:25", apiGateway: -9, llmRouter: 21, vectorDb: 13, authEdge: -22, billingSync: -8 },
  { time: "10:30", apiGateway: -15, llmRouter: 8, vectorDb: -6, authEdge: -9, billingSync: 5 },
  { time: "10:35", apiGateway: 6, llmRouter: 14, vectorDb: -14, authEdge: 4, billingSync: 9 }
];

const INCIDENT_EVENTS = [
  { start: 2, end: 5, lane: "api-gateway", severity: "info", label: "Canary Deploy v2.14" },
  { start: 11, end: 27, lane: "llm-router", severity: "critical", label: "Upstream 429 Saturation" },
  { start: 14, end: 30, lane: "api-gateway", severity: "warning", label: "Retry Queue Backpressure" },
  { start: 25, end: 28, lane: "llm-router", severity: "info", label: "Failover Pool Activated" },
  { start: 33, end: 46, lane: "vector-db", severity: "ok", label: "Index Compaction Healthy" },
  { start: 48, end: 58, lane: "checkout", severity: "ok", label: "SLO Burn Normalized" }
];

const QUANTILE_LATENCY_DATA = [
  { time: "10:00", latency: 18, count: 440 },
  { time: "10:00", latency: 44, count: 95 },
  { time: "10:00", latency: 155, count: 11 },
  { time: "10:05", latency: 22, count: 410 },
  { time: "10:05", latency: 65, count: 115 },
  { time: "10:05", latency: 245, count: 18 },
  { time: "10:10", latency: 36, count: 350 },
  { time: "10:10", latency: 148, count: 150 },
  { time: "10:10", latency: 610, count: 45 },
  { time: "10:15", latency: 29, count: 390 },
  { time: "10:15", latency: 94, count: 120 },
  { time: "10:15", latency: 385, count: 24 },
  { time: "10:20", latency: 19, count: 450 },
  { time: "10:20", latency: 47, count: 86 },
  { time: "10:20", latency: 170, count: 9 }
];

const SLO_BURN_HEALTHY_DATA = [
  { time: "00:00", errorRate: 0.0002, total: 80_000 },
  { time: "04:00", errorRate: 0.0003, total: 85_000 },
  { time: "08:00", errorRate: 0.0004, total: 105_000 },
  { time: "12:00", errorRate: 0.0005, total: 120_000 },
  { time: "16:00", errorRate: 0.0003, total: 110_000 },
  { time: "20:00", errorRate: 0.0002, total: 90_000 }
];

const SLO_BURN_SPIKE_DATA = [
  { time: "00:00", errorRate: 0.0003, total: 80_000 },
  { time: "04:00", errorRate: 0.0005, total: 85_000 },
  { time: "08:00", errorRate: 0.0028, total: 110_000 },
  { time: "12:00", errorRate: 0.0175, total: 125_000 },
  { time: "16:00", errorRate: 0.0082, total: 115_000 },
  { time: "20:00", errorRate: 0.0009, total: 90_000 }
];

const meta: Meta<typeof HorizonChart> = {
  title: "Products/Observability, SRE Telemetry & Data Storytelling",
  component: HorizonChart,
  args: {
    title: "Fleet CPU Deviation from Baseline (%)",
    width: 760,
    height: 280,
    data: HORIZON_FLEET_DATA,
    xField: "time",
    fields: ["apiGateway", "llmRouter", "vectorDb", "authEdge", "billingSync"],
    bands: 3,
    baseline: 0
  }
};

export default meta;
type Story = StoryObj<typeof HorizonChart>;

export const FleetHorizonTelemetry: Story = {};

export const IncidentAndDeployEventStrip: StoryObj<typeof EventStrip> = {
  render: () => (
    <EventStrip
      title="Production Incident & Canary Deployment Timeline (Min)"
      width={760}
      height={260}
      data={INCIDENT_EVENTS}
      startField="start"
      endField="end"
      laneField="lane"
      severityField="severity"
    />
  )
};

export const TailLatencyQuantileHeatmap: StoryObj<typeof QuantileHeatmap> = {
  render: () => (
    <QuantileHeatmap
      title="Inference Gateway Tail-Latency Distribution (p50 / p95 / p99)"
      width={760}
      height={340}
      data={QUANTILE_LATENCY_DATA}
      xField="time"
      latencyField="latency"
      countField="count"
      buckets={10}
      scale="log"
      unit="ms"
    />
  )
};

export const SloErrorBudgetBurn: StoryObj<typeof SloBurnChart> = {
  render: () => (
    <SloBurnChart
      title="Checkout API 99.9% SLO Error-Budget Burn-Down"
      width={760}
      height={350}
      data={SLO_BURN_SPIKE_DATA}
      xField="time"
      errorRateField="errorRate"
      totalField="total"
      sloTarget={0.999}
      fastBurnThreshold={14.4}
      slowBurnThreshold={6}
    />
  )
};

export const IncidentPostmortemDataStory: StoryObj<typeof DataStory> = {
  render: () => (
    <div style={{ maxWidth: 820 }}>
      <DataStory
        id="sre-postmortem-story"
        title="Checkout & LLM Router Incident Postmortem"
        subtitle="Stepped narrative telemetry with automatic semantic transition diffs (Waves 72–73)"
        height={320}
      >
        <StoryStep
          id="baseline-slo"
          title="Nominal SLO Baseline"
          callout="Before 08:00 UTC, Checkout maintained <0.5x nominal burn with >70% of the 30-day 99.9% error budget intact."
          highlightValues={["0.2x–0.5x nominal burn"]}
        >
          <SloBurnChart
            title="Baseline SLO Burn Window"
            data={SLO_BURN_HEALTHY_DATA}
            xField="time"
            errorRateField="errorRate"
            totalField="total"
            sloTarget={0.999}
          />
        </StoryStep>

        <StoryStep
          id="saturation-spike"
          title="17.5x Fast-Burn Breach"
          callout="At 12:00 UTC, upstream 429 saturation triggered a 17.5x fast-burn spike (>14.4x alert threshold), exhausting the remaining window budget."
          highlightValues={["12:00 UTC", "17.5x fast burn"]}
        >
          <SloBurnChart
            title="Incident Peak SLO Burn Window"
            data={SLO_BURN_SPIKE_DATA}
            xField="time"
            errorRateField="errorRate"
            totalField="total"
            sloTarget={0.999}
          />
        </StoryStep>

        <StoryStep
          id="tail-latency-recovery"
          title="Failover & Tail-Latency Recovery"
          callout="Activating the secondary inference pool at 10:15 collapsed p99 tail latency from 610ms back down to 170ms."
          highlightValues={["10:10 peak 610ms", "10:20 recovery 170ms"]}
        >
          <QuantileHeatmap
            title="Tail-Latency Distribution During Failover"
            data={QUANTILE_LATENCY_DATA}
            xField="time"
            latencyField="latency"
            countField="count"
            buckets={10}
            scale="log"
          />
        </StoryStep>
      </DataStory>
    </div>
  )
};
