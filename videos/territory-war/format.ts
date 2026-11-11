/**
 * TERRITORY format — growth algorithms claim a circular arena, then fight for
 * it. Live % + share bar, a live event ticker, a meteor strike on a clear
 * leader, gambler jackpots (and busts), "surrounded" pocket collapses,
 * eliminations, and Grieg's "Hall of the Mountain King" accelerating with the
 * battle. Seeds are cast for comebacks, lead changes, spaced eliminations and
 * a contested final duel.
 *
 * Use territoryVideo({...}) to define an episode (4-way battle, 1v1 duel, ...).
 */
import {
  Rng, WarpBuilder, TimeWarp, Territory, circleMask, PixelGrid,
  NEON, css, hex, mix, luma, text, roundRect, circle, hookTitle, popScale, Ticker, shareBar,
  Particles, Shake, Flash, ease, prog, clamp, FONTS,
  midiToFreq, valueToMidi, SCALES, MelodyPlayer, parseMelody, transpose, THEMES, RateLimiter,
  type Ctx, type VideoDef, type StrategyName, type Hazard, type Wave, type Note,
} from 'algoreel';

const D = 107; // arena diameter in cells (6 px each)
const PRE_ROLL = 18; // ticks simulated before frame 0 so the arena is already alive
const AR = 321; // arena radius in px
const ACX = 510;
const ACY = 912;
const CELL = (AR * 2) / D;
const AX = ACX - AR;
const AY = ACY - AR;
const LABEL_TOP_Y = 535;
const LABEL_BOTTOM_Y = AY + AR * 2 + 70;
const BAR_Y = 552;
const LOOP_FADE = 0.5;

export interface Team {
  strategy: StrategyName;
  name: string;
  /** territory fill colour */
  color: string;
  /** label colour (lighter tint for readability on black) */
  label: string;
  wave: Wave;
}

// Palette chosen for luma separation (≥ ~0.14 between any two) and to avoid red/green pairs.
export const ROSTER: Record<string, Team> = {
  flood: { strategy: 'flood', name: 'FLOOD', color: '#2ec4ff', label: '#7fdcff', wave: 'marimba' },
  serpent: { strategy: 'serpent', name: 'SERPENT', color: '#7a3cff', label: '#b493ff', wave: 'pluck' },
  hunter: { strategy: 'hunter', name: 'HUNTER', color: '#ff6a2b', label: '#ff9a6b', wave: 'glass' },
  gambler: { strategy: 'gambler', name: 'GAMBLER', color: '#ffd23f', label: '#ffe07a', wave: 'bell' },
};

const SIM_DEFAULTS = {
  actions: 14,
  momentum: 0.3,
  momentumRamp: 0.3,
  eliminateBelow: 0.012,
  jackpotChance: 0.003,
  jackpotRadius: 7,
  captureBase: 0.3,
  captureSlope: 0.5,
  floors: { serpent: 0.5 } as Partial<Record<StrategyName, number>>,
};
const METEOR_WARN = 75; // ticks of warning

export interface TerritoryFormat {
  id: string;
  /** teams in label order: 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left */
  teams: Team[];
  /** spawn angle (degrees, 0 = east, 90 = south) per team */
  spawnDeg: number[];
  hook: { line1: string; line2: string; line1Parts?: { text: string; color: string }[] };
  sim?: Partial<typeof SIM_DEFAULTS>;
  meteor?: { radius: number; minLeaderShare: number } | null;
  /** seconds from frame 0 to the win */
  targetSeconds?: number;
  meta: VideoDef<Plan>['meta'];
}

export interface Plan {
  seed: number;
  meteorTick: number;
  endTick: number;
  winner: number;
  elimTicks: number[];
  elimOrder: number[];
  jackpotTicks: number[];
  cutoffTicks: number[];
  leadChanges: number;
  comeback: number;
  meteorFlip: boolean;
  meteorCost: number;
  duelContest: number;
  loserLed: boolean;
  warp: TimeWarp;
  slowAt: number;
  winAt: number;
  end: number;
}

function spawnAt(deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  const r = D / 2;
  return [Math.round(r + (r - 3) * Math.cos(a)), Math.round(r + (r - 3) * Math.sin(a))];
}

export function territoryVideo(F: TerritoryFormat): VideoDef<Plan> {
  const TEAMS = F.teams;
  const SIM_OPTS = { ...SIM_DEFAULTS, ...F.sim };
  const METEOR = F.meteor === undefined ? { radius: 17, minLeaderShare: 0.4 } : F.meteor;
  const TARGET = F.targetSeconds ?? 30;

  function makeSim(seed: number, meteorTick: number) {
    const sim = new Territory(D, D, circleMask(D), TEAMS.map((t, i) => ({ strategy: t.strategy, spawn: spawnAt(F.spawnDeg[i]) })), new Rng(seed), SIM_OPTS);
    if (meteorTick > 0 && METEOR) sim.scheduleMeteor(meteorTick, METEOR.radius);
    return sim;
  }

  function simulate(seed: number, meteorTick: number) {
    const sim = makeSim(seed, meteorTick);
    const elimTicks = TEAMS.map(() => -1);
    const elimOrder: number[] = [];
    const jackpotTicks: number[] = [];
    const cutoffTicks: number[] = [];
    const shares: number[][] = [];
    const alive: number[] = [];
    let leader = -1, pending = -1, since = 0, leadChanges = 0;
    let preMeteor: number[] | null = null;
    let postMeteor: number[] | null = null;
    while (!sim.done() && sim.tick < 5200) {
      if (meteorTick > 0 && sim.tick === meteorTick - METEOR_WARN) sim.armHazards(METEOR_WARN);
      const ev = sim.step();
      for (const e of ev.eliminated) {
        elimTicks[e] = sim.tick;
        elimOrder.push(e);
      }
      for (const _ of ev.jackpots) jackpotTicks.push(sim.tick);
      for (const _ of ev.cutoffs) cutoffTicks.push(sim.tick);
      shares.push(sim.counts.map((c) => c / sim.inside));
      alive.push(sim.aliveCount());
      const L = sim.leader();
      if (L !== leader) {
        if (L === pending) since++;
        else {
          pending = L;
          since = 1;
        }
        if (since > 45 && sim.tick > 120) {
          if (leader >= 0) leadChanges++;
          leader = L;
          pending = -1;
        }
      } else pending = -1;
      if (sim.tick === meteorTick - 1) preMeteor = shares[shares.length - 1];
      if (sim.tick === meteorTick + 240) postMeteor = shares[shares.length - 1];
    }
    const winner = sim.leader();
    const endTick = sim.tick;
    let worst = 1;
    for (let k = Math.floor(endTick * 0.25); k < Math.floor(endTick * 0.7); k++) {
      const s = shares[k];
      if (!s) continue;
      worst = Math.max(worst, 1 + s.filter((v, i) => i !== winner && v > s[winner]).length);
    }
    let meteorFlip = false;
    let meteorCost = 0;
    if (preMeteor && postMeteor) {
      const before = preMeteor.indexOf(Math.max(...preMeteor));
      const after = postMeteor.indexOf(Math.max(...postMeteor));
      meteorFlip = before !== after;
      meteorCost = preMeteor[before] - postMeteor[before];
    }
    let duelTicks = 0, close = 0, loserLed = false;
    const loser = elimOrder[elimOrder.length - 1];
    for (let k = 0; k < shares.length; k++) {
      if (alive[k] !== 2) continue;
      duelTicks++;
      const s = shares[k];
      if (Math.abs(s[winner] - s[loser]) < 0.2) close++;
      if (s[loser] > s[winner] + 0.02) loserLed = true;
    }
    return { elimTicks, elimOrder, jackpotTicks, cutoffTicks, leadChanges, winner, endTick, comeback: worst, meteorFlip, meteorCost, shares, alive, duelContest: duelTicks ? close / duelTicks : 0, loserLed };
  }

  function makePlan(seed: number, variant?: { pace: number }): Plan {
    const pace = variant?.pace ?? 1;
    // meteor: strike the moment a clear leader exists in the 40–70 % window of the battle
    let meteorTick = 0;
    if (METEOR) {
      const probe = simulate(seed, 0);
      let best = -1, bestMargin = -1;
      for (let k = Math.floor(probe.endTick * 0.4); k < Math.floor(probe.endTick * 0.7); k += 10) {
        const s = [...probe.shares[k]].sort((a, b) => b - a);
        if (s[0] < METEOR.minLeaderShare) continue;
        const margin = s[0] - s[1];
        if (margin > bestMargin) {
          bestMargin = margin;
          best = k;
        }
      }
      meteorTick = best > 0 ? best + METEOR_WARN : Math.round(probe.endTick * 0.5);
    }
    const r = simulate(seed, meteorTick);
    const target = TARGET * pace;
    const r0 = (r.endTick - PRE_ROLL) / target;
    const finalLoser = r.elimOrder[r.elimOrder.length - 1];
    let slowTick = r.endTick;
    for (let k = r.endTick - 1; k > 0; k--) {
      if ((r.shares[k - 1]?.[finalLoser] ?? 0) > 0.035) {
        slowTick = k;
        break;
      }
    }
    // tension-based pacing: speed through one-sided stretches, normal speed when contested
    const mult = (tick: number) => {
      const sh = r.shares[tick - 1];
      if (!sh) return 1;
      const lead = Math.max(...sh);
      if (tick < r.endTick * 0.12) return 1.1;
      if (meteorTick > 0 && Math.abs(tick - meteorTick) < 160) return 0.85; // let the hazard breathe
      const lopsided = r.alive[tick - 1] <= 2 ? (lead - 0.62) / 0.25 : (lead - 0.7) / 0.25;
      return 1 + 1.3 * clamp(lopsided);
    };
    const wb = new WarpBuilder(0, r0 * 1.1);
    let cur = r0 * 1.1;
    for (let k = 40; k < slowTick - PRE_ROLL; k += 40) {
      const want = r0 * mult(k + PRE_ROLL);
      if (Math.abs(want - cur) > 0.08 * r0) {
        wb.rampTo(want, 0.35);
        cur = want;
      }
      wb.holdUntilTick(k);
    }
    if (Math.abs(cur - r0) > 0.01) wb.rampTo(r0, 0.3);
    wb.holdUntilTick(Math.max(wb.ticks + 1, slowTick - PRE_ROLL));
    const slowAt = wb.t;
    wb.rampTo(r0 * 0.45, 0.4).holdUntilTick(r.endTick - PRE_ROLL + 1);
    const winAt = wb.t;
    wb.rampTo(0, 0.1);
    const warp = wb.build();
    return {
      seed,
      meteorTick,
      endTick: r.endTick,
      winner: r.winner,
      elimTicks: r.elimTicks,
      elimOrder: r.elimOrder,
      jackpotTicks: r.jackpotTicks,
      cutoffTicks: r.cutoffTicks,
      leadChanges: r.leadChanges,
      comeback: r.comeback,
      meteorFlip: r.meteorFlip,
      meteorCost: r.meteorCost,
      duelContest: r.duelContest,
      loserLed: r.loserLed,
      warp,
      slowAt,
      winAt,
      end: winAt + 2.9,
    };
  }

  const tickToTime = (p: Plan, tick: number) => p.warp.timeAtTick(tick - PRE_ROLL);

  const def: VideoDef<Plan> = {
    id: F.id,
    fps: 60,
    defaultSeed: 1,
    loopFade: LOOP_FADE,
    post: { bloom: 0.42, bloomRadius: 6, vignette: 0.22, background: NEON.bg },
    plan: makePlan,
    duration: (p) => p.end,
    describe: (p) =>
      `winner ${TEAMS[p.winner].name} ticks ${p.endTick} duel ${p.duelContest.toFixed(2)}${p.loserLed ? '+flip' : ''} leads ${p.leadChanges} comeback ${p.comeback} meteor ${p.meteorFlip ? 'FLIP' : 'no-flip'} cost ${(p.meteorCost * 100).toFixed(0)}% elim ${p.elimOrder.map((e) => `${TEAMS[e].name}@${Math.round((p.elimTicks[e] / p.endTick) * 100)}%`).join(' ')} jp ${p.jackpotTicks.length} cut ${p.cutoffTicks.length} | ${p.end.toFixed(1)}s`,
    score(p) {
      const total = p.endTick;
      const e = p.elimOrder.map((k) => p.elimTicks[k] / total);
      const spacing = e.length === 3 ? 1.2 - 2.5 * (Math.abs(e[0] - 0.5) + Math.abs(e[1] - 0.78)) : e.length === 1 ? 0.6 : -2;
      const leads = Math.min(p.leadChanges, 5) * 0.25;
      const comeback = p.comeback >= 3 ? 0.9 : p.comeback === 2 ? 0.45 : 0;
      const meteor = (p.meteorFlip ? 0.6 : 0) + Math.min(0.5, p.meteorCost * 4);
      const meme = TEAMS[p.winner].strategy === 'gambler' ? 0.35 : TEAMS[p.winner].strategy === 'hunter' ? 0.25 : 0;
      const len = total > 1200 && total < 2700 ? 0.2 : -1;
      const firstOutLate = e.length === 1 || e[0] > 0.38 ? 0.2 : -0.6;
      const jp = p.jackpotTicks.length >= 2 && p.jackpotTicks.length <= 8 ? 0.15 : 0;
      const duel = 0.8 * p.duelContest + (p.loserLed ? 0.4 : 0);
      return spacing + leads + comeback + meteor + meme + len + firstOutLate + jp + duel;
    },
    meta: F.meta,

    create(ctx, plan) {
      const { audio } = ctx;
      const sim = makeSim(plan.seed, plan.meteorTick);
      for (let i = 0; i < PRE_ROLL; i++) sim.step();
      const grid = new PixelGrid(D, D);
      const texture = new Float32Array(D * D);
      const tr = new Rng(plan.seed + 1234);
      for (let i = 0; i < D * D; i++) texture[i] = 0.9 + tr.float() * 0.16;
      const teamRGB = TEAMS.map((t) => hex(t.color));
      const neutral = hex('#2a2f3d');
      const crater = hex('#191b21');
      const parts = new Particles(new Rng(plan.seed + 77));
      const shake = new Shake();
      const flash = new Flash();
      const ticker = new Ticker();
      const limiter = new RateLimiter(1 / 6);
      const elimAt = TEAMS.map(() => -1);
      let meteor: Hazard | null = null;
      let meteorWarnAt = -1;
      let meteorHitAt = -1;
      const jackpots: { x: number; y: number; t: number; tick: number; share: number; team: number; busted: boolean }[] = [];
      const cutoffs: { x: number; y: number; t: number }[] = [];
      let winAt = -1;
      let winTick = 0;
      const shownPct = TEAMS.map(() => 0);
      const meteorT = plan.meteorTick > 0 ? tickToTime(plan, plan.meteorTick) : Infinity;
      const end = plan.end;
      const outro = (t: number) => 1 - prog(t, end - LOOP_FADE - 0.4, 0.35);

      // --- music: Mountain King, accelerating with the battle; loud from frame 0 ------
      const theme = parseMelody(THEMES.mountainKing);
      const song: Note[] = [...theme, ...theme, ...transpose(theme, 12), ...transpose(theme, 12)];
      const melody = new MelodyPlayer(
        song,
        (at, note, index) => {
          if (at >= plan.winAt) return;
          const heat = clamp(at / plan.winAt);
          const high = index >= theme.length * 2;
          audio.tone(at, { freq: midiToFreq(note.m!), wave: 'pluck', dur: 0.5, vel: 0.34 + 0.06 * heat, pan: -0.08, reverb: 0.18 });
          audio.tone(at, { freq: midiToFreq(note.m! + 12), wave: 'marimba', dur: 0.3, decay: 0.12, vel: 0.2 + 0.06 * heat, pan: 0.08, reverb: 0.14 });
          if (heat > 0.35) audio.tone(at, { freq: midiToFreq(note.m! + (high ? -12 : 12)), wave: 'square', dur: 0.16, decay: 0.06, vel: 0.03 + 0.04 * heat, pan: 0.15, reverb: 0.12 });
        },
        (at, step) => {
          if (at >= plan.winAt) return;
          const heat = clamp(at / plan.winAt);
          if (step % 2 === 0) {
            const bar = Math.floor(step / 8) % 4;
            audio.tone(at, { freq: midiToFreq(bar === 3 ? 55 : 57), wave: 'triangle', dur: 0.2, decay: 0.08, vel: 0.2 + 0.08 * heat });
            audio.kick(at, 0.42 + 0.3 * heat);
          } else audio.hat(at, 0.04 + 0.06 * heat, 0.2);
          if (heat > 0.6 && step % 4 === 2) audio.clap(at, 0.14);
        },
      );
      const tempo = (t: number) => 3.6 + 6.0 * Math.pow(clamp(t / plan.winAt), 1.5);

      // scripted cues
      audio.chord(0, [57, 64, 69].map(midiToFreq), { wave: 'glass', dur: 1.0, decay: 0.35, vel: 0.3, reverb: 0.4 }); // frame-0 downbeat
      if (plan.meteorTick > 0) audio.riser(tickToTime(plan, plan.meteorTick - METEOR_WARN), meteorT, 0.28, 220, 880);
      audio.pad(0, end, [57, 64].map(midiToFreq), 0.03);
      audio.riser(plan.slowAt - 0.2, plan.winAt, 0.22, 330, 990);
      audio.riser(end - 0.9, end, 0.2, 220, 660); // lead-in to the loop's downbeat

      const cellXY = (i: number) => [AX + (i % D) * CELL, AY + Math.floor(i / D) * CELL] as const;
      const clampToArena = (x: number, y: number, pad: number): [number, number] => {
        const dx = x - ACX, dy = y - ACY;
        const d = Math.hypot(dx, dy);
        const maxD = AR - pad;
        return d > maxD ? [ACX + (dx / d) * maxD, ACY + (dy / d) * maxD] : [x, y];
      };

      function onEliminated(k: number, t: number) {
        elimAt[k] = t;
        ticker.push(`${TEAMS[k].name} ELIMINATED`, TEAMS[k].color, t, 1.8, luma(TEAMS[k].color) > 0.6 ? '#0b0d12' : '#ffffff');
        audio.impact(t, 0.7);
        audio.tone(t + 0.05, { freq: midiToFreq(64), glide: 0.5, dur: 0.8, wave: 'saw', vel: 0.09, decay: 0.4, reverb: 0.3 });
        shake.kick(8);
        if (TEAMS.length === 4 && sim.aliveCount() === 2) ticker.push('FINAL SHOWDOWN', '#ffffff', t + 1.9, 1.6);
      }

      return {
        update(t, dt) {
          const target = PRE_ROLL + Math.floor(plan.warp.ticksAt(t));
          while (sim.tick < target && !sim.done()) {
            if (plan.meteorTick > 0 && sim.tick === plan.meteorTick - METEOR_WARN) {
              const armed = sim.armHazards(METEOR_WARN);
              if (armed.length) {
                meteor = armed[0];
                meteorWarnAt = t;
                ticker.push(`METEOR → ${TEAMS[armed[0].team].name}`, '#ff7a3d', t, Math.max(0.8, meteorT - t), '#ffffff');
              }
            }
            const ev = sim.step();
            for (const h of ev.hazards) {
              meteor = h;
              meteorHitAt = t;
              const [mx, my] = [AX + (h.x + 0.5) * CELL, AY + (h.y + 0.5) * CELL];
              ticker.push('DIRECT HIT!', '#ff7a3d', t, 1.4, '#ffffff');
              audio.impact(t, 1);
              audio.noise(t, { dur: 1.6, decay: 0.5, vel: 0.35, from: 2500, to: 300, q: 0.7, reverb: 0.6 });
              shake.kick(26);
              flash.trigger(0.3, '#ffb070');
              parts.burst(mx, my, 70, ['#ffb070', '#ffffff', '#ff7a3d', '#ffd23f'], { speed: 1200, life: 1.3, size: 12, shape: 2 });
              parts.burst(mx, my, 30, ['#3a3f4d', '#5b6170'], { speed: 650, life: 1.5, size: 16 });
            }
            for (const j of ev.jackpots) {
              jackpots.push({ x: j.x, y: j.y, t, tick: sim.tick, share: sim.share(j.team), team: j.team, busted: false });
              const [jx, jy] = clampToArena(AX + (j.x + 0.5) * CELL, AY + (j.y + 0.5) * CELL, 40);
              parts.burst(jx, jy, 28, ['#ffd23f', '#fff1a8', '#ffffff'], { speed: 750, life: 1.1, size: 12, shape: 1 });
              ticker.push('JACKPOT!', '#ffd23f', t, 1.2);
              [72, 76, 79, 84, 88].forEach((m, i) => audio.tone(t + i * 0.045, { freq: midiToFreq(m), wave: 'bell', dur: 0.6, vel: 0.18, reverb: 0.4, pan: 0.3 }));
            }
            for (const c of ev.cutoffs) {
              if (sim.aliveCount() < 2 || winAt >= 0) continue;
              if (cutoffs.length && t - cutoffs[cutoffs.length - 1].t < 3.5) continue;
              cutoffs.push({ x: c.x, y: c.y, t });
              ticker.push(`${TEAMS[c.team].name} SURROUNDED!`, '#ffffff', t, 1.5);
              audio.impact(t, 0.45);
              audio.whoosh(t, 0.25, 0.5, false);
              shake.kick(6);
            }
            // jackpot → bust: the gambler loses big soon after hitting it
            for (const j of jackpots) {
              if (j.busted || sim.tick - j.tick > 260 || !sim.alive[j.team]) continue;
              if (sim.share(j.team) < j.share - 0.07) {
                j.busted = true;
                ticker.push('JACKPOT… BUST!', '#ffd23f', t, 1.6);
                [67, 63, 60].forEach((m, i) => audio.tone(t + i * 0.22, { freq: midiToFreq(m - 12), dur: i === 2 ? 0.8 : 0.24, wave: 'saw', vel: 0.1, attack: 0.02, decay: Infinity, release: 0.06, glide: i === 2 ? 0.94 : 1, reverb: 0.2 }));
              }
            }
            for (const e of ev.eliminated) onEliminated(e, t);
            ev.captures.forEach((c, k) => {
              if (c <= 0 || !sim.alive[k] || !limiter.ok(`k${k}`, t)) return;
              const midi = valueToMidi(clamp(sim.share(k) * 1.6), 69, 93, 57, SCALES.minorPentatonic);
              audio.tone(t, { freq: midiToFreq(midi), wave: TEAMS[k].wave, dur: 0.18, decay: 0.07, vel: 0.03, pan: k === 0 || k === 3 ? -0.55 : 0.55, reverb: 0.25 });
            });
            if (sim.done() && winAt < 0) {
              winAt = t;
              winTick = sim.tick;
              const w = sim.leader();
              if (w !== plan.winner || sim.tick !== plan.endTick) console.warn(`[${F.id}] render diverged from plan: winner ${w}@${sim.tick} vs ${plan.winner}@${plan.endTick}`);
              // fill every remaining cell with the winner in a wave from its centre of mass
              const [cx, cy] = sim.centroid(w);
              for (let i = 0; i < D * D; i++) {
                if (!sim.mask[i] || sim.owner[i] === w) continue;
                sim.owner[i] = w;
                sim.changedAt[i] = sim.tick + Math.round(Math.hypot((i % D) - cx, Math.floor(i / D) - cy) * 0.5);
              }
              audio.impact(t, 0.9);
              audio.sting(t + 0.05, [57, 61, 64, 69, 73, 76].map(midiToFreq), 0.4, 0.055, 'bell'); // A major — a Picardy finish
              audio.chord(t + 0.05, [57, 64, 69].map(midiToFreq), { wave: 'organ', dur: 2.6, attack: 0.02, decay: 1.2, vel: 0.3, reverb: 0.6 });
              flash.trigger(0.22, TEAMS[w].color);
              parts.burst(ACX, ACY, 70, [TEAMS[w].color, '#ffffff', mix(TEAMS[w].color, '#ffffff', 0.5)], { speed: 1300, life: 1.6, size: 14 });
            }
          }
          if (t >= 0) melody.update(t, dt, tempo(t));
          for (let k = 0; k < TEAMS.length; k++) shownPct[k] = sim.share(k) * 100;
          parts.update(dt);
          shake.update(dt);
          flash.update(dt);
        },

        draw(g, t) {
          const [sx, sy] = shake.offset();
          g.save();
          g.translate(sx, sy);
          g.fillStyle = '#0b0d12';
          g.fillRect(-40, -40, 1160, 2000);
          // hook: the kicker line doubles as the live event ticker
          if (F.hook.line1Parts && !ticker.active(t)) drawParts(g, F.hook.line1Parts, 540, 340, 58);
          else ticker.draw(g, t, 540, 340, F.hook.line1, { size: 54, maxWidth: 940 });
          hookTitle(g, t, { x: 540, y: 340, line1: '', line2: F.hook.line2, accent: NEON.yellow, size1: 54, size2: 100, appearAt: -0.6, maxWidth: 900 });
          drawArena(g, t);
          parts.draw(g);
          drawLabels(g, t);
          drawWinner(g, t);
          g.restore();
          flash.draw(g, 1080, 1920);
        },
      };

      function drawArena(g: Ctx, t: number) {
        const tick = winAt >= 0 ? winTick + Math.floor((t - winAt) * 60) : sim.tick;
        for (let i = 0; i < D * D; i++) {
          if (!sim.mask[i]) {
            grid.setIndex(i, 0, 0);
            continue;
          }
          const o = sim.owner[i];
          const tex = texture[i];
          const age = tick - sim.changedAt[i];
          const inCrater = meteorHitAt >= 0 && meteor && age < 400 && Math.hypot((i % D) - meteor.x, Math.floor(i / D) - meteor.y) <= meteor.radius + 0.5;
          const c = o >= 0 && age >= 0 ? teamRGB[o] : inCrater ? crater : o >= 0 ? neutral : neutral;
          let r = c.r * tex, gg = c.g * tex, b = c.b * tex;
          if (o >= 0 && age >= 0 && age < 14) {
            const k = (1 - age / 14) * 0.75;
            r += (255 - r) * k;
            gg += (255 - gg) * k;
            b += (255 - b) * k;
          }
          if (sim.pocket[i] && o >= 0 && winAt < 0) {
            // crumbling pockets shimmer so the collapse reads as an event
            const k = 0.22 + 0.18 * Math.sin(t * 14) * tex;
            r += (255 - r) * k;
            gg += (255 - gg) * k;
            b += (255 - b) * k;
          }
          grid.setIndex(i, (Math.min(255, r) << 16) | (Math.min(255, gg) << 8) | Math.min(255, b));
        }
        g.save();
        circle(g, ACX, ACY, AR + 10);
        g.fillStyle = '#11141c';
        g.fill();
        g.restore();
        grid.draw(g, AX, AY, AR * 2, AR * 2);
        g.save();
        g.lineWidth = 6;
        g.strokeStyle = 'rgba(214,222,235,0.55)';
        circle(g, ACX, ACY, AR + 3);
        g.stroke();
        g.restore();
        // serpent heads
        TEAMS.forEach((tm, k) => {
          if (tm.strategy !== 'serpent' || !sim.alive[k] || winAt >= 0) return;
          for (let h = 0; h < sim.headCount(k); h++) {
            const c = sim.headOf(k, h);
            if (c < 0) continue;
            const [x, y] = cellXY(c);
            g.save();
            g.shadowColor = tm.color;
            g.shadowBlur = 18;
            g.fillStyle = '#ffffff';
            circle(g, x + CELL / 2, y + CELL / 2, CELL * 1.1);
            g.fill();
            g.restore();
          }
        });
        // hunter reticle on its prey
        const hk = TEAMS.findIndex((tm) => tm.strategy === 'hunter');
        if (hk >= 0 && sim.alive[hk] && sim.aliveCount() > 1 && t > 1.2 && winAt < 0) {
          let prey = -1;
          for (let q = 0; q < TEAMS.length; q++) if (q !== hk && sim.alive[q] && (prey < 0 || sim.counts[q] > sim.counts[prey])) prey = q;
          if (prey >= 0) {
            const [cx, cy] = sim.centroid(prey);
            const x = AX + (cx + 0.5) * CELL;
            const y = AY + (cy + 0.5) * CELL;
            const pul = 1 + 0.12 * Math.sin(t * 9);
            g.save();
            g.strokeStyle = TEAMS[hk].label;
            g.lineWidth = 5;
            g.globalAlpha = 0.95;
            circle(g, x, y, 26 * pul);
            g.stroke();
            g.beginPath();
            for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
              g.moveTo(x + dx * 16 * pul, y + dy * 16 * pul);
              g.lineTo(x + dx * 40 * pul, y + dy * 40 * pul);
            }
            g.stroke();
            g.restore();
          }
        }
        // meteor warning + fall + shockwave
        if (meteor && meteorWarnAt >= 0 && meteor.x >= 0) {
          const mx = AX + (meteor.x + 0.5) * CELL;
          const my = AY + (meteor.y + 0.5) * CELL;
          const rr = meteor.radius * CELL;
          if (meteorHitAt < 0) {
            const k = clamp((t - meteorWarnAt) / Math.max(0.3, meteorT - meteorWarnAt));
            const blink = 0.5 + 0.5 * Math.sin(t * (10 + 20 * k));
            g.save();
            g.setLineDash([16, 12]);
            g.lineDashOffset = -t * 60;
            g.lineWidth = 6;
            g.strokeStyle = css(hex('#ff7a3d'), 0.55 + 0.45 * blink);
            circle(g, mx, my, rr * (1.25 - 0.25 * k));
            g.stroke();
            g.setLineDash([]);
            g.fillStyle = css(hex('#ff7a3d'), 0.12 + 0.12 * blink);
            circle(g, mx, my, rr * (1.25 - 0.25 * k));
            g.fill();
            g.restore();
            const fall = clamp((t - (meteorT - 0.45)) / 0.45);
            if (fall > 0) {
              const sx0 = mx + 420;
              const sy0 = my - 620;
              const hx = sx0 + (mx - sx0) * ease.inQuad(fall);
              const hy = sy0 + (my - sy0) * ease.inQuad(fall);
              g.save();
              const grad = g.createLinearGradient(hx, hy, hx + 200, hy - 300);
              grad.addColorStop(0, 'rgba(255,240,200,1)');
              grad.addColorStop(1, 'rgba(255,120,60,0)');
              g.strokeStyle = grad;
              g.lineWidth = 22;
              g.lineCap = 'round';
              g.beginPath();
              g.moveTo(hx, hy);
              g.lineTo(hx + 200, hy - 300);
              g.stroke();
              g.fillStyle = '#ffffff';
              g.shadowColor = '#ffb070';
              g.shadowBlur = 40;
              circle(g, hx, hy, 18);
              g.fill();
              g.restore();
            }
          } else {
            const k = clamp((t - meteorHitAt) / 0.9);
            if (k < 1) {
              g.save();
              g.globalAlpha = 1 - k;
              g.lineWidth = 14 * (1 - k) + 2;
              g.strokeStyle = '#ffd9b0';
              circle(g, mx, my, rr * (0.4 + 2.2 * ease.outCubic(k)));
              g.stroke();
              g.restore();
            }
          }
        }
        // surrounded pockets: a ring pulse where the cut happened
        for (const c of cutoffs) {
          const k = clamp((t - c.t) / 0.8);
          if (k >= 1) continue;
          const [x, y] = clampToArena(AX + (c.x + 0.5) * CELL, AY + (c.y + 0.5) * CELL, 30);
          g.save();
          g.globalAlpha = 1 - k;
          g.lineWidth = 8 * (1 - k) + 2;
          g.strokeStyle = '#ffffff';
          circle(g, x, y, 30 + 110 * ease.outCubic(k));
          g.stroke();
          g.restore();
        }
        // jackpot pops, clamped inside the arena
        for (const j of jackpots) {
          const s = popScale(t, j.t, 0.35);
          const a = 1 - prog(t, j.t + 0.8, 0.35);
          if (a <= 0 || s <= 0) continue;
          const [x, y] = clampToArena(AX + (j.x + 0.5) * CELL, AY + (j.y + 0.5) * CELL - 30, 150);
          g.save();
          g.translate(x, y);
          g.scale(s, s);
          text(g, 'JACKPOT!', 0, 0, { size: 52, weight: 900, color: '#ffd23f', align: 'center', stroke: '#0b0d12', strokeWidth: 10, alpha: a });
          g.restore();
        }
      }

      function drawLabels(g: Ctx, t: number) {
        const fadeOut = outro(t);
        if (fadeOut <= 0) return;
        const alive = sim.alive;
        let lead = -1;
        for (let k = 0; k < TEAMS.length; k++) if (alive[k] && (lead < 0 || sim.counts[k] > sim.counts[lead])) lead = k;
        const leadPct = lead >= 0 ? Math.round(shownPct[lead]) : -1;
        const tied = TEAMS.some((_, k) => k !== lead && alive[k] && Math.round(shownPct[k]) === leadPct);
        g.save();
        g.globalAlpha = fadeOut;
        shareBar(g, AX - 40, BAR_Y, AR * 2 + 80, 16, TEAMS.map((_, k) => (alive[k] || winAt >= 0 ? sim.counts[k] : 0)), TEAMS.map((tm) => tm.color));
        TEAMS.forEach((tm, k) => {
          const top = k === 0 || k === 1;
          const left = k === 0 || k === 3;
          const x = left ? 84 : 880;
          const y = top ? LABEL_TOP_Y : LABEL_BOTTOM_Y;
          const out = elimAt[k] >= 0;
          const fade = out ? 1 - 0.65 * prog(t, elimAt[k], 0.4) : 1;
          const align = left ? 'left' : 'right';
          g.save();
          g.globalAlpha *= fade;
          const w = text(g, tm.name, x, y, { size: 54, weight: 900, color: tm.label, align, glow: out ? undefined : tm.color, glowBlur: 12 });
          if (out) {
            const k2 = prog(t, elimAt[k], 0.3, ease.outCubic);
            g.strokeStyle = '#ffffff';
            g.lineWidth = 6;
            g.beginPath();
            const x0 = left ? x : x - w;
            g.moveTo(x0 - 6, y - 20);
            g.lineTo(x0 - 6 + (w + 12) * k2, y - 20);
            g.stroke();
          }
          g.restore();
          const off = left ? w + 18 : -(w + 18);
          if (out) {
            text(g, 'OUT', x + off, y - 3, { size: 44, weight: 800, color: '#e9edf5', align, family: FONTS.mono, alpha: prog(t, elimAt[k] + 0.1, 0.3) });
            return;
          }
          const pct = `${Math.round(shownPct[k])}%`;
          const isLead = k === lead && t > 1.0 && winAt < 0 && !tied;
          if (isLead) {
            const tw = 44 * 0.62 * pct.length + 28;
            roundRect(g, left ? x + off - 12 : x + off - tw + 12, y - 46, tw, 58, 14);
            g.fillStyle = tm.color;
            g.fill();
            text(g, pct, left ? x + off + 2 : x + off - 2, y - 3, { size: 44, weight: 800, color: luma(tm.color) < 0.55 ? '#ffffff' : '#0b0d12', align, family: FONTS.mono });
          } else {
            text(g, pct, x + off, y - 3, { size: 44, weight: 700, color: '#c3cad8', align, family: FONTS.mono });
          }
        });
        g.restore();
      }

      function drawWinner(g: Ctx, t: number) {
        if (winAt < 0) return;
        const w = sim.leader();
        const s = popScale(t, winAt + 0.15, 0.5);
        const a = outro(t);
        if (s <= 0 || a <= 0) return;
        g.save();
        g.globalAlpha = a;
        g.translate(ACX, ACY + 10);
        g.scale(s, s);
        roundRect(g, -340, -150, 680, 250, 36);
        g.fillStyle = 'rgba(8,9,13,0.78)';
        g.fill();
        g.lineWidth = 6;
        g.strokeStyle = TEAMS[w].color;
        g.stroke();
        text(g, TEAMS[w].name, 0, -18, { size: 124, weight: 900, color: TEAMS[w].label, align: 'center', glow: TEAMS[w].color, glowBlur: 36, maxWidth: 620 });
        text(g, 'TAKES IT ALL', 0, 62, { size: 58, weight: 900, color: '#ffffff', align: 'center', tracking: 2, maxWidth: 600 });
        g.restore();
      }
    },
  };

  function drawParts(g: Ctx, parts: { text: string; color: string }[], cx: number, y: number, size: number) {
    const gap = size * 0.35;
    const widths = parts.map((p) => {
      g.font = `900 ${size}px Inter`;
      return g.measureText(p.text).width;
    });
    const total = widths.reduce((a, b) => a + b, 0) + gap * (parts.length - 1);
    let x = cx - total / 2;
    parts.forEach((p, i) => {
      text(g, p.text, x, y, { size, weight: 900, color: p.color, glow: p.color === '#ffffff' ? undefined : p.color, glowBlur: 14 });
      x += widths[i] + gap;
    });
  }

  return def;
}
