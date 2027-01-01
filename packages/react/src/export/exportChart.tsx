import React, { useState } from "react";
import { specToTsx, type ChartDigest, type ChartSpec } from "@glimmercn/digest";
import { resolveThemeTokens } from "../context/ChartContext.js";

function findSvgElement(target: Element | null | undefined): SVGSVGElement | null {
  if (!target) return null;
  if (target.tagName.toLowerCase() === "svg") return target as SVGSVGElement;
  return target.querySelector("svg");
}

export function serializeChartSvg(target: Element): string {
  const svg = findSvgElement(target);
  if (!svg) return "";
  const clone = svg.cloneNode(true) as SVGSVGElement;
  if (!clone.getAttribute("xmlns")) {
    clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  }
  if (!clone.getAttribute("xmlns:xlink")) {
    clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink");
  }
  if (typeof XMLSerializer !== "undefined") {
    return new XMLSerializer().serializeToString(clone);
  }
  return clone.outerHTML ?? "";
}

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  const str = value instanceof Date ? value.toISOString() : typeof value === "object" ? JSON.stringify(value) : String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportChartCsv<TDatum extends Record<string, unknown>>(
  rows: readonly TDatum[],
  columns?: readonly string[]
): string {
  if (rows.length === 0) {
    return columns && columns.length > 0 ? `${columns.map(escapeCsvCell).join(",")}\n` : "";
  }
  const cols =
    columns && columns.length > 0
      ? [...columns]
      : Array.from(
          rows.reduce((set, row) => {
            for (const key of Object.keys(row)) set.add(key);
            return set;
          }, new Set<string>())
        );

  const header = cols.map(escapeCsvCell).join(",");
  const lines = rows.map((row) => cols.map((c) => escapeCsvCell(row[c])).join(","));
  return `${[header, ...lines].join("\n")}\n`;
}

export function extractDigestFromElement(target: Element): ChartDigest | null {
  const script =
    target.matches("script[type='application/glimmer+json']")
      ? target
      : target.querySelector("script[type='application/glimmer+json']");
  if (!script?.textContent) return null;
  try {
    return JSON.parse(script.textContent) as ChartDigest;
  } catch {
    return null;
  }
}

export function downloadTextFile(
  filename: string,
  content: string,
  mimeType = "text/plain;charset=utf-8"
): void {
  if (
    typeof document === "undefined" ||
    typeof Blob === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return;
  }
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL?.(url), 100);
}

export function exportChartSvgFile(target: Element, filename = "chart.svg"): string {
  const markup = serializeChartSvg(target);
  if (markup) {
    downloadTextFile(filename, markup, "image/svg+xml;charset=utf-8");
  }
  return markup;
}

export function exportChartCsvFile<TDatum extends Record<string, unknown>>(
  rows: readonly TDatum[],
  filename = "chart-data.csv",
  columns?: readonly string[]
): string {
  const csv = exportChartCsv(rows, columns);
  if (csv) {
    downloadTextFile(filename, csv, "text/csv;charset=utf-8");
  }
  return csv;
}

export async function exportChartPng(
  target: Element,
  options?: { readonly filename?: string; readonly scale?: number; readonly background?: string }
): Promise<Blob | null> {
  const svgMarkup = serializeChartSvg(target);
  if (
    !svgMarkup ||
    typeof document === "undefined" ||
    typeof Image === "undefined" ||
    typeof URL === "undefined" ||
    typeof URL.createObjectURL !== "function"
  ) {
    return null;
  }
  const svgEl = findSvgElement(target);
  const width = Number(svgEl?.getAttribute("width") ?? 640);
  const height = Number(svgEl?.getAttribute("height") ?? 320);
  const scale = Math.max(1, options?.scale ?? 2);

  const svgBlob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
  const url = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = (err) => reject(err);
      image.src = url;
    });

    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    if (options?.background) {
      ctx.fillStyle = options.background;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((blob) => resolve(blob), "image/png")
    );
    if (pngBlob && options?.filename) {
      const dlUrl = URL.createObjectURL(pngBlob);
      const a = document.createElement("a");
      a.href = dlUrl;
      a.download = options.filename;
      a.style.display = "none";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(dlUrl), 100);
    }
    return pngBlob;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall through to execCommand fallback
  }
  if (typeof document !== "undefined") {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    try {
      const ok = document.execCommand("copy");
      return ok;
    } catch {
      return false;
    } finally {
      document.body.removeChild(textarea);
    }
  }
  return false;
}

export interface ChartExportToolbarProps {
  readonly targetRef?: React.RefObject<Element | null>;
  readonly chartId?: string;
  readonly filenameBase?: string;
  readonly data?: readonly Record<string, unknown>[];
  readonly columns?: readonly string[];
  readonly spec?: ChartSpec<Record<string, unknown>>;
  readonly theme?: "auto" | "light" | "dark" | "high-contrast" | "cvd-safe";
  readonly onExport?: (kind: "svg" | "png" | "csv" | "digest" | "tsx", payload: string) => void;
  readonly className?: string;
  readonly style?: React.CSSProperties;
}

export function ChartExportToolbar(props: ChartExportToolbarProps): React.ReactElement {
  const themeTokens = resolveThemeTokens(props.theme ?? "auto");
  const [copiedKind, setCopiedKind] = useState<string | null>(null);

  const resolveTarget = (): Element | null => {
    if (props.targetRef?.current) return props.targetRef.current;
    if (props.chartId && typeof document !== "undefined") {
      return document.querySelector(`[data-glimmer-chart="${props.chartId}"]`);
    }
    return null;
  };

  const base = props.filenameBase ?? props.chartId ?? props.spec?.id ?? "glimmer-chart";
  const rows = props.data ?? props.spec?.data ?? [];

  const markStatus = (kind: string) => {
    setCopiedKind(kind);
    setTimeout(() => setCopiedKind((prev) => (prev === kind ? null : prev)), 1500);
  };

  const btnStyle: React.CSSProperties = {
    padding: "3px 8px",
    borderRadius: 5,
    border: `1px solid ${themeTokens.gridColor}`,
    background: "transparent",
    color: themeTokens.foreground,
    cursor: "pointer",
    fontSize: 11,
    fontFamily: "inherit"
  };

  return (
    <div
      data-glimmer-role="export-toolbar"
      className={props.className}
      style={{
        display: "inline-flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: 6,
        ...props.style
      }}
    >
      <button
        type="button"
        data-glimmer-export="svg"
        style={btnStyle}
        onClick={() => {
          const el = resolveTarget();
          if (!el) return;
          const svg = exportChartSvgFile(el, `${base}.svg`);
          props.onExport?.("svg", svg);
          markStatus("svg");
        }}
      >
        {copiedKind === "svg" ? "SVG ✓" : "SVG"}
      </button>

      <button
        type="button"
        data-glimmer-export="png"
        style={btnStyle}
        onClick={() => {
          const el = resolveTarget();
          if (!el) return;
          void exportChartPng(el, {
            filename: `${base}.png`,
            background: themeTokens.background.startsWith("var(") ? "#ffffff" : themeTokens.background
          });
          props.onExport?.("png", `${base}.png`);
          markStatus("png");
        }}
      >
        {copiedKind === "png" ? "PNG ✓" : "PNG"}
      </button>

      {rows.length > 0 ? (
        <button
          type="button"
          data-glimmer-export="csv"
          style={btnStyle}
          onClick={() => {
            const csv = exportChartCsvFile(rows, `${base}.csv`, props.columns);
            props.onExport?.("csv", csv);
            markStatus("csv");
          }}
        >
          {copiedKind === "csv" ? "CSV ✓" : "CSV"}
        </button>
      ) : null}

      <button
        type="button"
        data-glimmer-export="digest"
        style={btnStyle}
        onClick={() => {
          const el = resolveTarget();
          const digest = el ? extractDigestFromElement(el) : null;
          if (!digest) return;
          const text = JSON.stringify(digest, null, 2);
          void copyToClipboard(text);
          props.onExport?.("digest", text);
          markStatus("digest");
        }}
      >
        {copiedKind === "digest" ? "Digest ✓" : "Copy Digest"}
      </button>

      {props.spec ? (
        <button
          type="button"
          data-glimmer-export="tsx"
          style={btnStyle}
          onClick={() => {
            const tsx = specToTsx(props.spec!);
            void copyToClipboard(tsx);
            props.onExport?.("tsx", tsx);
            markStatus("tsx");
          }}
        >
          {copiedKind === "tsx" ? "TSX ✓" : "Copy TSX"}
        </button>
      ) : null}
    </div>
  );
}
