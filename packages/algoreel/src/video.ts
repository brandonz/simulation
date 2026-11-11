import { createCanvas, type Canvas } from '@napi-rs/canvas';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { parseArgs } from 'node:util';
import { Rng } from './core/rng.ts';
import { AudioScore } from './audio/score.ts';
import { writeWav } from './audio/wav.ts';
import { FrameEncoder, muxAudio, exportDerivative } from './render/encoder.ts';
import { registerFonts } from './render/fonts.ts';
import { Bloom, Vignette } from './render/post.ts';
import type { Ctx } from './render/draw.ts';
import { SAFE } from './layout/safe.ts';

export interface VideoContext {
  /** design-space size; draw code always uses these coordinates */
  width: number;
  height: number;
  fps: number;
  seed: number;
  rng: Rng;
  audio: AudioScore;
  preview: boolean;
}

/** A stateful scene. update() is called once per frame in increasing time order. */
export interface Scene {
  update(t: number, dt: number): void;
  draw(g: Ctx, t: number): void;
}

export interface PostFx {
  bloom?: number;
  bloomRadius?: number;
  vignette?: number;
  background?: string;
}

export interface VideoMeta {
  title: string;
  caption: string;
  hashtags: string[];
  /** first comment to pin, e.g. a question that seeds discussion */
  pinnedComment?: string;
}

export interface Variant {
  pace: number;
}

export interface VideoDef<Plan> {
  id: string;
  width?: number;
  height?: number;
  fps?: number;
  defaultSeed?: number;
  /**
   * Deterministic headless pre-pass (run the sim, decide pacing).
   * `variant.pace` stretches the pacing (1 = default; 1.5 = 50 % longer cut of the same outcome).
   */
  plan(seed: number, variant?: Variant): Plan;
  duration(plan: Plan): number;
  create(ctx: VideoContext, plan: Plan): Scene;
  post?: PostFx;
  /** Crossfade the last N seconds into frame 0 so autoplay loops are seamless. */
  loopFade?: number;
  /** Seed casting: higher = more watchable (closer race, comebacks, ...). */
  score?(plan: Plan): number;
  /** Short human-readable description of a plan for casting logs. */
  describe?(plan: Plan): string;
  meta?(plan: Plan): VideoMeta;
}

interface RunOptions {
  seed: number;
  preview: boolean;
  out?: string;
  stills?: number[];
  contact?: number;
  cast?: number;
  castFrom?: number;
  audio: boolean;
  overlay: boolean;
  pace: number;
}

function parse(def: VideoDef<unknown>): RunOptions {
  const { values } = parseArgs({
    options: {
      seed: { type: 'string' },
      preview: { type: 'boolean', default: false },
      out: { type: 'string' },
      still: { type: 'string' },
      contact: { type: 'string' },
      cast: { type: 'string' },
      'cast-from': { type: 'string' },
      'no-audio': { type: 'boolean', default: false },
      overlay: { type: 'boolean', default: false },
      pace: { type: 'string' },
    },
    allowPositionals: true,
  });
  return {
    seed: values.seed ? Number(values.seed) : def.defaultSeed ?? 1,
    preview: !!values.preview,
    out: values.out,
    stills: values.still ? values.still.split(',').map(Number) : undefined,
    contact: values.contact ? Number(values.contact) : undefined,
    cast: values.cast ? Number(values.cast) : undefined,
    castFrom: values['cast-from'] ? Number(values['cast-from']) : 1,
    audio: !values['no-audio'],
    overlay: !!values.overlay,
    pace: values.pace ? Number(values.pace) : 1,
  };
}

/** Draws translucent boxes where TikTok/Reels/Shorts UI sits (QA only). */
export function drawPlatformOverlay(g: Ctx, w: number, h: number): void {
  g.save();
  g.fillStyle = 'rgba(255,0,80,0.18)';
  g.fillRect(0, 0, w, SAFE.top);
  g.fillRect(0, SAFE.bottom, w, h - SAFE.bottom);
  g.fillRect(SAFE.right, SAFE.top, w - SAFE.right, SAFE.notchTop - SAFE.top);
  g.fillRect(SAFE.notchRight, SAFE.notchTop, w - SAFE.notchRight, SAFE.bottom - SAFE.notchTop);
  g.fillRect(0, SAFE.top, SAFE.left, SAFE.bottom - SAFE.top);
  // mock right-rail buttons
  g.fillStyle = 'rgba(255,255,255,0.35)';
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.arc(1000, 960 + i * 150, 46, 0, Math.PI * 2);
    g.fill();
  }
  g.fillRect(40, 1500, 600, 44);
  g.fillRect(40, 1570, 820, 34);
  g.fillRect(40, 1630, 500, 34);
  g.restore();
}

class Renderer<Plan> {
  readonly W: number;
  readonly H: number;
  readonly fps: number;
  readonly scale: number;
  readonly canvas: Canvas;
  readonly g: Ctx;
  private bloom?: Bloom;
  private vignette?: Vignette;
  private first?: Canvas;
  duration = 0;

  constructor(
    readonly def: VideoDef<Plan>,
    readonly opts: RunOptions,
  ) {
    this.W = def.width ?? 1080;
    this.H = def.height ?? 1920;
    this.fps = opts.preview ? 30 : def.fps ?? 60;
    this.scale = opts.preview ? 0.5 : 1;
    const dw = Math.round(this.W * this.scale);
    const dh = Math.round(this.H * this.scale);
    this.canvas = createCanvas(dw, dh);
    this.g = this.canvas.getContext('2d');
    const post = def.post ?? {};
    if ((post.bloom ?? 0) > 0) this.bloom = new Bloom(dw, dh, 4);
    if ((post.vignette ?? 0) > 0) this.vignette = new Vignette(dw, dh, post.vignette);
  }

  frame(scene: Scene, t: number): void {
    const { g } = this;
    const post = this.def.post ?? {};
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = post.background ?? '#0b0d12';
    g.fillRect(0, 0, this.canvas.width, this.canvas.height);
    g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
    scene.draw(g, t);
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (this.bloom) this.bloom.apply(g, this.canvas, post.bloom ?? 0.5, (post.bloomRadius ?? 6) * this.scale);
    this.vignette?.apply(g);
    const fade = this.def.loopFade ?? 0;
    if (fade > 0) {
      if (!this.first) {
        this.first = createCanvas(this.canvas.width, this.canvas.height);
        this.first.getContext('2d').drawImage(this.canvas, 0, 0);
      } else if (t > this.duration - fade) {
        g.globalAlpha = Math.min(1, (t - (this.duration - fade)) / fade);
        g.drawImage(this.first, 0, 0);
        g.globalAlpha = 1;
      }
    }
    if (this.opts.overlay) {
      g.setTransform(this.scale, 0, 0, this.scale, 0, 0);
      drawPlatformOverlay(g, this.W, this.H);
      g.setTransform(1, 0, 0, 1, 0, 0);
    }
  }
}

function outDir(id: string): string {
  const dir = path.resolve(process.cwd(), 'out', id);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

/**
 * CLI entry point for a video module.
 *
 *   tsx videos/x/index.ts                 full-quality render (1080×1920 @ def.fps)
 *   tsx videos/x/index.ts --preview       540×960 @ 30 fps, fast encode
 *   tsx videos/x/index.ts --still 1,5,12  PNG stills at those seconds
 *   tsx videos/x/index.ts --contact 2     contact sheet, one tile every 2 s
 *   tsx videos/x/index.ts --cast 200      score 200 seeds, print the best
 *   --seed N   --out file.mp4   --no-audio   --overlay (draw platform UI mock)
 *   --pace 1.5  longer cut of the same outcome (e.g. Reels/TikTok), tagged -pace1.5
 */
export async function runVideo<Plan>(def: VideoDef<Plan>): Promise<void> {
  registerFonts();
  const opts = parse(def as VideoDef<unknown>);

  if (opts.cast) {
    castSeeds(def, opts.castFrom ?? 1, opts.cast, { pace: opts.pace });
    return;
  }

  const t0 = performance.now();
  const plan = def.plan(opts.seed, { pace: opts.pace });
  const duration = def.duration(plan);
  const r = new Renderer(def, opts);
  r.duration = duration;
  const audio = new AudioScore(48000);
  const ctx: VideoContext = {
    width: r.W,
    height: r.H,
    fps: r.fps,
    seed: opts.seed,
    rng: new Rng(opts.seed).fork('render'),
    audio,
    preview: opts.preview,
  };
  const scene = def.create(ctx, plan);
  const totalFrames = Math.round(duration * r.fps);
  const dir = outDir(def.id);
  const tag = `${def.id}-s${opts.seed}${opts.pace !== 1 ? `-pace${opts.pace}` : ''}${opts.preview ? '-preview' : ''}`;
  console.log(`[algoreel] ${def.id} seed=${opts.seed} ${duration.toFixed(2)}s ${totalFrames} frames @${r.fps}fps ${r.canvas.width}x${r.canvas.height}`);
  if (def.describe) console.log(`[algoreel] plan: ${def.describe(plan)}`);

  // ---- stills / contact sheet ------------------------------------------------
  if (opts.stills || opts.contact) {
    const times = opts.stills ?? [];
    if (opts.contact) for (let s = 0; s <= duration; s += opts.contact) times.push(Math.min(s, duration - 1 / r.fps));
    const wantFrames = new Map<number, number>();
    times.forEach((s) => wantFrames.set(Math.min(totalFrames - 1, Math.round(s * r.fps)), s));
    const last = Math.max(...wantFrames.keys());
    const tiles: { t: number; img: Canvas }[] = [];
    for (let f = 0; f <= last; f++) {
      const t = f / r.fps;
      scene.update(t, 1 / r.fps);
      if (f === 0 && !wantFrames.has(0) && def.loopFade) r.frame(scene, t);
      if (wantFrames.has(f)) {
        r.frame(scene, t);
        if (opts.stills) {
          const file = path.join(dir, `${tag}-t${t.toFixed(2)}.png`);
          fs.writeFileSync(file, await r.canvas.encode('png'));
          console.log(`  still ${file}`);
        }
        if (opts.contact) {
          const tw = 270;
          const th = 480;
          const c = createCanvas(tw, th);
          c.getContext('2d').drawImage(r.canvas, 0, 0, tw, th);
          tiles.push({ t, img: c });
        }
      }
    }
    if (opts.contact && tiles.length) {
      const cols = Math.min(8, tiles.length);
      const rows = Math.ceil(tiles.length / cols);
      const sheet = createCanvas(cols * 270, rows * 510);
      const sg = sheet.getContext('2d');
      sg.fillStyle = '#000';
      sg.fillRect(0, 0, sheet.width, sheet.height);
      tiles.forEach((tile, i) => {
        const x = (i % cols) * 270;
        const y = Math.floor(i / cols) * 510;
        sg.drawImage(tile.img, x, y);
        sg.fillStyle = '#fff';
        sg.font = '600 20px Inter';
        sg.fillText(`${tile.t.toFixed(1)}s`, x + 8, y + 500);
      });
      const file = path.join(dir, `${tag}-contact.png`);
      fs.writeFileSync(file, await sheet.encode('png'));
      console.log(`  contact ${file}`);
    }
    return;
  }

  // ---- full render -------------------------------------------------------------
  const silent = path.join(os.tmpdir(), `${tag}-${process.pid}-silent.mp4`);
  const finalOut = opts.out ? path.resolve(opts.out) : path.join(dir, `${tag}.mp4`);
  const enc = new FrameEncoder({
    out: opts.audio ? silent : finalOut,
    width: r.canvas.width,
    height: r.canvas.height,
    fps: r.fps,
    crf: opts.preview ? 23 : 12,
    preset: opts.preview ? 'veryfast' : 'slow',
  });
  let lastPct = -1;
  for (let f = 0; f < totalFrames; f++) {
    const t = f / r.fps;
    scene.update(t, 1 / r.fps);
    r.frame(scene, t);
    await enc.write(r.canvas.data());
    const pct = Math.floor((f / totalFrames) * 10);
    if (pct !== lastPct) {
      lastPct = pct;
      process.stdout.write(`  ${pct * 10}% `);
    }
  }
  await enc.finish();
  process.stdout.write('\n');
  const tVideo = performance.now();
  if (opts.audio) {
    const rendered = audio.render(duration);
    const wav = path.join(dir, `${tag}.wav`);
    writeWav(wav, rendered.L, rendered.R, rendered.sampleRate);
    await muxAudio(silent, wav, finalOut);
    fs.rmSync(silent, { force: true });
    console.log(`[algoreel] audio: ${audio.events.length} events, ${rendered.lufs.toFixed(1)} LUFS, peak ${rendered.peakDb.toFixed(1)} dBFS`);
  }
  if (!opts.preview && r.fps > 30) {
    const ig = finalOut.replace(/\.mp4$/, '-30fps.mp4');
    await exportDerivative(finalOut, ig, { fps: 30 });
    console.log(`[algoreel] wrote ${ig} (Instagram / TikTok derivative)`);
  }
  if (def.meta) {
    fs.writeFileSync(path.join(dir, `${tag}.meta.json`), JSON.stringify({ seed: opts.seed, duration, ...def.meta(plan) }, null, 2));
  }
  console.log(`[algoreel] wrote ${finalOut} (video ${((tVideo - t0) / 1000).toFixed(1)}s, total ${((performance.now() - t0) / 1000).toFixed(1)}s)`);
}

/** Run plan()+score() across seeds and print the most watchable ones. */
export function castSeeds<Plan>(def: VideoDef<Plan>, from: number, count: number, variant: Variant = { pace: 1 }): { seed: number; score: number }[] {
  if (!def.score) throw new Error(`${def.id} has no score() for casting`);
  const results: { seed: number; score: number; desc: string }[] = [];
  const t0 = performance.now();
  for (let s = from; s < from + count; s++) {
    const plan = def.plan(s, variant);
    results.push({ seed: s, score: def.score(plan), desc: def.describe?.(plan) ?? '' });
  }
  results.sort((a, b) => b.score - a.score);
  console.log(`[algoreel] cast ${count} seeds in ${((performance.now() - t0) / 1000).toFixed(1)}s. Top 12:`);
  for (const r of results.slice(0, 12)) console.log(`  seed ${String(r.seed).padStart(5)}  score ${r.score.toFixed(3)}  ${r.desc}`);
  return results;
}
