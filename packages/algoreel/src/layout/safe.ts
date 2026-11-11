/**
 * Safe zones on a 1080×1920 canvas (see research/engagement.md §5).
 *
 * Platform UI covers the top (status bar, tabs, "Reels" header), the bottom
 * (caption, username, audio ticker) and a column on the right from y≈840 down
 * (like / comment / share). Ad templates from Meta, TikTok and YouTube combine
 * to x 120–888, y 288–1248; organic posts cover less of the bottom, so we
 * allow critical text down to TEXT_BOTTOM and let the simulation bleed further.
 *
 * Rules of thumb used by the videos:
 *  - Hook text lives in the top band (y 288–560), which has no right rail, so it may span x 72–1008.
 *  - Labels, counters and winner text stay inside SAFE (and left of `notchRight` below `notchTop`).
 *  - The simulation itself may extend to CONTENT (decoration is fine under UI).
 */
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const CANVAS = { w: 1080, h: 1920 } as const;

export const SAFE = {
  top: 288,
  /** critical text must sit above this (ad templates say 1248; organic captions start ~1450) */
  bottom: 1320,
  left: 80,
  right: 940,
  /** below notchTop the TikTok/Reels action column covers x > notchRight */
  notchTop: 840,
  notchRight: 880,
  /** hook band: no right rail up here */
  hook: { x0: 72, x1: 1008, y0: 288, y1: 560 },
  get rect(): Rect {
    return { x: this.left, y: this.top, w: this.right - this.left, h: this.bottom - this.top };
  },
} as const;

/** Where the simulation itself may draw (non-critical pixels may sit under UI). */
export const CONTENT = { left: 48, right: 960, top: 288, bottom: 1500 } as const;

/** Minimum readable sizes on a phone (px on the 1080-wide canvas). */
export const TYPE = {
  min: 44,
  label: 56,
  big: 72,
  hook: 100,
} as const;

export function inset(r: Rect, dx: number, dy = dx): Rect {
  return { x: r.x + dx, y: r.y + dy, w: r.w - 2 * dx, h: r.h - 2 * dy };
}

/** Split a rect into a grid of cells with gaps. */
export function grid(r: Rect, cols: number, rows: number, gapX: number, gapY = gapX): Rect[] {
  const cw = (r.w - gapX * (cols - 1)) / cols;
  const ch = (r.h - gapY * (rows - 1)) / rows;
  const out: Rect[] = [];
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) out.push({ x: r.x + i * (cw + gapX), y: r.y + j * (ch + gapY), w: cw, h: ch });
  return out;
}
