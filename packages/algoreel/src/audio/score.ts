import { biquad, freeverb, integratedLoudness, limit, peakDb } from './dsp.ts';

export type Wave = 'sine' | 'triangle' | 'square' | 'saw' | 'soft' | 'bell' | 'glass' | 'marimba' | 'pluck' | 'organ';

export interface ToneOpts {
  freq: number;
  /** total length in seconds (including release) */
  dur?: number;
  /** linear amplitude 0..1 */
  vel?: number;
  wave?: Wave;
  /** -1 (left) .. 1 (right) */
  pan?: number;
  attack?: number;
  /** exponential decay time-constant in seconds (Infinity = sustain) */
  decay?: number;
  release?: number;
  /** frequency multiplier reached at the end of the note (pitch glide) */
  glide?: number;
  /** reverb send 0..1 */
  reverb?: number;
  /** detune in cents (for chorus-y doubles) */
  cents?: number;
}

export interface NoiseOpts {
  dur: number;
  vel?: number;
  pan?: number;
  attack?: number;
  decay?: number;
  release?: number;
  /** band-pass centre sweep (Hz); omit for white noise */
  from?: number;
  to?: number;
  q?: number;
  /** amplitude curve exponent for the attack (risers use >1) */
  curve?: number;
  reverb?: number;
}

type Event =
  | { kind: 'tone'; t: number; o: ToneOpts }
  | { kind: 'noise'; t: number; o: NoiseOpts };

export interface RenderedAudio {
  L: Float32Array;
  R: Float32Array;
  sampleRate: number;
  lufs: number;
  peakDb: number;
}

/**
 * An offline, sample-accurate score of procedural sounds. Videos schedule
 * events at video timestamps while they simulate; render() synthesises the
 * whole track, adds reverb, normalises to a loudness target and limits peaks.
 */
export class AudioScore {
  readonly events: Event[] = [];
  constructor(readonly sampleRate = 48000) {}

  tone(t: number, o: ToneOpts): void {
    if (!(o.freq > 0) || !(t >= 0)) return;
    this.events.push({ kind: 'tone', t, o });
  }

  noise(t: number, o: NoiseOpts): void {
    if (!(t >= 0)) return;
    this.events.push({ kind: 'noise', t, o });
  }

  /** Several tones at once (MIDI → Hz handled by caller). */
  chord(t: number, freqs: number[], o: Omit<ToneOpts, 'freq'>): void {
    const n = freqs.length;
    freqs.forEach((f, i) => this.tone(t, { ...o, freq: f, vel: (o.vel ?? 0.3) / Math.sqrt(n), pan: (o.pan ?? 0) + (n > 1 ? (i / (n - 1) - 0.5) * 0.6 : 0) }));
  }

  // ---- ready-made SFX -------------------------------------------------------
  /** Punchy kick tuned for phone speakers: more knock (120–200 Hz) and click, less sub. */
  kick(t: number, vel = 0.9): void {
    this.tone(t, { freq: 190, glide: 0.42, dur: 0.22, decay: 0.07, attack: 0.001, wave: 'sine', vel });
    this.noise(t, { dur: 0.02, vel: vel * 0.35, from: 3500, to: 2500, q: 0.8 });
  }
  hat(t: number, vel = 0.25, pan = 0.2): void {
    this.noise(t, { dur: 0.06, decay: 0.018, vel, from: 9000, to: 9000, q: 0.9, pan });
  }
  clap(t: number, vel = 0.4): void {
    for (let i = 0; i < 3; i++) this.noise(t + i * 0.011, { dur: 0.16, decay: i === 2 ? 0.07 : 0.012, vel: vel * (i === 2 ? 1 : 0.7), from: 1400, to: 1400, q: 1.2, reverb: 0.25 });
  }
  /** Big low hit for eliminations / reveals. */
  impact(t: number, vel = 1): void {
    this.tone(t, { freq: 90, glide: 0.33, dur: 1.4, decay: 0.45, attack: 0.002, wave: 'sine', vel: vel * 0.9 });
    this.tone(t, { freq: 45, dur: 1.2, decay: 0.5, wave: 'sine', vel: vel * 0.5 });
    this.noise(t, { dur: 0.9, decay: 0.22, vel: vel * 0.35, from: 900, to: 120, q: 0.8, reverb: 0.5 });
  }
  /** Tension riser from t0 to t1 (noise sweep + rising tone). */
  riser(t0: number, t1: number, vel = 0.35, fromHz = 220, toHz = 880): void {
    const dur = t1 - t0;
    this.noise(t0, { dur, attack: dur * 0.95, curve: 2.2, release: 0.05, vel, from: 400, to: 7000, q: 1.5, reverb: 0.3 });
    this.tone(t0, { freq: fromHz, glide: toHz / fromHz, dur, attack: dur * 0.9, release: 0.05, decay: Infinity, wave: 'saw', vel: vel * 0.18, reverb: 0.3 });
    this.tone(t0, { freq: fromHz * 1.005, glide: toHz / fromHz, dur, attack: dur * 0.9, release: 0.05, decay: Infinity, wave: 'saw', vel: vel * 0.18, reverb: 0.3, pan: 0.4 });
  }
  whoosh(t: number, vel = 0.3, dur = 0.45, up = true): void {
    this.noise(t, { dur, attack: dur * 0.55, curve: 1.6, release: dur * 0.45, vel, from: up ? 500 : 5000, to: up ? 5000 : 500, q: 2, reverb: 0.2 });
  }
  /** Bright arpeggiated "win" sting. freqs ascending. */
  sting(t: number, freqs: number[], vel = 0.35, gap = 0.07, wave: Wave = 'bell'): void {
    freqs.forEach((f, i) => this.tone(t + i * gap, { freq: f, dur: 1.6, decay: 0.7, wave, vel, reverb: 0.45, pan: (i / Math.max(1, freqs.length - 1) - 0.5) * 0.5 }));
  }
  /** Sustained pad between t0 and t1. */
  pad(t0: number, t1: number, freqs: number[], vel = 0.08, wave: Wave = 'organ'): void {
    for (const f of freqs) {
      for (const c of [-7, 7]) this.tone(t0, { freq: f, cents: c, dur: t1 - t0, attack: 1.2, release: 1.2, decay: Infinity, wave, vel: vel / freqs.length, reverb: 0.6, pan: c / 14 });
    }
  }

  // ---- rendering -------------------------------------------------------------
  render(
    duration: number,
    opts: { targetLufs?: number; ceilingDb?: number; reverbMix?: number; room?: number; lowCutHz?: number; lowShelfDb?: number; presenceDb?: number } = {},
  ): RenderedAudio {
    const sr = this.sampleRate;
    const n = Math.ceil(duration * sr);
    const L = new Float32Array(n);
    const R = new Float32Array(n);
    const SL = new Float32Array(n);
    const SR = new Float32Array(n);
    let seed = 1234567;
    const rnd = () => {
      seed ^= seed << 13; seed >>>= 0;
      seed ^= seed >>> 17;
      seed ^= seed << 5; seed >>>= 0;
      return seed / 4294967296 * 2 - 1;
    };

    for (const ev of this.events) {
      const start = Math.round(ev.t * sr);
      if (start >= n) continue;
      if (ev.kind === 'tone') renderTone(ev.o, start, sr, n, L, R, SL, SR, rnd);
      else renderNoise(ev.o, start, sr, n, L, R, SL, SR, rnd);
    }

    const [wl, wr] = freeverb(SL, SR, sr, { room: opts.room ?? 0.84, damp: 0.4 });
    const mixW = opts.reverbMix ?? 1;
    for (let i = 0; i < n; i++) {
      L[i] += wl[i] * mixW;
      R[i] += wr[i] * mixW;
    }
    // master EQ: phones barely reproduce < 150 Hz, so spend the loudness budget where the melody lives
    const lowCut = opts.lowCutHz ?? 60;
    const shelf = opts.lowShelfDb ?? -4;
    const presence = opts.presenceDb ?? 2.5;
    for (const ch of [L, R]) {
      biquad(ch, sr, 'highpass', lowCut, 0.7);
      if (shelf) biquad(ch, sr, 'lowshelf', 160, 0.7, shelf);
      if (presence) biquad(ch, sr, 'peak', 2200, 0.8, presence);
    }

    const target = opts.targetLufs ?? -14;
    const ceiling = opts.ceilingDb ?? -2.3;
    let lufs = integratedLoudness(L, R, sr);
    for (let pass = 0; pass < 3 && Number.isFinite(lufs); pass++) {
      const gain = Math.pow(10, (target - lufs) / 20);
      for (let i = 0; i < n; i++) {
        L[i] *= gain;
        R[i] *= gain;
      }
      limit(L, R, sr, ceiling);
      lufs = integratedLoudness(L, R, sr);
      if (Math.abs(lufs - target) < 0.3) break;
    }
    // short fade-in/out to avoid clicks at the edges
    const fade = Math.min(n, Math.round(0.004 * sr));
    for (let i = 0; i < fade; i++) {
      const k = i / fade;
      L[i] *= k; R[i] *= k;
      L[n - 1 - i] *= k; R[n - 1 - i] *= k;
    }
    return { L, R, sampleRate: sr, lufs, peakDb: peakDb(L, R) };
  }
}

function panGains(pan: number): [number, number] {
  const p = (Math.max(-1, Math.min(1, pan)) + 1) * (Math.PI / 4);
  return [Math.cos(p) * Math.SQRT2, Math.sin(p) * Math.SQRT2];
}

function polyBlep(t: number, dt: number): number {
  if (t < dt) {
    t /= dt;
    return t + t - t * t - 1;
  }
  if (t > 1 - dt) {
    t = (t - 1) / dt;
    return t * t + t + t + 1;
  }
  return 0;
}

function renderTone(
  o: ToneOpts, start: number, sr: number, n: number,
  L: Float32Array, R: Float32Array, SL: Float32Array, SR: Float32Array, rnd: () => number,
): void {
  const dur = o.dur ?? 0.25;
  const len = Math.min(n - start, Math.round(dur * sr));
  if (len <= 0) return;
  const vel = o.vel ?? 0.3;
  const wave = o.wave ?? 'sine';
  const attack = Math.max(0.0005, o.attack ?? 0.004);
  const decay = o.decay ?? dur * 0.45;
  const release = Math.min(dur, o.release ?? Math.min(0.05, dur * 0.3));
  const [gl, gr] = panGains(o.pan ?? 0);
  const send = o.reverb ?? 0.15;
  const f0 = o.freq * Math.pow(2, (o.cents ?? 0) / 1200);
  const glide = o.glide ?? 1;
  const lnGlide = Math.log(glide);
  let phase = 0;
  // Karplus–Strong state
  let ks: Float32Array | null = null;
  let ksi = 0;
  if (wave === 'pluck') {
    const period = Math.max(2, Math.round(sr / f0));
    ks = new Float32Array(period);
    for (let i = 0; i < period; i++) ks[i] = rnd();
  }
  const twoPi = Math.PI * 2;
  for (let i = 0; i < len; i++) {
    const tt = i / sr;
    let env = tt < attack ? tt / attack : 1;
    if (decay !== Infinity) env *= Math.exp(-(tt - Math.min(tt, attack)) / decay);
    const rem = (len - i) / sr;
    if (rem < release) env *= rem / release;
    if (env < 1e-5 && tt > attack) break;
    const f = glide === 1 ? f0 : f0 * Math.exp((lnGlide * i) / len);
    const dt = f / sr;
    phase += dt;
    if (phase >= 1) phase -= Math.floor(phase);
    const ph = phase * twoPi;
    let s: number;
    switch (wave) {
      case 'sine':
        s = Math.sin(ph);
        break;
      case 'triangle':
        s = (2 / Math.PI) * Math.asin(Math.sin(ph));
        break;
      case 'square':
        s = (phase < 0.5 ? 1 : -1) + polyBlep(phase, dt) - polyBlep((phase + 0.5) % 1, dt);
        s *= 0.6;
        break;
      case 'saw':
        s = (2 * phase - 1 - polyBlep(phase, dt)) * 0.6;
        break;
      case 'soft':
        s = Math.sin(ph) + 0.22 * Math.sin(2 * ph) * Math.exp(-tt / 0.06) + 0.06 * Math.sin(3 * ph);
        break;
      case 'organ':
        s = 0.7 * Math.sin(ph) + 0.25 * Math.sin(2 * ph) + 0.1 * Math.sin(3 * ph) + 0.05 * Math.sin(4 * ph);
        break;
      case 'bell': {
        const idx = 2.2 * Math.exp(-tt / 0.25);
        s = Math.sin(ph + idx * Math.sin(ph * 3.5));
        break;
      }
      case 'glass': {
        const idx = 1.4 * Math.exp(-tt / 0.12);
        s = Math.sin(ph + idx * Math.sin(ph * 2)) * 0.9 + 0.1 * Math.sin(ph * 4.07) * Math.exp(-tt / 0.08);
        break;
      }
      case 'marimba':
        s = Math.sin(ph) + 0.35 * Math.sin(4 * ph) * Math.exp(-tt / 0.025) + 0.15 * Math.sin(10 * ph) * Math.exp(-tt / 0.008);
        break;
      case 'pluck': {
        const buf = ks!;
        const j = ksi;
        const k = (ksi + 1) % buf.length;
        s = buf[j];
        buf[j] = 0.497 * (buf[j] + buf[k]);
        ksi = k;
        break;
      }
      default:
        s = Math.sin(ph);
    }
    const v = s * env * vel;
    const idx = start + i;
    L[idx] += v * gl;
    R[idx] += v * gr;
    if (send > 0) {
      SL[idx] += v * gl * send;
      SR[idx] += v * gr * send;
    }
  }
}

function renderNoise(
  o: NoiseOpts, start: number, sr: number, n: number,
  L: Float32Array, R: Float32Array, SL: Float32Array, SR: Float32Array, rnd: () => number,
): void {
  const len = Math.min(n - start, Math.round(o.dur * sr));
  if (len <= 0) return;
  const vel = o.vel ?? 0.3;
  const attack = Math.max(0.0005, o.attack ?? 0.002);
  const decay = o.decay ?? Infinity;
  const release = Math.min(o.dur, o.release ?? Math.min(0.03, o.dur * 0.3));
  const curve = o.curve ?? 1;
  const [gl, gr] = panGains(o.pan ?? 0);
  const send = o.reverb ?? 0.1;
  const useFilter = o.from !== undefined;
  const q = o.q ?? 1;
  // TPT state-variable filter (band-pass)
  let ic1 = 0, ic2 = 0;
  for (let i = 0; i < len; i++) {
    const tt = i / sr;
    let env = tt < attack ? Math.pow(tt / attack, curve) : 1;
    if (decay !== Infinity) env *= Math.exp(-(tt - Math.min(tt, attack)) / decay);
    const rem = (len - i) / sr;
    if (rem < release) env *= rem / release;
    let x = rnd();
    if (useFilter) {
      const fc = o.from! * Math.pow((o.to ?? o.from!) / o.from!, i / len);
      const g = Math.tan((Math.PI * Math.min(fc, sr * 0.45)) / sr);
      const k = 1 / q;
      const a1 = 1 / (1 + g * (g + k));
      const a2 = g * a1;
      const a3 = g * a2;
      const v3 = x - ic2;
      const v1 = a1 * ic1 + a2 * v3;
      const v2 = ic2 + a2 * ic1 + a3 * v3;
      ic1 = 2 * v1 - ic1;
      ic2 = 2 * v2 - ic2;
      x = v1 * 1.6; // band-pass output, rough gain compensation
    }
    const v = x * env * vel;
    const idx = start + i;
    L[idx] += v * gl;
    R[idx] += v * gr;
    if (send > 0) {
      SL[idx] += v * gl * send;
      SR[idx] += v * gr * send;
    }
  }
}
