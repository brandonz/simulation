export const clamp = (x: number, lo = 0, hi = 1) => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const invLerp = (a: number, b: number, x: number) => (b === a ? 0 : (x - a) / (b - a));
export const remap = (x: number, a0: number, a1: number, b0: number, b1: number, clamped = true) => {
  const t = invLerp(a0, a1, x);
  return lerp(b0, b1, clamped ? clamp(t) : t);
};
export const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const fract = (x: number) => x - Math.floor(x);
export const TAU = Math.PI * 2;

export type Ease = (t: number) => number;

export const ease = {
  linear: (t: number) => t,
  inQuad: (t: number) => t * t,
  outQuad: (t: number) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  inCubic: (t: number) => t * t * t,
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  outQuint: (t: number) => 1 - Math.pow(1 - t, 5),
  inExpo: (t: number) => (t === 0 ? 0 : Math.pow(2, 10 * t - 10)),
  outExpo: (t: number) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t)),
  outBack: (t: number) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
  outElastic: (t: number) => {
    if (t === 0 || t === 1) return t;
    return Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1;
  },
} satisfies Record<string, Ease>;

/**
 * Normalised progress of `t` through the window [start, start+dur], eased.
 * Returns 0 before the window and 1 after it.
 */
export function prog(t: number, start: number, dur: number, e: Ease = ease.linear): number {
  if (dur <= 0) return t >= start ? 1 : 0;
  return e(clamp((t - start) / dur));
}

/** 0→1→0 envelope: fades in over `fin`, holds, fades out over `fout`. */
export function window01(t: number, start: number, end: number, fin = 0.25, fout = 0.25): number {
  if (t < start || t > end) return 0;
  const a = fin > 0 ? clamp((t - start) / fin) : 1;
  const b = fout > 0 ? clamp((end - t) / fout) : 1;
  return Math.min(a, b);
}

/** Exponential smoothing helper that is frame-rate independent. */
export function damp(current: number, target: number, lambda: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

export function formatInt(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}
