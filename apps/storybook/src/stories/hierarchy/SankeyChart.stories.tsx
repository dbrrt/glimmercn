import type { Meta, StoryObj } from "@storybook/react-vite";
import { SankeyChart } from "@glimmercn/react";

const ROUTING_NODES = [
  { id: "Ingress", label: "API Ingress" },
  { id: "Cache", label: "Semantic Cache" },
  { id: "FastModel", label: "Fast Router" },
  { id: "DeepModel", label: "Deep Reasoner" },
  { id: "Served", label: "200 OK Served" }
];

const ROUTING_LINKS = [
  { source: "Ingress", target: "Cache", value: 45 },
  { source: "Ingress", target: "FastModel", value: 35 },
  { source: "Ingress", target: "DeepModel", value: 20 },
  { source: "Cache", target: "Served", value: 45 },
  { source: "FastModel", target: "Served", value: 31 },
  { source: "FastModel", target: "DeepModel", value: 4 },
  { source: "DeepModel", target: "Served", value: 24 }
];

const meta: Meta<typeof SankeyChart> = {
  title: "Hierarchical & Flow/SankeyChart",
  component: SankeyChart,
  args: {
    title: "AI Request Routing & Cache Conservation Flow",
    nodes: ROUTING_NODES,
    links: ROUTING_LINKS,
    width: 740,
    height: 360
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof SankeyChart>;

export const TokenRoutingSankey: Story = {};
