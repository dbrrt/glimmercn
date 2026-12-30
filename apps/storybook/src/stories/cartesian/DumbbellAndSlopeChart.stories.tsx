import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { DumbbellChart, SlopeChart } from "@glimmercn/react";

const LATENCY_MIGRATION = [
  { service: "Checkout API", beforeMs: 182, afterMs: 54 },
  { service: "Search Query", beforeMs: 245, afterMs: 78 },
  { service: "Auth Token", beforeMs: 96, afterMs: 22 },
  { service: "Catalog Feed", beforeMs: 154, afterMs: 41 },
  { service: "Billing Sync", beforeMs: 210, afterMs: 89 }
];

const ARR_MIX_SHIFT = [
  { line: "AI Agents", fy24: 140_000, fy26: 460_000 },
  { line: "Core Platform", fy24: 380_000, fy26: 510_000 },
  { line: "Managed Cloud", fy24: 260_000, fy26: 390_000 },
  { line: "On-Premises", fy24: 295_000, fy26: 185_000 }
];

const meta: Meta<typeof DumbbellChart> = {
  title: "Cartesian/DumbbellChart & SlopeChart",
  component: DumbbellChart,
  args: {
    title: "P99 Endpoint Latency Before vs After Edge Cache (ms)",
    data: LATENCY_MIGRATION,
    categoryField: "service",
    startField: "beforeMs",
    endField: "afterMs",
    startLabel: "Legacy Origin",
    endLabel: "Edge Runtime",
    format: "duration-ms",
    width: 720,
    height: 330
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof DumbbellChart>;

export const PairedBeforeAfterDumbbell: Story = {};

export const TufteTwoPeriodSlopeChart: Story = {
  render: (args) => (
    <SlopeChart
      title="Revenue Contribution Shift: FY 2024 → FY 2026"
      data={ARR_MIX_SHIFT}
      categoryField="line"
      startField="fy24"
      endField="fy26"
      startLabel="FY 2024"
      endLabel="FY 2026"
      format="currency-compact"
      width={args.width}
      height={360}
      theme={args.theme}
    />
  )
};
