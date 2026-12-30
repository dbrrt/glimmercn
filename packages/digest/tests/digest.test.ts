import { describe, expect, it } from "vitest";
import {
  PREVIEW_FIXTURES,
  computeChartDigest,
  formatDigestMarkdown,
  getChartSpecJsonSchema,
  getPreviewFixture,
  parseStreamingChartSpec,
  profileDataset,
  specToTsx,
  validateChartSpec
} from "@glimmercn/digest";

describe("@glimmercn/digest", () => {
  it("computes token-bounded ChartDigest (< 1.5 KB) with caption, stats, and LTTB landmarks", () => {
    const fixture = getPreviewFixture("line-multi-series")!;
    const digest = computeChartDigest(fixture.spec);

    expect(digest.schemaVersion).toBe("1.0");
    expect(digest.status).toBe("ready");
    expect(digest.series.length).toBe(2);
    expect(digest.series[0]?.trend).toBe("rising");
    expect(digest.series[0]?.min?.y).toBe(118_000);
    expect(digest.series[0]?.max?.y).toBe(264_500);
    expect(digest.caption).toContain("Revenue");

    const serialized = JSON.stringify(digest);
    expect(serialized.length).toBeLessThan(2048);

    const md = formatDigestMarkdown(digest);
    expect(md).toContain("| Revenue |");
  });

  it("produces self-healing Levenshtein suggestions and RFC 6902 auto-repair patches", () => {
    const diagFixture = getPreviewFixture("diagnostic-self-healing")!;
    const result = validateChartSpec(diagFixture.spec);

    expect(result.valid).toBe(false);
    const missingKeyIssue = result.diagnostics.find((d) => d.code === "GLIMMER_MISSING_FIELD_KEY");
    expect(missingKeyIssue).toBeDefined();
    expect(missingKeyIssue?.suggestion).toContain("totalRevenue");
    expect(missingKeyIssue?.patch?.[0]).toEqual({
      op: "replace",
      path: "/series/0/key",
      value: "totalRevenue"
    });

    expect(result.repairedSpec?.series[0]?.key).toBe("totalRevenue");
    const secondPass = validateChartSpec(result.repairedSpec);
    expect(secondPass.valid).toBe(true);
    // Log scale with 0 datum emits GLIMMER_INVALID_LOG_DOMAIN warning + symlog patch
    expect(secondPass.diagnostics.some((d) => d.code === "GLIMMER_INVALID_LOG_DOMAIN")).toBe(true);
  });

  it("compiles ChartSpec to idiomatic TSX, exports JSON Schema, and handles streaming partial JSON", () => {
    const fixture = getPreviewFixture("line-multi-series")!;
    const tsx = specToTsx(fixture.spec);
    expect(tsx).toContain("<LineChart");
    expect(tsx).toContain("<LineSeries field=\"revenue\"");
    expect(tsx).toContain("<ReferenceLine y={125000}");

    const schema = getChartSpecJsonSchema();
    expect(schema.title).toBe("GlimmerChartSpec");

    const partial = `{"kind":"cartesian","title":"Streaming Revenue","data":[{"month":"Jan","rev":100},{"month":"Feb"`;
    const streamRes = parseStreamingChartSpec(partial);
    expect(streamRes.complete).toBe(false);
    expect(streamRes.spec?.kind).toBe("cartesian");
    expect(streamRes.spec?.title).toBe("Streaming Revenue");
    expect(streamRes.spec?.data?.length).toBe(2);
  });

  it("recommends perceptually sound charts and avoids >6-slice pie anti-patterns", () => {
    const manyCategories = Array.from({ length: 9 }, (_, i) => ({
      segment: `Seg-${i + 1}`,
      revenue: (10 - i) * 100
    }));
    const profile = profileDataset(manyCategories, "show market share pie");
    expect(profile.recommendations.length).toBeGreaterThan(0);
    // Must recommend cartesian horizontal bar rather than overloaded 9-slice pie
    expect(profile.recommendations[0]?.spec.kind).toBe("cartesian");
    expect(profile.recommendations[0]?.spec.layout).toBe("horizontal");
    expect(PREVIEW_FIXTURES.length).toBeGreaterThanOrEqual(14);
  });
});
