/**
 * GLASS CORE — one ball ricochets inside a ring around a stained-glass disc.
 * Every pane it shatters spawns another ball, so destruction snowballs into a
 * frenzy; the last obstacle is a glowing core with an HP counter. Each glass
 * hit plays the next note of Für Elise ("can you guess the song?").
 *
 * Inspired by the "glass breaking" genre of satisfying physics shorts; the
 * design (Voronoi stained glass, +1 ball per pane, core boss) is our own.
 */
import {
  runVideo, Rng, WarpBuilder, TimeWarp, World, CircleContainer, PixelBody, PixelGrid,
  NEON, hsl, mix, css, hex, text, circle, hookTitle, popScale, Ticker,
  Particles, Shake, Flash, prog, clamp, ease, FONTS,
  midiToFreq, MelodyStepper, parseMelody, THEMES, RateLimiter,
  type Ctx, type VideoDef, type Ball, type RGB,
} from 'algoreel';

// ---------------- simulation (shared by plan and render) ----------------
const CX = 510;
const CY = 930;
const ARENA_R = 380;
const GLASS_R = 250;
const CORE_R = 68;
const CELL = 5;
const BALL_R = 16;
const PANES = 120;
const MAX_BALLS = 40;
const CORE_HP = 120;
const TICK = 1 / 120;

interface StepEvents {
  paneHits: { piece: number; x: number; y: number; imp: number }[];
  paneBreaks: number[];
  spawned: Ball[];
  coreHits: number;
  coreBroken: boolean;
  wallHits: number;
}

class GlassSim {
  readonly world = new World({ gravity: 0, substeps: 6, ballRestitution: 1 });
  readonly glass: PixelBody;
  readonly core: PixelBody;
  readonly rng: Rng;
  tick = 0;
  coreHp = CORE_HP;
  done = false;
  /** core cells, outermost first: the core erodes as its HP drops */
  coreOrder: number[] = [];
  private coreEroded = 0;

  constructor(readonly seed: number) {
    this.rng = new Rng(seed);
    const w = this.world;
    w.addCollider(new CircleContainer(CX, CY, ARENA_R, 1));
    this.glass = w.addCollider(
      PixelBody.stainedDisc(CX, CY, GLASS_R, CELL, PANES, (p) => {
        const d = Math.hypot(p.sx - CX, p.sy - CY) / GLASS_R;
        return d > 0.85 ? 2 : d > 0.65 ? 3 : d > 0.45 ? 4 : 6;
      }, this.rng.fork('panes')),
    );
    // hollow out the middle for the core
    this.glass.carve((x, y) => Math.hypot(x - CX, y - CY) < CORE_R + 10);
    this.core = w.addCollider(PixelBody.stainedDisc(CX, CY, CORE_R, CELL, 1, () => CORE_HP, this.rng.fork('core')));
    this.coreOrder = this.core.pieces[0].cells.slice().sort((x, y) => {
      const [ax, ay] = this.core.cellCenter(x);
      const [bx, by] = this.core.cellCenter(y);
      return Math.hypot(bx - CX, by - CY) - Math.hypot(ax - CX, ay - CY);
    });
    const a = -Math.PI / 2 + this.rng.range(-0.5, 0.5);
    w.addBall(CX + Math.cos(a) * 320, CY + Math.sin(a) * 320, BALL_R, { vx: this.rng.range(-0.4, 0.4), vy: 1, e: 1, tag: 0 });
  }

  speed(): number {
    return 600 + 8 * this.tick * TICK;
  }

  step(): StepEvents {
    const ev: StepEvents = { paneHits: [], paneBreaks: [], spawned: [], coreHits: 0, coreBroken: false, wallHits: 0 };
    if (this.done) return ev;
    this.tick++;
    const contacts = this.world.step(TICK);
    const v = this.speed();
    for (const b of this.world.balls) {
      const s = Math.hypot(b.vx, b.vy) || 1;
      b.vx *= v / s;
      b.vy *= v / s;
    }
    for (const c of contacts) {
      if (c.collider === this.glass && c.detail >= 0) {
        const p = this.glass.pieces[c.detail];
        if (!p.alive) continue;
        ev.paneHits.push({ piece: p.id, x: c.x, y: c.y, imp: c.impulse });
        if (--p.hp <= 0) {
          this.glass.breakPiece(p.id);
          ev.paneBreaks.push(p.id);
          if (this.world.balls.length < MAX_BALLS) {
            const ang = this.rng.float() * Math.PI * 2;
            const nb = this.world.addBall(p.cx, p.cy, BALL_R, { vx: Math.cos(ang), vy: Math.sin(ang), e: 1, tag: this.world.balls.length });
            ev.spawned.push(nb);
          }
        }
      } else if (c.collider === this.core && this.coreHp > 0) {
        this.coreHp--;
        ev.coreHits++;
        // erode: keep ~35 % of the gem until the final blow so it stays hittable
        const want = Math.floor(this.coreOrder.length * 0.65 * (1 - this.coreHp / CORE_HP));
        while (this.coreEroded < want) {
          const cell = this.coreOrder[this.coreEroded++];
          if (this.core.solid[cell]) {
            this.core.solid[cell] = 0;
            this.core.aliveCells--;
          }
        }
        if (this.coreHp <= 0) {
          this.core.breakPiece(0);
          ev.coreBroken = true;
          this.done = true;
        }
      } else if (c.collider && c.collider !== this.glass && c.collider !== this.core) ev.wallHits++;
    }
    return ev;
  }
}

// ---------------- plan ----------------
interface Plan {
  seed: number;
  tick10: number;
  tick25: number;
  tickMax: number;
  panesGone: number;
  coreHalf: number;
  slowTick: number;
  endTick: number;
  warp: TimeWarp;
  slowAt: number;
  winAt: number;
  end: number;
}

function makePlan(seed: number, variant?: { pace: number }): Plan {
  const pace = variant?.pace ?? 1;
  const sim = new GlassSim(seed);
  let tick10 = -1, tick25 = -1, tickMax = -1, panesGone = -1, coreHalf = -1, slowTick = -1;
  while (!sim.done && sim.tick < 120 * 120) {
    sim.step();
    const n = sim.world.balls.length;
    if (tick10 < 0 && n >= 10) tick10 = sim.tick;
    if (tick25 < 0 && n >= 25) tick25 = sim.tick;
    if (tickMax < 0 && n >= MAX_BALLS) tickMax = sim.tick;
    if (panesGone < 0 && sim.glass.aliveCells === 0) panesGone = sim.tick;
    if (coreHalf < 0 && sim.coreHp <= CORE_HP / 2) coreHalf = sim.tick;
    if (slowTick < 0 && sim.coreHp <= 6) slowTick = sim.tick;
  }
  const endTick = sim.tick;
  const r0 = 120 / pace;
  const wb = new WarpBuilder(0, r0);
  wb.holdUntilTick(Math.max(1, slowTick - 20));
  const slowAt = wb.t;
  wb.rampTo(r0 * 0.3, 0.3).holdUntilTick(endTick);
  const winAt = wb.t;
  wb.rampTo(r0 * 0.12, 0.6).holdFor(10);
  return { seed, tick10, tick25, tickMax, panesGone, coreHalf, slowTick, endTick, warp: wb.build(), slowAt, winAt, end: winAt + 3.2 };
}

// ---------------- video ----------------
const sec = (ticks: number) => (ticks * TICK).toFixed(1);

const def: VideoDef<Plan> = {
  id: 'glass-core',
  fps: 60,
  defaultSeed: 1,
  loopFade: 0.5,
  post: { bloom: 0.5, bloomRadius: 7, vignette: 0.2, background: '#08090d' },
  plan: makePlan,
  duration: (p) => p.end,
  describe: (p) => `10 balls @${sec(p.tick10)}s, 25 @${sec(p.tick25)}s, max @${sec(p.tickMax)}s, panes gone @${sec(p.panesGone)}s, core half @${sec(p.coreHalf)}s, core @${sec(p.endTick)}s | ${p.end.toFixed(1)}s`,
  score(p) {
    const t = (k: number) => k * TICK;
    const total = t(p.endTick);
    let s = 0;
    s -= Math.abs(total - 30) * 0.15; // ~30 s of action
    s -= Math.abs(t(p.tick10) - 5) * 0.2; // visible snowball within the first seconds
    const corePhase = t(p.endTick) - t(p.panesGone);
    s -= Math.abs(corePhase - 8) * 0.15; // the boss fight should be a real phase
    if (p.panesGone < 0 || p.endTick >= 120 * 120 - 1) s -= 10;
    return s;
  },
  meta: () => ({
    title: 'Every broken pane = +1 ball. Will the core break?',
    caption: 'One ball. A stained-glass wall. Every pane that shatters spawns another ball… then the core. Every hit plays the next note of a song. Can you guess it?',
    hashtags: ['#satisfying', '#oddlysatisfying', '#simulation', '#physics', '#glassbreaking', '#asmr'],
    pinnedComment: 'The song is Beethoven — Für Elise. How many seconds did you guess?',
  }),

  create(ctx, plan) {
    const { audio } = ctx;
    const sim = new GlassSim(plan.seed);
    const { glass, core, world } = sim;
    const grid = new PixelGrid(glass.cols, glass.rows);
    const coreGrid = new PixelGrid(core.cols, core.rows);
    const rng = new Rng(plan.seed + 999);
    const parts = new Particles(new Rng(plan.seed + 5));
    parts.drag = 0.4;
    const shake = new Shake();
    const flash = new Flash();
    const ticker = new Ticker();
    const melody = new MelodyStepper(parseMelody(THEMES.furElise), 0.085);
    const shatterLim = new RateLimiter(0.07);
    const wallLim = new RateLimiter(0.11);
    const coreLim = new RateLimiter(0.075);
    const spawnLim = new RateLimiter(0.06);
    const trails = new Map<number, { x: number; y: number }[]>();
    const hitAt = new Float32Array(glass.pieces.length).fill(-10);
    let coreHitAt = -10;
    let brokeAt = -1;
    const milestones = new Set<string>();

    // pane colours: hue by angle (a stained-glass colour wheel), lightness by radius
    const paneRGB: RGB[] = glass.pieces.map((p) => {
      const ang = Math.atan2(p.sy - CY, p.sx - CX);
      const d = Math.hypot(p.sx - CX, p.sy - CY) / GLASS_R;
      return hsl(((ang * 180) / Math.PI + 360 + 90) % 360, 0.88, 0.5 + 0.12 * (1 - d) + rng.range(-0.04, 0.04));
    });
    const tex = new Float32Array(glass.cols * glass.rows);
    for (let i = 0; i < tex.length; i++) tex[i] = 0.9 + rng.float() * 0.14;
    const edge = new Uint8Array(glass.cols * glass.rows);
    for (let i = 0; i < edge.length; i++) if (glass.piece[i] >= 0 && glass.isEdge(i)) edge[i] = 1;
    // crack paths: random walks per pane, revealed as the pane takes damage
    const crackRank = new Float32Array(glass.cols * glass.rows).fill(2);
    for (const p of glass.pieces) {
      if (!p.cells.length) continue;
      const set = new Set(p.cells);
      const walks = 3;
      let order = 0;
      const total = Math.max(6, Math.round(p.cells.length * 0.35));
      for (let w = 0; w < walks; w++) {
        let c = p.cells[Math.floor(rng.float() * p.cells.length)];
        const dirs = [1, -1, glass.cols, -glass.cols];
        let dir = rng.pick(dirs);
        for (let s = 0; s < total / walks; s++) {
          if (crackRank[c] > 1) crackRank[c] = order++ / total;
          if (rng.float() < 0.35) dir = rng.pick(dirs);
          const n = c + dir;
          if (set.has(n)) c = n;
          else dir = rng.pick(dirs);
        }
      }
    }

    // scripted audio
    audio.chord(0, [64, 68, 71, 76].map(midiToFreq), { wave: 'glass', dur: 1.2, decay: 0.4, vel: 0.26, reverb: 0.5 });
    audio.pad(0, plan.end, [52, 59, 64].map(midiToFreq), 0.035);
    audio.riser(plan.slowAt - 1.2, plan.winAt, 0.26, 220, 880);
    audio.riser(plan.end - 0.9, plan.end, 0.18, 220, 660);

    function glassSound(t: number, x: number, vel = 1) {
      audio.noise(t, { dur: 0.25, decay: 0.05, vel: 0.12 * vel, from: 6000, to: 9000, q: 1.2, pan: (x - CX) / 500, reverb: 0.35 });
      for (let k = 0; k < 3; k++) audio.tone(t + k * 0.012, { freq: midiToFreq(88 + Math.floor(rng.float() * 12)), wave: 'glass', dur: 0.35, decay: 0.12, vel: 0.05 * vel, pan: (x - CX) / 500, reverb: 0.4 });
    }

    function milestone(key: string, label: string, color: string, t: number) {
      if (milestones.has(key)) return;
      milestones.add(key);
      ticker.push(label, color, t, 1.5, color === '#ffffff' ? '#0b0d12' : '#0b0d12');
    }

    return {
      update(t, dt) {
        const target = Math.floor(plan.warp.ticksAt(t));
        while (sim.tick < target && !sim.done) {
          const ev = sim.step();
          for (const h of ev.paneHits) {
            hitAt[h.piece] = t;
            const m = melody.next(t);
            if (m !== null) {
              audio.tone(t, { freq: midiToFreq(m + 12), wave: 'glass', dur: 0.45, decay: 0.16, vel: 0.2, pan: (h.x - CX) / 600, reverb: 0.3 });
              audio.tone(t, { freq: midiToFreq(m), wave: 'bell', dur: 0.5, decay: 0.2, vel: 0.12, pan: (h.x - CX) / 600, reverb: 0.3 });
            }
          }
          for (const id of ev.paneBreaks) {
            const p = glass.pieces[id];
            const col = paneRGB[id];
            const dx = p.cx - CX, dy = p.cy - CY;
            parts.burst(p.cx, p.cy, 9, [col, mix(col, '#ffffff', 0.4)], { speed: 520, spread: 1.8, angle: Math.atan2(dy, dx), life: 1.6, size: 15, shape: 3 });
            if (shatterLim.ok('s', t)) glassSound(t, p.cx, 1);
          }
          for (const b of ev.spawned) {
            if (spawnLim.ok('p', t)) audio.tone(t, { freq: midiToFreq(72 + (b.tag % 12)), glide: 1.5, dur: 0.14, decay: 0.05, vel: 0.06, reverb: 0.2 });
          }
          if (ev.wallHits && wallLim.ok('w', t)) audio.tone(t, { freq: midiToFreq(45), wave: 'marimba', dur: 0.2, decay: 0.06, vel: 0.08 });
          if (ev.coreHits) {
            coreHitAt = t;
            if (coreLim.ok('c', t)) {
              const k = 1 - sim.coreHp / CORE_HP;
              audio.tone(t, { freq: 110 + 220 * k, glide: 0.5, dur: 0.18, decay: 0.06, wave: 'sine', vel: 0.32 });
              audio.tone(t, { freq: midiToFreq(76 + Math.round(k * 12)), wave: 'glass', dur: 0.3, decay: 0.1, vel: 0.08, reverb: 0.3 });
            }
            shake.kick(1.2);
          }
          if (ev.coreBroken) {
            brokeAt = t;
            ticker.push('CORE DESTROYED!', '#ffffff', t, 2.4);
            audio.impact(t, 1);
            glassSound(t, CX, 3);
            audio.sting(t + 0.05, [64, 68, 71, 76, 80, 83].map(midiToFreq), 0.42, 0.05, 'glass');
            flash.trigger(0.4, '#ffe6ff');
            shake.kick(28);
            parts.burst(CX, CY, 70, ['#ffffff', '#ff9bf0', '#b38cff', '#7fe6ff'], { speed: 1300, life: 2.2, size: 20, shape: 3 });
            parts.burst(CX, CY, 40, ['#ffffff', '#ffd6ff'], { speed: 1600, life: 1.2, size: 10, shape: 2 });
          }
          const n = world.balls.length;
          if (n >= 10) milestone('10', '10 BALLS', NEON.cyan, t);
          if (n >= 25) milestone('25', '25 BALLS', NEON.yellow, t);
          if (n >= MAX_BALLS) milestone('max', `${MAX_BALLS} BALLS · MAX`, NEON.pink, t);
          if (glass.aliveCells === 0) milestone('core', 'ONLY THE CORE LEFT', '#ffffff', t);
        }
        // render-only trails
        for (const b of world.balls) {
          let tr = trails.get(b.id);
          if (!tr) trails.set(b.id, (tr = []));
          tr.push({ x: b.x, y: b.y });
          if (tr.length > 7) tr.shift();
        }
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
        ticker.draw(g, t, 540, 340, 'EVERY BROKEN PANE = +1 BALL', { size: 50, maxWidth: 940 });
        hookTitle(g, t, { x: 540, y: 340, line1: '', line2: 'WILL THE CORE BREAK?', accent: NEON.yellow, size1: 50, size2: 92, appearAt: -0.6, maxWidth: 920 });
        drawStats(g, t);
        drawArena(g, t);
        g.restore();
        flash.draw(g, 1080, 1920);
      },
    };

    function drawStats(g: Ctx, t: number) {
      const a = 1 - prog(t, plan.end - 0.9, 0.35);
      if (a <= 0) return;
      const n = world.balls.length;
      const pct = Math.ceil(glass.remaining() * 100);
      g.save();
      g.globalAlpha = a;
      text(g, 'BALLS', 96, 524, { size: 40, weight: 800, color: '#9aa3b8', tracking: 2 });
      text(g, String(n), 250, 528, { size: 56, weight: 800, color: '#ffffff', family: FONTS.mono });
      text(g, 'GLASS', 880 - 175, 524, { size: 40, weight: 800, color: '#9aa3b8', tracking: 2, align: 'right' });
      text(g, `${pct}%`, 880, 528, { size: 56, weight: 800, color: pct === 0 ? NEON.green : '#ffffff', family: FONTS.mono, align: 'right' });
      g.restore();
    }

    function drawArena(g: Ctx, t: number) {
      // container ring with a slowly turning rainbow
      g.save();
      circle(g, CX, CY, ARENA_R + 4);
      g.fillStyle = '#0d0f16';
      g.fill();
      const grad = g.createConicGradient(t * 0.4, CX, CY);
      for (let k = 0; k <= 6; k++) grad.addColorStop(k / 6, css(hsl(k * 60, 0.9, 0.62)));
      g.lineWidth = 7;
      g.strokeStyle = grad;
      circle(g, CX, CY, ARENA_R + 4);
      g.stroke();
      g.restore();

      // glass
      for (let i = 0; i < glass.solid.length; i++) {
        if (!glass.solid[i]) {
          grid.setIndex(i, 0, 0);
          continue;
        }
        const pid = glass.piece[i];
        const p = glass.pieces[pid];
        const base = paneRGB[pid];
        let r: number, gg: number, b: number;
        if (edge[i]) {
          r = 22; gg = 22; b = 30;
        } else {
          const k = tex[i];
          r = base.r * k; gg = base.g * k; b = base.b * k;
          const dmg = 1 - p.hp / p.maxHp;
          if (crackRank[i] < dmg * 1.05) {
            r += (255 - r) * 0.8; gg += (255 - gg) * 0.8; b += (255 - b) * 0.8;
          }
          const hot = clamp(1 - (t - hitAt[pid]) / 0.18);
          if (hot > 0) {
            r += (255 - r) * hot * 0.55; gg += (255 - gg) * hot * 0.55; b += (255 - b) * hot * 0.55;
          }
        }
        grid.setIndex(i, (Math.min(255, r) << 16) | (Math.min(255, gg) << 8) | Math.min(255, b));
      }
      grid.draw(g, glass.x0, glass.y0, glass.cols * CELL, glass.rows * CELL);

      // core
      if (core.solid.some((v) => v)) {
        const pulse = 0.5 + 0.5 * Math.sin(t * 5);
        const hot = clamp(1 - (t - coreHitAt) / 0.12);
        const dmg = 1 - sim.coreHp / CORE_HP;
        for (let i = 0; i < core.solid.length; i++) {
          if (!core.solid[i]) {
            coreGrid.setIndex(i, 0, 0);
            continue;
          }
          const [x, y] = core.cellCenter(i);
          const d = Math.hypot(x - CX, y - CY) / CORE_R;
          const c = mix(mix('#ffffff', '#ff7ae6', d), '#7a3cff', d * d);
          const k = 0.85 + 0.15 * pulse + hot * 0.25 - dmg * 0.25 * ((i * 7919) % 13 > 9 ? 1 : 0);
          coreGrid.setIndex(i, (Math.min(255, c.r * k) << 16) | (Math.min(255, c.g * k) << 8) | Math.min(255, c.b * k));
        }
        g.save();
        g.shadowColor = '#ff7ae6';
        g.shadowBlur = 40 + 30 * pulse;
        coreGrid.draw(g, core.x0, core.y0, core.cols * CELL, core.rows * CELL, true);
        g.restore();
        text(g, String(sim.coreHp), CX, CY + 20, { size: 58, weight: 900, color: '#ffffff', align: 'center', stroke: '#2a0b3a', strokeWidth: 9, family: FONTS.sans });
      }

      // balls with short trails
      for (const b of world.balls) {
        const col = hsl((b.tag * 37) % 360, 0.95, 0.62);
        const tr = trails.get(b.id);
        if (tr && tr.length > 1) {
          g.save();
          g.lineCap = 'round';
          for (let k = 1; k < tr.length; k++) {
            g.globalAlpha = (k / tr.length) * 0.5;
            g.strokeStyle = css(col);
            g.lineWidth = BALL_R * 1.5 * (k / tr.length);
            g.beginPath();
            g.moveTo(tr[k - 1].x, tr[k - 1].y);
            g.lineTo(tr[k].x, tr[k].y);
            g.stroke();
          }
          g.restore();
        }
        g.save();
        g.shadowColor = css(col);
        g.shadowBlur = 18;
        circle(g, b.x, b.y, BALL_R);
        g.fillStyle = '#ffffff';
        g.fill();
        g.lineWidth = 5;
        g.strokeStyle = css(col);
        g.stroke();
        g.restore();
      }
      parts.draw(g);

      if (brokeAt >= 0) {
        const s = popScale(t, brokeAt + 0.35, 0.5);
        const a = 1 - prog(t, plan.end - 0.9, 0.35);
        if (s > 0 && a > 0) {
          g.save();
          g.globalAlpha = a;
          g.translate(CX, CY);
          g.scale(s, s);
          text(g, `${(plan.endTick * TICK).toFixed(1)}s`, 0, 30, { size: 120, weight: 900, color: '#ffffff', align: 'center', stroke: '#0b0d12', strokeWidth: 14, glow: '#ff7ae6', glowBlur: 30 });
          g.restore();
        }
      }
    }
  },
};

void ease;
void hex;
runVideo(def);
