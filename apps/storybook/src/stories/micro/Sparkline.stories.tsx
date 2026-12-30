import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Sparkline } from "@glimmercn/react";

const TREND_POINTS = [
  { v: 34 },
  { v: 41 },
  { v: 39 },
  { v: 48 },
  { v: 54 },
  { v: 51 },
  { v: 63 },
  { v: 71 },
  { v: 68 },
  { v: 84 }
];

const meta: Meta<typeof Sparkline> = {
  title: "Micro & Multi-Chart/Sparkline",
  component: Sparkline,
  args: {
    data: TREND_POINTS,
    field: "v",
    curve: "monotoneX",
    showArea: true,
    width: 240,
    height: 60
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    },
    showArea: { control: "boolean" }
  }
};

export default meta;
type Story = StoryObj<typeof Sparkline>;

export const CompactSparkline: Story = {};

export const InlineKpiSummaryTable: Story = {
  render: (args) => {
    const rows = [
      { metric: "Active Agents", current: "14,820", delta: "+28.4%", pts: [31, 36, 35, 44, 52, 61, 74] },
      { metric: "P95 Render Time", current: "6.8 ms", delta: "-19.0%", pts: [11, 10.4, 9.8, 8.9, 7.6, 7.1, 6.8] },
      { metric: "Digest Token Size", current: "312 tok", delta: "-4.2%", pts: [340, 336, 329, 324, 318, 315, 312] }
    ];
    return (
      <table style={{ width: "100%", maxWidth: 640, borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr style={{ textAlign: "left", borderBottom: "1px solid rgba(148,163,184,0.3)" }}>
            <th style={{ padding: "8px 10px" }}>Metric</th>
            <th style={{ padding: "8px 10px" }}>Current</th>
            <th style={{ padding: "8px 10px" }}>7d Delta</th>
            <th style={{ padding: "8px 10px" }}>7d Trend</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.metric} style={{ borderBottom: "1px solid rgba(148,163,184,0.18)" }}>
              <td style={{ padding: "8px 10px", fontWeight: 600 }}>{r.metric}</td>
              <td style={{ padding: "8px 10px", fontVariantNumeric: "tabular-nums" }}>{r.current}</td>
              <td style={{ padding: "8px 10px", fontVariantNumeric: "tabular-nums" }}>{r.delta}</td>
              <td style={{ padding: "6px 10px" }}>
                <Sparkline
                  data={r.pts.map((v) => ({ v }))}
                  field="v"
                  width={160}
                  height={40}
                  showArea
                  theme={args.theme}
                />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
};
