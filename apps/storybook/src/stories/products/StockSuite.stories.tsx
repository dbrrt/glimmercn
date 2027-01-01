import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  HeikinAshiChart,
  KagiChart,
  OhlcChart,
  RenkoChart,
  StockChart
} from "@glimmercn/react";

const STOCK_DATA = Array.from({ length: 420 }, (_, i) => {
  const base = 118 + Math.sin(i / 16) * 12 + Math.cos(i / 6) * 4.5 + i * 0.11;
  const open = Number((base - 1.4).toFixed(2));
  const close = Number((base + Math.cos(i / 3) * 2.1).toFixed(2));
  const high = Number((Math.max(open, close) + 2.4).toFixed(2));
  const low = Number((Math.min(open, close) - 2.1).toFixed(2));
  const d = new Date(Date.UTC(2026, 1, 5 - (419 - i)));
  return {
    date: d.toISOString().slice(0, 10),
    open,
    high,
    low,
    close,
    ndx: Number((base * 1.04 + Math.cos(i / 9) * 6).toFixed(2)),
    spx: Number((base * 0.96 + i * 0.08).toFixed(2)),
    volume: 120_000 + (i % 45) * 4_500 + (i % 3) * 18_000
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
    priceFormat: "currency",
    priceLines: [
      { value: 130, label: "Support $130", color: "#10b981" },
      { value: 165, label: "Target $165", color: "#f59e0b" }
    ],
    stockFlags: [
      { date: "2026-01-10", title: "E", text: "Q4 Earnings Beat" },
      { date: "2026-01-22", title: "P", text: "Product Launch" }
    ]
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    },
    scaleType: {
      control: "select",
      options: ["linear", "log"]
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

export const VolumeAndExtendedIndicators: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 16 }}>
      <StockChart
        title="Ichimoku Cloud, PSAR, Volume, Stochastic & ATR"
        data={STOCK_DATA}
        width={args.width}
        height={540}
        showVolume
        indicators={["ichimoku", "psar", "stochastic", "atr"]}
        theme={args.theme}
      />
      <StockChart
        title="Acceleration Bands, Pivot Points, CCI, Awesome Oscillator, OBV & CumSum"
        data={STOCK_DATA}
        width={args.width}
        height={560}
        indicators={["accelerationBands", "pivotPoints", "cci", "awesomeOscillator", "obv", "cumulativeSum"]}
        theme={args.theme}
      />
    </div>
  )
};

export const MultiSymbolCompareAndDataGrouping: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 16 }}>
      <StockChart
        title="Multi-Symbol % Compare (GLMR vs NDX vs SPX)"
        data={STOCK_DATA}
        width={args.width}
        height={400}
        comparePercent
        compareSeries={[
          { field: "ndx", label: "NDX", color: "#f97316" },
          { field: "spx", label: "SPX", color: "#10b981" }
        ]}
        theme={args.theme}
      />
      <StockChart
        title="Weekly Grouped OHLC + Volume"
        data={STOCK_DATA}
        width={args.width}
        height={420}
        dataGrouping="week"
        showVolume
        theme={args.theme}
      />
    </div>
  )
};

export const PriceLinesLogScaleAndCustomIndicators: Story = {
  render: (args) => (
    <StockChart
      title="Log Scale, Currency Format, Custom Indicator Periods & Price Lines"
      data={STOCK_DATA}
      width={args.width}
      height={460}
      scaleType="log"
      priceFormat="currency"
      showVolume
      indicators={["sma", "ema", "rsi", "macd"]}
      indicatorOptions={{
        smaPeriod: 20,
        emaPeriod: 9,
        rsiPeriod: 10,
        macdFast: 8,
        macdSlow: 17,
        macdSignal: 9
      }}
      priceLines={[
        { value: 125, label: "Entry $125", color: "#2563eb" },
        { value: 170, label: "Resistance $170", color: "#ef4444", strokeDasharray: "6 3" }
      ]}
      stockFlags={[
        { date: "2026-01-10", title: "E", text: "Q4 Earnings Beat" },
        { date: "2026-01-22", title: "P", text: "Product Launch" }
      ]}
      onFlagClick={(flag) => {
        // Storybook action hook
        void flag;
      }}
      theme={args.theme}
    />
  )
};
