import type { Ctx } from '../render/draw.ts';
import { text, roundRect, pill, circle } from '../render/draw.ts';
import type { TextStyle } from '../render/draw.ts';
import { ease, prog, clamp } from '../core/math.ts';
import { css, hex, mix } from '../core/color.ts';
import { FONTS } from '../render/fonts.ts';

export const MEDAL = {
  gold: '#ffd23f',
  silver: '#d6deeb',
  bronze: '#ff9f5a',
} as const;

export function ordinal(n: number): string {
  const s = ['TH', 'ST', 'ND', 'RD'];
  const v = n % 100;
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`;
}

export function medalColor(rank: number): string {
  return rank === 1 ? MEDAL.gold : rank === 2 ? MEDAL.silver : rank === 3 ? MEDAL.bronze : '#8a93a8';
}

/** Pop-in scale for an element that appears at `t0` (overshoots, then settles). */
export function popScale(t: number, t0: number, dur = 0.35): number {
  if (t < t0) return 0;
  return ease.outBack(clamp((t - t0) / dur));
}

/** Circular rank medal ("1ST") centred at (x, y). */
export function rankBadge(g: Ctx, x: number, y: number, rank: number, size: number, appearAt: number, t: number): void {
  const s = popScale(t, appearAt, 0.4);
  if (s <= 0) return;
  const col = medalColor(rank);
  g.save();
  g.translate(x, y);
  g.scale(s, s);
  g.rotate((1 - Math.min(1, s)) * -0.6);
  g.shadowColor = col;
  g.shadowBlur = rank <= 3 ? 30 : 0;
  circle(g, 0, 0, size / 2);
  g.fillStyle = col;
  g.fill();
  g.shadowBlur = 0;
  g.lineWidth = size * 0.06;
  g.strokeStyle = css(mix(col, '#ffffff', 0.5));
  g.stroke();
  text(g, ordinal(rank), 0, size * 0.13, { size: size * 0.36, weight: 900, color: '#10131a', align: 'center', tracking: -1 });
  g.restore();
}

/**
 * Two-line hook title with a pop/slide entrance. line2 is the accent line.
 */
export function hookTitle(
  g: Ctx,
  t: number,
  opts: { x: number; y: number; line1: string; line2: string; accent: string; size1?: number; size2?: number; appearAt?: number; maxWidth?: number },
): void {
  const a0 = opts.appearAt ?? 0;
  const s1 = opts.size1 ?? 54;
  const s2 = opts.size2 ?? 92;
  const p1 = prog(t, a0, 0.35, ease.outCubic);
  const p2 = popScale(t, a0 + 0.12, 0.45);
  g.save();
  g.globalAlpha = p1;
  text(g, opts.line1, opts.x, opts.y - (1 - p1) * 30, { size: s1, weight: 800, color: '#e9edf5', align: 'center', tracking: 1, maxWidth: opts.maxWidth });
  g.restore();
  if (p2 > 0) {
    g.save();
    g.translate(opts.x, opts.y + s2 * 0.98);
    g.scale(p2, p2);
    text(g, opts.line2, 0, 0, { size: s2, weight: 900, color: opts.accent, align: 'center', tracking: -1, glow: opts.accent, glowBlur: 28, maxWidth: opts.maxWidth });
    g.restore();
  }
}

/** A small rounded tag (e.g. "×5 SPEED"). Pops in at appearAt, optional pulse. */
export function tag(g: Ctx, label: string, x: number, y: number, t: number, appearAt: number, opts: { color?: string; size?: number; fg?: string; pulse?: boolean } = {}): void {
  const s = popScale(t, appearAt, 0.35);
  if (s <= 0) return;
  const pulse = opts.pulse ? 1 + 0.04 * Math.sin((t - appearAt) * 10) : 1;
  g.save();
  g.translate(x, y);
  g.scale(s * pulse, s * pulse);
  pill(g, label, 0, 0, { size: opts.size ?? 38, weight: 900, color: opts.fg ?? '#0b0d12', bg: opts.color ?? MEDAL.gold, tracking: 1 });
  g.restore();
}

/** Results row used by leaderboards. */
export function resultRow(
  g: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  rank: number | null,
  name: string,
  value: string,
  color: string,
  alpha = 1,
): void {
  g.save();
  g.globalAlpha *= alpha;
  roundRect(g, x, y, w, h, h * 0.28);
  g.fillStyle = css(mix('#151a26', color, 0.12));
  g.fill();
  g.lineWidth = 3;
  g.strokeStyle = css(hex(color), 0.55);
  g.stroke();
  const label = rank ? String(rank) : '–';
  const rc = rank ? medalColor(rank) : '#8a93a8';
  text(g, label, x + h * 0.55, y + h * 0.68, { size: h * 0.56, weight: 900, color: rc, align: 'center', family: FONTS.sans });
  text(g, name, x + h * 1.1, y + h * 0.66, { size: h * 0.46, weight: 900, color: '#f4f6fb', maxWidth: w * 0.52 });
  text(g, value, x + w - h * 0.4, y + h * 0.65, { size: h * 0.42, weight: 700, color: color, align: 'right', family: FONTS.mono });
  g.restore();
}

/**
 * Live event ticker: a kicker line that normally shows `idle` text and swaps
 * to the latest event ("METEOR INCOMING", "HUNTER ELIMINATED") with a pop.
 * Lives in the top band, which no platform UI covers.
 */
export class Ticker {
  private events: { text: string; color: string; t: number; dur: number; fg?: string }[] = [];
  push(text: string, color: string, t: number, dur = 1.8, fg?: string): void {
    this.events.push({ text, color, t, dur, fg });
  }
  /** Is an event showing at time t? */
  active(t: number): boolean {
    return this.events.some((e) => t >= e.t && t < e.t + e.dur);
  }
  draw(g: Ctx, t: number, x: number, y: number, idle: string, opts: { size?: number; idleColor?: string; maxWidth?: number } = {}): void {
    const size = opts.size ?? 54;
    let cur: (typeof this.events)[number] | undefined;
    for (const e of this.events) if (t >= e.t && t < e.t + e.dur) cur = e;
    if (!cur) {
      text(g, idle, x, y, { size, weight: 800, color: opts.idleColor ?? '#e9edf5', align: 'center', tracking: 1, maxWidth: opts.maxWidth });
      return;
    }
    const s = popScale(t, cur.t, 0.3);
    const fade = 1 - prog(t, cur.t + cur.dur - 0.2, 0.2);
    g.save();
    g.globalAlpha *= fade;
    g.translate(x, y - size * 0.4);
    g.scale(s, s);
    pill(g, cur.text, 0, 0, { size: size * 0.96, padY: size * 0.22, weight: 900, color: cur.fg ?? '#0b0d12', bg: cur.color, tracking: 1, maxWidth: opts.maxWidth ? opts.maxWidth - size : undefined });
    g.restore();
  }
}

/** Horizontal stacked share bar (who is winning, at a glance). */
export function shareBar(g: Ctx, x: number, y: number, w: number, h: number, shares: number[], colors: string[], alpha = 1): void {
  const total = shares.reduce((a, b) => a + b, 0) || 1;
  g.save();
  g.globalAlpha *= alpha;
  roundRect(g, x, y, w, h, h / 2);
  g.fillStyle = '#1c2130';
  g.fill();
  g.save();
  roundRect(g, x, y, w, h, h / 2);
  g.clip();
  let cx = x;
  shares.forEach((s, i) => {
    const sw = (s / total) * w;
    if (sw <= 0) return;
    g.fillStyle = colors[i];
    g.fillRect(cx, y, sw + 0.5, h);
    cx += sw;
  });
  g.restore();
  g.restore();
}
