/** Colour helpers. Packed colours are 0xRRGGBB integers. */

export interface RGB {
  r: number;
  g: number;
  b: number;
}

export function hex(h: string): RGB {
  let s = h.replace('#', '');
  if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  const n = parseInt(s, 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function pack(c: RGB): number {
  return ((c.r & 255) << 16) | ((c.g & 255) << 8) | (c.b & 255);
}

export function unpack(n: number): RGB {
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function css(c: RGB | string, alpha = 1): string {
  const v = typeof c === 'string' ? hex(c) : c;
  return alpha >= 1 ? `rgb(${v.r | 0},${v.g | 0},${v.b | 0})` : `rgba(${v.r | 0},${v.g | 0},${v.b | 0},${alpha.toFixed(3)})`;
}

export function mix(a: RGB | string, b: RGB | string, t: number): RGB {
  const x = typeof a === 'string' ? hex(a) : a;
  const y = typeof b === 'string' ? hex(b) : b;
  return { r: x.r + (y.r - x.r) * t, g: x.g + (y.g - x.g) * t, b: x.b + (y.b - x.b) * t };
}

export function scale(c: RGB | string, k: number): RGB {
  const v = typeof c === 'string' ? hex(c) : c;
  return { r: Math.min(255, v.r * k), g: Math.min(255, v.g * k), b: Math.min(255, v.b * k) };
}

/** h in [0,360), s,l in [0,1]. */
export function hsl(h: number, s: number, l: number): RGB {
  h = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0,
    g = 0,
    b = 0;
  if (h < 60) [r, g, b] = [c, x, 0];
  else if (h < 120) [r, g, b] = [x, c, 0];
  else if (h < 180) [r, g, b] = [0, c, x];
  else if (h < 240) [r, g, b] = [0, x, c];
  else if (h < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return { r: (r + m) * 255, g: (g + m) * 255, b: (b + m) * 255 };
}

/**
 * Perceptually even rainbow (approximate OKLCH-like spacing tuned by hand),
 * good for "value → colour" mappings such as sorting bars. t in [0,1].
 */
export function spectrum(t: number): RGB {
  const stops = ['#ff3b6b', '#ff8a3d', '#ffd23f', '#5ef08a', '#2ee6d6', '#3fa7ff', '#8f6bff', '#e85cff'];
  const x = Math.max(0, Math.min(0.99999, t)) * (stops.length - 1);
  const i = Math.floor(x);
  return mix(stops[i], stops[i + 1], x - i);
}

/** A default neon palette that survives YUV420 compression (no pure reds/blues). */
export const NEON = {
  bg: '#0b0d12',
  bg2: '#141824',
  panel: '#171b26',
  grid: '#232838',
  text: '#f4f6fb',
  dim: '#8a93a8',
  cyan: '#33e1ff',
  green: '#3cf08c',
  yellow: '#ffd23f',
  orange: '#ff8a3d',
  pink: '#ff4f9a',
  purple: '#a77bff',
  blue: '#4d8dff',
  red: '#ff4d5e',
  white: '#ffffff',
} as const;

/** BT.709 luma (0..1) of a gamma-encoded colour. Team colours should differ by ≥ 0.15 to survive 4:2:0. */
export function luma(c: RGB | string): number {
  const v = typeof c === 'string' ? hex(c) : c;
  return (0.2126 * v.r + 0.7152 * v.g + 0.0722 * v.b) / 255;
}

/** Smallest pairwise luma gap in a palette (for asserting compression-safe team colours). */
export function minLumaGap(colors: (RGB | string)[]): number {
  let m = Infinity;
  for (let i = 0; i < colors.length; i++) for (let j = i + 1; j < colors.length; j++) m = Math.min(m, Math.abs(luma(colors[i]) - luma(colors[j])));
  return m;
}
