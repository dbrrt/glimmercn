import {
  diffChartDigests,
  diffChartSpecs,
  formatDigestMarkdown,
  getChartSpecJsonSchema,
  parseStreamingChartSpec,
  profileDataset,
  specToTsx,
  validateChartSpec,
  type ChartDigest,
  type ChartSpec
} from "@glimmercn/digest";
import { PREVIEW_FIXTURES, getPreviewFixture } from "@glimmercn/digest/fixtures";
import {
  extractDigestsFromHtml,
  previewFixture,
  previewSpec
} from "./preview.js";

export interface McpToolDefinition {
  readonly name:
    | "glimmer_validate_spec"
    | "glimmer_preview_chart"
    | "glimmer_inspect_dom"
    | "glimmer_recommend_chart"
    | "glimmer_diff_charts";
  readonly description: string;
  readonly inputSchema: Record<string, unknown>;
}

export interface JsonRpcRequest {
  readonly jsonrpc: "2.0";
  readonly id?: string | number | null;
  readonly method: string;
  readonly params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  readonly jsonrpc: "2.0";
  readonly id: string | number | null;
  readonly result?: unknown;
  readonly error?: {
    readonly code: number;
    readonly message: string;
    readonly data?: unknown;
  };
}

export interface McpExecutionContext {
  readonly writeSvgFile?: (svgPath: string, svgContent: string) => Promise<void> | void;
}

export const MCP_TOOLS: readonly McpToolDefinition[] = [
  {
    name: "glimmer_validate_spec",
    description:
      "Validates a Glimmer ChartSpec JSON object or JSON string, returning self-healing DiagnosticIssue suggestions, RFC 6902 JSON patches, an auto-repaired ChartSpec, and equivalent TSX source.",
    inputSchema: {
      type: "object",
      required: ["spec"],
      properties: {
        spec: {
          description: "ChartSpec JSON object or raw/partial JSON string",
          oneOf: [{ type: "object" }, { type: "string" }]
        }
      }
    }
  },
  {
    name: "glimmer_preview_chart",
    description:
      "Headlessly renders a Glimmer ChartSpec or registered multi-wave fixture ID into a 2x4 Unicode Braille terminal plot, ChartDigest telemetry, DiagnosticIssue[], and deterministic standalone SVG.",
    inputSchema: {
      type: "object",
      properties: {
        fixtureId: {
          type: "string",
          description: `Registered fixture ID (e.g. ${PREVIEW_FIXTURES.slice(0, 5)
            .map((f) => f.id)
            .join(", ")})`
        },
        spec: {
          type: "object",
          description: "Inline ChartSpec JSON object when not rendering a named fixtureId"
        },
        width: { type: "number", default: 720 },
        height: { type: "number", default: 360 },
        cols: { type: "number", default: 54 },
        rows: { type: "number", default: 12 },
        theme: {
          type: "string",
          enum: ["auto", "light", "dark", "high-contrast", "cvd-safe"],
          default: "light"
        },
        svgPath: {
          type: "string",
          description: "Optional file path where standalone SVG markup should be written"
        }
      }
    }
  },
  {
    name: "glimmer_inspect_dom",
    description:
      "Parses an HTML or SVG snippet containing embedded [data-glimmer-digest] script tags and data-glimmer-* selectors, returning structured ChartDigest statistical answers and series summaries.",
    inputSchema: {
      type: "object",
      required: ["html"],
      properties: {
        html: {
          type: "string",
          description: "HTML or SSR DOM snippet containing one or more rendered Glimmer charts"
        }
      }
    }
  },
  {
    name: "glimmer_recommend_chart",
    description:
      "Profiles sample JSON records and user analytical intent to recommend optimal ChartSpec encodings while avoiding perceptual anti-patterns (such as >6-slice pie charts).",
    inputSchema: {
      type: "object",
      required: ["data"],
      properties: {
        data: {
          type: "array",
          items: { type: "object" },
          description: "Sample dataset rows (array of JSON records)"
        },
        intent: {
          type: "string",
          description: "Optional analytical goal (e.g. 'trend over time', 'part-to-whole', 'distribution', 'correlation')"
        }
      }
    }
  },
  {
    name: "glimmer_diff_charts",
    description:
      "Computes an algebraic structural + statistical semantic diff between two Glimmer ChartSpecs, fixture IDs, or ChartDigests (reporting mean/peak shifts, trend reversals, new outliers, encoding edits, and observability/SLO transitions).",
    inputSchema: {
      type: "object",
      properties: {
        prevSpec: {
          type: "object",
          description: "Baseline ChartSpec JSON object"
        },
        nextSpec: {
          type: "object",
          description: "Updated ChartSpec JSON object"
        },
        prevFixtureId: {
          type: "string",
          description: "Optional baseline fixture ID instead of prevSpec"
        },
        nextFixtureId: {
          type: "string",
          description: "Optional updated fixture ID instead of nextSpec"
        },
        prevDigest: {
          type: "object",
          description: "Optional baseline ChartDigest when diffing already-extracted DOM digests"
        },
        nextDigest: {
          type: "object",
          description: "Optional updated ChartDigest when diffing already-extracted DOM digests"
        }
      }
    }
  }
];

function extractDomSelectors(html: string): {
  readonly chartIds: readonly string[];
  readonly statuses: readonly string[];
  readonly seriesIds: readonly string[];
} {
  const chartIds = new Set<string>();
  const statuses = new Set<string>();
  const seriesIds = new Set<string>();

  for (const m of html.matchAll(/data-glimmer-chart="([^"]+)"/g)) {
    if (m[1]) chartIds.add(m[1]);
  }
  for (const m of html.matchAll(/data-glimmer-status="([^"]+)"/g)) {
    if (m[1]) statuses.add(m[1]);
  }
  for (const m of html.matchAll(/data-glimmer-series="([^"]+)"/g)) {
    if (m[1]) seriesIds.add(m[1]);
  }

  return {
    chartIds: [...chartIds],
    statuses: [...statuses],
    seriesIds: [...seriesIds]
  };
}

/**
 * Executes one of the 4 Glimmer MCP tools directly with typed arguments.
 */
export async function callMcpTool(
  toolName: string,
  args: Record<string, unknown> = {},
  ctx?: McpExecutionContext
): Promise<Record<string, unknown>> {
  switch (toolName) {
    case "glimmer_validate_spec": {
      let candidate: unknown = args.spec;
      if (typeof candidate === "string") {
        const rawSpecStr = candidate;
        try {
          candidate = JSON.parse(rawSpecStr);
        } catch {
          const streamed = parseStreamingChartSpec(rawSpecStr);
          if (streamed.spec) {
            candidate = streamed.spec;
          } else {
            return {
              valid: false,
              diagnostics: [
                {
                  code: "INVALID_SPEC",
                  severity: "error",
                  path: "",
                  message: "Unable to parse ChartSpec JSON string.",
                  suggestion: "Provide a valid JSON object matching getChartSpecJsonSchema()."
                }
              ],
              schema: getChartSpecJsonSchema()
            };
          }
        }
      }

      const validation = validateChartSpec(candidate);
      const effectiveSpec =
        validation.repairedSpec ??
        (validation.valid ? (candidate as ChartSpec<Record<string, unknown>>) : undefined);

      return {
        valid: validation.valid,
        diagnostics: validation.diagnostics,
        repairedSpec: validation.repairedSpec ?? null,
        tsx: effectiveSpec ? specToTsx(effectiveSpec) : null
      };
    }

    case "glimmer_preview_chart": {
      const fixtureId = typeof args.fixtureId === "string" ? args.fixtureId : undefined;
      const inlineSpec =
        args.spec && typeof args.spec === "object"
          ? (args.spec as ChartSpec<Record<string, unknown>>)
          : undefined;

      if (!fixtureId && !inlineSpec) {
        throw new Error("glimmer_preview_chart requires either 'fixtureId' or 'spec'.");
      }

      const opts = {
        width: typeof args.width === "number" ? args.width : undefined,
        height: typeof args.height === "number" ? args.height : undefined,
        cols: typeof args.cols === "number" ? args.cols : undefined,
        rows: typeof args.rows === "number" ? args.rows : undefined,
        theme:
          typeof args.theme === "string"
            ? (args.theme as "auto" | "light" | "dark" | "high-contrast" | "cvd-safe")
            : undefined
      };

      const snapshot = inlineSpec
        ? previewSpec(inlineSpec, { ...opts, fixtureId })
        : previewFixture(fixtureId!, opts);

      const svgPath = typeof args.svgPath === "string" && args.svgPath.length > 0 ? args.svgPath : null;
      if (svgPath && ctx?.writeSvgFile) {
        await ctx.writeSvgFile(svgPath, snapshot.svg);
      }

      return {
        fixtureId: snapshot.fixtureId,
        braille: snapshot.braille,
        digest: snapshot.digest,
        diagnostics: snapshot.digest.diagnostics,
        markdown: snapshot.markdown,
        svg: snapshot.svg,
        svgPath,
        metrics: snapshot.metrics
      };
    }

    case "glimmer_inspect_dom": {
      const html = typeof args.html === "string" ? args.html : "";
      const digests = extractDigestsFromHtml(html);
      const selectors = extractDomSelectors(html);
      return {
        count: digests.length,
        digests,
        selectors,
        markdown: digests.map((d) => formatDigestMarkdown(d)).join("\n\n---\n\n")
      };
    }

    case "glimmer_recommend_chart": {
      if (!Array.isArray(args.data)) {
        throw new Error("glimmer_recommend_chart requires 'data' as an array of JSON objects.");
      }
      const rows = args.data.filter(
        (r): r is Record<string, unknown> => Boolean(r && typeof r === "object")
      );
      const intent = typeof args.intent === "string" ? args.intent : "";
      const profile = profileDataset(rows, intent);
      const primary = profile.recommendations[0] ?? null;
      const catColsOver6 = profile.columns.filter(
        (c) => c.inferredType === "categorical" && c.distinctCount > 6
      );

      return {
        rowCount: profile.rowCount,
        columns: profile.columns,
        recommendedSpec: primary?.spec ?? null,
        rationale: primary?.reason ?? "Dataset is empty or contains no plottable fields.",
        tsx: primary ? specToTsx(primary.spec) : null,
        alternatives: profile.recommendations.slice(1),
        antiPatternsAvoided:
          catColsOver6.length > 0
            ? [
                `Avoided pie/donut chart for high-cardinality categorical field '${catColsOver6[0]!.field}' (${catColsOver6[0]!.distinctCount} categories > 6); favored categorical bar comparison.`
              ]
            : []
      };
    }

    case "glimmer_diff_charts": {
      if (args.prevDigest && typeof args.prevDigest === "object" && args.nextDigest && typeof args.nextDigest === "object") {
        const diff = diffChartDigests(
          args.prevDigest as ChartDigest,
          args.nextDigest as ChartDigest
        );
        return { ...diff };
      }

      const prevSpec =
        args.prevSpec && typeof args.prevSpec === "object"
          ? (args.prevSpec as ChartSpec<Record<string, unknown>>)
          : typeof args.prevFixtureId === "string"
            ? getPreviewFixture(args.prevFixtureId)?.spec
            : undefined;
      const nextSpec =
        args.nextSpec && typeof args.nextSpec === "object"
          ? (args.nextSpec as ChartSpec<Record<string, unknown>>)
          : typeof args.nextFixtureId === "string"
            ? getPreviewFixture(args.nextFixtureId)?.spec
            : undefined;

      if (!prevSpec || !nextSpec) {
        throw new Error(
          "glimmer_diff_charts requires either ('prevSpec' and 'nextSpec'), ('prevFixtureId' and 'nextFixtureId'), or ('prevDigest' and 'nextDigest')."
        );
      }

      const specDiff = diffChartSpecs(prevSpec, nextSpec);
      return { ...specDiff };
    }

    default:
      throw new Error(`Unknown Glimmer MCP tool '${toolName}'.`);
  }
}

/**
 * Handles a single JSON-RPC 2.0 Model Context Protocol request message.
 * Returns `null` for notifications that do not carry an `id`.
 */
export async function handleMcpRequest(
  request: JsonRpcRequest,
  ctx?: McpExecutionContext
): Promise<JsonRpcResponse | null> {
  if (!request || request.jsonrpc !== "2.0" || typeof request.method !== "string") {
    return {
      jsonrpc: "2.0",
      id: request?.id ?? null,
      error: {
        code: -32600,
        message: "Invalid JSON-RPC 2.0 request."
      }
    };
  }

  // Notifications have no id and expect no response
  if (request.id === undefined) {
    return null;
  }

  try {
    switch (request.method) {
      case "initialize":
        return {
          jsonrpc: "2.0",
          id: request.id,
          result: {
            protocolVersion: "2024-11-05",
            capabilities: {
              tools: {}
            },
            serverInfo: {
              name: "@glimmercn/cli",
              version: "0.1.0"
            }
          }
        };

      case "ping":
        return {
          jsonrpc: "2.0",
          id: request.id,
          result: {}
        };

      case "tools/list":
        return {
          jsonrpc: "2.0",
          id: request.id,
          result: {
            tools: MCP_TOOLS
          }
        };

      case "tools/call": {
        const params = request.params ?? {};
        const name = typeof params.name === "string" ? params.name : "";
        const toolArgs =
          params.arguments && typeof params.arguments === "object"
            ? (params.arguments as Record<string, unknown>)
            : {};

        try {
          const output = await callMcpTool(name, toolArgs, ctx);
          return {
            jsonrpc: "2.0",
            id: request.id,
            result: {
              content: [
                {
                  type: "text",
                  text: JSON.stringify(output, null, 2)
                }
              ],
              structuredContent: output,
              isError: false
            }
          };
        } catch (toolErr) {
          const msg = toolErr instanceof Error ? toolErr.message : String(toolErr);
          return {
            jsonrpc: "2.0",
            id: request.id,
            result: {
              content: [{ type: "text", text: msg }],
              isError: true
            }
          };
        }
      }

      default:
        return {
          jsonrpc: "2.0",
          id: request.id,
          error: {
            code: -32601,
            message: `Method not found: ${request.method}`
          }
        };
    }
  } catch (err) {
    return {
      jsonrpc: "2.0",
      id: request.id,
      error: {
        code: -32603,
        message: err instanceof Error ? err.message : "Internal MCP server error"
      }
    };
  }
}
