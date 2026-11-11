/**
 * ×2 OR +100? — two marble runs side by side. Every gate on the left doubles
 * each ball that passes it; every gate on the right adds 100 balls. After 9
 * gates it is 512 vs 901 — then the last gate turns it into 1024 vs 1001.
 * Exponential growth wins at the very end (comment fuel built from maths).
 */
import {
  runVideo, Rng, WarpBuilder, TimeWarp, World, Segment,
  NEON, hsl, css, mix, text, roundRect, hookTitle, popScale, Ticker,
  Particles, Shake, Flash, prog, clamp, FONTS, luma,
  midiToFreq, valueToMidi, SCALES, RateLimiter,
  type Ctx, type VideoDef, type Ball,
} from 'algoreel';

const GATES = 8;
const ADD = 30;
const R = 7;
const W = 380;
const LANES = [
  { x0: 95, label: '×2', color: '#2ec4ff', mode: 'mul' as const },
  { x0: 505, label: `+${ADD}`, color: '#ff4f9a', mode: 'add' as const },
];
const TOP = 680;
const STEP = 64;
const DROP = 26; // ramp height difference
const LANE_TOP = 616;
const JAR_BOTTOM = 1440;
const TICK = 1 / 120;

interface Gate {
  lane: number;
  k: number;
  y: number; // detection line
  gx: number; // x of the drop gap centre (for labels / spawns)
  rampLowX: number;
  rampLowY: number;
  firstAt: number; // tick of first pass (-1)
}

class Run {
  readonly world = new World({ gravity: 1500, substeps: 4, ballRestitution: 0.12, cell: 16, maxSpeed: 1400 });
  readonly rng: Rng;
  readonly gates: Gate[] = [];
  readonly counts = [1, 1];
  readonly pending = [0, 0];
  tick = 0;
  private prevY: number[] = [];
  /** events of the last step */
  passes: { lane: number; k: number; x: number; y: number }[] = [];
  bursts: { lane: number; k: number }[] = [];

  constructor(seed: number) {
    this.rng = new Rng(seed);
    const w = this.world;
    LANES.forEach((L, lane) => {
      const x0 = L.x0;
      const x1 = x0 + W;
      for (let k = 0; k < GATES; k++) {
        const y = TOP + k * STEP;
        const right = k % 2 === 0; // descends to the right
        const xa = right ? x0 : x0 + 58;
        const xb = right ? x1 - 58 : x1;
        const ya = right ? y : y + DROP;
        const yb = right ? y + DROP : y;
        w.addCollider(new Segment(xa, ya, xb, yb, 4, 0.1, 0));
        const lowX = right ? xb : xa;
        const lowY = y + DROP;
        this.gates.push({ lane, k, y: lowY + 16, gx: right ? x1 - 29 : x0 + 29, rampLowX: lowX, rampLowY: lowY, firstAt: -1 });
      }
      // lane walls + jar
      w.addCollider(new Segment(x0, LANE_TOP, x0, JAR_BOTTOM, 3, 0.1));
      w.addCollider(new Segment(x1, LANE_TOP, x1, JAR_BOTTOM, 3, 0.1));
      w.addCollider(new Segment(x0, JAR_BOTTOM, x1, JAR_BOTTOM, 3, 0.1));
      w.addBall(x0 + 26, TOP - 36, R, { e: 0.1, tag: lane * 100 });
    });
  }

  laneOf(b: Ball): number {
    return Math.floor(b.tag / 100);
  }
  gateOf(b: Ball): number {
    return b.tag % 100;
  }

  step(): void {
    this.tick++;
    this.passes = [];
    this.bursts = [];
    const balls = this.world.balls;
    this.prevY.length = balls.length;
    for (let i = 0; i < balls.length; i++) this.prevY[i] = balls[i].y;
    this.world.step(TICK);
    const n = balls.length;
    for (let i = 0; i < n; i++) {
      const b = balls[i];
      const lane = this.laneOf(b);
      const k = this.gateOf(b);
      if (k >= GATES) continue;
      const g = this.gates[lane * GATES + k];
      if (this.prevY[i] < g.y && b.y >= g.y) {
        b.tag = lane * 100 + k + 1;
        this.passes.push({ lane, k, x: b.x, y: b.y });
        if (g.firstAt < 0) {
          g.firstAt = this.tick;
          if (LANES[lane].mode === 'add') {
            this.pending[lane] += ADD;
            this.counts[lane] += ADD;
            this.bursts.push({ lane, k });
          }
        }
        if (LANES[lane].mode === 'mul') {
          this.world.addBall(b.x + this.rng.range(-2, 2), b.y - 2 * R - 1, R, { vx: b.vx + this.rng.range(-50, 50), vy: b.vy * 0.7, e: 0.1, tag: lane * 100 + k + 1 });
          this.counts[lane]++;
        }
      }
    }
    // +100 balls pour in on the ramp just before the gate, so they follow the run
    for (let lane = 0; lane < 2; lane++) {
      if (this.pending[lane] <= 0) continue;
      const lastGate = this.gates.filter((g) => g.lane === lane && g.firstAt >= 0).pop()!;
      for (let s = 0; s < 1 && this.pending[lane] > 0; s++, this.pending[lane]--) {
        const dir = lastGate.k % 2 === 0 ? -1 : 1;
        const x = lastGate.rampLowX + dir * this.rng.range(12, 90);
        this.world.addBall(x, lastGate.rampLowY - 34 - this.rng.range(0, 24), R, { vx: this.rng.range(-40, 40), vy: this.rng.range(0, 80), e: 0.1, tag: lane * 100 + lastGate.k });
      }
    }
  }
}

interface Plan {
  seed: number;
  gateTimes: number[][]; // ticks of first pass per lane per gate
  overtakeTick: number;
  settleTick: number;
  warp: TimeWarp;
  overtakeAt: number;
  resultAt: number;
  end: number;
}

function makePlan(seed: number, variant?: { pace: number }): Plan {
  const pace = variant?.pace ?? 1;
  const run = new Run(seed);
  let overtakeTick = -1;
  let settleTick = -1;
  while (run.tick < 120 * 60) {
    run.step();
    if (overtakeTick < 0 && run.counts[0] > run.counts[1] && run.counts[1] > 1) overtakeTick = run.tick;
    if (run.counts[0] === 2 ** GATES && settleTick < 0) settleTick = run.tick;
    if (settleTick > 0 && run.tick > settleTick + 120) break;
  }
  const gateTimes = LANES.map((_, lane) => run.gates.filter((g) => g.lane === lane).map((g) => g.firstAt));
  // pacing: brisk during the build-up, slow-motion around the overtake
  const r0 = 120 / pace;
  const wb = new WarpBuilder(0, r0);
  wb.holdUntilTick(Math.max(1, overtakeTick - 150));
  wb.rampTo(r0 * 0.4, 0.4).holdUntilTick(overtakeTick + 40);
  wb.rampTo(r0, 0.4).holdUntilTick(settleTick + 30);
  const resultAt = wb.t;
  wb.rampTo(r0 * 0.5, 0.5).holdFor(10);
  const warp = wb.build();
  return { seed, gateTimes, overtakeTick, settleTick, warp, overtakeAt: warp.timeAtTick(overtakeTick), resultAt, end: resultAt + 3.2 };
}

const def: VideoDef<Plan> = {
  id: 'double-or-add',
  fps: 60,
  defaultSeed: 1,
  loopFade: 0.5,
  post: { bloom: 0.45, bloomRadius: 6, vignette: 0.2, background: '#08090d' },
  plan: makePlan,
  duration: (p) => p.end,
  describe: (p) => `overtake @${p.overtakeAt.toFixed(1)}s (tick ${p.overtakeTick}), settle tick ${p.settleTick}, result @${p.resultAt.toFixed(1)}s | ${p.end.toFixed(1)}s`,
  meta: () => ({
    title: `×2 or +${ADD} — which ends with more balls?`,
    caption: `Left: every gate doubles each ball. Right: every gate adds ${ADD} balls. ${GATES} gates. +${ADD} leads almost the whole way… did you call it?`,
    hashtags: ['#satisfying', '#math', '#exponential', '#simulation', '#physics', '#oddlysatisfying'],
    pinnedComment: `After ${GATES - 1} gates it is ${2 ** (GATES - 1)} vs ${1 + (GATES - 1) * ADD}. The last gate doubles it to ${2 ** GATES} vs ${1 + GATES * ADD}. Exponential growth always wins eventually.`,
  }),

  create(ctx, plan) {
    const { audio } = ctx;
    const run = new Run(plan.seed);
    const parts = new Particles(new Rng(plan.seed + 3));
    const shake = new Shake();
    const flash = new Flash();
    const ticker = new Ticker();
    const lim = [new RateLimiter(0.05), new RateLimiter(0.05)];
    const gateFlash = new Float32Array(GATES * 2).fill(-10);
    const shown = [1, 1];
    let overtook = false;
    let resultShown = false;
    const gateMidi = (k: number) => valueToMidi(k / (GATES - 1), 60, 88, 60, SCALES.majorPentatonic);

    audio.chord(0, [60, 64, 67].map(midiToFreq), { wave: 'glass', dur: 1.0, decay: 0.35, vel: 0.25, reverb: 0.4 });
    audio.pad(0, plan.end, [48, 55, 60].map(midiToFreq), 0.035);
    audio.riser(plan.overtakeAt - 2.2, plan.overtakeAt, 0.24, 262, 1046);
    audio.riser(plan.end - 0.9, plan.end, 0.16, 220, 660);

    return {
      update(t, dt) {
        const target = Math.floor(plan.warp.ticksAt(t));
        while (run.tick < target && run.tick < plan.settleTick + 200) {
          run.step();
          for (const p of run.passes) {
            gateFlash[p.lane * GATES + p.k] = t;
            if (lim[p.lane].ok('p', t)) {
              const m = gateMidi(p.k) + (p.lane ? -12 : 0);
              audio.tone(t, { freq: midiToFreq(m), wave: p.lane ? 'marimba' : 'pluck', dur: 0.25, decay: 0.09, vel: 0.09, pan: p.lane ? 0.5 : -0.5, reverb: 0.15 });
            }
            if (LANES[p.lane].mode === 'mul' && run.counts[0] < 64) parts.burst(p.x, p.y, 3, [LANES[0].color, '#ffffff'], { speed: 220, life: 0.4, size: 7, shape: 1 });
          }
          for (const b of run.bursts) {
            const g = run.gates[b.lane * GATES + b.k];
            ticker.push(`GATE ${b.k + 1}: ${run.counts[0]} vs ${run.counts[1]}`, '#ffffff', t, 1.3);
            parts.burst(g.gx + LANES[b.lane].x0 * 0, g.y, 22, [LANES[b.lane].color, '#ffffff'], { speed: 500, life: 0.7, size: 8, shape: 1 });
            [0, 4, 7, 12].forEach((d, i) => audio.tone(t + i * 0.03, { freq: midiToFreq(gateMidi(b.k) + d - 12), wave: 'bell', dur: 0.6, vel: 0.12, reverb: 0.3, pan: 0.5 }));
            audio.whoosh(t - 0.05, 0.12, 0.3, false);
          }
          if (!overtook && run.counts[0] > run.counts[1] && run.counts[1] > 1) {
            overtook = true;
            ticker.push('×2 TAKES THE LEAD!', LANES[0].color, t, 2.2);
            audio.impact(t, 0.8);
            audio.sting(t + 0.04, [60, 64, 67, 72, 76].map(midiToFreq), 0.35, 0.05, 'bell');
            shake.kick(12);
            flash.trigger(0.2, LANES[0].color);
          }
        }
        if (!resultShown && t >= plan.resultAt) {
          resultShown = true;
          audio.impact(t, 0.6);
          audio.sting(t + 0.04, [60, 67, 72, 76, 79].map(midiToFreq), 0.32, 0.05, 'glass');
          parts.burst(LANES[0].x0 + W / 2, 600, 60, [LANES[0].color, '#ffffff', NEON.yellow], { speed: 1000, life: 1.6, size: 13 });
        }
        for (let l = 0; l < 2; l++) shown[l] = run.counts[l];
        parts.update(dt);
        shake.update(dt);
        flash.update(dt);
      },

      draw(g, t) {
        const [sx, sy] = shake.offset();
        g.save();
        g.translate(sx, sy);
        g.fillStyle = '#08090d';
        g.fillRect(-40, -40, 1160, 2000);
        ticker.draw(g, t, 540, 330, `1 BALL · ${GATES} GATES`, { size: 54, maxWidth: 940 });
        hookTitle(g, t, { x: 540, y: 330, line1: '', line2: `×2 OR +${ADD}?`, accent: NEON.yellow, size1: 54, size2: 108, appearAt: -0.6, maxWidth: 900 });
        drawCounters(g, t);
        drawLanes(g, t);
        parts.draw(g);
        drawResult(g, t);
        g.restore();
        flash.draw(g, 1080, 1920);
      },
    };

    function drawResult(g: Ctx, t: number) {
      if (t >= plan.resultAt) {
        const s = popScale(t, plan.resultAt, 0.45);
        const a = 1 - prog(t, plan.end - 0.9, 0.35);
        if (s > 0 && a > 0) {
          g.save();
          g.globalAlpha = a;
          g.translate(540, 900);
          g.scale(s, s);
          roundRect(g, -380, -120, 760, 230, 34);
          g.fillStyle = 'rgba(8,9,13,0.86)';
          g.fill();
          g.lineWidth = 6;
          g.strokeStyle = LANES[0].color;
          g.stroke();
          text(g, '×2 WINS', 0, -8, { size: 112, weight: 900, color: LANES[0].color, align: 'center', glow: LANES[0].color, glowBlur: 30 });
          text(g, `${2 ** GATES} vs ${1 + GATES * ADD}`, 0, 76, { size: 58, weight: 800, color: '#ffffff', align: 'center', family: FONTS.mono });
          g.restore();
        }
      }
    }

    function drawCounters(g: Ctx, t: number) {
      const lead = shown[0] > shown[1] ? 0 : shown[1] > shown[0] ? 1 : -1;
      LANES.forEach((L, lane) => {
        const cx = L.x0 + W / 2;
        const isLead = lead === lane && t > 0.5;
        g.save();
        if (isLead) {
          roundRect(g, cx - 130, 484, 260, 92, 22);
          g.fillStyle = L.color;
          g.fill();
        }
        text(g, String(shown[lane]), cx, 556, { size: 76, weight: 800, color: isLead ? (luma(L.color) > 0.55 ? '#0b0d12' : '#ffffff') : '#e9edf5', align: 'center', family: FONTS.mono });
        g.restore();
      });
    }

    function drawLanes(g: Ctx, t: number) {
      LANES.forEach((L, lane) => {
        const x0 = L.x0;
        const x1 = x0 + W;
        // lane frame
        g.save();
        g.fillStyle = css(mix('#0b0d12', L.color, 0.05));
        g.fillRect(x0, LANE_TOP, W, JAR_BOTTOM - LANE_TOP);
        g.lineWidth = 5;
        g.strokeStyle = css(mix('#2a3045', L.color, 0.35));
        g.beginPath();
        g.moveTo(x0, LANE_TOP);
        g.lineTo(x0, JAR_BOTTOM);
        g.lineTo(x1, JAR_BOTTOM);
        g.lineTo(x1, LANE_TOP);
        g.stroke();
        g.restore();
        text(g, L.label, x0 + W / 2, LANE_TOP + 50, { size: 50, weight: 900, color: L.color, align: 'center', glow: L.color, glowBlur: 14 });
        // ramps + gates
        for (let k = 0; k < GATES; k++) {
          const y = TOP + k * STEP;
          const right = k % 2 === 0;
          const xa = right ? x0 : x0 + 58;
          const xb = right ? x1 - 58 : x1;
          const ya = right ? y : y + DROP;
          const yb = right ? y + DROP : y;
          g.save();
          g.lineCap = 'round';
          g.lineWidth = 8;
          g.strokeStyle = css(mix('#59617a', L.color, 0.35));
          g.shadowColor = L.color;
          g.shadowBlur = 8;
          g.beginPath();
          g.moveTo(xa, ya);
          g.lineTo(xb, yb);
          g.stroke();
          g.restore();
          const gate = run.gates[lane * GATES + k];
          const active = gate.firstAt >= 0;
          const f = clamp(1 - (t - gateFlash[lane * GATES + k]) / 0.25);
          const gx0 = right ? x1 - 56 : x0 + 2;
          g.save();
          g.lineWidth = 6;
          g.strokeStyle = css(mix(active ? L.color : '#5b6683', '#ffffff', f * 0.7));
          g.shadowColor = L.color;
          g.shadowBlur = active ? 10 + 16 * f : 0;
          g.beginPath();
          g.moveTo(gx0, gate.y);
          g.lineTo(gx0 + 54, gate.y);
          g.stroke();
          g.restore();
          const lx = right ? x1 - 80 : x0 + 80;
          text(g, L.label, lx, gate.y + 10, { size: 32, weight: 900, color: active ? L.color : '#5b6683', align: right ? 'right' : 'left' });
        }
      });
      // balls (batched by lane colour): body + highlight
      for (let lane = 0; lane < 2; lane++) {
        const col = LANES[lane].color;
        g.save();
        g.fillStyle = css(mix(col, '#ffffff', 0.15));
        g.beginPath();
        for (const b of run.world.balls) {
          if (Math.floor(b.tag / 100) !== lane) continue;
          g.moveTo(b.x + R, b.y);
          g.arc(b.x, b.y, R, 0, Math.PI * 2);
        }
        g.fill();
        g.fillStyle = 'rgba(255,255,255,0.75)';
        g.beginPath();
        for (const b of run.world.balls) {
          if (Math.floor(b.tag / 100) !== lane) continue;
          g.moveTo(b.x - R * 0.3 + R * 0.35, b.y - R * 0.3);
          g.arc(b.x - R * 0.3, b.y - R * 0.3, R * 0.35, 0, Math.PI * 2);
        }
        g.fill();
        g.restore();
      }
    }
  },
};

void hsl;
runVideo(def);
