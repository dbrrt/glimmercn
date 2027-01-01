import React, { useRef } from "react";
import type { Meta, StoryObj } from "@storybook/react-vite";
import {
  BarChart,
  BarSeries,
  Brush,
  ChartDashboardProvider,
  ChartExportToolbar,
  DataGrid,
  GanttChart,
  KpiCard,
  Legend,
  LineChart,
  LineSeries,
  MapChart,
  StockChart,
  Tooltip,
  XAxis,
  YAxis,
  extractChartSpec,
  useChartDashboard
} from "@glimmercn/react";

const REGIONAL_REVENUE = [
  { region: "NA", label: "North America", arr: 1_240_000, growth: 19.2, trend: [820, 910, 1020, 1140, 1240] },
  { region: "EU", label: "Europe", arr: 880_000, growth: 15.8, trend: [610, 675, 730, 810, 880] },
  { region: "AS", label: "Asia Pacific", arr: 740_000, growth: 24.5, trend: [430, 490, 560, 650, 740] },
  { region: "SA", label: "South America", arr: 320_000, growth: 11.4, trend: [220, 240, 265, 295, 320] }
];

const ACCOUNT_PIPELINE = [
  { account: "Acme Cloud", region: "NA", arr: 420_000, stage: "Commit", trend: [240, 290, 340, 385, 420] },
  { account: "Atlas FinTech", region: "NA", arr: 310_000, stage: "Expansion", trend: [180, 210, 250, 285, 310] },
  { account: "Nordic AI", region: "EU", arr: 290_000, stage: "Commit", trend: [160, 195, 230, 265, 290] },
  { account: "EuroGrid", region: "EU", arr: 210_000, stage: "Renewal", trend: [170, 180, 190, 200, 210] },
  { account: "Pacific Robotics", region: "AS", arr: 380_000, stage: "Expansion", trend: [210, 245, 290, 340, 380] },
  { account: "Andes Commerce", region: "SA", arr: 165_000, stage: "Commit", trend: [110, 125, 138, 152, 165] }
];

const TIME_SERIES = Array.from({ length: 24 }, (_, i) => {
  const d = new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
  const base = 140 + Math.sin(i / 3) * 14 + i * 1.6;
  return {
    date: d,
    open: Number((base - 1.5).toFixed(2)),
    high: Number((base + 2.8).toFixed(2)),
    low: Number((base - 2.3).toFixed(2)),
    close: Number((base + Math.cos(i / 2) * 2.1).toFixed(2)),
    revenue: Math.round(92_000 + i * 3_200 + Math.sin(i / 2) * 8_000),
    pipeline: Math.round(135_000 + i * 4_100 + Math.cos(i / 3) * 10_000),
    volume: 100_000 + i * 4_000
  };
});

const GANTT_TASKS = [
  { id: "t1", name: "NA Enterprise Rollout", start: "2026-01-01", end: "2026-01-12", progress: 0.9, resource: "NA" },
  { id: "t2", name: "EU GDPR Residency", start: "2026-01-05", end: "2026-01-18", progress: 0.65, resource: "EU" },
  { id: "t3", name: "APAC Edge PoP", start: "2026-01-10", end: "2026-01-24", progress: 0.4, resource: "AS" }
];

function SelectionStatusBar(): React.ReactElement {
  const dashboard = useChartDashboard();
  const sel = dashboard?.selection;
  const activeRange = dashboard?.ranges["timeline"];
  return (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 12,
        padding: "8px 12px",
        borderRadius: 8,
        border: "1px solid rgba(148, 163, 184, 0.35)",
        fontSize: 12
      }}
    >
      <div>
        <strong>Active Selection:</strong>{" "}
        {sel ? `${sel.field} = ${String(sel.value)}` : "All regions (click map, bar, KPI, or grid row)"}{" "}
        {activeRange ? (
          <span style={{ marginLeft: 12, opacity: 0.75 }}>
            <strong>Synced Window:</strong> {Math.round(activeRange[0] * 100)}%–{Math.round(activeRange[1] * 100)}%
          </span>
        ) : null}
      </div>
      {sel || activeRange ? (
        <button
          type="button"
          onClick={() => {
            dashboard?.clearFilters();
            dashboard?.setRange("timeline", null);
          }}
          style={{
            padding: "3px 10px",
            borderRadius: 5,
            border: "1px solid rgba(148, 163, 184, 0.5)",
            background: "transparent",
            cursor: "pointer",
            fontSize: 11
          }}
        >
          Reset Selection & Range
        </button>
      ) : null}
    </div>
  );
}

function LinkedDashboardDemo(props: {
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
}): React.ReactElement {
  const lineChartRef = useRef<HTMLDivElement>(null);
  const lineElement = (
    <LineChart
      id="linked-telemetry"
      title="Daily Revenue & Pipeline (Brush Sync + Shared Legend)"
      data={TIME_SERIES}
      height={260}
      theme={props.theme}
    >
      <XAxis field="date" />
      <YAxis format="currency-compact" />
      <LineSeries field="revenue" label="Recognized Revenue" curve="monotoneX" />
      <LineSeries field="pipeline" label="Qualified Pipeline" curve="monotoneX" />
      <Brush syncId="timeline" defaultRange={[0.15, 0.85]} />
      <Tooltip />
      <Legend />
    </LineChart>
  );

  return (
    <ChartDashboardProvider syncLegend defaultRanges={{ timeline: [0.15, 0.85] }}>
      <div style={{ display: "grid", gap: 16, width: "100%", maxWidth: 1120 }}>
        <SelectionStatusBar />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 220px), 1fr))",
            gap: 12
          }}
        >
          <KpiCard
            title="North America ARR"
            value={1_240_000}
            format="currency-compact"
            delta={19.2}
            linkField="region"
            linkValue="NA"
            theme={props.theme}
          />
          <KpiCard
            title="Europe ARR"
            value={880_000}
            format="currency-compact"
            delta={15.8}
            linkField="region"
            linkValue="EU"
            theme={props.theme}
          />
          <KpiCard
            title="APAC ARR"
            value={740_000}
            format="currency-compact"
            delta={24.5}
            linkField="region"
            linkValue="AS"
            theme={props.theme}
          />
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))",
            gap: 14
          }}
        >
          <MapChart
            id="linked-map"
            title="Regional ARR (Click Region to Cross-Filter)"
            data={REGIONAL_REVENUE}
            joinBy="region"
            valueField="arr"
            linkField="region"
            height={300}
            theme={props.theme}
          />
          <BarChart
            id="linked-bars"
            title="ARR by Region (Click Bar to Cross-Filter)"
            data={REGIONAL_REVENUE}
            linkField="region"
            height={300}
            theme={props.theme}
          >
            <XAxis field="region" />
            <YAxis format="currency-compact" />
            <BarSeries field="arr" label="ARR" />
            <Tooltip />
          </BarChart>
        </div>

        <div style={{ display: "grid", gap: 8, minWidth: 0 }}>
          <div style={{ display: "flex", justifyContent: "flex-end" }}>
            <ChartExportToolbar
              targetRef={lineChartRef}
              chartId="linked-telemetry"
              data={TIME_SERIES}
              spec={extractChartSpec(lineElement) ?? undefined}
              theme={props.theme}
            />
          </div>
          <div ref={lineChartRef} style={{ minWidth: 0 }}>{lineElement}</div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))",
            gap: 14
          }}
        >
          <StockChart
            id="linked-stock"
            title="Equity Price (Synced Brush Window)"
            data={TIME_SERIES}
            rangeSyncId="timeline"
            showVolume
            height={300}
            theme={props.theme}
          />
          <GanttChart
            id="linked-gantt"
            title="Regional Rollout (Synced Timeline & Selection)"
            tasks={GANTT_TASKS}
            linkField="region"
            rangeSyncId="timeline"
            showNavigator
            height={300}
            theme={props.theme}
          />
        </div>

        <DataGrid
          id="linked-accounts"
          title="Enterprise Accounts (Filtered by Active Region)"
          data={ACCOUNT_PIPELINE}
          linkField="region"
          filterByDashboard
          pageSize={6}
          theme={props.theme}
          columns={[
            { key: "account", header: "Account" },
            { key: "region", header: "Region" },
            { key: "stage", header: "Stage" },
            { key: "arr", header: "ARR", align: "right", cellType: "bar", format: "currency-compact" },
            { key: "trend", header: "5Q Trend", cellType: "sparkline" }
          ]}
        />
      </div>
    </ChartDashboardProvider>
  );
}

const meta: Meta<typeof LinkedDashboardDemo> = {
  title: "Products/Linked Dashboard & Brushing",
  component: LinkedDashboardDemo,
  argTypes: {
    theme: {
      control: "select",
      options: ["light", "dark", "high-contrast", "cvd-safe"]
    }
  }
};

export default meta;
type Story = StoryObj<typeof LinkedDashboardDemo>;

export const CrossFilteredExecutiveDashboard: Story = {};
