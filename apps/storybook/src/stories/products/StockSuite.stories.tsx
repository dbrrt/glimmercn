import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  HeikinAshiChart,
  KagiChart,
  OhlcChart,
  RenkoChart,
  StockChart
} from "@glimmercn/react";

const STOCK_DATA = Array.from({ length: 36 }, (_, i) => {
  const base = 142 + Math.sin(i / 4) * 9 + i * 0.65;
  const open = Number((base - 1.4).toFixed(2));
  const close = Number((base + Math.cos(i / 3) * 2.1).toFixed(2));
  const high = Number((Math.max(open, close) + 2.4).toFixed(2));
  const low = Number((Math.min(open, close) - 2.1).toFixed(2));
  return {
    date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`,
    open,
    high,
    low,
    close,
    volume: 120_000 + i * 4_500
  };
});

const meta: Meta<typeof StockChart> = {
  title: "Products/Highcharts Stock",
  component: StockChart,
  args: {
    title: "GLMR Equity — Indicators, Flags & Navigator",
    data: STOCK_DATA,
    width: 780,
    height: 440,
    indicators: ["sma", "bollinger", "rsi"],
    stockFlags: [
      { date: "2026-01-10", title: "E", text: "Q4 Earnings Beat" },
      { date: "2026-01-22", title: "P", text: "Product Launch" }
    ]
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof StockChart>;

export const InteractiveStockWithIndicators: Story = {};

export const OhlcBars: Story = {
  render: (args) => (
    <OhlcChart
      title="OHLC Price Series"
      data={STOCK_DATA}
      width={args.width}
      height={380}
      theme={args.theme}
    />
  )
};

export const HeikinAshiAndKagiAndRenko: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 16 }}>
      <HeikinAshiChart
        title="Heikin-Ashi Smoothed Trend"
        data={STOCK_DATA}
        width={args.width}
        height={320}
        theme={args.theme}
      />
      <KagiChart
        title="Kagi Reversal Chart"
        data={STOCK_DATA}
        width={args.width}
        height={300}
        theme={args.theme}
      />
      <RenkoChart
        title="Renko Brick Chart"
        data={STOCK_DATA}
        width={args.width}
        height={300}
        theme={args.theme}
      />
    </div>
  )
};
