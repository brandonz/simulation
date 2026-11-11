/** Musical helpers: scales, note mapping and grid quantisation for sonification. */

export const SCALES = {
  majorPentatonic: [0, 2, 4, 7, 9],
  minorPentatonic: [0, 3, 5, 7, 10],
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  lydian: [0, 2, 4, 6, 7, 9, 11],
  hirajoshi: [0, 2, 3, 7, 8],
  chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
} as const;
export type ScaleName = keyof typeof SCALES;

export const midiToFreq = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

/** MIDI note of scale degree `deg` (may be negative / exceed one octave). */
export function degreeToMidi(root: number, scale: readonly number[], deg: number): number {
  const n = scale.length;
  const oct = Math.floor(deg / n);
  const idx = ((deg % n) + n) % n;
  return root + oct * 12 + scale[idx];
}

/**
 * Map x ∈ [0,1] onto the notes of a scale between lowMidi and highMidi.
 * Classic sonification: value → pitch, but always in key.
 */
export function valueToMidi(x: number, lowMidi: number, highMidi: number, root: number, scale: readonly number[]): number {
  const notes: number[] = [];
  for (let m = lowMidi; m <= highMidi; m++) {
    const pc = (((m - root) % 12) + 12) % 12;
    if (scale.includes(pc)) notes.push(m);
  }
  const i = Math.max(0, Math.min(notes.length - 1, Math.round(x * (notes.length - 1))));
  return notes[i];
}

/** A tempo grid. Quantising sonification triggers to it turns chaotic events into rhythm. */
export class Pulse {
  readonly step: number;
  constructor(
    readonly bpm: number,
    readonly subdiv = 4,
    readonly offset = 0,
  ) {
    this.step = 60 / bpm / subdiv;
  }
  slot(t: number): number {
    return Math.floor((t - this.offset) / this.step + 1e-9);
  }
  timeOf(slot: number): number {
    return this.offset + slot * this.step;
  }
  /** Next grid time ≥ t. */
  next(t: number): number {
    return this.timeOf(Math.ceil((t - this.offset) / this.step - 1e-9));
  }
  beatIndex(t: number): number {
    return Math.floor((t - this.offset) / (60 / this.bpm));
  }
}

/**
 * Rate-limits triggers per key per grid slot (and globally), returning the
 * quantised time to play at or null if the slot is full.
 */
export class NoteGate {
  private used = new Map<string, number>();
  private slotCount = new Map<number, number>();
  constructor(
    private pulse: Pulse,
    private maxPerKeyPerSlot = 1,
    private maxPerSlot = 4,
  ) {}
  trigger(key: string, t: number): number | null {
    const qt = this.pulse.next(t);
    const slot = this.pulse.slot(qt + 1e-6);
    const k = `${key}@${slot}`;
    const n = this.used.get(k) ?? 0;
    const total = this.slotCount.get(slot) ?? 0;
    if (n >= this.maxPerKeyPerSlot || total >= this.maxPerSlot) return null;
    this.used.set(k, n + 1);
    this.slotCount.set(slot, total + 1);
    return qt;
  }
}

/** Simple time-based limiter: allows at most one trigger per `minGap` seconds per key. */
export class RateLimiter {
  private last = new Map<string, number>();
  constructor(private minGap: number) {}
  ok(key: string, t: number): boolean {
    const l = this.last.get(key);
    if (l !== undefined && t - l < this.minGap) return false;
    this.last.set(key, t);
    return true;
  }
}

import type { AudioScore } from './score.ts';

/**
 * A state-driven rhythm section. Call update(t) every frame; on each beat it
 * schedules kick / hats / claps whose density follows `intensity(t)` (0..1),
 * so the groove builds as the race gets closer. Beats are skipped while
 * `muted(t)` is true (e.g. during a freeze-frame).
 */
export class BeatBed {
  private lastBeat = -1;
  readonly pulse: Pulse;
  constructor(
    private audio: AudioScore,
    readonly bpm: number,
    readonly start: number,
    readonly end: number,
    private intensity: (t: number) => number,
    private muted: (t: number) => boolean = () => false,
    private level = 1,
  ) {
    this.pulse = new Pulse(bpm, 4, start);
  }
  update(t: number): void {
    if (t < this.start || t >= this.end) return;
    const beat = this.pulse.beatIndex(t);
    if (beat === this.lastBeat) return;
    this.lastBeat = beat;
    const bt = this.start + beat * (60 / this.bpm);
    if (this.muted(bt)) return;
    const k = Math.max(0, Math.min(1, this.intensity(t)));
    const L = this.level;
    const eighth = 30 / this.bpm;
    this.audio.kick(bt, (0.3 + 0.3 * k) * L);
    this.audio.hat(bt + eighth, (0.05 + 0.07 * k) * L, 0.25);
    if (k > 0.45 && beat % 2 === 1) this.audio.clap(bt, 0.16 * L);
    if (k > 0.75) {
      this.audio.hat(bt + eighth / 2, 0.04 * L, -0.25);
      this.audio.hat(bt + eighth * 1.5, 0.04 * L, -0.25);
    }
  }
}

export interface Note {
  /** MIDI note, or null for a rest */
  m: number | null;
  /** duration in steps (e.g. eighth notes) */
  d: number;
}

/** Parse "A3 B3 C4 D4 E4 C4 E4:2 ..." (":n" = duration in steps, "r" = rest). */
export function parseMelody(src: string): Note[] {
  const names: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  return src
    .trim()
    .split(/\s+/)
    .map((tok) => {
      const [n, d] = tok.split(':');
      const dur = d ? Number(d) : 1;
      if (n === 'r') return { m: null, d: dur };
      const mm = /^([A-G])([#b]?)(-?\d)$/.exec(n);
      if (!mm) throw new Error(`bad note ${tok}`);
      const acc = mm[2] === '#' ? 1 : mm[2] === 'b' ? -1 : 0;
      return { m: 12 * (Number(mm[3]) + 1) + names[mm[1]] + acc, d: dur };
    });
}

export function transpose(notes: Note[], semis: number): Note[] {
  return notes.map((n) => ({ m: n.m === null ? null : n.m + semis, d: n.d }));
}

/**
 * Plays a melody on its own clock whose speed (steps per second) is supplied
 * every frame, so the music can accelerate with the action. Loops forever.
 * onNote fires with the exact (sub-frame) start time of each note.
 */
export class MelodyPlayer {
  private pos = 0; // in steps
  private idx = 0;
  private noteEnd: number;
  private steps = 0;
  constructor(
    readonly notes: Note[],
    private onNote: (t: number, note: Note, index: number, stepDur: number) => void,
    private onStep?: (t: number, step: number) => void,
  ) {
    this.noteEnd = 0;
  }
  /** Advance from t to t+dt at `rate` steps per second. */
  update(t: number, dt: number, rate: number): void {
    if (rate <= 0) return;
    const end = this.pos + rate * dt;
    // step callbacks (e.g. drums on the beat)
    while (this.steps < end) {
      if (this.steps >= this.pos) this.onStep?.(t + (this.steps - this.pos) / rate, this.steps);
      this.steps++;
    }
    while (this.noteEnd <= end) {
      const note = this.notes[this.idx];
      const at = t + (this.noteEnd - this.pos) / rate;
      if (note.m !== null) this.onNote(at, note, this.idx, 1 / rate);
      this.noteEnd += note.d;
      this.idx = (this.idx + 1) % this.notes.length;
    }
    this.pos = end;
  }
}

/** Public-domain themes (transcribed by hand; arrangements are our own). */
export const THEMES = {
  /** Grieg — In the Hall of the Mountain King (1875), main theme in A minor, eighth-note steps. */
  mountainKing: 'A3 B3 C4 D4 E4 C4 E4:2 D#4 B3 D#4:2 D4 A#3 D4:2 A3 B3 C4 D4 E4 C4 E4 A4 G4 E4 C4 E4 G4:4',
  /** Beethoven — Ode to Joy (1824), quarter-note steps. */
  odeToJoy: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4:1.5 D4:0.5 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4:1.5 C4:0.5 C4:2',
  /** Beethoven — Für Elise (1810), opening, sixteenth-note steps. */
  furElise: 'E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 r C4 E4 A4 B4:2 r E4 G#4 B4 C5:2 r E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 r C4 E4 A4 B4:2 r E4 C5 B4 A4:3 r',
} as const;

/** Event-driven melody: every trigger plays the next note (rests skipped). "Can you guess the song?" */
export class MelodyStepper {
  private i = 0;
  private last = -Infinity;
  constructor(
    readonly notes: Note[],
    /** minimum seconds between notes, so dense collisions stay musical */
    private minGap = 0.09,
  ) {}
  /** Returns the next MIDI note if allowed at time t, else null. */
  next(t: number): number | null {
    if (t - this.last < this.minGap) return null;
    for (let guard = 0; guard < this.notes.length; guard++) {
      const n = this.notes[this.i];
      this.i = (this.i + 1) % this.notes.length;
      if (n.m !== null) {
        this.last = t;
        return n.m;
      }
    }
    return null;
  }
}
