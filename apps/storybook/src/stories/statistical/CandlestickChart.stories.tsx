import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  CandlestickChart,
  CandlestickSeries,
  Grid,
  Tooltip,
  XAxis,
  YAxis
} from "@glimmercn/react";

const OHLC_DATA = [
  { day: "Mon", open: 142, high: 149, low: 139, close: 147 },
  { day: "Tue", open: 147, high: 155, low: 145, close: 153 },
  { day: "Wed", open: 153, high: 156, low: 146, close: 148 },
  { day: "Thu", open: 148, high: 159, low: 147, close: 158 },
  { day: "Fri", open: 158, high: 166, low: 155, close: 164 },
  { day: "Mon+1", open: 164, high: 168, low: 157, close: 159 },
  { day: "Tue+1", open: 159, high: 172, low: 158, close: 170 }
];

const meta: Meta<typeof CandlestickChart> = {
  title: "Statistical & Financial/CandlestickChart",
  component: CandlestickChart,
  args: {
    title: "GLMR Daily OHLC Price Action",
    width: 720,
    height: 350
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof CandlestickChart>;

export const DailyOhlcCandlesticks: Story = {
  render: (args) => (
    <CandlestickChart {...args} data={OHLC_DATA}>
      <Grid />
      <XAxis field="day" />
      <YAxis unit="USD" format="currency" />
      <CandlestickSeries
        openField="open"
        highField="high"
        lowField="low"
        closeField="close"
        label="GLMR"
      />
      <Tooltip />
    </CandlestickChart>
  )
};
