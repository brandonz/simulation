import type { SKRSContext2D } from '@napi-rs/canvas';
import { font, FONTS } from './fonts.ts';
import { css, type RGB } from '../core/color.ts';

export type Ctx = SKRSContext2D;
export type Paint = string | RGB;

const paint = (p: Paint, a = 1) => (typeof p === 'string' && a >= 1 ? p : css(p, a));

export function roundRect(g: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

export interface TextStyle {
  size: number;
  weight?: number;
  family?: string;
  color?: Paint;
  alpha?: number;
  align?: CanvasTextAlign;
  baseline?: CanvasTextBaseline;
  /** letter spacing in px */
  tracking?: number;
  /** glow colour (canvas shadow) */
  glow?: Paint;
  glowBlur?: number;
  /** outline */
  stroke?: Paint;
  strokeWidth?: number;
  /** shrink font so the text fits this width */
  maxWidth?: number;
}

function applyFont(g: Ctx, s: TextStyle): number {
  g.font = font(s.size, s.weight ?? 800, s.family ?? FONTS.sans);
  (g as unknown as { letterSpacing: string }).letterSpacing = `${s.tracking ?? 0}px`;
  return s.size;
}

export function measure(g: Ctx, str: string, s: TextStyle): number {
  applyFont(g, s);
  return g.measureText(str).width;
}

/** Draw text with optional tracking, glow, outline and auto-fit. Returns drawn width. */
export function text(g: Ctx, str: string, x: number, y: number, s: TextStyle): number {
  g.save();
  let size = applyFont(g, s);
  let w = g.measureText(str).width;
  if (s.maxWidth && w > s.maxWidth) {
    size = (size * s.maxWidth) / w;
    applyFont(g, { ...s, size });
    w = g.measureText(str).width;
  }
  g.textAlign = s.align ?? 'left';
  g.textBaseline = s.baseline ?? 'alphabetic';
  g.globalAlpha *= s.alpha ?? 1;
  if (s.stroke && s.strokeWidth) {
    g.lineJoin = 'round';
    g.lineWidth = s.strokeWidth;
    g.strokeStyle = paint(s.stroke);
    g.strokeText(str, x, y);
  }
  if (s.glow) {
    g.shadowColor = paint(s.glow);
    g.shadowBlur = s.glowBlur ?? 24;
  }
  g.fillStyle = paint(s.color ?? '#fff');
  g.fillText(str, x, y);
  g.restore();
  return w;
}

/** Rounded "pill" label. (x, y) is the centre. Returns the pill's width. */
export function pill(
  g: Ctx,
  str: string,
  x: number,
  y: number,
  opts: TextStyle & { bg: Paint; bgAlpha?: number; padX?: number; padY?: number; radius?: number; border?: Paint },
): number {
  const tw = measure(g, str, opts);
  const padX = opts.padX ?? opts.size * 0.55;
  const padY = opts.padY ?? opts.size * 0.32;
  const w = tw + padX * 2;
  const h = opts.size + padY * 2;
  g.save();
  g.globalAlpha *= opts.alpha ?? 1;
  roundRect(g, x - w / 2, y - h / 2, w, h, opts.radius ?? h / 2);
  g.fillStyle = paint(opts.bg, opts.bgAlpha ?? 1);
  g.fill();
  if (opts.border) {
    g.lineWidth = 3;
    g.strokeStyle = paint(opts.border);
    g.stroke();
  }
  g.restore();
  text(g, str, x, y + opts.size * 0.36, { ...opts, align: 'center', baseline: 'alphabetic' });
  return w;
}

/** Wrap text to lines that fit maxWidth. */
export function wrap(g: Ctx, str: string, maxWidth: number, s: TextStyle): string[] {
  applyFont(g, s);
  const words = str.split(/\s+/);
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const trial = cur ? `${cur} ${w}` : w;
    if (g.measureText(trial).width > maxWidth && cur) {
      lines.push(cur);
      cur = w;
    } else cur = trial;
  }
  if (cur) lines.push(cur);
  return lines;
}

export function circle(g: Ctx, x: number, y: number, r: number): void {
  g.beginPath();
  g.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
}

/** Simple check-mark path centred at (x, y). */
export function checkmark(g: Ctx, x: number, y: number, size: number, color: Paint, width = size * 0.18, progress = 1): void {
  const pts: [number, number][] = [
    [x - size * 0.45, y + size * 0.02],
    [x - size * 0.12, y + size * 0.33],
    [x + size * 0.48, y - size * 0.3],
  ];
  const l1 = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
  const l2 = Math.hypot(pts[2][0] - pts[1][0], pts[2][1] - pts[1][1]);
  const L = (l1 + l2) * Math.max(0, Math.min(1, progress));
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.lineWidth = width;
  g.strokeStyle = paint(color);
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  if (L <= l1) {
    g.lineTo(pts[0][0] + ((pts[1][0] - pts[0][0]) * L) / l1, pts[0][1] + ((pts[1][1] - pts[0][1]) * L) / l1);
  } else {
    g.lineTo(pts[1][0], pts[1][1]);
    const u = (L - l1) / l2;
    g.lineTo(pts[1][0] + (pts[2][0] - pts[1][0]) * u, pts[1][1] + (pts[2][1] - pts[1][1]) * u);
  }
  g.stroke();
  g.restore();
}
