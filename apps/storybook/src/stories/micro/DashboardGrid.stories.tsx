import type { Meta, StoryObj } from "@storybook/react-vite";
import { DashboardGrid } from "@glimmercn/react";
import { getPreviewFixture } from "@glimmercn/digest/fixtures";
import type { DashboardSpec } from "@glimmercn/digest";

const EXECUTIVE_DASHBOARD: DashboardSpec = {
  id: "storybook-exec-dashboard",
  title: "Coordinated Multi-Chart Executive Dashboard",
  columns: 12,
  panels: [
    {
      panelId: "rev-cost",
      span: 6,
      chart: { ...getPreviewFixture("line-multi-series")!.spec, height: 260 }
    },
    {
      panelId: "regional-arr",
      span: 6,
      chart: { ...getPreviewFixture("bar-grouped-regional")!.spec, height: 260 }
    },
    {
      panelId: "traffic-donut",
      span: 6,
      chart: { ...getPreviewFixture("donut-traffic-share")!.spec, height: 260 }
    },
    {
      panelId: "cash-bridge",
      span: 6,
      chart: { ...getPreviewFixture("waterfall-cashflow")!.spec, height: 260 }
    }
  ]
};

const meta: Meta<typeof DashboardGrid> = {
  title: "Micro & Multi-Chart/DashboardGrid",
  component: DashboardGrid,
  args: {
    spec: EXECUTIVE_DASHBOARD
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof DashboardGrid>;

export const FourPanelExecutiveGrid: Story = {};
