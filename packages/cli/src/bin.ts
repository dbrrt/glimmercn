#!/usr/bin/env node
import fs from "node:fs/promises";
import path from "node:path";
import readline from "node:readline";
import process from "node:process";
import { validateChartSpec, type ChartSpec } from "@glimmercn/digest";
import { PREVIEW_FIXTURES } from "@glimmercn/digest/fixtures";
import {
  handleMcpRequest,
  previewFixture,
  previewSpec,
  type JsonRpcRequest
} from "./index.js";

type OutputFormat = "all" | "braille" | "digest" | "markdown" | "svg" | "tsx";

interface ParsedFlags {
  readonly positionals: string[];
  readonly flags: Map<string, string | boolean>;
}

function parseArgs(argv: readonly string[]): ParsedFlags {
  const positionals: string[] = [];
  const flags = new Map<string, string | boolean>();

  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]!;
    if (token.startsWith("--")) {
      const eqIdx = token.indexOf("=");
      if (eqIdx >= 0) {
        flags.set(token.slice(2, eqIdx), token.slice(eqIdx + 1));
      } else {
        const key = token.slice(2);
        const next = argv[i + 1];
        if (next !== undefined && !next.startsWith("--")) {
          flags.set(key, next);
          i++;
        } else {
          flags.set(key, true);
        }
      }
    } else if (token === "-h") {
      flags.set("help", true);
    } else {
      positionals.push(token);
    }
  }

  return { positionals, flags };
}

function printHelp(): void {
  const help = [
    "                      _   _",
    "|        *           | | (_)",
    "|   /\\  /      __ _  | |  _   _ __ ___    _ __ ___     ___   _ __   ___   _ __",
    "|  /  \\/      / _` | | | | | | '_ ` _ \\  | '_ ` _ \\   / _ \\ | '__| / __| | '_ \\",
    "| /          | (_| | | | | | | | | | | | | | | | | | |  __/ | |   | (__  | | | |",
    "+---------    \\__, | |_| |_| |_| |_| |_| |_| |_| |_|  \\___| |_|    \\___| |_| |_|",
    "               __/ |",
    "              |___/",
    "",
    "glimmer — Headless SSR SVG + 2x4 Unicode Braille Chart Previewer & MCP Server",
    "",
    "Usage:",
    "  glimmer preview --list",
    "  glimmer preview [fixtureId] [--format all|braille|digest|markdown|svg|tsx]",
    "                  [--spec <file.json>] [--width <px>] [--height <px>]",
    "                  [--cols <chars>] [--rows <chars>]",
    "                  [--theme light|dark|high-contrast|cvd-safe]",
    "                  [--out <file.svg>] [--strict]",
    "  glimmer validate <file.json>",
    "  glimmer mcp",
    ""
  ].join("\n");
  process.stdout.write(help);
}

function printFixtureCatalog(): void {
  process.stdout.write(`Glimmer Multi-Wave Preview Catalog (${PREVIEW_FIXTURES.length} fixtures)\n`);
  process.stdout.write(`${"═".repeat(78)}\n`);

  const categories = [...new Set(PREVIEW_FIXTURES.map((f) => f.category))];
  for (const cat of categories) {
    process.stdout.write(`\n[${cat}]\n`);
    for (const f of PREVIEW_FIXTURES.filter((item) => item.category === cat)) {
      const idCol = f.id.padEnd(26, " ");
      const waveCol = f.wave.padEnd(9, " ");
      process.stdout.write(`  • ${idCol} (${waveCol}) ${f.title}\n`);
    }
  }
  process.stdout.write("\n");
}

async function runPreview(positionals: readonly string[], flags: Map<string, string | boolean>): Promise<number> {
  if (flags.get("list") === true) {
    printFixtureCatalog();
    return 0;
  }

  const format = ((flags.get("format") as string | undefined) ?? "all") as OutputFormat;
  const width = flags.has("width") ? Number(flags.get("width")) : undefined;
  const height = flags.has("height") ? Number(flags.get("height")) : undefined;
  const cols = flags.has("cols") ? Number(flags.get("cols")) : undefined;
  const rows = flags.has("rows") ? Number(flags.get("rows")) : undefined;
  const theme = flags.get("theme") as
    | "auto"
    | "light"
    | "dark"
    | "high-contrast"
    | "cvd-safe"
    | undefined;
  const outPath = typeof flags.get("out") === "string" ? (flags.get("out") as string) : undefined;
  const strict = flags.get("strict") === true;
  const specPath = typeof flags.get("spec") === "string" ? (flags.get("spec") as string) : undefined;

  let snapshot;
  if (specPath) {
    const raw = await fs.readFile(path.resolve(process.cwd(), specPath), "utf8");
    const parsed = JSON.parse(raw) as ChartSpec<Record<string, unknown>>;
    snapshot = previewSpec(parsed, {
      fixtureId: path.basename(specPath, path.extname(specPath)),
      width,
      height,
      cols,
      rows,
      theme
    });
  } else {
    const fixtureId = positionals[0] ?? "line-multi-series";
    snapshot = previewFixture(fixtureId, { width, height, cols, rows, theme });
  }

  if (outPath) {
    const resolvedOut = path.resolve(process.cwd(), outPath);
    await fs.mkdir(path.dirname(resolvedOut), { recursive: true });
    await fs.writeFile(resolvedOut, snapshot.svg, "utf8");
  }

  switch (format) {
    case "braille":
      process.stdout.write(`${snapshot.braille}\n`);
      break;
    case "digest":
      process.stdout.write(`${JSON.stringify(snapshot.digest, null, 2)}\n`);
      break;
    case "markdown":
      process.stdout.write(`${snapshot.markdown}\n`);
      break;
    case "svg":
      process.stdout.write(`${snapshot.svg}\n`);
      break;
    case "tsx":
      process.stdout.write(`${snapshot.tsx}\n`);
      break;
    case "all":
    default: {
      process.stdout.write(`\n${snapshot.braille}\n\n`);
      process.stdout.write(`${snapshot.markdown}\n\n`);
      process.stdout.write(
        `Telemetry: render=${snapshot.metrics.renderMs}ms · svg=${snapshot.metrics.svgBytes}B · digest≈${snapshot.metrics.digestTokensEst} tokens · nodes=${snapshot.metrics.domNodeCount}`
      );
      if (outPath) {
        process.stdout.write(` · wrote=${outPath}`);
      }
      process.stdout.write("\n");
      break;
    }
  }

  const hasErrorDiagnostics = snapshot.digest.diagnostics.some((d) => d.severity === "error");
  return strict && hasErrorDiagnostics ? 1 : 0;
}

async function runValidate(positionals: readonly string[]): Promise<number> {
  const filePath = positionals[0];
  if (!filePath) {
    process.stderr.write("Error: glimmer validate requires a path to a ChartSpec JSON file.\n");
    return 1;
  }

  const raw = await fs.readFile(path.resolve(process.cwd(), filePath), "utf8");
  const parsed = JSON.parse(raw) as unknown;
  const result = validateChartSpec(parsed);

  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
  return result.valid ? 0 : 1;
}

async function runMcpServer(): Promise<number> {
  const rl = readline.createInterface({
    input: process.stdin,
    crlfDelay: Infinity
  });

  const ctx = {
    writeSvgFile: async (svgPath: string, svgContent: string) => {
      const resolved = path.resolve(process.cwd(), svgPath);
      await fs.mkdir(path.dirname(resolved), { recursive: true });
      await fs.writeFile(resolved, svgContent, "utf8");
    }
  };

  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    try {
      const req = JSON.parse(trimmed) as JsonRpcRequest;
      const resp = await handleMcpRequest(req, ctx);
      if (resp !== null) {
        process.stdout.write(`${JSON.stringify(resp)}\n`);
      }
    } catch {
      process.stdout.write(
        `${JSON.stringify({
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Parse error" }
        })}\n`
      );
    }
  }

  return 0;
}

async function main(): Promise<void> {
  const { positionals, flags } = parseArgs(process.argv.slice(2));
  const command = positionals[0];

  if (!command || command === "help" || flags.get("help") === true) {
    printHelp();
    return;
  }

  try {
    let code = 0;
    if (command === "preview") {
      code = await runPreview(positionals.slice(1), flags);
    } else if (command === "validate") {
      code = await runValidate(positionals.slice(1));
    } else if (command === "mcp") {
      code = await runMcpServer();
    } else {
      process.stderr.write(`Unknown command '${command}'. Run 'glimmer --help' for usage.\n`);
      code = 1;
    }
    if (code !== 0) {
      process.exitCode = code;
    }
  } catch (err) {
    process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
    process.exitCode = 1;
  }
}

void main();
