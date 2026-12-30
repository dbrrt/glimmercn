import React from "react";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  BulletChart,
  Chart,
  DonutChart,
  Grid,
  Legend,
  LineChart,
  LineSeries,
  RadarChart,
  ReferenceLine,
  SankeyChart,
  Sparkline,
  StreamingChart,
  Tooltip,
  TreemapChart,
  XAxis,
  YAxis,
  createTypedChart,
  extractChartSpec
} from "@glimmercn/react";
import { getPreviewFixture, type ChartDigest } from "@glimmercn/digest";

afterEach(() => {
  cleanup();
});

const SAMPLE_METRICS = [
  { month: "Jan", revenue: 120_000, cost: 80_000 },
  { month: "Feb", revenue: 145_000, cost: 84_000 },
  { month: "Mar", revenue: 170_000, cost: 89_000 }
] as const;

describe("@glimmercn/react", () => {
  it("renders identical SVG geometry, data-glimmer-* selectors, and ChartDigest between TSX and <Chart spec>", () => {
    const tsxEl = (
      <LineChart id="parity-test" data={SAMPLE_METRICS} title="Revenue vs Cost" width={640} height={320}>
        <Grid />
        <XAxis field="month" />
        <YAxis unit="USD" format="currency-compact" />
        <LineSeries field="revenue" label="Revenue" curve="monotoneX" showDots />
        <LineSeries field="cost" label="Operating Cost" curve="monotoneX" strokeDasharray="4 4" />
        <ReferenceLine y={100_000} label="Break-even" />
        <Tooltip />
        <Legend />
      </LineChart>
    );

    const extractedSpec = extractChartSpec(tsxEl);
    expect(extractedSpec).not.toBeNull();
    expect(extractedSpec?.series.length).toBe(2);

    const tsxRender = render(tsxEl);
    const tsxRoot = tsxRender.container.querySelector("[data-glimmer-chart='parity-test']")!;
    expect(tsxRoot.getAttribute("data-glimmer-kind")).toBe("cartesian");
    expect(tsxRoot.getAttribute("data-glimmer-status")).toBe("ready");

    const tsxPaths = [...tsxRender.container.querySelectorAll("[data-glimmer-role='series'] path")].map((p) =>
      p.getAttribute("d")
    );
    const tsxDigestEl = tsxRender.container.querySelector("script[type='application/glimmer+json']")!;
    const tsxDigest = JSON.parse(tsxDigestEl.textContent ?? "{}") as ChartDigest;
    expect(tsxDigest.series[0]?.max?.y).toBe(170_000);
    cleanup();

    const specRender = render(<Chart spec={extractedSpec!} width={640} height={320} />);
    const specPaths = [...specRender.container.querySelectorAll("[data-glimmer-role='series'] path")].map((p) =>
      p.getAttribute("d")
    );
    const specDigestEl = specRender.container.querySelector("script[type='application/glimmer+json']")!;
    const specDigest = JSON.parse(specDigestEl.textContent ?? "{}") as ChartDigest;

    expect(specPaths).toEqual(tsxPaths);
    expect(specDigest.caption).toBe(tsxDigest.caption);
    expect(specDigest.series).toEqual(tsxDigest.series);
  });

  it("supports WCAG roving keyboard focus, ARIA live announcements, and interactive legend toggling", () => {
    const Typed = createTypedChart<(typeof SAMPLE_METRICS)[number]>();
    const { container } = render(
      <Typed.LineChart id="a11y-chart" data={SAMPLE_METRICS} title="Keyboard Chart" width={600} height={300}>
        <Typed.XAxis field="month" />
        <Typed.YAxis format="compact" />
        <Typed.LineSeries field="revenue" label="Revenue" />
        <Typed.LineSeries field="cost" label="Cost" />
        <Typed.Tooltip />
        <Typed.Legend />
      </Typed.LineChart>
    );

    const svg = container.querySelector("svg")!;
    expect(svg.getAttribute("role")).toBe("graphics-document");
    expect(svg.getAttribute("aria-roledescription")).toBe("chart");

    const chartRoot = container.querySelector("[data-glimmer-chart='a11y-chart']")!;
    fireEvent.keyDown(chartRoot, { key: "ArrowRight" });

    const liveStatus = container.querySelector("[role='status']")!;
    expect(liveStatus.textContent).toContain("Jan");
    expect(liveStatus.textContent).toContain("Revenue");

    fireEvent.keyDown(chartRoot, { key: "End" });
    expect(liveStatus.textContent).toContain("Mar");

    // Toggle 'cost' series off via interactive legend button
    const costLegendBtn = container.querySelector("[data-glimmer-legend-item='cost']")!;
    expect(costLegendBtn.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(costLegendBtn);
    expect(costLegendBtn.getAttribute("aria-pressed")).toBe("false");
    expect(container.querySelector("[data-glimmer-series='cost']")).toBeNull();

    fireEvent.keyDown(chartRoot, { key: "Escape" });
    expect(liveStatus.textContent).toBe("");
  });

  it("renders self-healing diagnostic callout on invalid field key and clean empty state on 0 rows", () => {
    const diagFixture = getPreviewFixture("diagnostic-self-healing")!;
    const { container } = render(<Chart spec={diagFixture.spec} width={600} height={280} />);

    const root = container.querySelector("[data-glimmer-chart]")!;
    expect(root.getAttribute("data-glimmer-status")).toBe("degraded");
    const alert = container.querySelector("[data-glimmer-role='diagnostic-banner']")!;
    expect(alert.textContent).toContain("GLIMMER_MISSING_FIELD_KEY");
    expect(alert.textContent).toContain("totalRevenue");
    cleanup();

    const empty = render(<LineChart id="empty-test" data={[]} width={500} height={240} />);
    expect(
      empty.container.querySelector("[data-glimmer-chart='empty-test']")?.getAttribute("data-glimmer-status")
    ).toBe("empty");
    expect(empty.container.querySelector("[data-glimmer-role='empty-state']")?.textContent).toContain(
      "No data"
    );
  });

  it("renders Donut, Radar, Treemap, Sankey, Sparkline, Bullet, and StreamingChart cleanly", () => {
    const donut = getPreviewFixture("donut-traffic-share")!;
    const radar = getPreviewFixture("radar-model-eval")!;
    const treemap = getPreviewFixture("treemap-bundle-budget")!;
    const sankey = getPreviewFixture("sankey-energy-flow")!;
    const bullet = getPreviewFixture("bullet-slo-attainment")!;

    for (const fx of [donut, radar, treemap, sankey, bullet]) {
      const r = render(<Chart spec={fx.spec} width={640} height={320} />);
      const root = r.container.querySelector("[data-glimmer-chart]")!;
      expect(root.getAttribute("data-glimmer-status")).toBe("ready");
      expect(r.container.querySelectorAll("[data-glimmer-role='datum']").length).toBeGreaterThan(0);
      cleanup();
    }

    const sp = render(
      <Sparkline data={[{ v: 10 }, { v: 25 }, { v: 19 }, { v: 34 }]} field="v" width={180} height={48} />
    );
    expect(sp.container.querySelector("[data-glimmer-kind='sparkline']")).not.toBeNull();
    cleanup();

    const stream = render(
      <StreamingChart
        partialJson={`{"kind":"cartesian","title":"Live Stream","data":[{"x":"A","y":10},{"x":"B","y":20}],"x":{"field":"x"},"series":[{"mark":"line","key":"y"`}
        width={480}
        height={240}
      />
    );
    expect(stream.container.querySelector("[data-glimmer-streaming='partial']")).not.toBeNull();
    expect(stream.container.querySelectorAll("[data-glimmer-role='datum']").length).toBe(2);

    // Unused direct imports check
    expect(typeof DonutChart).toBe("function");
    expect(typeof RadarChart).toBe("function");
    expect(typeof TreemapChart).toBe("function");
    expect(typeof SankeyChart).toBe("function");
    expect(typeof BulletChart).toBe("function");
  });
});
