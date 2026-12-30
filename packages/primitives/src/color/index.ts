export interface OklchColor {
  readonly l: number; // [0..1]
  readonly c: number; // [0..0.4]
  readonly h: number; // [0..360)
  readonly alpha?: number; // [0..1]
}

export interface RgbColor {
  readonly r: number; // [0..255]
  readonly g: number; // [0..255]
  readonly b: number; // [0..255]
  readonly alpha?: number;
}

export type CvdMode = "protanopia" | "deuteranopia" | "tritanopia" | "monochrome";

/**
 * Perceptually balanced OKLCH categorical palette designed for both light & dark
 * themes and distinguishable under common color vision deficiencies.
 */
export const PALETTE_DEFAULT: readonly string[] = [
  "#2563eb", // cobalt blue
  "#0d9488", // teal
  "#d97706", // amber
  "#e11d48", // rose
  "#7c3aed", // violet
  "#0284c7", // sky
  "#65a30d", // lime
  "#ea580c"  // orange
];

/**
 * Okabe-Ito inspired CVD-safe categorical palette.
 */
export const PALETTE_CVD_SAFE: readonly string[] = [
  "#0072B2", // blue
  "#E69F00", // orange
  "#009E73", // bluish green
  "#D55E00", // vermilion
  "#CC79A7", // reddish purple
  "#56B4E9", // sky blue
  "#F0E442", // yellow
  "#332288"  // indigo
];

export function seriesColorToken(index: number, fallbackPalette: readonly string[] = PALETTE_DEFAULT): string {
  const safeIdx = ((index % fallbackPalette.length) + fallbackPalette.length) % fallbackPalette.length;
  const fallback = fallbackPalette[safeIdx] ?? "#2563eb";
  return `var(--glimmer-chart-${safeIdx + 1}, ${fallback})`;
}

export function resolvePaletteColor(index: number, palette: "default" | "cvd-safe" | readonly string[] = "default"): string {
  const list =
    palette === "cvd-safe"
      ? PALETTE_CVD_SAFE
      : palette === "default"
        ? PALETTE_DEFAULT
        : palette;
  if (list.length === 0) return "#2563eb";
  const safeIdx = ((index % list.length) + list.length) % list.length;
  return list[safeIdx] ?? "#2563eb";
}

function srgbToLinear(channel255: number): number {
  const c = Math.max(0, Math.min(255, channel255)) / 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

function linearToSrgb(linear: number): number {
  const clamped = Math.max(0, Math.min(1, linear));
  const c = clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(255, c * 255)));
}

export function parseHex(hex: string): RgbColor {
  const cleaned = hex.trim().replace(/^#/, "");
  if (cleaned.length === 3) {
    const r = Number.parseInt(cleaned[0]! + cleaned[0]!, 16);
    const g = Number.parseInt(cleaned[1]! + cleaned[1]!, 16);
    const b = Number.parseInt(cleaned[2]! + cleaned[2]!, 16);
    return { r: Number.isNaN(r) ? 0 : r, g: Number.isNaN(g) ? 0 : g, b: Number.isNaN(b) ? 0 : b };
  }
  const r = Number.parseInt(cleaned.slice(0, 2), 16);
  const g = Number.parseInt(cleaned.slice(2, 4), 16);
  const b = Number.parseInt(cleaned.slice(4, 6), 16);
  return {
    r: Number.isNaN(r) ? 37 : r,
    g: Number.isNaN(g) ? 99 : g,
    b: Number.isNaN(b) ? 235 : b
  };
}

export function rgbToHex(rgb: RgbColor): string {
  const toHex = (v: number) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, "0");
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

export function rgbToOklch(rgb: RgbColor): OklchColor {
  const lr = srgbToLinear(rgb.r);
  const lg = srgbToLinear(rgb.g);
  const lb = srgbToLinear(rgb.b);

  const l_ = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m_ = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s_ = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);

  const L = 0.2104542553 * l_ + 0.793617785 * m_ - 0.0040720468 * s_;
  const a = 1.9779984951 * l_ - 2.428592205 * m_ + 0.4505937099 * s_;
  const b = 0.0259040371 * l_ + 0.7827717662 * m_ - 0.808675766 * s_;

  const C = Math.hypot(a, b);
  let H = (Math.atan2(b, a) * 180) / Math.PI;
  if (H < 0) H += 360;

  return {
    l: Math.max(0, Math.min(1, L)),
    c: C,
    h: C < 1e-6 ? 0 : H,
    ...(rgb.alpha !== undefined ? { alpha: rgb.alpha } : {})
  };
}

export function oklchToRgb(color: OklchColor): RgbColor {
  const rad = (color.h * Math.PI) / 180;
  const a = color.c * Math.cos(rad);
  const b = color.c * Math.sin(rad);

  const l_ = color.l + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = color.l - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = color.l - 0.0894841775 * a - 1.291485548 * b;

  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;

  const lr = +4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const lg = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const lb = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;

  return {
    r: linearToSrgb(lr),
    g: linearToSrgb(lg),
    b: linearToSrgb(lb),
    ...(color.alpha !== undefined ? { alpha: color.alpha } : {})
  };
}

export function parseOklch(input: string): OklchColor {
  const trimmed = input.trim();
  const varFallbackMatch = /^var\([^,]+,\s*([^)]+)\)$/.exec(trimmed);
  if (varFallbackMatch?.[1]) {
    return parseOklch(varFallbackMatch[1]);
  }
  const oklchMatch = /^oklch\(\s*([\d.]+)(%?)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+)(%?))?\s*\)$/i.exec(trimmed);
  if (oklchMatch) {
    const rawL = Number.parseFloat(oklchMatch[1] ?? "0.6");
    const l = oklchMatch[2] === "%" ? rawL / 100 : rawL;
    const c = Number.parseFloat(oklchMatch[3] ?? "0.15");
    const h = ((Number.parseFloat(oklchMatch[4] ?? "0") % 360) + 360) % 360;
    if (oklchMatch[5] !== undefined) {
      const rawA = Number.parseFloat(oklchMatch[5]);
      const alpha = oklchMatch[6] === "%" ? rawA / 100 : rawA;
      return { l, c, h, alpha };
    }
    return { l, c, h };
  }
  return rgbToOklch(parseHex(trimmed));
}

export function formatOklch(color: OklchColor): string {
  const l = Number(color.l.toFixed(4));
  const c = Number(color.c.toFixed(4));
  const h = Number((((color.h % 360) + 360) % 360).toFixed(2));
  if (color.alpha !== undefined && color.alpha < 1) {
    return `oklch(${l} ${c} ${h} / ${Number(color.alpha.toFixed(3))})`;
  }
  return `oklch(${l} ${c} ${h})`;
}

export function oklchToHex(color: OklchColor): string {
  return rgbToHex(oklchToRgb(color));
}

export function interpolateOklch(
  start: OklchColor | string,
  end: OklchColor | string,
  outputFormat: "hex" | "oklch" = "hex"
): (t: number) => string {
  const a = typeof start === "string" ? parseOklch(start) : start;
  const b = typeof end === "string" ? parseOklch(end) : end;

  let dh = b.h - a.h;
  if (a.c < 1e-5 || b.c < 1e-5) {
    dh = 0;
  } else if (dh > 180) {
    dh -= 360;
  } else if (dh < -180) {
    dh += 360;
  }
  const baseH = a.c < 1e-5 ? b.h : a.h;

  return (rawT: number): string => {
    const t = Math.max(0, Math.min(1, rawT));
    const mixed: OklchColor = {
      l: a.l + (b.l - a.l) * t,
      c: a.c + (b.c - a.c) * t,
      h: (((baseH + dh * t) % 360) + 360) % 360,
      ...(a.alpha !== undefined || b.alpha !== undefined
        ? { alpha: (a.alpha ?? 1) + ((b.alpha ?? 1) - (a.alpha ?? 1)) * t }
        : {})
    };
    return outputFormat === "oklch" ? formatOklch(mixed) : oklchToHex(mixed);
  };
}

export function relativeLuminance(color: string | RgbColor): number {
  const rgb = typeof color === "string" ? oklchToRgb(parseOklch(color)) : color;
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(colorA: string, colorB: string): number {
  const l1 = relativeLuminance(colorA);
  const l2 = relativeLuminance(colorB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function accessibleForeground(backgroundColor: string): "#09090b" | "#fafafa" {
  const darkContrast = contrastRatio(backgroundColor, "#09090b");
  const lightContrast = contrastRatio(backgroundColor, "#fafafa");
  return lightContrast >= darkContrast ? "#fafafa" : "#09090b";
}

/**
 * Simulates color vision deficiency using Viénot/Machado linear sRGB projection matrices.
 */
export function simulateCvd(color: string, mode: CvdMode): string {
  const rgb = oklchToRgb(parseOklch(color));
  const r = srgbToLinear(rgb.r);
  const g = srgbToLinear(rgb.g);
  const b = srgbToLinear(rgb.b);

  let sr = r;
  let sg = g;
  let sb = b;

  if (mode === "protanopia") {
    sr = 0.152286 * r + 1.052583 * g - 0.204868 * b;
    sg = 0.114503 * r + 0.786281 * g + 0.099216 * b;
    sb = -0.003882 * r - 0.048116 * g + 1.051998 * b;
  } else if (mode === "deuteranopia") {
    sr = 0.367322 * r + 0.860646 * g - 0.227968 * b;
    sg = 0.280085 * r + 0.672501 * g + 0.047413 * b;
    sb = -0.01182 * r + 0.04294 * g + 0.968881 * b;
  } else if (mode === "tritanopia") {
    sr = 1.255528 * r - 0.076749 * g - 0.178779 * b;
    sg = -0.078411 * r + 0.930809 * g + 0.147602 * b;
    sb = 0.004733 * r + 0.691367 * g + 0.3039 * b;
  } else if (mode === "monochrome") {
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    sr = lum;
    sg = lum;
    sb = lum;
  }

  return rgbToHex({
    r: linearToSrgb(sr),
    g: linearToSrgb(sg),
    b: linearToSrgb(sb)
  });
}
