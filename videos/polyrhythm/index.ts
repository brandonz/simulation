/**
 * POLYRHYTHM WHEEL — "When do they line up again?"
 *
 * N balls orbit N rings. Ball i completes (K + N - 1 - i) laps per cycle, so
 * inner balls are fastest. Each ball chimes (pitch by ring, pentatonic) when
 * it crosses 12 o'clock. Because every lap count is an integer, the balls fall
 * into exactly m straight "arms" at t = T/m and realign at t = T — so the
 * video loops perfectly by construction.
 */
import {
  runVideo, WarpBuilder, TimeWarp, NEON, hsl, css, mix, text, circle, hookTitle, popScale, Ticker,
  Particles, Flash, prog, clamp, ease, FONTS, Rng,
  midiToFreq, valueToMidi, SCALES,
  type Ctx, type VideoDef,
} from 'algoreel';

const N = 24;
const K = 12; // laps of the outermost ball per cycle
const T = 36; // seconds of "cycle time" for one full realignment
const CX = 540;
const CY = 930;
const R_MIN = 74;
const R_MAX = 392;
const BALL_R = 9;

const laps = (i: number) => K + (N - 1 - i); // i = 0 innermost (fastest)
const radius = (i: number) => R_MIN + ((R_MAX - R_MIN) * i) / (N - 1);
/** phase in turns for ball i at cycle time u (0..T) */
const turns = (i: number, u: number) => (laps(i) * u) / T;

interface Plan {
  warp: TimeWarp; // maps video time → cycle time (seconds)
  alignAt: number; // video time of the final alignment
  end: number;
  arms: { m: number; u: number; t: number }[]; // arm moments
}

function makePlan(_seed: number, variant?: { pace: number }): Plan {
  const pace = variant?.pace ?? 1;
  // cycle time runs at 1×, slowing into the final realignment
  const wb = new WarpBuilder(0, 1 / pace);
  wb.holdUntilTick(T - 3.2);
  wb.rampTo(0.32 / pace, 1.2).holdUntilTick(T);
  const alignAt = wb.t;
  wb.rampTo(0, 0.05);
  const warp = wb.build();
  const arms: Plan['arms'] = [];
  for (const [num, m] of [[1, 6], [1, 5], [1, 4], [1, 3], [1, 2], [2, 3], [3, 4]] as const) {
    const u = (T * num) / m;
    arms.push({ m, u, t: warp.timeAtTick(u) });
  }
  arms.sort((a, b) => a.t - b.t);
  return { warp, alignAt, end: alignAt + 1.9, arms };
}

const def: VideoDef<Plan> = {
  id: 'polyrhythm',
  fps: 60,
  defaultSeed: 1,
  loopFade: 0.45,
  post: { bloom: 0.55, bloomRadius: 7, vignette: 0.2, background: '#07080c' },
  plan: makePlan,
  duration: (p) => p.end,
  describe: (p) => `align @${p.alignAt.toFixed(1)}s, arms ${p.arms.map((a) => `${a.m}@${a.t.toFixed(1)}`).join(' ')} | ${p.end.toFixed(1)}s`,
  meta: () => ({
    title: 'When do they line up again?',
    caption: `${N} balls, ${N} different speeds — every ball does a whole number of laps, so they must line up again. Watch for the 4, 3 and 2 arms on the way. Each ball rings when it passes the top.`,
    hashtags: ['#satisfying', '#oddlysatisfying', '#polyrhythm', '#math', '#simulation', '#asmr'],
    pinnedComment: `Ball 1 does ${laps(0)} laps, ball ${N} does ${laps(N - 1)} — they all meet again after ${T} seconds.`,
  }),

  create(ctx, plan) {
    const { audio } = ctx;
    const flash = new Flash();
    const ticker = new Ticker();
    const parts = new Particles(new Rng(7));
    const ringFlash = new Float32Array(N).fill(-10);
    const lastTurn = new Int32Array(N).fill(0);
    const colors = Array.from({ length: N }, (_, i) => hsl((i / N) * 330 + 190, 0.9, 0.62));
    // pentatonic, inner rings ring highest
    const midi = Array.from({ length: N }, (_, i) => valueToMidi(1 - i / (N - 1), 48, 100, 48, SCALES.majorPentatonic));
    let aligned = false;

    const chime = (i: number, t: number, vel = 1) => {
      const f = midiToFreq(midi[i]);
      audio.tone(t, { freq: f, wave: 'bell', dur: 1.1, decay: 0.45, vel: 0.075 * vel, pan: (i % 2 ? 0.3 : -0.3) * (i / N), reverb: 0.35 });
      audio.tone(t, { freq: f, wave: 'marimba', dur: 0.4, decay: 0.15, vel: 0.06 * vel, reverb: 0.2 });
    };

    // frame-0 downbeat: everybody rings together
    for (let i = 0; i < N; i++) chime(i, 0, 1.3);
    audio.pad(0, plan.end, [48, 55, 62, 64].map(midiToFreq), 0.045);
    audio.riser(plan.alignAt - 3.2, plan.alignAt, 0.18, 262, 1046);
    for (const a of plan.arms) {
      audio.tone(a.t, { freq: midiToFreq(36), wave: 'sine', dur: 1.4, attack: 0.02, decay: 0.6, vel: 0.22 });
      audio.whoosh(a.t - 0.35, 0.12, 0.4, true);
    }

    return {
      update(t, dt) {
        const u = Math.min(T, plan.warp.ticksAt(t));
        for (let i = 0; i < N; i++) {
          const k = Math.floor(turns(i, u) + 1e-9);
          if (k > lastTurn[i]) {
            lastTurn[i] = k;
            ringFlash[i] = t;
            if (u < T - 1e-6) chime(i, t);
          }
        }
        for (const a of plan.arms) if (t >= a.t && t - dt < a.t) ticker.push(`${a.m} ARMS`, css(colors[(a.m * 5) % N]), t, 1.5);
        if (!aligned && t >= plan.alignAt) {
          aligned = true;
          for (let i = 0; i < N; i++) {
            chime(i, t, 1.6);
            ringFlash[i] = t;
          }
          audio.impact(t, 0.45);
          audio.sting(t + 0.04, [60, 64, 67, 72, 76, 79, 84].map(midiToFreq), 0.3, 0.035, 'glass');
          ticker.push('LINED UP AGAIN', '#ffffff', t, 1.9);
          flash.trigger(0.22, '#ffffff');
          for (let i = 0; i < N; i += 2) parts.burst(CX, CY - radius(i), 4, [colors[i], '#ffffff'], { speed: 500, life: 1.1, size: 9, shape: 1 });
        }
        parts.update(dt);
        flash.update(dt);
      },

      draw(g, t) {
        const u = Math.min(T, plan.warp.ticksAt(t));
        g.fillStyle = '#07080c';
        g.fillRect(0, 0, 1080, 1920);
        ticker.draw(g, t, 540, 340, 'WHEN DO THEY', { size: 56, maxWidth: 940 });
        hookTitle(g, t, { x: 540, y: 340, line1: '', line2: 'LINE UP AGAIN?', accent: NEON.yellow, size1: 56, size2: 104, appearAt: -0.6, maxWidth: 920 });
        drawClock(g, t, u);
        drawWheel(g, t, u);
        parts.draw(g);
        flash.draw(g, 1080, 1920);
      },
    };

    function drawClock(g: Ctx, t: number, u: number) {
      const done = t >= plan.alignAt;
      const s = done ? popScale(t, plan.alignAt, 0.4) : 1;
      g.save();
      g.translate(CX, 506);
      g.scale(s, s);
      text(g, `${u.toFixed(1)}s`, 0, 0, { size: done ? 64 : 52, weight: 800, color: done ? NEON.yellow : '#c3cad8', align: 'center', family: FONTS.mono, glow: done ? NEON.yellow : undefined, glowBlur: 20 });
      g.restore();
    }

    function drawWheel(g: Ctx, t: number, u: number) {
      // the "start line" at 12 o'clock
      g.save();
      g.strokeStyle = 'rgba(255,255,255,0.18)';
      g.lineWidth = 4;
      g.setLineDash([10, 12]);
      g.beginPath();
      g.moveTo(CX, CY - R_MIN + 20);
      g.lineTo(CX, CY - R_MAX - 26);
      g.stroke();
      g.restore();
      // rings
      for (let i = 0; i < N; i++) {
        const k = clamp(1 - (t - ringFlash[i]) / 0.25);
        g.save();
        g.lineWidth = 3 + 2 * k;
        g.strokeStyle = css(mix('#1c2033', colors[i], 0.16 + 0.42 * k));
        circle(g, CX, CY, radius(i));
        g.stroke();
        g.restore();
      }
      // positions (angle 0 = 12 o'clock, clockwise)
      const pos = Array.from({ length: N }, (_, i) => {
        const a = turns(i, u) * Math.PI * 2 - Math.PI / 2;
        return [CX + Math.cos(a) * radius(i), CY + Math.sin(a) * radius(i)] as const;
      });
      // spokes fade in around each "m arms" moment so the pattern is unmistakable
      for (const a of plan.arms) {
        const w = clamp(1 - Math.abs(t - a.t) / 0.7);
        if (w <= 0) continue;
        g.save();
        g.lineCap = 'round';
        pos.forEach(([x, y], i) => {
          g.globalAlpha = 0.55 * ease.inOutQuad(w);
          g.strokeStyle = css(colors[i]);
          g.lineWidth = 4;
          g.beginPath();
          g.moveTo(CX, CY);
          g.lineTo(x, y);
          g.stroke();
        });
        g.restore();
      }
      // the connecting curve shows the wave / arms
      g.save();
      g.strokeStyle = 'rgba(255,255,255,0.28)';
      g.lineWidth = 3;
      g.lineJoin = 'round';
      g.beginPath();
      pos.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
      g.restore();
      // trails along each ring
      for (let i = 0; i < N; i++) {
        const a = turns(i, u) * Math.PI * 2 - Math.PI / 2;
        const len = Math.min(0.9, 0.06 + laps(i) * 0.012);
        g.save();
        g.lineCap = 'round';
        for (let s = 0; s < 6; s++) {
          const a0 = a - (len * (s + 1)) / 6;
          const a1 = a - (len * s) / 6;
          g.globalAlpha = 0.5 * (1 - s / 6);
          g.strokeStyle = css(colors[i]);
          g.lineWidth = BALL_R * 1.6 * (1 - s / 7);
          g.beginPath();
          g.arc(CX, CY, radius(i), a0, a1);
          g.stroke();
        }
        g.restore();
      }
      // balls
      pos.forEach(([x, y], i) => {
        const k = clamp(1 - (t - ringFlash[i]) / 0.3);
        g.save();
        g.shadowColor = css(colors[i]);
        g.shadowBlur = 16 + 20 * k;
        circle(g, x, y, BALL_R + 4 * k);
        g.fillStyle = css(mix(colors[i], '#ffffff', 0.35 + 0.5 * k));
        g.fill();
        g.restore();
      });
    }
  },
};

void ease;
void prog;
runVideo(def);
