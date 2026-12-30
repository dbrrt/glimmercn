import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  computeChartDigest,
  estimateTokenCount,
  formatDigestMarkdown,
  specToTsx,
  type ChartDigest,
  type ChartSpec
} from "@glimmercn/digest";
import { PREVIEW_FIXTURES, getPreviewFixture } from "@glimmercn/digest/fixtures";
import { Chart } from "@glimmercn/react";
import { renderBrailleChart } from "./braille.js";

export interface PreviewOptions {
  readonly fixtureId?: string;
  readonly width?: number;
  readonly height?: number;
  readonly cols?: number;
  readonly rows?: number;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
}

export interface PreviewMetrics {
  readonly renderMs: number;
  readonly svgBytes: number;
  readonly digestTokensEst: number;
  readonly domNodeCount: number;
}

export interface PreviewSnapshot {
  readonly fixtureId: string;
  readonly html: string;
  readonly svg: string;
  readonly braille: string;
  readonly digest: ChartDigest;
  readonly markdown: string;
  readonly tsx: string;
  readonly metrics: PreviewMetrics;
}

function nowMs(): number {
  return typeof performance !== "undefined" && typeof performance.now === "function"
    ? performance.now()
    : Date.now();
}

function utf8ByteLength(input: string): number {
  if (typeof TextEncoder !== "undefined") {
    return new TextEncoder().encode(input).byteLength;
  }
  return input.length;
}

/**
 * Extracts the standalone `<svg xmlns="http://www.w3.org/2000/svg" ...>...</svg>` markup
 * from a server-rendered Glimmer HTML string.
 */
export function extractSvgFromHtml(html: string): string {
  const match = /<svg\b[\s\S]*?<\/svg>/i.exec(html);
  return match ? match[0] : "";
}

/**
 * Extracts all embedded `<script type="application/glimmer+json" data-glimmer-digest="...">`
 * JSON telemetry blocks from an HTML or DOM string.
 */
export function extractDigestsFromHtml(html: string): ChartDigest[] {
  const results: ChartDigest[] = [];
  const pattern = /<script\b[^>]*\bdata-glimmer-digest=(?:"[^"]*"|'[^']*'|[^\s>]+)[^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null = null;
  while ((match = pattern.exec(html)) !== null) {
    const raw = (match[1] ?? "").trim();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as ChartDigest;
      if (parsed && typeof parsed === "object" && "schemaVersion" in parsed) {
        results.push(parsed);
      }
    } catch {
      // Ignore malformed script content
    }
  }
  return results;
}

/**
 * Extracts the first `ChartDigest` embedded in an HTML string, or `null` if none exists.
 */
export function extractDigestFromHtml(html: string): ChartDigest | null {
  const all = extractDigestsFromHtml(html);
  return all[0] ?? null;
}

function countDomNodes(markup: string): number {
  const matches = markup.match(/<[a-zA-Z][^/!>]*>/g);
  return matches ? matches.length : 0;
}

/**
 * Renders any `ChartSpec` headlessly (zero browser dependency) into deterministic SSR SVG,
 * 2x4 Unicode Braille plot, `ChartDigest` JSON, Markdown table summary, and TSX code.
 */
export function previewSpec<T = Record<string, unknown>>(
  spec: ChartSpec<T>,
  opts?: PreviewOptions
): PreviewSnapshot {
  const width = opts?.width ?? spec.width ?? 720;
  const height = opts?.height ?? spec.height ?? 360;
  const themedSpec: ChartSpec<T> = {
    ...spec,
    width,
    height,
    theme: opts?.theme ?? spec.theme ?? "light"
  };

  const t0 = nowMs();
  const html = renderToStaticMarkup(
    React.createElement(Chart<T>, {
      spec: themedSpec,
      width,
      height
    })
  );
  const renderMs = Number((nowMs() - t0).toFixed(2));

  const svg = extractSvgFromHtml(html);
  const digest = extractDigestFromHtml(html) ?? computeChartDigest(themedSpec);
  const braille = renderBrailleChart(themedSpec, {
    cols: opts?.cols ?? 54,
    rows: opts?.rows ?? 12
  });
  const markdown = formatDigestMarkdown(digest);
  const tsx = specToTsx(themedSpec);

  const fixtureId = opts?.fixtureId ?? spec.id ?? digest.chartId;
  const metrics: PreviewMetrics = {
    renderMs,
    svgBytes: utf8ByteLength(svg),
    digestTokensEst: estimateTokenCount(JSON.stringify(digest)),
    domNodeCount: countDomNodes(html)
  };

  return {
    fixtureId,
    html,
    svg,
    braille,
    digest,
    markdown,
    tsx,
    metrics
  };
}

/**
 * Renders a registered multi-wave preview fixture by ID.
 */
export function previewFixture(
  fixtureId: string,
  opts?: Omit<PreviewOptions, "fixtureId">
): PreviewSnapshot {
  const fixture = getPreviewFixture(fixtureId);
  if (!fixture) {
    const validIds = PREVIEW_FIXTURES.map((f) => f.id).join(", ");
    throw new Error(`Unknown Glimmer preview fixture '${fixtureId}'. Available fixtures: ${validIds}`);
  }
  return previewSpec(fixture.spec, {
    ...opts,
    fixtureId: fixture.id
  });
}
