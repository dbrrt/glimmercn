import type { ChartSpec } from "./index.js";

export interface PreviewFixture {
  readonly id: string;
  readonly wave: string;
  readonly category:
    | "Cartesian"
    | "Radial & Proportional"
    | "Statistical & Financial"
    | "Hierarchical & Flow"
    | "Micro & Dense"
    | "AI Diagnostics";
  readonly title: string;
  readonly summary: string;
  readonly spec: ChartSpec<Record<string, unknown>>;
}

const MONTHLY_REVENUE_DATA: readonly Record<string, unknown>[] = [
  { month: "Jan", revenue: 118_000, cost: 82_000, marginPct: 30.5 },
  { month: "Feb", revenue: 126_500, cost: 84_200, marginPct: 33.4 },
  { month: "Mar", revenue: 139_000, cost: 87_000, marginPct: 37.4 },
  { month: "Apr", revenue: 134_200, cost: 88_500, marginPct: 34.1 },
  { month: "May", revenue: 152_800, cost: 91_000, marginPct: 40.4 },
  { month: "Jun", revenue: 168_400, cost: 94_600, marginPct: 43.8 },
  { month: "Jul", revenue: 174_900, cost: 96_200, marginPct: 45.0 },
  { month: "Aug", revenue: 189_300, cost: 99_800, marginPct: 47.3 },
  { month: "Sep", revenue: 204_000, cost: 103_400, marginPct: 49.3 },
  { month: "Oct", revenue: 218_600, cost: 106_100, marginPct: 51.5 },
  { month: "Nov", revenue: 241_200, cost: 111_500, marginPct: 53.8 },
  { month: "Dec", revenue: 264_500, cost: 116_000, marginPct: 56.1 }
];

export const PREVIEW_FIXTURES: readonly PreviewFixture[] = [
  {
    id: "line-multi-series",
    wave: "Wave 18",
    category: "Cartesian",
    title: "Monthly Revenue vs Operating Cost",
    summary: "Multi-series monotoneX line chart with break-even reference line and currency formatting.",
    spec: {
      id: "line-multi-series",
      kind: "cartesian",
      title: "Monthly Revenue vs Operating Cost",
      data: MONTHLY_REVENUE_DATA,
      x: { field: "month", label: "Month" },
      y: { unit: "USD", format: "currency-compact" },
      series: [
        { id: "revenue", mark: "line", key: "revenue", label: "Revenue", curve: "monotoneX", showDots: true },
        { id: "cost", mark: "line", key: "cost", label: "Operating Cost", curve: "monotoneX", strokeDasharray: "5 4" }
      ],
      annotations: [{ kind: "line", y: 125_000, label: "Target Run-Rate" }]
    }
  },
  {
    id: "area-stacked-cloud",
    wave: "Wave 19",
    category: "Cartesian",
    title: "Cloud Compute Spend by Workload",
    summary: "Stacked area chart comparing inference, training, and storage spend over 8 quarters.",
    spec: {
      id: "area-stacked-cloud",
      kind: "cartesian",
      title: "Cloud Compute Spend by Workload",
      data: [
        { quarter: "Q1 '25", inference: 42_000, training: 31_000, storage: 12_000 },
        { quarter: "Q2 '25", inference: 51_000, training: 36_000, storage: 13_500 },
        { quarter: "Q3 '25", inference: 64_000, training: 34_000, storage: 15_000 },
        { quarter: "Q4 '25", inference: 79_000, training: 45_000, storage: 16_800 },
        { quarter: "Q1 '26", inference: 94_000, training: 42_000, storage: 18_200 },
        { quarter: "Q2 '26", inference: 112_000, training: 48_000, storage: 20_100 }
      ],
      x: { field: "quarter" },
      y: { unit: "USD", format: "currency-compact" },
      series: [
        { id: "inference", mark: "area", key: "inference", label: "AI Inference", stackId: "spend" },
        { id: "training", mark: "area", key: "training", label: "Model Training", stackId: "spend" },
        { id: "storage", mark: "area", key: "storage", label: "Vector Storage", stackId: "spend" }
      ]
    }
  },
  {
    id: "bar-grouped-regional",
    wave: "Wave 20",
    category: "Cartesian",
    title: "Regional ARR Bookings (YoY)",
    summary: "Grouped categorical bar chart with rounded caps and tabular-num axis ticks.",
    spec: {
      id: "bar-grouped-regional",
      kind: "cartesian",
      title: "Regional ARR Bookings (YoY)",
      data: [
        { region: "North America", fy25: 420_000, fy26: 585_000 },
        { region: "Europe", fy25: 290_000, fy26: 392_000 },
        { region: "APAC", fy25: 215_000, fy26: 334_000 },
        { region: "LATAM", fy25: 110_000, fy26: 168_000 }
      ],
      x: { field: "region" },
      y: { unit: "USD", format: "currency-compact" },
      series: [
        { id: "fy25", mark: "bar", key: "fy25", label: "FY 2025", radius: 4 },
        { id: "fy26", mark: "bar", key: "fy26", label: "FY 2026", radius: 4 }
      ]
    }
  },
  {
    id: "composed-dual-axis",
    wave: "Wave 22",
    category: "Cartesian",
    title: "Revenue Bars + Gross Margin % Line",
    summary: "Dual-axis ComposedChart combining left-axis USD bars with right-axis percentage curve.",
    spec: {
      id: "composed-dual-axis",
      kind: "cartesian",
      title: "Revenue & Gross Margin %",
      data: MONTHLY_REVENUE_DATA,
      x: { field: "month" },
      y: [
        { id: "left", orientation: "left", unit: "USD", format: "currency-compact" },
        { id: "right", orientation: "right", unit: "%", format: "number" }
      ],
      series: [
        { id: "revenue", mark: "bar", key: "revenue", label: "Revenue", yAxisId: "left", radius: 3 },
        { id: "marginPct", mark: "line", key: "marginPct", label: "Gross Margin %", yAxisId: "right", showDots: true }
      ]
    }
  },
  {
    id: "scatter-latency-throughput",
    wave: "Wave 21",
    category: "Cartesian",
    title: "API P99 Latency vs Throughput",
    summary: "2D spatial-indexed scatter plot across service endpoints with outlier detection.",
    spec: {
      id: "scatter-latency-throughput",
      kind: "cartesian",
      title: "API P99 Latency vs Throughput (RPS)",
      data: [
        { rps: 120, latencyMs: 18, service: "auth" },
        { rps: 260, latencyMs: 24, service: "users" },
        { rps: 410, latencyMs: 31, service: "catalog" },
        { rps: 580, latencyMs: 39, service: "cart" },
        { rps: 740, latencyMs: 46, service: "checkout" },
        { rps: 890, latencyMs: 55, service: "ledger" },
        { rps: 1050, latencyMs: 63, service: "feed" },
        { rps: 1240, latencyMs: 184, service: "search-spike" }
      ],
      x: { field: "rps", label: "Requests / sec", scale: "linear", format: "integer" },
      y: { unit: "ms", format: "duration-ms" },
      series: [{ id: "latencyMs", mark: "scatter", key: "latencyMs", label: "P99 Latency" }]
    }
  },
  {
    id: "donut-traffic-share",
    wave: "Wave 26",
    category: "Radial & Proportional",
    title: "Acquisition Traffic Mix",
    summary: "DonutChart with force-relaxed non-overlapping spider labels and center KPI slot.",
    spec: {
      id: "donut-traffic-share",
      kind: "donut",
      title: "Acquisition Traffic Mix",
      centerLabel: "Total Visits",
      centerValue: "148.2K",
      data: [
        { channel: "Organic Search", visits: 58_400 },
        { channel: "Direct & CLI", visits: 39_200 },
        { channel: "Developer Docs", visits: 27_600 },
        { channel: "GitHub Referrals", visits: 15_800 },
        { channel: "Paid Social", visits: 7_200 }
      ],
      x: { field: "channel" },
      series: [{ id: "visits", mark: "pie", key: "visits", categoryKey: "channel", label: "Visits" }]
    }
  },
  {
    id: "radar-model-eval",
    wave: "Wave 27",
    category: "Radial & Proportional",
    title: "LLM Benchmark Capability Radar",
    summary: "Multi-polygon RadarChart comparing reasoning, coding, tool-use, speed, and context recall.",
    spec: {
      id: "radar-model-eval",
      kind: "radar",
      title: "Model Capability Evaluation",
      data: [
        { axis: "TypeScript", modelA: 94, modelB: 82 },
        { axis: "Reasoning", modelA: 91, modelB: 86 },
        { axis: "Tool Calling", modelA: 96, modelB: 79 },
        { axis: "Latency Score", modelA: 88, modelB: 92 },
        { axis: "Long Context", modelA: 90, modelB: 77 }
      ],
      x: { field: "axis" },
      series: [
        { id: "modelA", mark: "radar", key: "modelA", label: "Glimmer-Agent v2" },
        { id: "modelB", mark: "radar", key: "modelB", label: "Baseline v1" }
      ]
    }
  },
  {
    id: "funnel-conversion",
    wave: "Wave 33",
    category: "Radial & Proportional",
    title: "Self-Serve Onboarding Funnel",
    summary: "Proportional stage-to-stage conversion funnel with retention labels.",
    spec: {
      id: "funnel-conversion",
      kind: "funnel",
      title: "Developer Onboarding Funnel",
      data: [
        { stage: "Docs Landing", users: 12_000 },
        { stage: "CLI Install", users: 7_400 },
        { stage: "First Chart Rendered", users: 5_600 },
        { stage: "Production Deploy", users: 3_150 }
      ],
      x: { field: "stage" },
      series: [{ id: "users", mark: "funnel", key: "users", categoryKey: "stage", label: "Developers" }]
    }
  },
  {
    id: "candlestick-ohlc",
    wave: "Wave 32",
    category: "Statistical & Financial",
    title: "GLMR Daily OHLC Price Action",
    summary: "Financial CandlestickChart encoding open, high, low, and close ranges.",
    spec: {
      id: "candlestick-ohlc",
      kind: "candlestick",
      title: "GLMR Daily OHLC",
      data: [
        { day: "Mon", open: 142, high: 149, low: 139, close: 147 },
        { day: "Tue", open: 147, high: 155, low: 145, close: 153 },
        { day: "Wed", open: 153, high: 156, low: 146, close: 148 },
        { day: "Thu", open: 148, high: 159, low: 147, close: 158 },
        { day: "Fri", open: 158, high: 166, low: 156, close: 164 }
      ],
      x: { field: "day" },
      y: { unit: "USD", format: "currency" },
      series: [
        {
          id: "price",
          mark: "candlestick",
          key: "close",
          openKey: "open",
          highKey: "high",
          lowKey: "low",
          closeKey: "close",
          label: "GLMR"
        }
      ]
    }
  },
  {
    id: "waterfall-cashflow",
    wave: "Wave 32",
    category: "Statistical & Financial",
    title: "Quarterly Operating Cash Bridge",
    summary: "Cumulative WaterfallChart bridging gross revenue down to net free cash flow.",
    spec: {
      id: "waterfall-cashflow",
      kind: "waterfall",
      title: "Q4 Cash Flow Bridge",
      data: [
        { step: "Gross ARR", delta: 480_000 },
        { step: "Expansion", delta: 95_000 },
        { step: "Churn", delta: -38_000 },
        { step: "Infra COGS", delta: -112_000 },
        { step: "R&D Opex", delta: -165_000 }
      ],
      x: { field: "step" },
      y: { unit: "USD", format: "currency-compact" },
      series: [{ id: "delta", mark: "waterfall", key: "delta", label: "Cash Impact" }]
    }
  },
  {
    id: "heatmap-deploy-cadence",
    wave: "Wave 34",
    category: "Micro & Dense",
    title: "Service Deployment Intensity Matrix",
    summary: "2D OKLCH perceptual heatmap with contrast-checked cell foreground labels.",
    spec: {
      id: "heatmap-deploy-cadence",
      kind: "heatmap",
      title: "Deploys by Day & Window",
      data: [
        { day: "Mon", slot: "Morning", deploys: 14 },
        { day: "Mon", slot: "Afternoon", deploys: 22 },
        { day: "Mon", slot: "Evening", deploys: 6 },
        { day: "Tue", slot: "Morning", deploys: 19 },
        { day: "Tue", slot: "Afternoon", deploys: 28 },
        { day: "Tue", slot: "Evening", deploys: 9 },
        { day: "Wed", slot: "Morning", deploys: 17 },
        { day: "Wed", slot: "Afternoon", deploys: 31 },
        { day: "Wed", slot: "Evening", deploys: 11 },
        { day: "Thu", slot: "Morning", deploys: 16 },
        { day: "Thu", slot: "Afternoon", deploys: 25 },
        { day: "Thu", slot: "Evening", deploys: 7 },
        { day: "Fri", slot: "Morning", deploys: 12 },
        { day: "Fri", slot: "Afternoon", deploys: 8 },
        { day: "Fri", slot: "Evening", deploys: 2 }
      ],
      x: { field: "day" },
      y: { field: "slot" },
      series: [{ id: "deploys", mark: "heatmap", key: "deploys", yField: "slot", label: "Deploys" }]
    }
  },
  {
    id: "treemap-bundle-budget",
    wave: "Wave 29",
    category: "Hierarchical & Flow",
    title: "Zero-Bloat Bundle Weight Breakdown",
    summary: "Squarified TreemapChart with WCAG contrast-checked leaf labels.",
    spec: {
      id: "treemap-bundle-budget",
      kind: "treemap",
      title: "Package Bundle Footprint (KB)",
      data: [],
      hierarchyRoot: {
        name: "glimmercn",
        children: [
          {
            name: "primitives",
            children: [
              { name: "scale", value: 4.2 },
              { name: "shape", value: 5.1 },
              { name: "color-oklch", value: 2.8 },
              { name: "hierarchy-flow", value: 4.9 }
            ]
          },
          {
            name: "react",
            children: [
              { name: "cartesian", value: 6.4 },
              { name: "radial", value: 3.6 },
              { name: "a11y-overlays", value: 3.1 }
            ]
          },
          {
            name: "digest",
            children: [
              { name: "stats-caption", value: 2.7 },
              { name: "diagnostics", value: 2.2 }
            ]
          }
        ]
      },
      series: [{ id: "sizeKb", mark: "treemap", key: "value", unit: "KB", label: "Size (KB)" }]
    }
  },
  {
    id: "sankey-energy-flow",
    wave: "Wave 30",
    category: "Hierarchical & Flow",
    title: "Token & Compute Pipeline Flow",
    summary: "Barycenter-relaxed SankeyChart with cubic ribbon links and column conservation.",
    spec: {
      id: "sankey-energy-flow",
      kind: "sankey",
      title: "AI Request Routing Flow",
      data: [],
      sankey: {
        nodes: [
          { id: "Ingress", label: "API Ingress" },
          { id: "Cache", label: "Semantic Cache" },
          { id: "FastModel", label: "Fast Router" },
          { id: "DeepModel", label: "Deep Reasoner" },
          { id: "Served", label: "200 OK Served" }
        ],
        links: [
          { source: "Ingress", target: "Cache", value: 45 },
          { source: "Ingress", target: "FastModel", value: 35 },
          { source: "Ingress", target: "DeepModel", value: 20 },
          { source: "Cache", target: "Served", value: 45 },
          { source: "FastModel", target: "Served", value: 31 },
          { source: "FastModel", target: "DeepModel", value: 4 },
          { source: "DeepModel", target: "Served", value: 24 }
        ]
      },
      series: [{ id: "flow", mark: "sankey", key: "value", unit: "%", label: "Traffic %" }]
    }
  },
  {
    id: "bullet-slo-attainment",
    wave: "Wave 35",
    category: "Micro & Dense",
    title: "Quarterly Reliability Budget Bullet",
    summary: "Compact BulletChart encoding qualitative bands, actual progress bar, and target marker.",
    spec: {
      id: "bullet-slo-attainment",
      kind: "bullet",
      title: "API Uptime Attainment Score",
      height: 110,
      target: 95,
      ranges: [60, 85, 100],
      data: [{ metric: "SLO Score", score: 97.4 }],
      x: { field: "metric" },
      series: [{ id: "score", mark: "bullet", key: "score", label: "Attainment" }]
    }
  },
  {
    id: "diagnostic-self-healing",
    wave: "Wave 37",
    category: "AI Diagnostics",
    title: "Self-Healing Typo & Zero-Crossing Log Domain",
    summary: "Demonstrates structured DiagnosticIssue fuzzy field suggestions + RFC 6902 auto-repair patch.",
    spec: {
      id: "diagnostic-self-healing",
      kind: "cartesian",
      title: "Intentional Agent Field Typo Demo",
      data: [
        { month: "Jan", totalRevenue: 0 },
        { month: "Feb", totalRevenue: 48_000 },
        { month: "Mar", totalRevenue: 92_000 }
      ],
      x: { field: "month" },
      y: { scale: "log", unit: "USD", format: "currency-compact" },
      series: [{ id: "rev", mark: "line", key: "totlRevnue", label: "Total Revenue" }]
    }
  }
];

export function getPreviewFixture(id: string): PreviewFixture | undefined {
  return PREVIEW_FIXTURES.find((f) => f.id === id);
}
