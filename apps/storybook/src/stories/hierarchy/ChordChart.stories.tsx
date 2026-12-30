import type { Meta, StoryObj } from "@storybook/react-vite";
import { ChordChart } from "@glimmercn/react";

const SERVICE_NAMES = ["Gateway", "Auth", "Billing", "Inference", "Storage"];

const RPC_MATRIX = [
  [0, 42, 18, 64, 12],
  [14, 0, 9, 22, 6],
  [6, 11, 0, 8, 19],
  [28, 15, 4, 0, 52],
  [8, 4, 12, 38, 0]
];

const meta: Meta<typeof ChordChart> = {
  title: "Hierarchical & Flow/ChordChart",
  component: ChordChart,
  args: {
    title: "Service Mesh East-West gRPC Volume (K req/min)",
    names: SERVICE_NAMES,
    matrix: RPC_MATRIX,
    width: 680,
    height: 400
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof ChordChart>;

export const MicroserviceTrafficChord: Story = {};
