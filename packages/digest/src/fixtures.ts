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
    | "3D & Spatial"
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
    id: "gauge-slo-health",
    wave: "Wave 41",
    category: "Radial & Proportional",
    title: "Production SLO Attainment Gauge",
    summary: "Semi-circular KPI GaugeChart with qualitative threshold rim bands, target marker, and tabular readout.",
    spec: {
      id: "gauge-slo-health",
      kind: "gauge",
      title: "Production Uptime Attainment",
      min: 0,
      max: 100,
      target: 95,
      ranges: [60, 85, 100],
      data: [{ metric: "API Availability", attainment: 98.4 }],
      x: { field: "metric" },
      series: [{ id: "attainment", mark: "gauge", key: "attainment", unit: "%", format: "number", label: "Attainment" }]
    }
  },
  {
    id: "bubble-saas-efficiency",
    wave: "Wave 42",
    category: "Cartesian",
    title: "SaaS Rule-of-40 Growth vs Margin Bubbles",
    summary: "Multivariate BubbleChart encoding growth (X), free-cash-flow margin (Y), ARR scale (area), and segment.",
    spec: {
      id: "bubble-saas-efficiency",
      kind: "bubble",
      title: "ARR Growth vs FCF Margin (Sized by ARR)",
      data: [
        { name: "Core Cloud", growthPct: 38, fcfMargin: 28, arrM: 420, segment: "Platform" },
        { name: "AI Copilot", growthPct: 84, fcfMargin: 12, arrM: 185, segment: "AI" },
        { name: "Security Suite", growthPct: 46, fcfMargin: 31, arrM: 290, segment: "Security" },
        { name: "Edge Runtime", growthPct: 62, fcfMargin: 19, arrM: 140, segment: "Platform" },
        { name: "Observability", growthPct: 33, fcfMargin: 35, arrM: 355, segment: "Security" },
        { name: "Vector DB", growthPct: 74, fcfMargin: 8, arrM: 115, segment: "AI" }
      ],
      x: { field: "growthPct", label: "YoY Growth %", format: "number" },
      y: { label: "FCF Margin %", format: "number" },
      series: [
        {
          id: "fcfMargin",
          mark: "bubble",
          key: "fcfMargin",
          sizeKey: "arrM",
          categoryKey: "segment",
          label: "FCF Margin %"
        }
      ]
    }
  },
  {
    id: "lollipop-framework-bench",
    wave: "Wave 43",
    category: "Cartesian",
    title: "SSR Render Throughput Lollipop Ranking",
    summary: "High-data-ink horizontal LollipopChart ranking chart libraries by charts rendered per second.",
    spec: {
      id: "lollipop-framework-bench",
      kind: "lollipop",
      layout: "horizontal",
      title: "Headless SSR Throughput (Charts / sec)",
      data: [
        { engine: "glimmercn", opsPerSec: 4_850 },
        { engine: "Hand-tuned SVG", opsPerSec: 4_410 },
        { engine: "Visx", opsPerSec: 1_920 },
        { engine: "Nivo", opsPerSec: 1_180 },
        { engine: "Recharts", opsPerSec: 740 }
      ],
      x: { field: "engine" },
      series: [{ id: "opsPerSec", mark: "lollipop", key: "opsPerSec", format: "integer", label: "Charts / sec" }]
    }
  },
  {
    id: "dumbbell-latency-migration",
    wave: "Wave 44",
    category: "Cartesian",
    title: "P99 Endpoint Latency Before vs After Migration",
    summary: "Paired DumbbellChart highlighting latency drops across microservices with delta comparisons.",
    spec: {
      id: "dumbbell-latency-migration",
      kind: "dumbbell",
      title: "P99 Latency Before vs After Edge Cache (ms)",
      data: [
        { service: "Checkout API", beforeMs: 182, afterMs: 54 },
        { service: "Search Query", beforeMs: 245, afterMs: 78 },
        { service: "Auth Token", beforeMs: 96, afterMs: 22 },
        { service: "Catalog Feed", beforeMs: 154, afterMs: 41 },
        { service: "Billing Sync", beforeMs: 210, afterMs: 89 }
      ],
      x: { field: "service" },
      series: [
        {
          id: "afterMs",
          mark: "dumbbell",
          key: "afterMs",
          y0Key: "beforeMs",
          startLabel: "Legacy Origin",
          endLabel: "Edge Runtime",
          format: "duration-ms",
          label: "P99 Latency"
        }
      ]
    }
  },
  {
    id: "slope-arr-shift",
    wave: "Wave 45",
    category: "Cartesian",
    title: "Two-Period Revenue Share Shift Slopegraph",
    summary: "Tufte SlopeChart comparing FY24 vs FY26 revenue contribution with relaxed collision-free labels.",
    spec: {
      id: "slope-arr-shift",
      kind: "slope",
      title: "Revenue Mix Shift: FY 2024 → FY 2026 ($K)",
      data: [
        { line: "AI Agents", fy24: 140_000, fy26: 460_000 },
        { line: "Core Platform", fy24: 380_000, fy26: 510_000 },
        { line: "Managed Cloud", fy24: 260_000, fy26: 390_000 },
        { line: "On-Premises", fy24: 295_000, fy26: 185_000 }
      ],
      x: { field: "line" },
      series: [
        {
          id: "fy26",
          mark: "slope",
          key: "fy26",
          y0Key: "fy24",
          startLabel: "FY 2024",
          endLabel: "FY 2026",
          format: "currency-compact",
          label: "ARR"
        }
      ]
    }
  },
  {
    id: "violin-inference-latency",
    wave: "Wave 46",
    category: "Statistical & Financial",
    title: "Token First-Byte Latency Violin Distributions",
    summary: "Mirrored Gaussian KDE ViolinChart with inner IQR capsule and median dot across deployment tiers.",
    spec: {
      id: "violin-inference-latency",
      kind: "violin",
      title: "TTFT Distribution by Cluster Tier (ms)",
      data: [
        { tier: "H100 NVLink", samples: [18, 21, 22, 24, 25, 26, 28, 30, 32, 37, 42] },
        { tier: "A100 PCIe", samples: [31, 35, 38, 40, 42, 44, 47, 51, 56, 63, 72] },
        { tier: "L40S Edge", samples: [42, 48, 53, 55, 58, 61, 65, 70, 79, 91, 108] },
        { tier: "CPU Fallback", samples: [85, 96, 108, 115, 122, 129, 138, 149, 165, 184] }
      ],
      x: { field: "tier" },
      series: [{ id: "samples", mark: "violin", key: "samples", format: "duration-ms", label: "TTFT (ms)" }]
    }
  },
  {
    id: "ridgeline-hourly-traffic",
    wave: "Wave 47",
    category: "Statistical & Financial",
    title: "Regional Response Time Joyplot Ridgelines",
    summary: "Overlapping KDE RidgelineChart comparing latency waveforms across global edge regions.",
    spec: {
      id: "ridgeline-hourly-traffic",
      kind: "ridgeline",
      title: "Edge Response Density by Region (ms)",
      data: [
        { region: "us-east (IAD)", latencies: [11, 13, 14, 15, 16, 18, 19, 22, 25, 31] },
        { region: "eu-central (FRA)", latencies: [16, 19, 21, 22, 24, 25, 28, 31, 36, 44] },
        { region: "ap-northeast (NRT)", latencies: [22, 26, 28, 31, 33, 35, 39, 44, 52, 61] },
        { region: "sa-east (GRU)", latencies: [34, 39, 43, 46, 49, 53, 58, 64, 73, 86] }
      ],
      x: { field: "region" },
      series: [{ id: "latencies", mark: "ridgeline", key: "latencies", format: "duration-ms", label: "Latency" }]
    }
  },
  {
    id: "pack-module-footprint",
    wave: "Wave 48",
    category: "Hierarchical & Flow",
    title: "Nested Circle Packing Architecture Map",
    summary: "Hierarchical CirclePackingChart encoding module weights inside concentric package enclosures.",
    spec: {
      id: "pack-module-footprint",
      kind: "pack",
      title: "Monorepo Module Hierarchy (KB)",
      data: [],
      hierarchyRoot: {
        name: "glimmercn",
        children: [
          {
            name: "primitives",
            children: [
              { name: "scales", value: 4.2 },
              { name: "shapes", value: 5.1 },
              { name: "oklch", value: 2.8 },
              { name: "layouts", value: 4.9 }
            ]
          },
          {
            name: "react",
            children: [
              { name: "cartesian", value: 6.4 },
              { name: "statistical", value: 5.8 },
              { name: "radial", value: 4.1 },
              { name: "hierarchy", value: 4.6 }
            ]
          },
          {
            name: "digest-cli",
            children: [
              { name: "digest", value: 3.4 },
              { name: "braille", value: 2.6 },
              { name: "mcp", value: 2.1 }
            ]
          }
        ]
      },
      series: [{ id: "size", mark: "pack", key: "value", unit: "KB", label: "Bundle KB" }]
    }
  },
  {
    id: "tree-agent-execution",
    wave: "Wave 49",
    category: "Hierarchical & Flow",
    title: "Multi-Agent Tool Execution Topology Tree",
    summary: "Horizontal cubic-Bézier node-link TreeChart tracing orchestrator delegation down to leaf tools.",
    spec: {
      id: "tree-agent-execution",
      kind: "tree",
      title: "Agent Orchestrator Call Topology",
      data: [],
      hierarchyRoot: {
        name: "Planner",
        children: [
          {
            name: "Data Profiler",
            children: [
              { name: "SQL Fetch", value: 12 },
              { name: "Outlier Scan", value: 8 }
            ]
          },
          {
            name: "Chart Synthesizer",
            children: [
              { name: "Spec Validate", value: 6 },
              { name: "SSR Preview", value: 15 },
              { name: "TSX Emit", value: 9 }
            ]
          }
        ]
      },
      series: [{ id: "calls", mark: "tree", key: "value", label: "Latency (ms)" }]
    }
  },
  {
    id: "chord-service-mesh",
    wave: "Wave 50",
    category: "Hierarchical & Flow",
    title: "Microservice RPC Traffic Matrix Chord",
    summary: "Bidirectional ChordChart encoding east-west gRPC call volume between core platform services.",
    spec: {
      id: "chord-service-mesh",
      kind: "chord",
      title: "Service Mesh East-West RPC Volume (K req/min)",
      data: [],
      chord: {
        names: ["Gateway", "Auth", "Billing", "Inference", "Storage"],
        matrix: [
          [0, 42, 18, 64, 12],
          [14, 0, 9, 22, 6],
          [6, 11, 0, 8, 19],
          [28, 15, 4, 0, 52],
          [8, 4, 12, 38, 0]
        ]
      },
      series: [{ id: "rpc", mark: "chord", key: "value", label: "K req/min" }]
    }
  },
  {
    id: "calendar-release-velocity",
    wave: "Wave 51",
    category: "Micro & Dense",
    title: "Daily Engineering Commit & Deploy Activity Calendar",
    summary: "GitHub-style temporal week × weekday CalendarChart with perceptual OKLCH intensity ramp.",
    spec: {
      id: "calendar-release-velocity",
      kind: "calendar",
      title: "Engineering Commits & Production Releases (12 Weeks)",
      height: 190,
      data: Array.from({ length: 84 }, (_, idx) => {
        const dt = new Date(Date.UTC(2026, 0, 5 + idx));
        const dow = dt.getUTCDay();
        const isWeekend = dow === 0 || dow === 6;
        const commits = isWeekend
          ? (idx % 3 === 0 ? 3 : 0)
          : 6 + ((idx * 7 + 3) % 19);
        return {
          date: dt.toISOString().slice(0, 10),
          commits
        };
      }),
      x: { field: "date" },
      series: [{ id: "commits", mark: "calendar", key: "commits", format: "integer", label: "Commits" }]
    }
  },
  {
    id: "stock-equity-indicators",
    wave: "Highcharts Stock",
    category: "Statistical & Financial",
    title: "Equity OHLC + SMA / Bollinger / RSI / MACD",
    summary: "Interactive StockChart with range selector presets, overlay indicators, oscillator panes, flags, and navigator.",
    spec: {
      id: "stock-equity-indicators",
      kind: "stock",
      title: "ACME Equity Telemetry (Stock)",
      height: 420,
      data: Array.from({ length: 28 }, (_, i) => {
        const base = 142 + Math.sin(i / 3.5) * 8 + i * 0.65;
        return {
          date: `2026-02-${String(i + 1).padStart(2, "0")}`,
          open: Number((base - 1.1).toFixed(2)),
          high: Number((base + 2.8).toFixed(2)),
          low: Number((base - 2.4).toFixed(2)),
          close: Number((base + (i % 2 === 0 ? 1.4 : -0.9)).toFixed(2)),
          volume: 120_000 + i * 8_500
        };
      }),
      x: { field: "date" },
      y: { unit: "USD", format: "currency" },
      indicators: ["sma", "bollinger", "rsi"],
      stockFlags: [{ date: "2026-02-14", title: "Q4", text: "Earnings beat" }],
      series: [
        {
          id: "price",
          mark: "candlestick",
          key: "close",
          openKey: "open",
          highKey: "high",
          lowKey: "low",
          closeKey: "close",
          label: "ACME"
        }
      ]
    }
  },
  {
    id: "stock-technical-suite",
    wave: "Highcharts Stock",
    category: "Statistical & Financial",
    title: "Stock Volume, Grouping & Technical Indicators",
    summary: "StockChart with volume pane, Ichimoku, PSAR, Stochastic, CCI, ATR, Awesome Oscillator, OBV, and data grouping.",
    spec: {
      id: "stock-technical-suite",
      kind: "stock",
      title: "GLMR Equity — Volume & Extended Indicators",
      height: 500,
      showVolume: true,
      data: Array.from({ length: 36 }, (_, i) => {
        const base = 148 + Math.sin(i / 4) * 9 + i * 0.55;
        return {
          date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`,
          open: Number((base - 1.2).toFixed(2)),
          high: Number((base + 2.6).toFixed(2)),
          low: Number((base - 2.1).toFixed(2)),
          close: Number((base + Math.cos(i / 3) * 1.9).toFixed(2)),
          volume: 140_000 + Math.round(Math.abs(Math.sin(i)) * 85_000)
        };
      }),
      x: { field: "date" },
      y: { unit: "USD", format: "currency" },
      indicators: ["ichimoku", "psar", "stochastic", "atr", "obv"],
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
    id: "map-global-revenue",
    wave: "Highcharts Maps",
    category: "Hierarchical & Flow",
    title: "Global Regional Revenue Choropleth",
    summary: "Zero-dependency GeoJSON MapChart with naturalEarth projection, OKLCH choropleth ramp, and zoom controls.",
    spec: {
      id: "map-global-revenue",
      kind: "map",
      title: "Global Revenue by Region ($M)",
      projection: "naturalEarth",
      data: [
        { code: "NA", value: 480 },
        { code: "SA", value: 140 },
        { code: "EU", value: 365 },
        { code: "AF", value: 110 },
        { code: "AS", value: 520 },
        { code: "OC", value: 195 }
      ],
      x: { field: "code" },
      series: [{ id: "value", mark: "choropleth", key: "value", label: "Revenue ($M)" }]
    }
  },
  {
    id: "map-interpolated-heatmap",
    wave: "Highcharts Maps",
    category: "Hierarchical & Flow",
    title: "Interpolated Geo Heatmap & Stepped Color Axis",
    summary: "MapChart using IDW interpolated geoheatmap mode and stepped color axis classification.",
    spec: {
      id: "map-interpolated-heatmap",
      kind: "map",
      title: "Global Latency Field (IDW Heatmap)",
      projection: "naturalEarth",
      colorAxisScale: "stepped",
      colorAxisSteps: 5,
      data: [
        { lon: -74.0, lat: 40.7, name: "New York", value: 24 },
        { lon: -122.4, lat: 37.8, name: "San Francisco", value: 38 },
        { lon: 2.35, lat: 48.85, name: "Paris", value: 52 },
        { lon: 13.4, lat: 52.52, name: "Berlin", value: 64 },
        { lon: 139.69, lat: 35.68, name: "Tokyo", value: 88 },
        { lon: 103.8, lat: 1.35, name: "Singapore", value: 96 }
      ],
      x: { field: "name" },
      series: [{ id: "value", mark: "geoheatmap", key: "value", label: "Latency (ms)" }]
    }
  },
  {
    id: "gantt-launch-roadmap",
    wave: "Highcharts Gantt",
    category: "Hierarchical & Flow",
    title: "Platform Launch Roadmap & Dependencies",
    summary: "Expandable TreeGrid GanttChart with progress bars, dependency connectors, milestones, and Today marker.",
    spec: {
      id: "gantt-launch-roadmap",
      kind: "gantt",
      title: "Q1 Release Roadmap",
      data: [],
      ganttTasks: [
        { id: "phase-core", name: "Core Platform", start: "2026-01-02", end: "2026-01-20", progress: 0.72 },
        { id: "t-api", name: "Schema & Digest", start: "2026-01-02", end: "2026-01-09", progress: 1, parentId: "phase-core" },
        { id: "t-ui", name: "SVG Renderers", start: "2026-01-09", end: "2026-01-18", progress: 0.65, parentId: "phase-core", dependency: "t-api" },
        { id: "m-ga", name: "GA Release", start: "2026-01-20", end: "2026-01-20", milestone: true, dependency: "t-ui" }
      ],
      series: [{ id: "gantt", mark: "gantt", key: "progress", label: "Completion" }]
    }
  },
  {
    id: "gantt-resource-schedule",
    wave: "Highcharts Gantt",
    category: "Hierarchical & Flow",
    title: "Engineering Resource Allocation Schedule",
    summary: "Resource-grouped GanttChart showing multiple tasks per resource row, multi-column grid axis, and timeline navigator.",
    spec: {
      id: "gantt-resource-schedule",
      kind: "gantt",
      title: "Team Resource Allocation",
      ganttViewMode: "resource",
      showNavigator: true,
      data: [],
      ganttTasks: [
        { id: "r1", name: "API Gateway", start: "2026-01-02", end: "2026-01-08", progress: 1, resource: "Platform Team" },
        { id: "r2", name: "Auth Migration", start: "2026-01-10", end: "2026-01-18", progress: 0.6, resource: "Platform Team" },
        { id: "r3", name: "Chart Renderers", start: "2026-01-03", end: "2026-01-12", progress: 0.85, resource: "Frontend Team" },
        { id: "r4", name: "Storybook Docs", start: "2026-01-13", end: "2026-01-21", progress: 0.4, resource: "Frontend Team" },
        { id: "r5", name: "Load Testing", start: "2026-01-08", end: "2026-01-16", progress: 0.5, resource: "QA & SRE" }
      ],
      series: [{ id: "gantt", mark: "gantt", key: "progress", label: "Completion" }]
    }
  },
  {
    id: "streamgraph-workload",
    wave: "Highcharts Core",
    category: "Cartesian",
    title: "Compute Workload Streamgraph",
    summary: "Wiggle-baseline StreamgraphChart displaying multi-series workload ebb and flow.",
    spec: {
      id: "streamgraph-workload",
      kind: "streamgraph",
      title: "Cluster Compute Streamgraph",
      data: [
        { month: "Jan", inference: 28, training: 42, batch: 19 },
        { month: "Feb", inference: 36, training: 38, batch: 24 },
        { month: "Mar", inference: 48, training: 45, batch: 21 },
        { month: "Apr", inference: 54, training: 34, batch: 29 },
        { month: "May", inference: 68, training: 41, batch: 26 },
        { month: "Jun", inference: 76, training: 52, batch: 31 }
      ],
      x: { field: "month" },
      series: [
        { id: "inference", mark: "streamgraph", key: "inference", label: "Inference" },
        { id: "training", mark: "streamgraph", key: "training", label: "Training" },
        { id: "batch", mark: "streamgraph", key: "batch", label: "Batch ETL" }
      ]
    }
  },
  {
    id: "network-service-mesh",
    wave: "Highcharts Core",
    category: "Hierarchical & Flow",
    title: "Force-Directed Service Dependency Graph",
    summary: "Deterministic force-directed NetworkGraph with degree-scaled nodes and weighted links.",
    spec: {
      id: "network-service-mesh",
      kind: "network",
      title: "Microservice Topology",
      data: [],
      graph: {
        nodes: [
          { id: "edge", label: "Edge", group: "ingress", value: 12 },
          { id: "auth", label: "Auth", group: "security", value: 8 },
          { id: "api", label: "API", group: "core", value: 14 },
          { id: "db", label: "Postgres", group: "data", value: 10 },
          { id: "cache", label: "Redis", group: "data", value: 6 }
        ],
        links: [
          { source: "edge", target: "auth", weight: 4 },
          { source: "edge", target: "api", weight: 8 },
          { source: "api", target: "auth", weight: 3 },
          { source: "api", target: "db", weight: 7 },
          { source: "api", target: "cache", weight: 5 }
        ]
      },
      series: [{ id: "network", mark: "network", key: "value", label: "Connections" }]
    }
  },
  {
    id: "venn-feature-overlap",
    wave: "Highcharts Core",
    category: "Radial & Proportional",
    title: "Customer Plan Feature Overlap Venn",
    summary: "Proportional VennChart highlighting intersecting cohort adoption across product pillars.",
    spec: {
      id: "venn-feature-overlap",
      kind: "venn",
      title: "Cohort Adoption Overlap",
      data: [],
      vennSets: [
        { sets: ["Charts"], value: 420, label: "Charts" },
        { sets: ["Stock"], value: 260, label: "Stock" },
        { sets: ["Maps"], value: 190, label: "Maps" },
        { sets: ["Charts", "Stock"], value: 115 },
        { sets: ["Charts", "Maps"], value: 85 }
      ],
      series: [{ id: "venn", mark: "venn", key: "value", label: "Accounts" }]
    }
  },
  {
    id: "beeswarm-latency-swarm",
    wave: "ApexCharts Parity",
    category: "Statistical & Financial",
    title: "Endpoint Request Latency Beeswarm",
    summary: "Non-overlapping BeeswarmChart showing per-request latency samples and group medians.",
    spec: {
      id: "beeswarm-latency-swarm",
      kind: "beeswarm",
      title: "API Latency Swarm by Service (ms)",
      data: [
        { service: "Auth", samples: [12, 14, 15, 16, 16, 17, 18, 21, 24, 29] },
        { service: "Search", samples: [24, 28, 31, 33, 34, 36, 39, 44, 52, 61] },
        { service: "Inference", samples: [42, 48, 52, 55, 58, 60, 64, 71, 82, 95] }
      ],
      x: { field: "service" },
      series: [{ id: "samples", mark: "beeswarm", key: "samples", format: "duration-ms", label: "Latency" }]
    }
  },
  {
    id: "raincloud-eval-scores",
    wave: "ApexCharts Parity",
    category: "Statistical & Financial",
    title: "Agent Benchmark Raincloud Distributions",
    summary: "RaincloudChart combining half-violin KDE cloud, IQR box-whisker, and deterministic rain dots.",
    spec: {
      id: "raincloud-eval-scores",
      kind: "raincloud",
      layout: "horizontal",
      title: "Benchmark Score Distribution by Model",
      data: [
        { model: "Glimmer-2", scores: [78, 82, 85, 87, 88, 90, 91, 93, 95, 96] },
        { model: "Baseline-1", scores: [62, 65, 68, 70, 71, 73, 75, 78, 80, 84] },
        { model: "Compact-S", scores: [70, 74, 76, 77, 79, 81, 82, 85, 87, 89] }
      ],
      x: { field: "model" },
      series: [{ id: "scores", mark: "raincloud", key: "scores", label: "Score" }]
    }
  },
  {
    id: "icicle-flame-profile",
    wave: "ApexCharts Parity",
    category: "Hierarchical & Flow",
    title: "CPU Call-Stack Flame & Icicle Partition",
    summary: "Interactive click-to-zoom Flame/Icicle partition layout across runtime call frames.",
    spec: {
      id: "icicle-flame-profile",
      kind: "icicle",
      icicleMode: "flame",
      title: "Render Frame CPU Profile (ms)",
      data: [],
      hierarchyRoot: {
        name: "renderFrame",
        children: [
          {
            name: "computeLayout",
            children: [
              { name: "solveMargins", value: 14 },
              { name: "scaleTicks", value: 18 },
              { name: "kdeDensity", value: 26 }
            ]
          },
          {
            name: "commitSvg",
            children: [
              { name: "diffDom", value: 22 },
              { name: "paintPaths", value: 30 }
            ]
          }
        ]
      },
      series: [{ id: "value", mark: "icicle", key: "value", label: "CPU (ms)" }]
    }
  },
  {
    id: "waffle-budget-allocation",
    wave: "ApexCharts Parity",
    category: "Radial & Proportional",
    title: "R&D Engineering Allocation Waffle",
    summary: "10x10 discrete WaffleChart apportioning budget shares with largest-remainder rounding.",
    spec: {
      id: "waffle-budget-allocation",
      kind: "waffle",
      title: "Engineering Capacity Allocation (%)",
      data: [
        { area: "Core Runtime", share: 44 },
        { area: "AI Tooling", share: 31 },
        { area: "Reliability", share: 16 },
        { area: "Docs & DX", share: 9 }
      ],
      x: { field: "area" },
      series: [{ id: "share", mark: "waffle", key: "share", categoryKey: "area", label: "Allocation" }]
    }
  },
  {
    id: "unit-parliament-seats",
    wave: "ApexCharts Parity",
    category: "Radial & Proportional",
    title: "Assembly Seat Hemicycle UnitChart",
    summary: "Parliamentary semicircular UnitChart apportioning discrete seats by faction.",
    spec: {
      id: "unit-parliament-seats",
      kind: "unit",
      unitVariant: "parliament",
      title: "Council Seat Distribution",
      data: [
        { party: "Progressive", seats: 48 },
        { party: "Civic Union", seats: 36 },
        { party: "Green Alliance", seats: 22 },
        { party: "Independent", seats: 14 }
      ],
      x: { field: "party" },
      series: [{ id: "seats", mark: "unit", key: "seats", categoryKey: "party", label: "Seats" }]
    }
  },
  {
    id: "polar-area-coverage",
    wave: "ApexCharts Parity",
    category: "Radial & Proportional",
    title: "Platform Capability Coverage Polar Area",
    summary: "Equal-angle Nightingale PolarAreaChart encoding domain maturity via radial extent.",
    spec: {
      id: "polar-area-coverage",
      kind: "polarArea",
      title: "Telemetry Coverage by Pillar",
      data: [
        { pillar: "Traces", score: 92 },
        { pillar: "Metrics", score: 86 },
        { pillar: "Logs", score: 78 },
        { pillar: "Profiles", score: 68 },
        { pillar: "Synthetics", score: 74 }
      ],
      x: { field: "pillar" },
      series: [{ id: "score", mark: "polarArea", key: "score", categoryKey: "pillar", label: "Score" }]
    }
  },
  {
    id: "quadrant-vendor-matrix",
    wave: "AG Charts Parity",
    category: "Statistical & Financial",
    title: "AI Platform Quadrant Matrix",
    summary: "Four-quadrant scatter/bubble chart with X/Y threshold split lines and strategic quadrant labels.",
    spec: {
      id: "quadrant-vendor-matrix",
      kind: "quadrant",
      title: "AI Platform Strategic Quadrant",
      xThreshold: 50,
      yThreshold: 50,
      quadrantLabels: {
        topRight: "Leaders",
        topLeft: "Challengers",
        bottomRight: "Visionaries",
        bottomLeft: "Niche Players"
      },
      data: [
        { vendor: "AetherAI", vision: 82, execution: 88, arr: 140, tier: "Enterprise" },
        { vendor: "NovaStack", vision: 74, execution: 64, arr: 92, tier: "Enterprise" },
        { vendor: "CoreScale", vision: 38, execution: 78, arr: 110, tier: "Cloud" },
        { vendor: "PulseML", vision: 79, execution: 36, arr: 44, tier: "Startup" },
        { vendor: "EdgeLite", vision: 31, execution: 29, arr: 25, tier: "Startup" }
      ],
      x: { field: "vision", label: "Completeness of Vision" },
      y: { field: "execution", label: "Ability to Execute" },
      series: [
        {
          id: "execution",
          mark: "quadrant",
          key: "execution",
          sizeKey: "arr",
          categoryKey: "tier",
          label: "Ability to Execute"
        }
      ]
    }
  },
  {
    id: "range-bar-horizontal",
    wave: "AG Charts Parity",
    category: "Cartesian",
    title: "Horizontal Service Latency Range Bar",
    summary: "Horizontal RangeBarChart comparing P10–P95 latency intervals across microservices.",
    spec: {
      id: "range-bar-horizontal",
      kind: "rangeBar",
      layout: "horizontal",
      title: "Service Latency Interval (P10–P95 ms)",
      data: [
        { service: "Auth Gateway", p10: 8, p95: 34 },
        { service: "Vector Search", p10: 18, p95: 76 },
        { service: "LLM Router", p10: 42, p95: 148 },
        { service: "Billing Sync", p10: 14, p95: 58 }
      ],
      x: { field: "service" },
      series: [{ id: "p95", mark: "rangeBar", key: "p95", lowKey: "p10", highKey: "p95", label: "P10–P95" }]
    }
  },
  {
    id: "radial-column-grouped",
    wave: "AG Charts Parity",
    category: "Radial & Proportional",
    title: "Quarterly Regional Radial Column Chart",
    summary: "Grouped discrete angular columns radiating from an inner circle across categories.",
    spec: {
      id: "radial-column-grouped",
      kind: "radialColumn",
      title: "Regional Capacity Index",
      data: [
        { region: "US-East", fy25: 72, fy26: 91 },
        { region: "US-West", fy25: 64, fy26: 84 },
        { region: "EU-Central", fy25: 58, fy26: 79 },
        { region: "AP-Tokyo", fy25: 49, fy26: 73 },
        { region: "AP-Sydney", fy25: 41, fy26: 62 }
      ],
      x: { field: "region" },
      series: [
        { id: "fy25", mark: "radialColumn", key: "fy25", categoryKey: "region", label: "FY25" },
        { id: "fy26", mark: "radialColumn", key: "fy26", categoryKey: "region", label: "FY26" }
      ]
    }
  },
  {
    id: "cone-funnel-conversion",
    wave: "AG Charts Parity",
    category: "Radial & Proportional",
    title: "Smooth Cone Funnel Conversion Pipeline",
    summary: "Continuous spline-tapered cone funnel across acquisition and enterprise close stages.",
    spec: {
      id: "cone-funnel-conversion",
      kind: "coneFunnel",
      title: "Self-Serve to Enterprise Cone Funnel",
      data: [
        { stage: "Landing Visits", users: 48_000 },
        { stage: "Workspace Created", users: 19_200 },
        { stage: "First Chart Deployed", users: 9_600 },
        { stage: "Team Upgrade", users: 3_400 },
        { stage: "Enterprise Annual", users: 1_150 }
      ],
      x: { field: "stage" },
      series: [{ id: "users", mark: "coneFunnel", key: "users", categoryKey: "stage", label: "Users" }]
    }
  },
  {
    id: "linear-gauge-capacity",
    wave: "AG Charts Parity",
    category: "Micro & Dense",
    title: "GPU Cluster Thermal Linear Gauge",
    summary: "Segmented linear gauge with threshold bands, target marker, and numeric scale ticks.",
    spec: {
      id: "linear-gauge-capacity",
      kind: "linearGauge",
      layout: "horizontal",
      title: "Cluster Utilization",
      min: 0,
      max: 100,
      target: 85,
      ranges: [60, 85, 100],
      data: [{ label: "GPU Pool A", utilization: 74 }],
      series: [{ id: "utilization", mark: "linearGauge", key: "utilization", label: "Utilization %" }]
    }
  },
  {
    id: "bump-ranking",
    wave: "Wave 38",
    category: "Cartesian",
    title: "Bump Chart (Multi-Period Ranking)",
    summary: "ECharts bump-chart ranking trajectories with inverted rank axis and S-curve transitions.",
    spec: {
      id: "bump-ranking",
      kind: "bump",
      title: "Cloud Runtime Market Rank (2021–2025)",
      data: [
        { year: "2021", Glimmer: 4, Vega: 1, ECharts: 2, D3: 3 },
        { year: "2022", Glimmer: 3, Vega: 2, ECharts: 1, D3: 4 },
        { year: "2023", Glimmer: 2, Vega: 3, ECharts: 1, D3: 4 },
        { year: "2024", Glimmer: 1, Vega: 4, ECharts: 2, D3: 3 },
        { year: "2025", Glimmer: 1, Vega: 3, ECharts: 2, D3: 4 }
      ],
      x: { field: "year" },
      series: [
        { id: "Glimmer", mark: "bump", key: "Glimmer", label: "Glimmer" },
        { id: "ECharts", mark: "bump", key: "ECharts", label: "ECharts" },
        { id: "Vega", mark: "bump", key: "Vega", label: "Vega" },
        { id: "D3", mark: "bump", key: "D3", label: "D3" }
      ]
    }
  },
  {
    id: "ring-gauge-progress",
    wave: "Wave 39",
    category: "Radial & Proportional",
    title: "Multi-Ring Progress Gauge",
    summary: "ECharts concentric ring gauge with rounded caps and stacked completion readouts.",
    spec: {
      id: "ring-gauge-progress",
      kind: "ringGauge",
      title: "SLO Health Rings",
      data: [
        { metric: "Availability", score: 99 },
        { metric: "Latency Budget", score: 84 },
        { metric: "Cache Hit", score: 72 }
      ],
      x: { field: "metric" },
      series: [{ id: "score", mark: "ringGauge", key: "score", categoryKey: "metric", label: "Score %" }]
    }
  },
  {
    id: "matrix-correlation",
    wave: "Wave 40",
    category: "Statistical & Financial",
    title: "ECharts Matrix Correlation Grid",
    summary: "Structured row × column correlation matrix with signed intensity encoding.",
    spec: {
      id: "matrix-correlation",
      kind: "matrix",
      matrixCellMark: "bubble",
      title: "Factor Correlation Matrix",
      data: [
        { row: "CPU", col: "CPU", value: 1.0 },
        { row: "CPU", col: "Memory", value: 0.72 },
        { row: "CPU", col: "Latency", value: 0.84 },
        { row: "Memory", col: "CPU", value: 0.72 },
        { row: "Memory", col: "Memory", value: 1.0 },
        { row: "Memory", col: "Latency", value: 0.54 },
        { row: "Latency", col: "CPU", value: 0.84 },
        { row: "Latency", col: "Memory", value: 0.54 },
        { row: "Latency", col: "Latency", value: 1.0 }
      ],
      x: { field: "col" },
      series: [{ id: "corr", mark: "matrix", key: "value", yField: "row", label: "Correlation" }]
    }
  },
  {
    id: "globe3d-flights",
    wave: "Wave 41",
    category: "3D & Spatial",
    title: "3D Orthographic Globe with Great-Circle Flights",
    summary: "ECharts-GL 3D orthographic globe with continents, graticule, flight arcs, and surface spikes.",
    spec: {
      id: "globe3d-flights",
      kind: "globe3d",
      title: "Global Backbone Routes",
      centerLonDeg: -20,
      centerLatDeg: 28,
      data: [
        { city: "New York", lon: -74.0, lat: 40.7, traffic: 95 },
        { city: "London", lon: -0.1, lat: 51.5, traffic: 88 },
        { city: "Tokyo", lon: 139.7, lat: 35.7, traffic: 91 },
        { city: "Frankfurt", lon: 8.7, lat: 50.1, traffic: 79 }
      ],
      globeFlights: [
        { from: [-74.0, 40.7], to: [-0.1, 51.5], label: "NYC → LON", value: 95 },
        { from: [-0.1, 51.5], to: [8.7, 50.1], label: "LON → FRA", value: 82 },
        { from: [8.7, 50.1], to: [139.7, 35.7], label: "FRA → TYO", value: 74 }
      ],
      x: { field: "city" },
      series: [{ id: "traffic", mark: "globe3d", key: "traffic", label: "Traffic" }]
    }
  },
  {
    id: "surface3d-wave",
    wave: "Wave 42",
    category: "3D & Spatial",
    title: "3D Parametric Wave Surface",
    summary: "ECharts-GL painter-sorted 3D surface mesh with OKLCH elevation shading.",
    spec: {
      id: "surface3d-wave",
      kind: "surface3d",
      title: "3D Standing Wave Surface",
      zField: "z",
      data: Array.from({ length: 81 }, (_, idx) => {
        const ix = (idx % 9) - 4;
        const iy = Math.floor(idx / 9) - 4;
        const r = Math.hypot(ix, iy);
        return { x: ix, y: iy, z: Number((Math.cos(r * 0.85) * Math.exp(-r * 0.18)).toFixed(3)) };
      }),
      x: { field: "x" },
      series: [{ id: "z", mark: "surface3d", key: "z", yField: "y", label: "Elevation" }]
    }
  },
  {
    id: "lines-geo-airlines",
    wave: "Wave 43",
    category: "3D & Spatial",
    title: "2D Geo Airline Trajectories",
    summary: "ECharts lines series with curved great-arc trajectories, glowing halos, and destination beacons.",
    spec: {
      id: "lines-geo-airlines",
      kind: "lines",
      linesMode: "geo",
      title: "Global Airline Backbone Routes",
      data: [
        { route: "SFO → TYO", fromLon: -122.4, fromLat: 37.7, toLon: 139.7, toLat: 35.7, value: 94, carrier: "Pacific" },
        { route: "NYC → LON", fromLon: -74.0, fromLat: 40.7, toLon: -0.1, toLat: 51.5, value: 88, carrier: "Atlantic" },
        { route: "LON → SIN", fromLon: -0.1, fromLat: 51.5, toLon: 103.8, toLat: 1.35, value: 76, carrier: "Eurasia" }
      ],
      x: { field: "route" },
      series: [{ id: "value", mark: "lines", key: "value", categoryKey: "carrier", label: "Flights/day" }]
    }
  },
  {
    id: "profile-cpu-swimlanes",
    wave: "Wave 43",
    category: "Micro & Dense",
    title: "CPU Execution Profile Swimlanes",
    summary: "ECharts custom-profile horizontal thread swimlanes with multiple execution spans per lane.",
    spec: {
      id: "profile-cpu-swimlanes",
      kind: "profile",
      title: "Render Frame CPU Profile",
      data: [
        { category: "Main Thread", start: 0, end: 14, group: "JS", name: "Hydrate" },
        { category: "Main Thread", start: 18, end: 36, group: "Layout", name: "Flexbox" },
        { category: "Worker #1", start: 4, end: 28, group: "Compute", name: "MarchingSquares" },
        { category: "GPU Queue", start: 22, end: 45, group: "Composite", name: "Rasterize" }
      ],
      x: { field: "category" },
      series: [
        {
          id: "end",
          mark: "profile",
          key: "end",
          lowKey: "start",
          highKey: "end",
          categoryKey: "group",
          unit: "ms",
          label: "Span"
        }
      ]
    }
  },
  {
    id: "errorbar-confidence",
    wave: "Wave 43",
    category: "Statistical & Financial",
    title: "Benchmark Latency with 95% Confidence Whiskers",
    summary: "ECharts custom-error-bar columns with upper/lower confidence interval whiskers and T-caps.",
    spec: {
      id: "errorbar-confidence",
      kind: "errorBar",
      errorPrimaryMark: "bar",
      title: "p50 Latency & 95% CI by Engine",
      data: [
        { engine: "Glimmer", mean: 18, low: 14, high: 23 },
        { engine: "Engine B", mean: 34, low: 27, high: 43 },
        { engine: "Engine C", mean: 49, low: 39, high: 61 },
        { engine: "Engine D", mean: 28, low: 22, high: 35 }
      ],
      x: { field: "engine" },
      series: [{ id: "mean", mark: "errorBar", key: "mean", lowKey: "low", highKey: "high", label: "Latency (ms)" }]
    }
  },
  {
    id: "profit-variable-width",
    wave: "Wave 43",
    category: "Statistical & Financial",
    title: "Variable-Width Segment Profit & Loss",
    summary: "ECharts custom-profit baseline bars encoding revenue volume along width and signed margin along height.",
    spec: {
      id: "profit-variable-width",
      kind: "profit",
      title: "Product Line Operating Profit vs Volume",
      data: [
        { segment: "Enterprise Cloud", profit: 42, volume: 320 },
        { segment: "Edge Runtime", profit: 24, volume: 180 },
        { segment: "Legacy On-Prem", profit: -16, volume: 140 },
        { segment: "AI Gateway", profit: 35, volume: 240 }
      ],
      x: { field: "segment" },
      series: [{ id: "profit", mark: "profit", key: "profit", sizeKey: "volume", label: "Profit ($M)" }]
    }
  },
  {
    id: "contour-density-isolines",
    wave: "Wave 44",
    category: "Statistical & Financial",
    title: "2D Marching-Squares Contour Isolines",
    summary: "ECharts v6 contour series rendering filled KDE/scalar field isobands and Marching-Squares isolines.",
    spec: {
      id: "contour-density-isolines",
      kind: "contour",
      contourLevels: 5,
      contourShowPoints: true,
      title: "Bimodal Cluster Density Contours",
      data: [
        { x: 18, y: 24, z: 32 },
        { x: 24, y: 28, z: 48 },
        { x: 28, y: 22, z: 44 },
        { x: 52, y: 55, z: 82 },
        { x: 58, y: 62, z: 96 },
        { x: 64, y: 58, z: 88 },
        { x: 40, y: 42, z: 54 },
        { x: 75, y: 30, z: 38 }
      ],
      x: { field: "x" },
      zField: "z",
      series: [{ id: "z", mark: "contour", key: "z", yField: "y", label: "Density" }]
    }
  },
  {
    id: "stage-sleep-timeline",
    wave: "Wave 44",
    category: "Micro & Dense",
    title: "Multi-Tier Sleep Stage Capsule Timeline",
    summary: "ECharts v6 stage series with horizontal rounded state capsules and S-curve transition connectors.",
    spec: {
      id: "stage-sleep-timeline",
      kind: "stage",
      title: "Overnight Sleep Architecture Stages",
      data: [
        { stage: "Awake", start: 0, end: 0.5 },
        { stage: "Core", start: 0.5, end: 2.0 },
        { stage: "Deep", start: 2.0, end: 3.4 },
        { stage: "REM", start: 3.4, end: 4.5 },
        { stage: "Core", start: 4.5, end: 6.2 },
        { stage: "REM", start: 6.2, end: 7.4 }
      ],
      x: { field: "stage" },
      series: [{ id: "end", mark: "stage", key: "end", lowKey: "start", highKey: "end", label: "Hours" }]
    }
  },
  {
    id: "segmented-donut-blocks",
    wave: "Wave 44",
    category: "Radial & Proportional",
    title: "Segmented Pill-Block Donut",
    summary: "ECharts v6 segmented-doughnut discrete radial pill blocks for progress and quota tracking.",
    spec: {
      id: "segmented-donut-blocks",
      kind: "segmentedDonut",
      segmentCount: 24,
      max: 100,
      centerLabel: "Quota Used",
      title: "GPU Cluster Quota",
      data: [{ name: "Quota Used", value: 78 }],
      x: { field: "name" },
      series: [{ id: "value", mark: "segmentedDonut", key: "value", categoryKey: "name", label: "Quota %" }]
    }
  },
  {
    id: "liquid-fill-reservoir",
    wave: "Wave 44",
    category: "Radial & Proportional",
    title: "Sinusoidal Wave Liquid Fill Gauge",
    summary: "ECharts liquidFill dual-wave gauge with contrast-inverted clipped percentage readout.",
    spec: {
      id: "liquid-fill-reservoir",
      kind: "liquidFill",
      liquidShape: "circle",
      max: 1,
      title: "Reservoir Storage Capacity",
      data: [{ label: "Capacity", value: 0.68 }],
      series: [{ id: "value", mark: "liquidFill", key: "value", label: "Fill Ratio" }]
    }
  },
  {
    id: "calendar-pie-activity",
    wave: "Wave 45",
    category: "Micro & Dense",
    title: "Calendar Matrix with Embedded Daily Pies",
    summary: "ECharts calendar-pie matrix embedding multi-slice proportional pie charts inside each calendar day cell.",
    spec: {
      id: "calendar-pie-activity",
      kind: "calendarPie",
      title: "Daily Engineering Allocation (2 Weeks)",
      data: Array.from({ length: 14 }, (_, idx) => ({
        date: `2026-03-${String(idx + 1).padStart(2, "0")}`,
        Coding: 4 + (idx % 3),
        Reviews: 1.5 + ((idx + 1) % 2),
        Design: 1 + (idx % 2)
      })),
      x: { field: "date" },
      series: [
        { id: "Coding", mark: "calendarPie", key: "Coding", label: "Coding" },
        { id: "Reviews", mark: "calendarPie", key: "Reviews", label: "Reviews" },
        { id: "Design", mark: "calendarPie", key: "Design", label: "Design" }
      ]
    }
  },
  {
    id: "cartesian-graph-dag",
    wave: "Wave 45",
    category: "Hierarchical & Flow",
    title: "Cartesian Grid Directed Graph",
    summary: "ECharts graph-cartesian-layout positioning directed DAG vertices on an X/Y coordinate grid.",
    spec: {
      id: "cartesian-graph-dag",
      kind: "cartesianGraph",
      title: "Data Pipeline Execution DAG",
      data: [],
      graph: {
        nodes: [
          { id: "ingest", label: "Ingest", x: 0, y: 2, group: "Source", value: 30 },
          { id: "clean", label: "Cleanse", x: 1, y: 3, group: "Transform", value: 24 },
          { id: "enrich", label: "Enrich", x: 1, y: 1, group: "Transform", value: 22 },
          { id: "join", label: "Join", x: 2, y: 2, group: "Transform", value: 28 },
          { id: "serve", label: "Serve API", x: 3, y: 2, group: "Sink", value: 35 }
        ],
        links: [
          { source: "ingest", target: "clean", value: 15 },
          { source: "ingest", target: "enrich", value: 15 },
          { source: "clean", target: "join", value: 14 },
          { source: "enrich", target: "join", value: 14 },
          { source: "join", target: "serve", value: 28 }
        ]
      },
      series: [{ id: "degree", mark: "cartesianGraph", key: "value", label: "Throughput" }]
    }
  },
  {
    id: "orthogonal-tree-architecture",
    wave: "Wave 45",
    category: "Hierarchical & Flow",
    title: "Orthogonal Elbow-Connector Tree",
    summary: "ECharts tree-polyline orthogonal right-angle hierarchy diagram with branch/leaf indicators.",
    spec: {
      id: "orthogonal-tree-architecture",
      kind: "orthogonalTree",
      layout: "horizontal",
      title: "Glimmer Package Architecture",
      data: [],
      hierarchyRoot: {
        name: "glimmercn",
        children: [
          {
            name: "primitives",
            children: [
              { name: "scale", value: 12 },
              { name: "layout", value: 24 }
            ]
          },
          {
            name: "digest",
            children: [
              { name: "validator", value: 16 },
              { name: "schema", value: 10 }
            ]
          },
          {
            name: "react",
            children: [
              { name: "cartesian", value: 20 },
              { name: "echarts", value: 39 }
            ]
          }
        ]
      },
      series: [{ id: "value", mark: "orthogonalTree", key: "value", label: "Modules" }]
    }
  },
  {
    id: "speedometer-gauge-telemetry",
    wave: "Wave 45",
    category: "Radial & Proportional",
    title: "240° Automotive Speedometer Gauge",
    summary: "ECharts gauge-speed 240° multi-zone bezel with major/minor radial ticks, tapered needle, and digital readout.",
    spec: {
      id: "speedometer-gauge-telemetry",
      kind: "speedometerGauge",
      min: 0,
      max: 240,
      title: "Inference Throughput Dial",
      data: [{ label: "Throughput", value: 176 }],
      series: [{ id: "value", mark: "speedometerGauge", key: "value", unit: "req/s", label: "Throughput" }]
    }
  },
  {
    id: "grade-gauge-rating",
    wave: "Wave 45",
    category: "Radial & Proportional",
    title: "Multi-Band Credit & Reliability Grade Gauge",
    summary: "ECharts gauge-grade 180° segmented D/C/B/A rating bands with needle pointer and active grade badge.",
    spec: {
      id: "grade-gauge-rating",
      kind: "gradeGauge",
      min: 0,
      max: 100,
      gradeBands: [
        { max: 40, label: "D" },
        { max: 65, label: "C" },
        { max: 85, label: "B" },
        { max: 100, label: "A" }
      ],
      title: "Security Posture Rating",
      data: [{ label: "Posture", value: 91 }],
      series: [{ id: "value", mark: "gradeGauge", key: "value", label: "Score" }]
    }
  },
  {
    id: "map3d-extruded-regions",
    wave: "Wave 46",
    category: "3D & Spatial",
    title: "3D Extruded Prism Choropleth Map",
    summary: "ECharts-GL map3D extruded regional prisms encoding metric intensity via 3D elevation and color.",
    spec: {
      id: "map3d-extruded-regions",
      kind: "map3d",
      yawDeg: -28,
      pitchDeg: 34,
      title: "Regional Cloud Capacity (3D Map)",
      data: [
        { code: "NA", value: 420 },
        { code: "EU", value: 350 },
        { code: "AS", value: 490 },
        { code: "SA", value: 165 },
        { code: "AF", value: 130 },
        { code: "OC", value: 190 }
      ],
      x: { field: "code" },
      series: [{ id: "value", mark: "map3d", key: "value", label: "Capacity (MW)" }]
    }
  },
  {
    id: "polygons3d-urban-blocks",
    wave: "Wave 46",
    category: "3D & Spatial",
    title: "3D Extruded Urban Footprint Prisms",
    summary: "ECharts-GL polygons3D arbitrary 2D footprint polygons extruded to 3D building prisms with directional wall shading.",
    spec: {
      id: "polygons3d-urban-blocks",
      kind: "polygons3d",
      zField: "height",
      yawDeg: -36,
      pitchDeg: 30,
      title: "Campus Energy Footprint Blocks",
      polygons3d: [
        {
          id: "tower-a",
          label: "Tower A",
          vertices: [
            [10, 12],
            [34, 12],
            [34, 36],
            [10, 36]
          ],
          height: 145,
          category: "Commercial"
        },
        {
          id: "hub-b",
          label: "Data Hub B",
          vertices: [
            [46, 16],
            [78, 14],
            [82, 42],
            [48, 40]
          ],
          height: 92,
          category: "Compute"
        },
        {
          id: "spire-c",
          label: "Spire C",
          vertices: [
            [24, 52],
            [56, 52],
            [52, 84],
            [20, 80]
          ],
          height: 185,
          category: "Mixed-Use"
        }
      ],
      data: [
        { label: "Tower A", height: 145 },
        { label: "Data Hub B", height: 92 },
        { label: "Spire C", height: 185 }
      ],
      x: { field: "label" },
      series: [{ id: "height", mark: "polygons3d", key: "height", label: "Height (m)" }]
    }
  },
  {
    id: "graph3d-cluster-topology",
    wave: "Wave 46",
    category: "3D & Spatial",
    title: "3D Force-Directed Service Mesh Topology",
    summary: "ECharts-GL graphGL 3D force-directed network with Fibonacci-seeded 3D layout and depth-sorted spheres.",
    spec: {
      id: "graph3d-cluster-topology",
      kind: "graph3d",
      yawDeg: -34,
      pitchDeg: 25,
      title: "3D Microservice Mesh Topology",
      data: [],
      graph: {
        nodes: [
          { id: "gw", label: "API Gateway", group: "Edge", value: 40 },
          { id: "auth", label: "Auth Service", group: "Core", value: 28 },
          { id: "router", label: "Model Router", group: "Core", value: 34 },
          { id: "gpu-a", label: "GPU Worker A", group: "Compute", value: 24 },
          { id: "gpu-b", label: "GPU Worker B", group: "Compute", value: 24 },
          { id: "kv", label: "KV Cache", group: "Storage", value: 30 }
        ],
        links: [
          { source: "gw", target: "auth", value: 20 },
          { source: "gw", target: "router", value: 35 },
          { source: "router", target: "gpu-a", value: 18 },
          { source: "router", target: "gpu-b", value: 17 },
          { source: "gpu-a", target: "kv", value: 15 },
          { source: "gpu-b", target: "kv", value: 15 }
        ]
      },
      series: [{ id: "value", mark: "graph3d", key: "value", label: "QPS" }]
    }
  },
  {
    id: "topojson-equal-earth",
    wave: "Wave 52",
    category: "3D & Spatial",
    title: "Equal Earth TopoJSON Sovereign Cloud Regions",
    summary: "Zero-DOM TopoJSON quantized arc stitching projected onto Equal Earth equal-area cartography.",
    spec: {
      id: "topojson-equal-earth",
      kind: "map",
      title: "Equal Earth TopoJSON Cloud Adoption",
      projection: "equalEarth",
      topologyObject: "regions",
      topology: {
        type: "Topology",
        transform: { scale: [1, 1], translate: [0, 0] },
        arcs: [
          [
            [-125, 48],
            [50, 0],
            [0, -22],
            [-50, 0],
            [0, 22]
          ],
          [
            [-10, 56],
            [45, 0],
            [0, -20],
            [-45, 0],
            [0, 20]
          ],
          [
            [72, 46],
            [68, 0],
            [0, -28],
            [-68, 0],
            [0, 28]
          ],
          [
            [-75, -8],
            [38, 0],
            [0, -28],
            [-38, 0],
            [0, 28]
          ]
        ],
        objects: {
          regions: {
            type: "GeometryCollection",
            geometries: [
              { type: "Polygon", id: "US-WEST", properties: { code: "US-WEST", name: "North America" }, arcs: [[0]] },
              { type: "Polygon", id: "EU-CORE", properties: { code: "EU-CORE", name: "Europe" }, arcs: [[1]] },
              { type: "Polygon", id: "APAC-EAST", properties: { code: "APAC-EAST", name: "Asia Pacific" }, arcs: [[2]] },
              { type: "Polygon", id: "LATAM-SOUTH", properties: { code: "LATAM-SOUTH", name: "South America" }, arcs: [[3]] }
            ]
          }
        }
      },
      data: [
        { code: "US-WEST", value: 94 },
        { code: "EU-CORE", value: 82 },
        { code: "APAC-EAST", value: 76 },
        { code: "LATAM-SOUTH", value: 58 }
      ],
      x: { field: "code" },
      series: [{ id: "value", mark: "choropleth", key: "value", label: "Adoption Score" }]
    }
  },
  {
    id: "dag-ml-pipeline",
    wave: "Wave 58",
    category: "Hierarchical & Flow",
    title: "Sugiyama Layered ML Training & Deployment DAG",
    summary: "Acyclic execution pipeline with Sugiyama barycentric crossing minimization, status badges, and GraphTopologyDigest.",
    spec: {
      id: "dag-ml-pipeline",
      kind: "dag",
      dagOrientation: "horizontal",
      title: "LLM Post-Training & Evaluation DAG",
      data: [],
      graph: {
        nodes: [
          { id: "ingest", label: "Corpus Ingest", status: "ok", durationMs: 1420, value: 14 },
          { id: "dedup", label: "MinHash Dedup", status: "ok", durationMs: 3180, value: 32 },
          { id: "sft", label: "SFT Finetune", status: "ok", durationMs: 8400, value: 84 },
          { id: "reward", label: "Reward Model", status: "ok", durationMs: 4250, value: 43 },
          { id: "dpo", label: "DPO Alignment", status: "running", durationMs: 6100, value: 61 },
          { id: "eval", label: "Safety & ROC Eval", status: "warning", durationMs: 1950, value: 20 },
          { id: "canary", label: "Canary Deploy", status: "ok", durationMs: 890, value: 9 }
        ],
        links: [
          { source: "ingest", target: "dedup", value: 10 },
          { source: "dedup", target: "sft", value: 10 },
          { source: "dedup", target: "reward", value: 8 },
          { source: "sft", target: "dpo", value: 10 },
          { source: "reward", target: "dpo", value: 8 },
          { source: "dpo", target: "eval", value: 10 },
          { source: "eval", target: "canary", value: 10 }
        ]
      },
      series: [{ id: "duration", mark: "dag", key: "value", label: "Stage Weight" }]
    }
  },
  {
    id: "roc-pr-classifier",
    wave: "Wave 65",
    category: "Statistical & Financial",
    title: "Fraud Classifier ROC & Precision-Recall Curves",
    summary: "Dual ROC + PR evaluation curves with trapezoidal AUC shading, chance baseline, and optimal F1 threshold marker.",
    spec: {
      id: "roc-pr-classifier",
      kind: "rocPr",
      rocMode: "both",
      title: "Fraud Detection Model ROC & PR Curves",
      data: [
        { label: 1, score: 0.97 },
        { label: 1, score: 0.93 },
        { label: 1, score: 0.89 },
        { label: 0, score: 0.84 },
        { label: 1, score: 0.81 },
        { label: 1, score: 0.76 },
        { label: 0, score: 0.71 },
        { label: 1, score: 0.68 },
        { label: 1, score: 0.62 },
        { label: 0, score: 0.54 },
        { label: 1, score: 0.49 },
        { label: 0, score: 0.42 },
        { label: 0, score: 0.35 },
        { label: 1, score: 0.29 },
        { label: 0, score: 0.22 },
        { label: 0, score: 0.16 },
        { label: 0, score: 0.11 },
        { label: 0, score: 0.05 }
      ],
      x: { field: "label" },
      series: [{ id: "score", mark: "rocPr", key: "score", categoryKey: "label", label: "Predicted Probability" }]
    }
  },
  {
    id: "calibration-reliability",
    wave: "Wave 65",
    category: "Statistical & Financial",
    title: "Probability Calibration & Reliability Diagram",
    summary: "Empirical positive rate vs predicted probability across quantile/uniform bins with 45° ideal line, Brier score, and ECE.",
    spec: {
      id: "calibration-reliability",
      kind: "calibration",
      calibrationBins: 5,
      title: "Churn Probability Calibration Curve",
      data: [
        { label: 0, score: 0.06 },
        { label: 0, score: 0.11 },
        { label: 0, score: 0.15 },
        { label: 1, score: 0.18 },
        { label: 0, score: 0.24 },
        { label: 0, score: 0.29 },
        { label: 1, score: 0.34 },
        { label: 0, score: 0.38 },
        { label: 1, score: 0.46 },
        { label: 0, score: 0.51 },
        { label: 1, score: 0.57 },
        { label: 0, score: 0.59 },
        { label: 1, score: 0.66 },
        { label: 1, score: 0.72 },
        { label: 0, score: 0.75 },
        { label: 1, score: 0.79 },
        { label: 1, score: 0.86 },
        { label: 1, score: 0.91 },
        { label: 1, score: 0.95 },
        { label: 1, score: 0.98 }
      ],
      x: { field: "label" },
      series: [{ id: "score", mark: "calibration", key: "score", categoryKey: "label", label: "Predicted Score" }]
    }
  },
  {
    id: "confusion-matrix-eval",
    wave: "Wave 65",
    category: "Statistical & Financial",
    title: "Intent Classifier 4-Class Confusion Matrix",
    summary: "Row-normalized multi-class confusion matrix with diagonal recall contrast, raw counts, overall accuracy, and macro-F1.",
    spec: {
      id: "confusion-matrix-eval",
      kind: "confusionMatrix",
      confusionNormalize: "row",
      classLabels: ["Billing", "Technical", "Security", "Account"],
      title: "Support Triage Intent Confusion Matrix",
      data: [
        { actual: "Billing", predicted: "Billing", count: 142 },
        { actual: "Billing", predicted: "Technical", count: 6 },
        { actual: "Billing", predicted: "Security", count: 2 },
        { actual: "Billing", predicted: "Account", count: 10 },
        { actual: "Technical", predicted: "Billing", count: 5 },
        { actual: "Technical", predicted: "Technical", count: 168 },
        { actual: "Technical", predicted: "Security", count: 11 },
        { actual: "Technical", predicted: "Account", count: 4 },
        { actual: "Security", predicted: "Billing", count: 1 },
        { actual: "Security", predicted: "Technical", count: 8 },
        { actual: "Security", predicted: "Security", count: 129 },
        { actual: "Security", predicted: "Account", count: 3 },
        { actual: "Account", predicted: "Billing", count: 9 },
        { actual: "Account", predicted: "Technical", count: 4 },
        { actual: "Account", predicted: "Security", count: 2 },
        { actual: "Account", predicted: "Account", count: 136 }
      ],
      x: { field: "actual" },
      series: [{ id: "count", mark: "confusionMatrix", key: "count", yField: "predicted", label: "Predictions" }]
    }
  },
  {
    id: "horizon-fleet-cpu",
    wave: "Wave 69",
    category: "Micro & Dense",
    title: "Multi-Strip Horizon Telemetry (CPU Δ% from Baseline)",
    summary: "Compact 3-band folded horizon strips comparing positive and negative CPU baseline deviations across microservice pools.",
    spec: {
      id: "horizon-fleet-cpu",
      kind: "horizon",
      horizonBands: 3,
      horizonBaseline: 0,
      title: "Fleet CPU Deviation from Baseline (%)",
      data: [
        { time: "10:00", apiGateway: 6, llmRouter: 18, vectorDb: -12, billingSync: -4 },
        { time: "10:05", apiGateway: 14, llmRouter: 34, vectorDb: -18, billingSync: 3 },
        { time: "10:10", apiGateway: 28, llmRouter: 52, vectorDb: -9, billingSync: 8 },
        { time: "10:15", apiGateway: 41, llmRouter: 61, vectorDb: 11, billingSync: -6 },
        { time: "10:20", apiGateway: 19, llmRouter: 44, vectorDb: 24, billingSync: -15 },
        { time: "10:25", apiGateway: -8, llmRouter: 22, vectorDb: 15, billingSync: -21 },
        { time: "10:30", apiGateway: -14, llmRouter: 9, vectorDb: -5, billingSync: -9 },
        { time: "10:35", apiGateway: 5, llmRouter: 15, vectorDb: -16, billingSync: 4 }
      ],
      x: { field: "time" },
      series: [
        { id: "apiGateway", mark: "horizon", key: "apiGateway", label: "API Gateway" },
        { id: "llmRouter", mark: "horizon", key: "llmRouter", label: "LLM Router" },
        { id: "vectorDb", mark: "horizon", key: "vectorDb", label: "Vector DB" },
        { id: "billingSync", mark: "horizon", key: "billingSync", label: "Billing Sync" }
      ]
    }
  },
  {
    id: "event-strip-incidents",
    wave: "Wave 69",
    category: "Micro & Dense",
    title: "Multi-Lane Incident & Deployment Event Strip",
    summary: "Categorical SRE timeline strip encoding deployments, warnings, and critical outage spans across service lanes.",
    spec: {
      id: "event-strip-incidents",
      kind: "eventStrip",
      eventEndField: "end",
      eventSeverityField: "severity",
      title: "Production Incident & Deploy Timeline (Min)",
      data: [
        { start: 2, end: 5, lane: "api-gateway", severity: "info", label: "Canary Deploy v2.14" },
        { start: 12, end: 26, lane: "llm-router", severity: "critical", label: "Upstream 429 Saturation" },
        { start: 15, end: 29, lane: "api-gateway", severity: "warning", label: "Retry Queue Backpressure" },
        { start: 24, end: 27, lane: "llm-router", severity: "info", label: "Failover Pool Activated" },
        { start: 32, end: 45, lane: "vector-db", severity: "ok", label: "Index Compaction Healthy" },
        { start: 48, end: 56, lane: "payments", severity: "ok", label: "SLO Burn Normalized" }
      ],
      x: { field: "start", unit: "min" },
      series: [{ id: "start", mark: "eventStrip", key: "start", yField: "lane", label: "Event Start" }]
    }
  },
  {
    id: "quantile-heatmap-latency",
    wave: "Wave 70",
    category: "Statistical & Financial",
    title: "Tail-Latency Log Quantile Heatmap (p50 / p95 / p99)",
    summary: "Logarithmic latency bucket density heatmap overlaid with continuous p50, p95, and p99 tail percentile trajectories.",
    spec: {
      id: "quantile-heatmap-latency",
      kind: "quantileHeatmap",
      quantileBuckets: 10,
      quantileScale: "log",
      title: "Inference Gateway Latency Distribution (ms)",
      data: [
        { time: "10:00", latency: 18, count: 420 },
        { time: "10:00", latency: 45, count: 95 },
        { time: "10:00", latency: 160, count: 12 },
        { time: "10:05", latency: 22, count: 410 },
        { time: "10:05", latency: 62, count: 110 },
        { time: "10:05", latency: 240, count: 18 },
        { time: "10:10", latency: 35, count: 360 },
        { time: "10:10", latency: 140, count: 145 },
        { time: "10:10", latency: 580, count: 42 },
        { time: "10:15", latency: 28, count: 390 },
        { time: "10:15", latency: 92, count: 120 },
        { time: "10:15", latency: 390, count: 24 },
        { time: "10:20", latency: 19, count: 440 },
        { time: "10:20", latency: 48, count: 88 },
        { time: "10:20", latency: 175, count: 10 }
      ],
      x: { field: "time" },
      series: [{ id: "latency", mark: "quantileHeatmap", key: "latency", sizeKey: "count", unit: "ms", label: "Latency" }]
    }
  },
  {
    id: "slo-burn-checkout",
    wave: "Wave 70",
    category: "Statistical & Financial",
    title: "99.9% SLO Error-Budget Burn & Alert Multiples",
    summary: "Dual-view SRE error-budget burn-down (100% -> 0% remaining budget) paired with 6x slow-burn and 14.4x fast-burn alert thresholds.",
    spec: {
      id: "slo-burn-checkout",
      kind: "sloBurn",
      sloTarget: 0.999,
      fastBurnThreshold: 14.4,
      slowBurnThreshold: 6,
      title: "Checkout API 99.9% SLO Burn-Down",
      data: [
        { time: "00:00", errorRate: 0.0003, total: 80_000 },
        { time: "04:00", errorRate: 0.0005, total: 85_000 },
        { time: "08:00", errorRate: 0.0024, total: 110_000 },
        { time: "12:00", errorRate: 0.0162, total: 125_000 },
        { time: "16:00", errorRate: 0.0074, total: 115_000 },
        { time: "20:00", errorRate: 0.0008, total: 90_000 }
      ],
      x: { field: "time" },
      series: [{ id: "errorRate", mark: "sloBurn", key: "errorRate", sizeKey: "total", label: "Error Rate" }]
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
