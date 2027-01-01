import React, { useEffect, useState } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { Chart, StreamingChart, type ChartProps } from "@glimmercn/react";
import { getPreviewFixture } from "@glimmercn/digest/fixtures";

type RecordChartProps = ChartProps<Record<string, unknown>>;

const meta: Meta<RecordChartProps> = {
  title: "AI-Agent & Declarative Spec/Universal Chart Spec",
  component: Chart as React.ComponentType<RecordChartProps>,
  args: {
    spec: getPreviewFixture("line-multi-series")!.spec,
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
type Story = StoryObj<RecordChartProps>;

export const DeclarativeJsonSpec: Story = {};

export const SelfHealingFieldTypoDiagnostic: Story = {
  args: {
    spec: getPreviewFixture("diagnostic-self-healing")!.spec
  }
};

export const LivePartialJsonStreamingChart: Story = {
  render: (args) => {
    const fullSpecJson = JSON.stringify(getPreviewFixture("area-stacked-cloud")!.spec, null, 2);
    const [cursor, setCursor] = useState(140);

    const isComplete = cursor >= fullSpecJson.length;

    useEffect(() => {
      if (isComplete) return;
      const timer = window.setInterval(() => setCursor((prev) => prev + 32), 80);
      return () => window.clearInterval(timer);
    }, [isComplete]);

    return (
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div style={{ fontSize: 12, fontVariantNumeric: "tabular-nums", opacity: 0.8 }}>
          Streaming LLM partial JSON chunk: {Math.min(cursor, fullSpecJson.length)} /{" "}
          {fullSpecJson.length} chars
        </div>
        <StreamingChart
          partialJson={fullSpecJson.slice(0, cursor)}
          width={args.width}
          height={args.height}
          theme={args.theme}
        />
      </div>
    );
  }
};
