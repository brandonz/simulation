/**
 * SORTING RACE — six sorting algorithms, the same shuffled array, an equal
 * operation budget per tick. Rainbow bars, live op counters, medals, a
 * mid-race fast-forward, a Bogosort punchline and a results board.
 */
import {
  runVideo, Rng, TimeWarp, WarpBuilder, SORTS, SortRunner, isSorted, countOps,
  NEON, spectrum, mix, css, hex, text, roundRect, rankBadge, hookTitle, tag, resultRow,
  medalColor, Particles, Shake, Flash, ease, prog, clamp, window01, formatInt,
  midiToFreq, valueToMidi, SCALES, RateLimiter, BeatBed, FONTS, SAFE, popScale,
  type Ctx, type SortOp, type VideoDef,
} from 'algoreel';

const N = 56;
const GO = 1.5; // race start (s)
const BASE_RATE_TARGET = 8.2; // seconds after GO for the 3rd finisher

interface Contender {
  key: string;
  name: string;
  color: string;
}

const CONTENDERS: Contender[] = [
  { key: 'quick', name: 'QUICK SORT', color: NEON.cyan },
  { key: 'merge', name: 'MERGE SORT', color: NEON.purple },
  { key: 'heap', name: 'HEAP SORT', color: NEON.orange },
  { key: 'bubble', name: 'BUBBLE SORT', color: NEON.pink },
  { key: 'radix', name: 'RADIX SORT', color: NEON.green },
  { key: 'bogo', name: 'BOGO SORT', color: NEON.yellow },
];

interface Plan {
  seed: number;
  input: number[];
  ops: Record<string, number>; // Infinity = DNF
  order: string[]; // finishers in order
  warp: TimeWarp;
  finishAt: Record<string, number>; // video time
  speedAt: number; // when fast-forward kicks in
  speedMul: number;
  lastFinish: number;
  bogoAt: number; // punchline start
  resultsAt: number;
  end: number;
  photoAt: number; // slow-motion window for a close finish (-1 = none)
  photoEnd: number;
}

function makePlan(seed: number, variant?: { pace: number }): Plan {
  const pace = variant?.pace ?? 1;
  const rng = new Rng(seed);
  const input = rng.shuffle(Array.from({ length: N }, (_, i) => i + 1));
  const ops: Record<string, number> = {};
  for (const c of CONTENDERS) ops[c.key] = c.key === 'bogo' ? Infinity : countOps(SORTS[c.key], input, rng.fork(c.key));
  const order = CONTENDERS.filter((c) => Number.isFinite(ops[c.key])).map((c) => c.key).sort((a, b) => ops[a] - ops[b]);
  const o = order.map((k) => ops[k]);
  const r0 = o[2] / (BASE_RATE_TARGET * pace);
  const speedMul = 5;
  // Pacing: steady race, slow-motion through a close 2nd/3rd finish, fast-forward after 4th.
  const wb = new WarpBuilder(GO, r0);
  let photoAt = -1;
  let photoEnd = -1;
  if (o[2] - o[1] <= 24) {
    wb.holdUntilTick(o[1] - 26);
    photoAt = wb.t;
    wb.rampTo(r0 * 0.22, 0.35).holdUntilTick(o[2] + 3);
    photoEnd = wb.t;
    wb.rampTo(r0, 0.35);
  }
  wb.holdUntilTick(o[3]);
  const speedAt = wb.t + 0.55;
  wb.holdFor(0.55).rampTo(r0 * speedMul, 0.6);
  const warp = wb.build();
  const finishAt: Record<string, number> = {};
  for (const k of order) finishAt[k] = warp.timeAtTick(ops[k]);
  const lastFinish = finishAt[order[order.length - 1]];
  const bogoAt = lastFinish + 1.1;
  const resultsAt = bogoAt + 2.4;
  const end = resultsAt + 3.4;
  return { seed, input, ops, order, warp, finishAt, speedAt, speedMul, lastFinish, bogoAt, resultsAt, end, photoAt, photoEnd };
}

// ---------- layout ----------
const COLS = 2;
const ROWS = 3;
const GRID_X = 56;
const GRID_W = 896;
const CX = 540;
const GRID_Y = 612;
const GRID_H = 872;
const GAP = 22;
const PW = (GRID_W - GAP * (COLS - 1)) / COLS;
const PH = (GRID_H - GAP * (ROWS - 1)) / ROWS;
const HEADER = 70;

function panelRect(i: number) {
  const c = i % COLS;
  const r = Math.floor(i / COLS);
  return { x: GRID_X + c * (PW + GAP), y: GRID_Y + r * (PH + GAP), w: PW, h: PH };
}

class Panel {
  runner: SortRunner;
  heat = new Float32Array(N);
  kind = new Uint8Array(N); // 1 = compare, 2 = write
  finishedAt = -1;
  rank = 0;
  shuffles = 0;
  constructor(
    readonly c: Contender,
    readonly idx: number,
    input: number[],
    rng: Rng,
  ) {
    this.runner = new SortRunner(input, SORTS[c.key], rng);
  }
}

const def: VideoDef<Plan> = {
  id: 'sorting-race',
  fps: 60,
  defaultSeed: 1,
  loopFade: 0.45,
  post: { bloom: 0.42, bloomRadius: 5, vignette: 0.45, background: NEON.bg },
  plan: makePlan,
  duration: (p) => p.end,
  describe: (p) => p.order.map((k) => `${k}:${p.ops[k]}`).join(' ') + ` | end ${p.end.toFixed(1)}s`,
  score(p) {
    // Photo finish between 2nd and 3rd, and an "upset" where Merge beats the famous Quick Sort.
    const gap = Math.abs(p.ops[p.order[1]] - p.ops[p.order[2]]);
    const photo = Math.exp(-gap / 6);
    const upset = p.ops.merge < p.ops.quick ? 0.35 : 0;
    const tidy = p.order[0] === 'radix' && p.order[3] === 'heap' && p.order[4] === 'bubble' ? 0.2 : -1;
    const lengthOk = p.end < 30 ? 0.1 : 0;
    return photo + upset + tidy + lengthOk;
  },
  meta: (p) => ({
    title: 'Which sorting algorithm finishes first?',
    caption: `6 sorting algorithms race on the same shuffled array of ${N} bars. Every algorithm gets the same number of operations per frame, so the race is fair. Did your pick win?`,
    hashtags: ['#algorithms', '#sorting', '#coding', '#programming', '#computerscience', '#satisfying', '#visualization'],
    pinnedComment: `Final op counts: ${p.order.map((k) => `${k} ${p.ops[k]}`).join(', ')}. Bogo sort is still running.`,
  }),

  create(ctx, plan) {
    const { audio } = ctx;
    const rng = new Rng(plan.seed);
    rng.shuffle(Array.from({ length: N }, (_, i) => i + 1)); // keep stream aligned with plan
    const panels = CONTENDERS.map((c, i) => new Panel(c, i, plan.input, rng.fork(c.key)));
    const parts = new Particles(new Rng(plan.seed + 99));
    const shake = new Shake();
    const flash = new Flash();
    const limiter = new RateLimiter(1 / 26);
    let nextRank = 1;
    const beat = new BeatBed(audio, 128, GO, plan.bogoAt, () => (nextRank - 1) / 4 + 0.15, (bt) => plan.photoAt > 0 && bt >= plan.photoAt && bt < plan.photoEnd, 0.9);
    let introShuffle = plan.input.slice();
    const introRng = new Rng(plan.seed + 7);
    let lastIntroSwap = -1;

    // ---- scripted audio cues (known from the plan) ----
    audio.riser(0.35, GO, 0.22, 330, 990);
    audio.kick(GO, 0.9);
    audio.chord(GO, [60, 64, 67, 72].map(midiToFreq), { wave: 'glass', dur: 1.2, decay: 0.4, vel: 0.35, reverb: 0.5 });
    audio.pad(GO, plan.bogoAt, [36, 43].map(midiToFreq), 0.07);
    audio.whoosh(plan.speedAt - 0.15, 0.32, 0.6, true);
    audio.tone(plan.speedAt, { freq: midiToFreq(48), glide: 2, dur: 0.6, wave: 'saw', vel: 0.08, attack: 0.05, decay: Infinity, reverb: 0.3 });

    if (plan.photoAt > 0) {
      for (let tt = plan.photoAt + 0.1; tt < plan.photoEnd; tt += 0.46) {
        audio.tone(tt, { freq: 62, glide: 0.6, dur: 0.28, decay: 0.09, vel: 0.55, wave: 'sine' });
        audio.tone(tt + 0.16, { freq: 55, glide: 0.6, dur: 0.24, decay: 0.08, vel: 0.4, wave: 'sine' });
      }
      audio.riser(plan.photoAt, plan.photoEnd, 0.16, 440, 880);
    }
    const noteFor = (v: number, octaveShift = 0) => midiToFreq(valueToMidi(v / N, 60 + octaveShift, 96 + octaveShift, 60, SCALES.majorPentatonic));

    function onFinish(p: Panel, t: number) {
      p.finishedAt = t;
      p.rank = nextRank++;
      const r = panelRect(p.idx);
      // ascending verification sweep
      const steps = 14;
      for (let s = 0; s < steps; s++) {
        audio.tone(t + s * 0.032, { freq: noteFor(((s + 1) / steps) * N), wave: 'triangle', dur: 0.12, vel: 0.16, pan: p.idx % 2 ? 0.4 : -0.4, reverb: 0.25 });
      }
      const rootMidi = p.rank === 1 ? 72 : p.rank === 2 ? 67 : 64;
      audio.sting(t + 0.45, [0, 4, 7, 12].map((d) => midiToFreq(rootMidi + d)), p.rank === 1 ? 0.42 : 0.28, 0.06, 'bell');
      if (p.rank === 1) {
        audio.impact(t + 0.45, 0.55);
        shake.kick(10);
        flash.trigger(0.18, p.c.color);
      }
      const colors = p.rank <= 3 ? [medalColor(p.rank), p.c.color, '#ffffff'] : [p.c.color, '#ffffff'];
      parts.burst(r.x + r.w - 46, r.y + 30, p.rank === 1 ? 70 : 34, colors, { speed: 950, life: 1.4, size: 13 });
    }

    function sonify(p: Panel, ops: SortOp[], t: number) {
      if (ops.length === 0) return;
      if (!limiter.ok(p.c.key, t)) return;
      const op = ops[ops.length - 1];
      const idx = op.k === 'swap' || op.k === 'cmp' ? op.j : op.i;
      const v = p.runner.a[idx];
      const isBogo = p.c.key === 'bogo';
      const active = panels.filter((q) => q.finishedAt < 0).length;
      audio.tone(t, {
        freq: noteFor(v, isBogo ? -12 : 0),
        wave: isBogo ? 'square' : op.k === 'cmp' ? 'sine' : 'triangle',
        dur: 0.09,
        decay: 0.035,
        vel: (isBogo ? 0.035 : 0.11) * (1.2 - active * 0.06),
        pan: p.idx % 2 ? 0.45 : -0.45,
        reverb: 0.12,
      });
    }

    return {
      update(t, dt) {
        // intro: visible shuffling before GO
        if (t < GO) {
          const swapsPerFrame = 3;
          for (let s = 0; s < swapsPerFrame; s++) {
            const i = introRng.int(0, N - 1);
            const j = introRng.int(0, N - 1);
            const tmp = introShuffle[i];
            introShuffle[i] = introShuffle[j];
            introShuffle[j] = tmp;
          }
          if (t >= GO - 0.25) introShuffle = plan.input.slice();
          const slot = Math.floor(t / 0.06);
          if (slot !== lastIntroSwap && t > 0.05) {
            lastIntroSwap = slot;
            audio.tone(t, { freq: noteFor(introRng.int(1, N), 0), wave: 'triangle', dur: 0.07, vel: 0.07 + 0.06 * (t / GO), pan: introRng.range(-0.6, 0.6) });
          }
        } else {
          const target = Math.floor(plan.warp.ticksAt(t));
          for (const p of panels) {
            if (p.finishedAt >= 0) continue;
            const ops = p.runner.advance(target);
            for (const op of ops) {
              if (op.k === 'cmp') {
                p.heat[op.i] = Math.max(p.heat[op.i], 0.55);
                p.heat[op.j] = Math.max(p.heat[op.j], 0.55);
                p.kind[op.i] = p.kind[op.j] = 1;
              } else if (op.k === 'swap') {
                p.heat[op.i] = p.heat[op.j] = 1;
                p.kind[op.i] = p.kind[op.j] = 2;
              } else {
                p.heat[op.i] = op.k === 'set' ? 1 : 0.5;
                p.kind[op.i] = op.k === 'set' ? 2 : 1;
              }
            }
            if (p.c.key === 'bogo') p.shuffles = Math.floor(p.runner.ops / (N + 1));
            sonify(p, ops, t);
            if (p.runner.done && p.finishedAt < 0) onFinish(p, t);
          }
        }
        for (const p of panels) {
          const k = Math.exp(-dt * 10);
          for (let i = 0; i < N; i++) p.heat[i] *= k;
        }
        // bogo punchline sounds
        if (t >= plan.bogoAt && t - dt < plan.bogoAt) {
          [67, 66, 65, 64].forEach((m, i) => audio.tone(plan.bogoAt + 0.1 + i * 0.32, { freq: midiToFreq(m - 12), glide: i === 3 ? 0.94 : 1, dur: i === 3 ? 0.9 : 0.3, wave: 'saw', vel: 0.12, attack: 0.02, decay: Infinity, release: 0.08, reverb: 0.2 }));
        }
        if (t >= plan.resultsAt && t - dt < plan.resultsAt) {
          audio.impact(plan.resultsAt, 0.5);
          audio.whoosh(plan.resultsAt - 0.25, 0.25, 0.4);
          plan.order.forEach((_, i) => audio.tone(plan.resultsAt + 0.25 + i * 0.12, { freq: midiToFreq(84 - i * 3), wave: 'marimba', dur: 0.4, vel: 0.22, reverb: 0.3 }));
          audio.sting(plan.resultsAt + 1.2, [60, 67, 72, 76, 79].map(midiToFreq), 0.25, 0.05, 'glass');
        }
        beat.update(t);
        parts.update(dt);
        shake.update(dt);
        flash.update(dt);
      },

      draw(g, t) {
        const [sx, sy] = shake.offset();
        g.save();
        g.translate(sx, sy);
        drawBackdrop(g);
        // title
        hookTitle(g, t, { x: CX, y: 352, line1: 'WHICH SORTING ALGORITHM', line2: 'FINISHES FIRST?', accent: NEON.yellow, size1: 56, size2: 104, appearAt: -0.6, maxWidth: 900 });
        // race status line
        drawStatus(g, t);
        const dim = t > plan.resultsAt ? prog(t, plan.resultsAt, 0.4) : 0;
        for (const p of panels) drawPanel(g, p, t, 1 - dim * 0.75);
        parts.draw(g);
        if (t >= plan.bogoAt && t < plan.resultsAt + 0.3) drawBogoCallout(g, t);
        if (t >= plan.resultsAt) drawResults(g, t);
        g.restore();
        flash.draw(g, 1080, 1920);
      },
    };

    function drawBackdrop(g: Ctx) {
      const grad = g.createLinearGradient(0, 0, 0, 1920);
      grad.addColorStop(0, '#0d1018');
      grad.addColorStop(0.5, '#0b0d13');
      grad.addColorStop(1, '#08090d');
      g.fillStyle = grad;
      g.fillRect(-40, -40, 1160, 2000);
    }

    function drawStatus(g: Ctx, t: number) {
      const y = 566;
      if (t < GO) {
        const n = 3 - Math.floor((t / GO) * 3);
        const local = (t / GO) * 3 - Math.floor((t / GO) * 3);
        g.save();
        g.globalAlpha = 1 - local * 0.6;
        text(g, `SHUFFLING… ${n}`, CX, y, { size: 42, weight: 800, color: NEON.dim, align: 'center', tracking: 3, family: FONTS.mono });
        g.restore();
      } else if (t < plan.speedAt) {
        const a = 1 - prog(t, GO + 0.6, 0.4);
        if (a > 0) {
          const s = popScale(t, GO, 0.3);
          g.save();
          g.translate(CX, y - 10);
          g.scale(s, s);
          text(g, 'GO!', 0, 0, { size: 76, weight: 900, color: NEON.green, align: 'center', glow: NEON.green, alpha: a });
          g.restore();
        }
        const b = prog(t, GO + 0.9, 0.3) * (plan.photoAt > 0 ? 1 - prog(t, plan.photoAt - 0.2, 0.2) : 1);
        if (b > 0) text(g, 'SAME ARRAY · SAME SPEED', CX, y, { size: 42, weight: 800, color: '#aab3c7', align: 'center', tracking: 2, alpha: b, family: FONTS.mono, maxWidth: 900 });
      } else if (t < plan.lastFinish + 0.6) {
        tag(g, `×${plan.speedMul} SPEED  ▶▶`, CX, y - 14, t, plan.speedAt, { color: NEON.cyan, size: 46, pulse: true });
      }
      if (plan.photoAt > 0 && t >= plan.photoAt && t < plan.photoEnd + 0.9) {
        const a = window01(t, plan.photoAt, plan.photoEnd + 0.9, 0.05, 0.3);
        g.save();
        g.globalAlpha = a;
        tag(g, 'PHOTO FINISH!', CX, y - 14, t, plan.photoAt, { color: NEON.pink, fg: '#ffffff', size: 48, pulse: true });
        g.restore();
      }
    }

    function drawPanel(g: Ctx, p: Panel, t: number, alpha: number) {
      const r = panelRect(p.idx);
      const done = p.finishedAt >= 0;
      const isBogo = p.c.key === 'bogo';
      const bogoFocus = isBogo && t >= plan.bogoAt ? prog(t, plan.bogoAt, 0.4, ease.outCubic) : 0;
      g.save();
      g.globalAlpha = alpha;
      // panel body
      roundRect(g, r.x, r.y, r.w, r.h, 24);
      g.fillStyle = '#12151f';
      g.fill();
      const glow = done ? Math.max(0.35, 1 - (t - p.finishedAt) * 0.8) : 0;
      g.lineWidth = done ? 5 : 3;
      g.strokeStyle = done ? css(medalColor(p.rank), 0.55 + glow * 0.45) : css(hex(p.c.color), 0.38 + bogoFocus * 0.6);
      if (done && glow > 0.35) {
        g.shadowColor = medalColor(p.rank);
        g.shadowBlur = 30 * glow;
      }
      g.stroke();
      g.shadowBlur = 0;
      // header
      text(g, p.c.name, r.x + 24, r.y + 54, { size: 46, weight: 900, color: p.c.color, tracking: 0.5, maxWidth: r.w - 48 });
      // bars
      const bx = r.x + 20;
      const by = r.y + HEADER;
      const bw = r.w - 40;
      const bh = r.h - HEADER - 20;
      const slot = bw / N;
      const barW = Math.max(2, slot - 2);
      const arr = t < GO ? introShuffle : p.runner.a;
      const sweep = done ? (t - p.finishedAt) / 0.45 : -1;
      for (let i = 0; i < N; i++) {
        const v = arr[i];
        const h = (v / N) * bh;
        let col = spectrum((v - 1) / (N - 1));
        const heat = p.heat[i];
        if (heat > 0.02) col = mix(col, '#ffffff', heat * (p.kind[i] === 2 ? 0.95 : 0.6));
        if (sweep >= 0) {
          const d = sweep - i / N;
          if (d > 0 && d < 0.25) col = mix(col, '#ffffff', 1 - d / 0.25);
          else if (d < 0) col = mix(col, '#2a3040', 0.15);
        }
        if (isBogo && t >= plan.bogoAt) col = mix(col, '#555b6b', 0.25 * bogoFocus);
        g.fillStyle = css(col);
        g.fillRect(bx + i * slot + (slot - barW) / 2, by + bh - h, barW, h);
      }
      if (done) {
        const k = prog(t, p.finishedAt + 0.42, 0.3);
        g.fillStyle = `rgba(10,12,18,${0.45 * k})`;
        g.fillRect(bx - 4, by - 4, bw + 8, bh + 8);
        rankBadge(g, Math.min(r.x + r.w / 2, SAFE.notchRight - 80), by + bh / 2, p.rank, 128, p.finishedAt + 0.42, t);
      }
      g.restore();
    }

    function drawBogoCallout(g: Ctx, t: number) {
      const p = panels.find((q) => q.c.key === 'bogo')!;
      const r = panelRect(p.idx);
      const a = window01(t, plan.bogoAt, plan.resultsAt + 0.3, 0.25, 0.3);
      const s = popScale(t, plan.bogoAt + 0.05, 0.4);
      g.save();
      g.globalAlpha = a;
      g.translate(Math.min(r.x + r.w / 2, SAFE.notchRight - 205), r.y + r.h / 2 + 18);
      g.scale(s, s);
      roundRect(g, -205, -92, 410, 184, 24);
      g.fillStyle = 'rgba(11,13,18,0.86)';
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = NEON.yellow;
      g.stroke();
      text(g, 'STILL SHUFFLING…', 0, -22, { size: 44, weight: 900, color: NEON.yellow, align: 'center', maxWidth: 380 });
      text(g, 'ETA: 10', 22, 50, { size: 44, weight: 800, color: '#ffffff', align: 'right', family: FONTS.mono });
      text(g, '66', 26, 26, { size: 28, weight: 800, color: '#ffffff', align: 'left', family: FONTS.mono });
      text(g, 'YRS', 70, 50, { size: 44, weight: 800, color: '#ffffff', align: 'left', family: FONTS.mono });
      g.restore();
    }

    function drawResults(g: Ctx, t: number) {
      const a = prog(t, plan.resultsAt, 0.35);
      g.save();
      g.globalAlpha = a;
      g.fillStyle = 'rgba(8,9,13,0.92)';
      g.fillRect(0, 530, 1080, 990);
      g.restore();
      const rows = [...plan.order, 'bogo'];
      const x = SAFE.left + 10;
      const w = SAFE.notchRight - SAFE.left - 10;
      const h = 100;
      const y0 = 660;
      text(g, 'FINAL RESULTS', x + w / 2, 626, { size: 50, weight: 900, color: '#ffffff', align: 'center', tracking: 4, alpha: a });
      rows.forEach((k, i) => {
        const c = CONTENDERS.find((q) => q.key === k)!;
        const appear = plan.resultsAt + 0.2 + i * 0.1;
        const p = prog(t, appear, 0.3, ease.outCubic);
        if (p <= 0) return;
        const dnf = !Number.isFinite(plan.ops[k]);
        g.save();
        g.translate((1 - p) * 120, 0);
        resultRow(g, x, y0 + i * (h + 12), w, h, dnf ? null : i + 1, c.name, dnf ? 'DNF' : `${formatInt(plan.ops[k])} ops`, c.color, p);
        g.restore();
      });
    }
  },
};

void isSorted;
void clamp;
runVideo(def);
