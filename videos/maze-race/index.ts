/**
 * MAZE RACE — four search algorithms start in the four corners of a
 * 4-fold rotationally symmetric maze (every quadrant is the same maze, rotated)
 * and race to the shared centre. One room expansion per tick each.
 */
import {
  runVideo, Rng, WarpBuilder, TimeWarp, Search, symmetricArena,
  NEON, css, hex, mix, text, roundRect, circle, rankBadge, hookTitle, tag, resultRow, medalColor,
  Particles, Shake, Flash, ease, prog, clamp, window01, popScale, formatInt, FONTS,
  midiToFreq, valueToMidi, SCALES, Pulse, NoteGate,
  type Ctx, type VideoDef, type ArenaMaze, type SearchKind, type Wave,
} from 'algoreel';

const R = 25;
const BRAID = 14;
const CARVE_END = 1.45;
const GO = 1.75;
const BPM = 128;

interface Agent {
  kind: SearchKind;
  name: string;
  color: string;
  wave: Wave;
}

// Quadrant order: 0 top-left, 1 top-right, 2 bottom-right, 3 bottom-left.
const AGENTS: Agent[] = [
  { kind: 'astar', name: 'A*', color: NEON.yellow, wave: 'bell' },
  { kind: 'bfs', name: 'BFS', color: NEON.cyan, wave: 'marimba' },
  { kind: 'greedy', name: 'GREEDY', color: NEON.green, wave: 'glass' },
  { kind: 'dfs', name: 'DFS', color: NEON.pink, wave: 'pluck' },
];

interface Plan {
  seed: number;
  arena: ArenaMaze;
  dist: Int32Array; // path distance to centre
  ticks: number[]; // expansions to reach centre, per agent
  pathLen: number[];
  order: number[]; // agent indices by arrival
  leadChanges: number;
  warp: TimeWarp;
  arriveAt: number[]; // video time of arrival per agent
  slowAt: number;
  slowEnd: number;
  resultsAt: number;
  end: number;
}

function heuristic(arena: ArenaMaze) {
  const [cx, cy] = arena.maze.xy(arena.center);
  return (i: number) => {
    const [x, y] = arena.maze.xy(i);
    return Math.abs(x - cx) + Math.abs(y - cy);
  };
}

function bfsDistances(arena: ArenaMaze): Int32Array {
  const d = new Int32Array(arena.maze.n).fill(-1);
  const q = [arena.center];
  d[arena.center] = 0;
  for (let h = 0; h < q.length; h++) {
    for (const nb of arena.maze.neighbors(q[h])) if (d[nb] < 0) {
      d[nb] = d[q[h]] + 1;
      q.push(nb);
    }
  }
  return d;
}

function makeSearches(plan: { arena: ArenaMaze }, seed: number): Search[] {
  const rng = new Rng(seed);
  const h = heuristic(plan.arena);
  return AGENTS.map((a, q) => new Search(plan.arena.maze, a.kind, plan.arena.starts[q], plan.arena.center, h, rng.fork(`search-${a.kind}`)));
}

function makePlan(seed: number, variant?: { pace: number }): Plan {
  const pace = variant?.pace ?? 1;
  const rng = new Rng(seed);
  const arena = symmetricArena(R, rng.fork('maze'), { braid: BRAID });
  const dist = bfsDistances(arena);
  const searches = makeSearches({ arena }, seed);
  const d0 = dist[arena.starts[0]];
  // simulate tick-by-tick to find arrivals and lead changes (by best progress so far)
  const ticks = [0, 0, 0, 0];
  const best = [d0, d0, d0, d0];
  let leader = -1;
  let leadChanges = 0;
  for (let t = 1; searches.some((s) => !s.done); t++) {
    searches.forEach((s, i) => {
      if (s.done) return;
      const c = s.step();
      if (c >= 0) best[i] = Math.min(best[i], dist[c]);
      if (s.found) ticks[i] = t;
    });
    const m = Math.min(...best);
    const leaders = best.map((b, i) => (b === m ? i : -1)).filter((i) => i >= 0);
    if (leaders.length === 1 && leaders[0] !== leader && m < d0 * 0.8) {
      if (leader >= 0) leadChanges++;
      leader = leaders[0];
    }
  }
  const pathLen = searches.map((s) => s.path().length - 1);
  const order = [0, 1, 2, 3].sort((a, b) => ticks[a] - ticks[b]);
  const first = ticks[order[0]];
  const second = ticks[order[1]];
  const r0 = first / (12.5 * pace); // winner arrives ~12.5 s after GO (× pace)
  const wb = new WarpBuilder(GO, r0);
  let slowAt = -1;
  let slowEnd = -1;
  if (second - first <= 10) {
    wb.holdUntilTick(first - 5);
    slowAt = wb.t;
    wb.rampTo(r0 * 0.38, 0.3).holdUntilTick(first);
    slowEnd = wb.t;
  } else {
    wb.holdUntilTick(first);
  }
  // freeze for the winner celebration, then fast-forward the rest
  const winAt = wb.t;
  wb.rampTo(0, 0.12).holdFor(1.25).rampTo(r0 * 4, 0.5);
  const warp = wb.build();
  const arriveAt = ticks.map((k, i) => (i === order[0] ? winAt : warp.timeAtTick(k)));
  const lastArrive = Math.max(...arriveAt);
  const resultsAt = lastArrive + 1.6;
  const end = resultsAt + 3.4;
  return { seed, arena, dist, ticks, pathLen, order, leadChanges, warp, arriveAt, slowAt, slowEnd, resultsAt, end };
}

// ---------- layout ----------
const AS = 720;
const AX = 150;
const AY = 560;
const CELL = AS / R;
const CX = 540;
const ACX = AX + AS / 2;

const def: VideoDef<Plan> = {
  id: 'maze-race',
  fps: 60,
  defaultSeed: 1,
  loopFade: 0.45,
  post: { bloom: 0.5, bloomRadius: 6, vignette: 0.45, background: NEON.bg },
  plan: makePlan,
  duration: (p) => p.end,
  describe: (p) => p.order.map((i) => `${AGENTS[i].kind}:${p.ticks[i]}`).join(' ') + ` | leads ${p.leadChanges} | end ${p.end.toFixed(1)}s`,
  score(p) {
    const [a, b] = [p.ticks[p.order[0]], p.ticks[p.order[1]]];
    const close = b === a ? -1 : Math.exp(-(b - a) / 4);
    const winner = AGENTS[p.order[0]].kind;
    const upset = winner === 'dfs' ? 0.7 : winner === 'bfs' ? 1 : winner === 'astar' ? 0.35 : 0;
    const leads = Math.min(p.leadChanges, 4) * 0.12;
    const len = a >= 70 && a <= 150 ? 0.2 : -0.5;
    return close + upset + leads + len;
  },
  meta: (p) => ({
    title: 'Which algorithm reaches the center first?',
    caption: 'Four search algorithms, one maze. Every quadrant is the exact same maze rotated 90°, so the race is fair. Each algorithm explores one room per tick. Who did you pick?',
    hashtags: ['#algorithms', '#pathfinding', '#maze', '#coding', '#computerscience', '#astar', '#satisfying'],
    pinnedComment: `Rooms explored: ${p.order.map((i) => `${AGENTS[i].name} ${p.ticks[i]}`).join(', ')}.`,
  }),

  create(ctx, plan) {
    const { audio } = ctx;
    const { arena, dist } = plan;
    const maze = arena.maze;
    const searches = makeSearches(plan, plan.seed);
    const d0 = dist[arena.starts[0]];
    const best = [d0, d0, d0, d0];
    const flashAt = new Float32Array(maze.n).fill(-10);
    const arrived = [-1, -1, -1, -1];
    const rankOf = [0, 0, 0, 0];
    let nextRank = 1;
    const parts = new Particles(new Rng(plan.seed + 5));
    const shake = new Shake();
    const flash = new Flash();
    const pulse = new Pulse(BPM, 4, GO);
    const gate = new NoteGate(pulse, 1, 3);
    let carved = 0;
    let carvedCache: Set<number> | null = null;
    let carvedCacheN = -1;
    let lastBeat = -1;
    let lastCarveNote = -1;
    const carveTotal = plan.arena.carveOrder.length;
    
    // scripted cues
    audio.kick(GO, 0.9);
    audio.chord(GO, [60, 64, 67, 71].map(midiToFreq), { wave: 'glass', dur: 1.4, decay: 0.5, vel: 0.32, reverb: 0.5 });
    audio.pad(GO, plan.resultsAt, [36, 43, 48].map(midiToFreq), 0.07);
    if (plan.slowAt > 0) {
      audio.riser(plan.slowAt - 0.6, plan.slowEnd, 0.2, 330, 990);
      for (let tt = plan.slowAt; tt < plan.slowEnd; tt += 0.44) {
        audio.tone(tt, { freq: 62, glide: 0.6, dur: 0.28, decay: 0.09, vel: 0.6 });
        audio.tone(tt + 0.15, { freq: 55, glide: 0.6, dur: 0.24, decay: 0.08, vel: 0.42 });
      }
    } else {
      audio.riser(plan.arriveAt[plan.order[0]] - 1.6, plan.arriveAt[plan.order[0]], 0.18, 330, 990);
    }

    const room = (i: number) => {
      const [x, y] = maze.xy(i);
      return [AX + x * CELL, AY + y * CELL] as const;
    };

    function onArrive(ai: number, t: number) {
      arrived[ai] = t;
      rankOf[ai] = nextRank++;
      const a = AGENTS[ai];
      const [px, py] = room(arena.center);
      if (rankOf[ai] === 1) {
        audio.impact(t, 0.75);
        audio.sting(t + 0.05, [72, 76, 79, 84, 88].map(midiToFreq), 0.42, 0.06, 'bell');
        shake.kick(14);
        flash.trigger(0.3, a.color);
        parts.burst(px + CELL / 2, py + CELL / 2, 140, [a.color, '#ffffff', NEON.yellow], { speed: 1300, life: 1.8, size: 15 });
      } else {
        audio.sting(t, [67, 71, 74].map((m) => midiToFreq(m - (rankOf[ai] - 2) * 2)), 0.25, 0.05, 'glass');
        parts.burst(px + CELL / 2, py + CELL / 2, 40, [a.color, '#ffffff'], { speed: 800, life: 1.2, size: 12 });
      }
    }

    return {
      update(t, dt) {
        // carve-in animation
        if (t < CARVE_END + 0.1) {
          const target = Math.min(carveTotal, Math.floor((t / CARVE_END) * carveTotal));
          if (target > carved) carved = target;
          const slot = Math.floor(t / 0.045);
          if (slot !== lastCarveNote && t < CARVE_END) {
            lastCarveNote = slot;
            const p = t / CARVE_END;
            audio.tone(t, { freq: midiToFreq(valueToMidi(p, 60, 91, 60, SCALES.majorPentatonic)), wave: 'marimba', dur: 0.12, vel: 0.12, pan: Math.sin(slot * 1.7) * 0.5 });
          }
        }
        if (t >= GO) {
          // groove: intensity follows the leader's progress
          const beat = pulse.beatIndex(t);
          if (beat !== lastBeat && t < plan.resultsAt) {
            lastBeat = beat;
            const bt = GO + beat * (60 / BPM);
            const lead = 1 - Math.min(...best) / d0;
            const frozen = plan.warp.rateAt(t) < 1e-3;
            if (!frozen) {
              audio.kick(bt, 0.32 + 0.25 * lead);
              audio.hat(bt + 30 / BPM, 0.06 + 0.06 * lead);
              if (lead > 0.55 && beat % 2 === 1) audio.clap(bt, 0.2);
              if (lead > 0.8) audio.hat(bt + 15 / BPM, 0.05, -0.3);
            }
          }
          const target = Math.floor(plan.warp.ticksAt(t));
          searches.forEach((s, ai) => {
            while (!s.done && s.expansions < target) {
              const c = s.step();
              if (c < 0) break;
              flashAt[c] = t;
              best[ai] = Math.min(best[ai], dist[c]);
              const prog01 = 1 - dist[c] / d0;
              const qt = gate.trigger(`a${ai}`, t);
              if (qt !== null) {
                const midi = valueToMidi(clamp(prog01), 57, 88, 60, SCALES.majorPentatonic);
                audio.tone(qt, { freq: midiToFreq(midi), wave: AGENTS[ai].wave, dur: 0.3, decay: 0.12, vel: 0.13, pan: ai === 0 || ai === 3 ? -0.5 : 0.5, reverb: 0.2 });
              }
              if (s.found && arrived[ai] < 0) onArrive(ai, t);
            }
          });
          // the winner is resolved by the warp freeze; make sure it is announced on time
          const w = plan.order[0];
          if (arrived[w] < 0 && searches[w].found) onArrive(w, t);
        }
        if (t >= plan.resultsAt && t - dt < plan.resultsAt) {
          audio.whoosh(plan.resultsAt - 0.3, 0.25, 0.45);
          audio.impact(plan.resultsAt, 0.45);
          plan.order.forEach((_, i) => audio.tone(plan.resultsAt + 0.25 + i * 0.13, { freq: midiToFreq(84 - i * 3), wave: 'marimba', dur: 0.4, vel: 0.22, reverb: 0.3 }));
          audio.sting(plan.resultsAt + 1.1, [60, 67, 72, 76, 79].map(midiToFreq), 0.25, 0.05, 'glass');
        }
        parts.update(dt);
        shake.update(dt);
        flash.update(dt);
      },

      draw(g, t) {
        const [sx, sy] = shake.offset();
        g.save();
        g.translate(sx, sy);
        const grad = g.createLinearGradient(0, 0, 0, 1920);
        grad.addColorStop(0, '#0e1119');
        grad.addColorStop(1, '#08090d');
        g.fillStyle = grad;
        g.fillRect(-40, -40, 1160, 2000);

        hookTitle(g, t, { x: CX, y: 340, line1: '4 ALGORITHMS RACE TO THE CENTER', line2: 'WHO WINS?', accent: NEON.yellow, size1: 52, size2: 108, appearAt: -0.6, maxWidth: 900 });
        drawArena(g, t);
        drawLabels(g, t);
        parts.draw(g);
        drawStatus(g, t);
        if (t >= plan.resultsAt) drawResults(g, t);
        g.restore();
        flash.draw(g, 1080, 1920);
      },
    };

    function drawArena(g: Ctx, t: number) {
      const dim = t > plan.resultsAt ? 1 - prog(t, plan.resultsAt, 0.4) * 0.8 : 1;
      g.save();
      g.globalAlpha = dim;
      roundRect(g, AX - 14, AY - 14, AS + 28, AS + 28, 22);
      g.fillStyle = '#10131c';
      g.fill();
      g.lineWidth = 3;
      g.strokeStyle = '#262c3d';
      g.stroke();
      // rooms
      for (let i = 0; i < maze.n; i++) {
        const q = arena.quadrant[i];
        const [x, y] = room(i);
        if (q < 0) continue;
        const s = searches[q];
        const a = AGENTS[q];
        const v = s.visitedAt[i];
        if (v >= 0) {
          const age = t - flashAt[i];
          const hot = Math.max(0, 1 - age / 0.35);
          const base = mix('#141824', a.color, 0.42);
          g.fillStyle = css(mix(base, '#ffffff', hot * 0.85));
          g.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
        } else if (s.inFrontier[i]) {
          g.fillStyle = css(mix('#141824', a.color, 0.18));
          g.fillRect(x + 1, y + 1, CELL - 2, CELL - 2);
          g.fillStyle = css(hex(a.color), 0.85);
          g.fillRect(x + CELL / 2 - 3, y + CELL / 2 - 3, 6, 6);
        }
      }
      // centre goal
      const [gx, gy] = room(arena.center);
      const pul = 0.5 + 0.5 * Math.sin(t * 6);
      g.save();
      g.shadowColor = '#ffffff';
      g.shadowBlur = 20 + 14 * pul;
      g.fillStyle = css(mix('#ffd23f', '#ffffff', pul * 0.5));
      roundRect(g, gx + 4, gy + 4, CELL - 8, CELL - 8, 6);
      g.fill();
      g.restore();
      // walls (only those already carved are open)
      g.strokeStyle = '#5b6683';
      g.lineWidth = 3.5;
      g.lineCap = 'round';
      g.beginPath();
      const carvedSet = carvedEdges();
      for (let y = 0; y < R; y++) {
        for (let x = 0; x < R; x++) {
          const i = maze.id(x, y);
          if (x < R - 1 && !(maze.eastOpen(x, y) && carvedSet.has(edgeKey(i, i + 1)))) {
            g.moveTo(AX + (x + 1) * CELL, AY + y * CELL);
            g.lineTo(AX + (x + 1) * CELL, AY + (y + 1) * CELL);
          }
          if (y < R - 1 && !(maze.southOpen(x, y) && carvedSet.has(edgeKey(i, i + R)))) {
            g.moveTo(AX + x * CELL, AY + (y + 1) * CELL);
            g.lineTo(AX + (x + 1) * CELL, AY + (y + 1) * CELL);
          }
        }
      }
      g.stroke();
      g.lineWidth = 6;
      g.strokeStyle = '#7d89aa';
      g.strokeRect(AX, AY, AS, AS);
      // heads + start markers
      searches.forEach((s, q) => {
        const a = AGENTS[q];
        const [sx0, sy0] = room(arena.starts[q]);
        if (t < GO) {
          const k = popScale(t, 0.9 + q * 0.12, 0.35);
          g.save();
          g.translate(sx0 + CELL / 2, sy0 + CELL / 2);
          g.scale(k, k);
          g.shadowColor = a.color;
          g.shadowBlur = 20;
          circle(g, 0, 0, CELL * 0.36);
          g.fillStyle = a.color;
          g.fill();
          g.restore();
        }
        if (s.last >= 0 && arrived[q] < 0) {
          const [hx, hy] = room(s.last);
          g.save();
          g.shadowColor = a.color;
          g.shadowBlur = 26;
          circle(g, hx + CELL / 2, hy + CELL / 2, CELL * 0.34);
          g.fillStyle = '#ffffff';
          g.fill();
          g.restore();
        }
      });
      // solution paths
      searches.forEach((s, q) => {
        if (arrived[q] < 0) return;
        const p = s.path();
        const k = clamp((t - arrived[q]) / 0.7);
        const upto = Math.max(1, Math.floor(p.length * ease.outCubic(k)));
        const a = AGENTS[q];
        g.save();
        g.lineCap = 'round';
        g.lineJoin = 'round';
        for (const [w, col, blur] of [[CELL * 0.42, a.color, 24], [CELL * 0.16, '#ffffff', 0]] as const) {
          g.beginPath();
          for (let j = 0; j < upto; j++) {
            const [x, y] = room(p[j]);
            if (j === 0) g.moveTo(x + CELL / 2, y + CELL / 2);
            else g.lineTo(x + CELL / 2, y + CELL / 2);
          }
          g.lineWidth = w;
          g.strokeStyle = col;
          g.shadowColor = a.color;
          g.shadowBlur = blur;
          g.stroke();
        }
        g.restore();
      });
      g.restore();
    }

    function edgeKey(a: number, b: number) {
      return a < b ? a * 100000 + b : b * 100000 + a;
    }
    function carvedEdges(): Set<number> {
      if (carvedCache && carvedCacheN === carved) return carvedCache;
      const set = new Set<number>();
      const order = arena.carveOrder;
      for (let j = 0; j < carved && j < order.length; j++) {
        const [a, b] = order[j];
        for (let k = 0; k < 4; k++) set.add(edgeKey(arena.rotate(a, k), arena.rotate(b, k)));
      }
      carvedCache = set;
      carvedCacheN = carved;
      return set;
    }

    function drawLabels(g: Ctx, t: number) {
      const dim = t > plan.resultsAt ? 1 - prog(t, plan.resultsAt, 0.4) : 1;
      if (dim <= 0) return;
      const leaderBest = Math.min(...best);
      const someoneWon = arrived.some((v) => v >= 0);
      AGENTS.forEach((a, q) => {
        const top = q === 0 || q === 1;
        const left = q === 0 || q === 3;
        const x = left ? AX : AX + AS;
        const y = top ? AY - 30 : AY + AS + 72;
        const s = popScale(t, -0.3 + q * 0.06, 0.35);
        if (s <= 0) return;
        const align = left ? 'left' : 'right';
        g.save();
        g.globalAlpha = dim;
        g.translate(x, y);
        g.scale(s, s);
        const w = text(g, a.name, 0, 0, { size: 60, weight: 900, color: a.color, align, glow: a.color, glowBlur: 14 });
        g.restore();
        const off = left ? w + 22 : -(w + 22);
        if (arrived[q] >= 0) {
          rankBadge(g, x + off + (left ? 40 : -40), y - 20, rankOf[q], 78, arrived[q] + 0.35, t);
          return;
        }
        if (t < GO + 0.3) return;
        const pr = Math.round((1 - best[q] / d0) * 100);
        const isLead = !someoneWon && best[q] === leaderBest && best.filter((b) => b === leaderBest).length === 1 && pr > 5;
        const label = `${pr}%`;
        g.save();
        g.globalAlpha = dim;
        if (isLead) {
          const tw = 46 * 0.62 * label.length + 26;
          roundRect(g, left ? x + off - 10 : x + off - tw + 10, y - 44, tw, 56, 14);
          g.fillStyle = a.color;
          g.fill();
          text(g, label, left ? x + off + 3 : x + off - 3, y - 2, { size: 44, weight: 800, color: '#0b0d12', align, family: FONTS.mono });
        } else {
          text(g, label, x + off, y - 2, { size: 44, weight: 700, color: '#aab3c7', align, family: FONTS.mono });
        }
        g.restore();
      });
    }

    function drawStatus(g: Ctx, t: number) {
      // "GO!" burst at race start
      if (t >= GO - 0.05 && t < GO + 0.9) {
        const s = popScale(t, GO, 0.3);
        const a = 1 - prog(t, GO + 0.5, 0.4);
        g.save();
        g.translate(ACX, AY + AS / 2 + 40);
        g.scale(s * 1.4, s * 1.4);
        text(g, 'GO!', 0, 0, { size: 120, weight: 900, color: '#ffffff', align: 'center', glow: NEON.green, glowBlur: 40, alpha: a, stroke: '#0b0d12', strokeWidth: 14 });
        g.restore();
      }
      if (plan.slowAt > 0 && t >= plan.slowAt && t < plan.slowEnd + 0.4) {
        const a = window01(t, plan.slowAt, plan.slowEnd + 0.4, 0.05, 0.25);
        g.save();
        g.globalAlpha = a;
        tag(g, 'PHOTO FINISH!', ACX, AY + AS + 150, t, plan.slowAt, { color: NEON.pink, fg: '#ffffff', size: 46, pulse: true });
        g.restore();
      }
      const w = plan.order[0];
      if (arrived[w] >= 0 && t < plan.resultsAt) {
        const s = popScale(t, arrived[w] + 0.25, 0.45);
        const a = 1 - prog(t, arrived[w] + 1.6, 0.3);
        if (s > 0 && a > 0) {
          g.save();
          g.globalAlpha = a;
          g.translate(ACX, AY + AS / 2 + 170);
          g.scale(s, s);
          text(g, `${AGENTS[w].name} WINS!`, 0, 0, { size: 104, weight: 900, color: '#ffffff', align: 'center', glow: AGENTS[w].color, glowBlur: 40, stroke: '#0b0d12', strokeWidth: 12, maxWidth: 820 });
          g.restore();
        }
      }
      const ffAt = plan.arriveAt[w] + 1.35;
      if (t > ffAt && t < Math.max(...plan.arriveAt) + 0.4) {
        tag(g, '×4 SPEED ▶▶', ACX, AY + AS + 150, t, ffAt, { color: NEON.cyan, size: 46, pulse: true });
      }
    }

    function drawResults(g: Ctx, t: number) {
      const a = prog(t, plan.resultsAt, 0.35);
      g.save();
      g.globalAlpha = a * 0.92;
      g.fillStyle = '#08090d';
      g.fillRect(0, 520, 1080, 1000);
      g.restore();
      text(g, 'ROOMS EXPLORED', ACX, 700, { size: 54, weight: 900, color: '#ffffff', align: 'center', tracking: 4, alpha: a });
      const h = 116;
      plan.order.forEach((ai, i) => {
        const p = prog(t, plan.resultsAt + 0.2 + i * 0.12, 0.35, ease.outCubic);
        if (p <= 0) return;
        g.save();
        g.translate((1 - p) * 120, 0);
        resultRow(g, AX - 20, 750 + i * (h + 18), AS + 40, h, i + 1, AGENTS[ai].name, `${formatInt(plan.ticks[ai])} rooms`, AGENTS[ai].color, p);
        g.restore();
      });
    }
  },
};

runVideo(def);
