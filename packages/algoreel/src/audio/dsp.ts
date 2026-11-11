/** Offline DSP building blocks: reverb, filters, limiter, loudness (ITU-R BS.1770). */

/** Freeverb-style stereo reverb (Schroeder/Moorer: 8 combs + 4 allpasses per channel). */
export function freeverb(
  inL: Float32Array,
  inR: Float32Array,
  sampleRate: number,
  opts: { room?: number; damp?: number; width?: number } = {},
): [Float32Array, Float32Array] {
  const room = opts.room ?? 0.82;
  const damp = opts.damp ?? 0.35;
  const width = opts.width ?? 1;
  const k = sampleRate / 44100;
  const combT = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((x) => Math.round(x * k));
  const apT = [556, 441, 341, 225].map((x) => Math.round(x * k));
  const spread = Math.round(23 * k);
  const n = inL.length;
  const outL = new Float32Array(n);
  const outR = new Float32Array(n);
  const feedback = room * 0.28 + 0.7;
  const d1 = damp * 0.4;
  const d2 = 1 - d1;
  const run = (input: Float32Array, out: Float32Array, off: number) => {
    const combs = combT.map((len) => ({ buf: new Float32Array(len + off), i: 0, store: 0 }));
    const aps = apT.map((len) => ({ buf: new Float32Array(len + off), i: 0 }));
    for (let s = 0; s < n; s++) {
      const x = input[s] * 0.015;
      let acc = 0;
      for (const c of combs) {
        const y = c.buf[c.i];
        c.store = y * d2 + c.store * d1;
        c.buf[c.i] = x + c.store * feedback;
        if (++c.i >= c.buf.length) c.i = 0;
        acc += y;
      }
      for (const a of aps) {
        const b = a.buf[a.i];
        a.buf[a.i] = acc + b * 0.5;
        if (++a.i >= a.buf.length) a.i = 0;
        acc = b - acc;
      }
      out[s] = acc;
    }
  };
  run(inL, outL, 0);
  run(inR, outR, spread);
  if (width < 1) {
    const w1 = (1 + width) / 2;
    const w2 = (1 - width) / 2;
    for (let s = 0; s < n; s++) {
      const l = outL[s];
      const r = outR[s];
      outL[s] = l * w1 + r * w2;
      outR[s] = r * w1 + l * w2;
    }
  }
  return [outL, outR];
}

/** RBJ biquad, processed in place. */
export function biquad(
  x: Float32Array,
  sampleRate: number,
  type: 'lowpass' | 'highpass' | 'peak' | 'lowshelf' | 'highshelf',
  freq: number,
  q = 0.707,
  gainDb = 0,
): void {
  const w0 = (2 * Math.PI * freq) / sampleRate;
  const cos = Math.cos(w0);
  const alpha = Math.sin(w0) / (2 * q);
  const A = Math.pow(10, gainDb / 40);
  let b0 = 1, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  switch (type) {
    case 'lowpass':
      b0 = (1 - cos) / 2; b1 = 1 - cos; b2 = (1 - cos) / 2; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
      break;
    case 'highpass':
      b0 = (1 + cos) / 2; b1 = -(1 + cos); b2 = (1 + cos) / 2; a0 = 1 + alpha; a1 = -2 * cos; a2 = 1 - alpha;
      break;
    case 'peak':
      b0 = 1 + alpha * A; b1 = -2 * cos; b2 = 1 - alpha * A; a0 = 1 + alpha / A; a1 = -2 * cos; a2 = 1 - alpha / A;
      break;
    case 'lowshelf': {
      const sq = 2 * Math.sqrt(A) * alpha;
      b0 = A * (A + 1 - (A - 1) * cos + sq); b1 = 2 * A * (A - 1 - (A + 1) * cos); b2 = A * (A + 1 - (A - 1) * cos - sq);
      a0 = A + 1 + (A - 1) * cos + sq; a1 = -2 * (A - 1 + (A + 1) * cos); a2 = A + 1 + (A - 1) * cos - sq;
      break;
    }
    case 'highshelf': {
      const sq = 2 * Math.sqrt(A) * alpha;
      b0 = A * (A + 1 + (A - 1) * cos + sq); b1 = -2 * A * (A - 1 + (A + 1) * cos); b2 = A * (A + 1 + (A - 1) * cos - sq);
      a0 = A + 1 - (A - 1) * cos + sq; a1 = 2 * (A - 1 - (A + 1) * cos); a2 = A + 1 - (A - 1) * cos - sq;
      break;
    }
  }
  filterInPlace(x, [b0 / a0, b1 / a0, b2 / a0], [1, a1 / a0, a2 / a0]);
}

function filterInPlace(x: Float32Array, b: number[], a: number[]): void {
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const x0 = x[i];
    const y0 = b[0] * x0 + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2;
    x2 = x1; x1 = x0; y2 = y1; y1 = y0;
    x[i] = y0;
  }
}

function filtered(x: Float32Array, b: number[], a: number[]): Float32Array {
  const y = new Float32Array(x);
  filterInPlace(y, b, a);
  return y;
}

/** Integrated loudness (LUFS) per ITU-R BS.1770-4 with absolute + relative gating. 48 kHz. */
export function integratedLoudness(L: Float32Array, R: Float32Array, sampleRate = 48000): number {
  if (sampleRate !== 48000) throw new Error('integratedLoudness: coefficients are for 48 kHz');
  const shelfB = [1.53512485958697, -2.69169618940638, 1.19839281085285];
  const shelfA = [1, -1.69065929318241, 0.73248077421585];
  const hpB = [1.0, -2.0, 1.0];
  const hpA = [1, -1.99004745483398, 0.99007225036621];
  const kL = filtered(filtered(L, shelfB, shelfA), hpB, hpA);
  const kR = filtered(filtered(R, shelfB, shelfA), hpB, hpA);
  const block = Math.round(0.4 * sampleRate);
  const hop = Math.round(0.1 * sampleRate);
  const zs: number[] = [];
  for (let s = 0; s + block <= kL.length; s += hop) {
    let sl = 0, sr = 0;
    for (let i = s; i < s + block; i++) {
      sl += kL[i] * kL[i];
      sr += kR[i] * kR[i];
    }
    zs.push(sl / block + sr / block);
  }
  const lk = (z: number) => -0.691 + 10 * Math.log10(z);
  const abs = zs.filter((z) => lk(z) > -70);
  if (abs.length === 0) return -Infinity;
  const meanAbs = abs.reduce((a, b) => a + b, 0) / abs.length;
  const rel = lk(meanAbs) - 10;
  const gated = abs.filter((z) => lk(z) > rel);
  return lk(gated.reduce((a, b) => a + b, 0) / gated.length);
}

/**
 * Lookahead peak limiter (min-filter + box-smoothed gain, exponential release).
 * Applied in place to both channels.
 */
export function limit(L: Float32Array, R: Float32Array, sampleRate: number, ceilingDb = -1.5, lookaheadMs = 5, releaseMs = 120): void {
  const ceil = Math.pow(10, ceilingDb / 20);
  const n = L.length;
  const la = Math.max(1, Math.round((lookaheadMs / 1000) * sampleRate));
  const req = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = Math.max(Math.abs(L[i]), Math.abs(R[i]));
    req[i] = p > ceil ? ceil / p : 1;
  }
  // moving minimum over [i, i + 2*la]
  const win = 2 * la;
  const mn = new Float32Array(n);
  const dq: number[] = [];
  let head = 0;
  for (let i = n - 1; i >= 0; i--) {
    while (dq.length > head && req[dq[dq.length - 1]] >= req[i]) dq.pop();
    dq.push(i);
    while (dq[head] > i + win) head++;
    mn[i] = req[dq[head]];
  }
  // release smoothing (backwards-looking), then box filter over la
  const rel = Math.exp(-1 / ((releaseMs / 1000) * sampleRate));
  let gPrev = 1;
  for (let i = 0; i < n; i++) {
    const target = mn[i];
    gPrev = target < gPrev ? target : target + (gPrev - target) * rel;
    mn[i] = gPrev;
  }
  let acc = 0;
  const g = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    acc += mn[i];
    if (i >= la) acc -= mn[i - la];
    g[i] = acc / Math.min(i + 1, la);
  }
  for (let i = 0; i < n; i++) {
    L[i] *= g[i];
    R[i] *= g[i];
  }
  // hard safety clip (should rarely engage)
  for (let i = 0; i < n; i++) {
    if (L[i] > ceil) L[i] = ceil; else if (L[i] < -ceil) L[i] = -ceil;
    if (R[i] > ceil) R[i] = ceil; else if (R[i] < -ceil) R[i] = -ceil;
  }
}

export function peakDb(L: Float32Array, R: Float32Array): number {
  let p = 0;
  for (let i = 0; i < L.length; i++) p = Math.max(p, Math.abs(L[i]), Math.abs(R[i]));
  return 20 * Math.log10(p || 1e-12);
}
