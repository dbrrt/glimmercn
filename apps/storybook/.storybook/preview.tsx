import React, { useEffect, useRef, useState } from "react";
import type { Preview } from "@storybook/react-vite";
import { estimateTokenCount, type ChartDigest } from "@glimmercn/digest";

type GlimmerTheme = "light" | "dark" | "high-contrast" | "cvd-safe";

const SURFACE_BY_THEME: Record<GlimmerTheme, { bg: string; fg: string; border: string }> = {
  light: { bg: "#f8fafc", fg: "#0f172a", border: "#e2e8f0" },
  dark: { bg: "#090d16", fg: "#f1f5f9", border: "#1e293b" },
  "high-contrast": { bg: "#000000", fg: "#ffffff", border: "#52525b" },
  "cvd-safe": { bg: "#f8fafc", fg: "#0f172a", border: "#cbd5e1" }
};

function DigestTelemetryWrapper(props: {
  readonly theme: GlimmerTheme;
  readonly showTelemetry: boolean;
  readonly children: React.ReactNode;
}): React.ReactElement {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const lastDigestKeyRef = useRef<string>("");
  const [digests, setDigests] = useState<readonly ChartDigest[]>([]);
  const surface = SURFACE_BY_THEME[props.theme] ?? SURFACE_BY_THEME.light;

  useEffect(() => {
    if (!props.showTelemetry) {
      if (lastDigestKeyRef.current !== "") {
        lastDigestKeyRef.current = "";
        setDigests([]);
      }
      return;
    }
    const el = hostRef.current;
    if (!el) return;
    const scripts = el.querySelectorAll("script[data-glimmer-digest]");
    const rawParts: string[] = [];
    const parsed: ChartDigest[] = [];
    scripts.forEach((node) => {
      try {
        const raw = node.textContent ?? "";
        if (raw) {
          rawParts.push(raw);
          parsed.push(JSON.parse(raw) as ChartDigest);
        }
      } catch {
        // ignore
      }
    });
    const key = rawParts.join("\n");
    if (key !== lastDigestKeyRef.current) {
      lastDigestKeyRef.current = key;
      setDigests(parsed);
    }
  });

  const primary = digests[0];

  return (
    <div
      style={{
        background: surface.bg,
        color: surface.fg,
        padding: 20,
        borderRadius: 12,
        border: `1px solid ${surface.border}`,
        fontFamily:
          "ui-sans-serif, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif"
      }}
    >
      <div ref={hostRef}>{props.children}</div>

      {props.showTelemetry && primary ? (
        <details
          open
          style={{
            marginTop: 14,
            padding: "10px 12px",
            borderRadius: 8,
            border: `1px solid ${surface.border}`,
            fontSize: 12,
            lineHeight: 1.45
          }}
        >
          <summary style={{ cursor: "pointer", fontWeight: 600 }}>
            AI-Agent ChartDigest Telemetry ({digests.length > 1 ? `${digests.length} charts · ` : ""}
            status={primary.status} · ≈{estimateTokenCount(JSON.stringify(primary))} tokens)
          </summary>
          <p style={{ margin: "8px 0", opacity: 0.9 }}>{primary.caption}</p>
          <pre
            style={{
              margin: 0,
              padding: 10,
              borderRadius: 6,
              background: "rgba(15, 23, 42, 0.08)",
              overflowX: "auto",
              fontSize: 11,
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
            }}
          >
            {JSON.stringify(primary, null, 2)}
          </pre>
        </details>
      ) : null}
    </div>
  );
}

const preview: Preview = {
  tags: ["autodocs"],
  globalTypes: {
    glimmerTheme: {
      name: "Theme",
      description: "Glimmer perceptual OKLCH & accessibility theme",
      defaultValue: "light",
      toolbar: {
        icon: "paintbrush",
        items: [
          { value: "light", title: "Light (OKLCH)" },
          { value: "dark", title: "Dark (OKLCH)" },
          { value: "high-contrast", title: "High Contrast (WCAG AAA)" },
          { value: "cvd-safe", title: "CVD-Safe (Okabe-Ito / Paul Tol)" }
        ],
        dynamicTitle: true
      }
    },
    agentTelemetry: {
      name: "AI Digest",
      description: "Toggle live embedded ChartDigest JSON inspector below stories",
      defaultValue: "hide",
      toolbar: {
        icon: "cpu",
        items: [
          { value: "hide", title: "Chart Only" },
          { value: "show", title: "Show AI ChartDigest X-Ray" }
        ],
        dynamicTitle: true
      }
    }
  },
  decorators: [
    (Story, context) => {
      const globalTheme = (context.globals.glimmerTheme as GlimmerTheme | undefined) ?? "light";
      const activeTheme = (context.args?.theme as GlimmerTheme | undefined) ?? globalTheme;
      const showTelemetry = context.globals.agentTelemetry === "show";

      return (
        <DigestTelemetryWrapper theme={activeTheme} showTelemetry={showTelemetry}>
          <Story args={{ ...context.args, theme: activeTheme }} />
        </DigestTelemetryWrapper>
      );
    }
  ],
  parameters: {
    controls: {
      expanded: true,
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i
      }
    },
    options: {
      storySort: {
        order: [
          "Overview",
          "Cartesian",
          [
            "LineChart",
            "AreaChart",
            "BarChart",
            "ScatterChart",
            "ComposedChart"
          ],
          "Statistical & Financial",
          [
            "HistogramChart",
            "BoxPlotChart",
            "CandlestickChart",
            "WaterfallChart",
            "HeatmapChart"
          ],
          "Radial & Proportional",
          [
            "PieChart & DonutChart",
            "RadarChart",
            "RadialBarChart",
            "FunnelChart"
          ],
          "Hierarchical & Flow",
          [
            "TreemapChart",
            "SunburstChart",
            "SankeyChart"
          ],
          "Micro & Multi-Chart",
          [
            "Sparkline",
            "BulletChart",
            "FacetGrid",
            "DashboardGrid"
          ],
          "AI-Agent & Declarative Spec",
          [
            "Universal Chart Spec",
            "Self-Healing Diagnostics",
            "StreamingChart"
          ]
        ]
      }
    }
  }
};

export default preview;
