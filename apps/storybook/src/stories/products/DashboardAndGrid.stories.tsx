import React from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import { DataGrid, KpiCard } from "@glimmercn/react";

const ACCOUNTS = [
  { account: "Acme Cloud", region: "NA", arr: 240_000, growth: 18.4, trend: [140, 165, 195, 220, 240] },
  { account: "Nordic AI", region: "EU", arr: 185_000, growth: 24.1, trend: [95, 118, 140, 162, 185] },
  { account: "Pacific Robotics", region: "AS", arr: 310_000, growth: 12.7, trend: [230, 245, 270, 290, 310] },
  { account: "Atlas FinTech", region: "NA", arr: 152_000, growth: 9.5, trend: [120, 128, 134, 146, 152] }
];

const meta: Meta<typeof KpiCard> = {
  title: "Products/Dashboards & Grid",
  component: KpiCard,
  args: {
    title: "Annual Recurring Revenue",
    value: 1_840_000,
    format: "currency-compact",
    delta: 16.4,
    deltaLabel: "vs prior quarter",
    target: 2_000_000,
    sparklineData: [1120, 1290, 1450, 1610, 1840]
  },
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof KpiCard>;

export const KpiAndDataGridSuite: Story = {
  render: (args) => (
    <div style={{ display: "grid", gap: 16, maxWidth: 820 }}>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 14 }}>
        <KpiCard {...args} />
        <KpiCard
          title="Net Dollar Retention"
          value={1.245}
          format="percent"
          delta={3.2}
          deltaLabel="YoY expansion"
          target={1.3}
          sparklineData={[116, 118, 120, 122, 124.5]}
          theme={args.theme}
        />
      </div>
      <DataGrid
        title="Enterprise Accounts"
        data={ACCOUNTS}
        pageSize={4}
        theme={args.theme}
        columns={[
          { key: "account", header: "Account" },
          { key: "region", header: "Region" },
          { key: "arr", header: "ARR", align: "right", cellType: "bar", format: "currency-compact" },
          { key: "growth", header: "Growth %", align: "right" },
          { key: "trend", header: "5Q Trend", cellType: "sparkline" }
        ]}
      />
    </div>
  )
};
