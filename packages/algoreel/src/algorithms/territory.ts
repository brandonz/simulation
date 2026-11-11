/**
 * Territory war: teams with different growth "algorithms" claim cells of an
 * arena, then fight over each other's cells until one remains.
 *
 * Rules (all teams obey the same physics; only target selection differs):
 *  - Every tick each living team gets an action budget (mild momentum: a bit
 *    more for bigger teams so battles resolve in finite time).
 *  - An action targets a cell 4-adjacent to the team's territory. Neutral cells
 *    are always taken; enemy cells flip with probability ∝ local support
 *    (attacker's share of the target's 8 neighbours).
 *  - Supply lines: pockets cut off from a team's largest region crumble.
 *  - Optional scheduled hazards (meteor strikes) reset a disc to neutral.
 */
import { Rng } from '../core/rng.ts';

export type StrategyName = 'flood' | 'serpent' | 'volt' | 'gambler' | 'spiral' | 'hunter';

export interface TeamSpec {
  strategy: StrategyName;
  /** spawn cell (x, y) */
  spawn: [number, number];
}

export interface TerritoryOptions {
  /** base actions per team per tick */
  actions?: number;
  /** 0 = equal budgets, 1 = budget ∝ share (snowball) */
  momentum?: number;
  /** extra momentum added per 1000 ticks (guarantees an ending) */
  momentumRamp?: number;
  /** probability per tick that a cut-off pocket cell flips */
  pocketDecay?: number;
  /** recompute connectivity every N ticks */
  supplyEvery?: number;
  /** gambler jackpot: probability per tick and radius */
  jackpotChance?: number;
  jackpotRadius?: number;
  /** capture probability vs an enemy cell = captureBase + captureSlope × support */
  captureBase?: number;
  captureSlope?: number;
  /** per-strategy minimum capture probability (drills, strikes) */
  floors?: Partial<Record<StrategyName, number>>;
  /** strategies whose cut-off pockets do not crumble */
  pocketImmune?: StrategyName[];
  /** number of DFS heads a serpent runs */
  serpentHeads?: number;
  /** a team whose share drops below this (after the land-grab) is eliminated and absorbed */
  eliminateBelow?: number;
  /** minimum newly cut-off pocket size (fraction of the arena) that emits a cutoff event */
  cutoffMin?: number;
}

export interface Hazard {
  tick: number;
  kind: 'meteor';
  /** target cell, decided when the hazard is armed (warning time) */
  x: number;
  y: number;
  radius: number;
  /** team targeted (the leader when armed) */
  team: number;
}

export interface TerritoryEvents {
  captures: number[]; // cells gained this tick per team
  steals: number[]; // enemy cells taken this tick per team
  eliminated: number[]; // team ids eliminated this tick
  jackpots: { team: number; x: number; y: number; r: number }[];
  hazards: Hazard[];
  /** newly cut-off pockets (supply lines severed) this tick */
  cutoffs: { team: number; cells: number; x: number; y: number }[];
}

const N8 = [
  [-1, -1], [0, -1], [1, -1],
  [-1, 0], [1, 0],
  [-1, 1], [0, 1], [1, 1],
];

export class Territory {
  readonly n: number;
  readonly owner: Int8Array;
  readonly changedAt: Int32Array;
  readonly counts: number[];
  readonly alive: boolean[];
  readonly inside: number;
  tick = 0;
  readonly opts: Required<TerritoryOptions>;
  private targets: Int32Array[];
  private nTargets: number[];
  private stamp: Int32Array;
  private distFromSpawn: Float32Array[];
  /** 1 = cell is in a cut-off pocket that is crumbling */
  readonly pocket: Uint8Array;
  private heads: { stack: number[]; dir: number }[][];
  private nb4: Int32Array; // 4 neighbours per cell (-1 = outside)
  readonly hazards: Hazard[] = [];
  /** cells captured during the most recent step (for sonification / visuals) */
  lastCaptures: { cell: number; team: number; from: number }[] = [];

  constructor(
    readonly W: number,
    readonly H: number,
    readonly mask: Uint8Array,
    readonly teams: TeamSpec[],
    private rng: Rng,
    opts: TerritoryOptions = {},
  ) {
    this.opts = {
      actions: 30,
      momentum: 0.5,
      momentumRamp: 0.25,
      pocketDecay: 0.06,
      supplyEvery: 6,
      jackpotChance: 0,
      jackpotRadius: 7,
      captureBase: 0.2,
      captureSlope: 0.65,
      floors: { serpent: 0.5, volt: 0.32 },
      pocketImmune: ['serpent'],
      serpentHeads: 2,
      eliminateBelow: 0.006,
      cutoffMin: 0.02,
      ...opts,
    };
    this.n = W * H;
    this.owner = new Int8Array(this.n).fill(-1);
    this.changedAt = new Int32Array(this.n).fill(-100000);
    this.counts = teams.map(() => 0);
    this.alive = teams.map(() => true);
    this.targets = teams.map(() => new Int32Array(this.n));
    this.nTargets = teams.map(() => 0);
    this.stamp = new Int32Array(this.n * teams.length).fill(-1);
    this.pocket = new Uint8Array(this.n);
    let inside = 0;
    for (let i = 0; i < this.n; i++) if (mask[i]) inside++;
    this.inside = inside;
    this.nb4 = new Int32Array(this.n * 4).fill(-1);
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const i = y * W + x;
        const cand = [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, y > 0 ? i - W : -1, y < H - 1 ? i + W : -1];
        for (let k = 0; k < 4; k++) this.nb4[i * 4 + k] = cand[k] >= 0 && mask[cand[k]] ? cand[k] : -1;
      }
    }
    this.distFromSpawn = teams.map((t) => {
      const d = new Float32Array(this.n);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d[y * W + x] = Math.hypot(x - t.spawn[0], y - t.spawn[1]);
      return d;
    });
    this.heads = teams.map((t) => Array.from({ length: t.strategy === 'serpent' ? this.opts.serpentHeads : 0 }, (_, h) => ({ stack: [] as number[], dir: h })));
    teams.forEach((t, k) => {
      const i = t.spawn[1] * W + t.spawn[0];
      this.set(i, k);
      for (const h of this.heads[k]) h.stack.push(i);
    });
  }

  share(team: number): number {
    return this.counts[team] / this.inside;
  }

  leader(): number {
    let best = -1;
    for (let k = 0; k < this.teams.length; k++) if (this.alive[k] && (best < 0 || this.counts[k] > this.counts[best])) best = k;
    return best;
  }

  aliveCount(): number {
    return this.alive.filter(Boolean).length;
  }

  done(): boolean {
    return this.aliveCount() <= 1;
  }

  /** Schedule a meteor on whichever team leads at `armTick`; it lands at `tick`. */
  scheduleMeteor(tick: number, radius: number): void {
    this.hazards.push({ tick, kind: 'meteor', x: -1, y: -1, radius, team: -1 });
  }

  /** Arm hazards `lead` ticks ahead (choose the target) so videos can show a warning. */
  armHazards(lead: number): Hazard[] {
    const armed: Hazard[] = [];
    for (const h of this.hazards) {
      if (h.team >= 0 || this.tick < h.tick - lead) continue;
      const L = this.leader();
      h.team = L;
      // aim at the centroid of the leader's largest blob (approximate: mean of its cells)
      let sx = 0, sy = 0, c = 0;
      for (let i = 0; i < this.n; i++) if (this.owner[i] === L) {
        sx += i % this.W;
        sy += Math.floor(i / this.W);
        c++;
      }
      h.x = Math.round(sx / Math.max(1, c));
      h.y = Math.round(sy / Math.max(1, c));
      // snap to a cell the leader actually owns, nearest to the centroid
      let bestD = Infinity;
      for (let i = 0; i < this.n; i++) if (this.owner[i] === L) {
        const d = Math.hypot((i % this.W) - h.x, Math.floor(i / this.W) - h.y);
        if (d < bestD) {
          bestD = d;
          h.x = i % this.W;
          h.y = Math.floor(i / this.W);
        }
      }
      armed.push(h);
    }
    return armed;
  }

  private set(i: number, team: number): void {
    const prev = this.owner[i];
    if (prev === team) return;
    if (prev >= 0) this.counts[prev]--;
    if (team >= 0) this.counts[team]++;
    this.owner[i] = team;
    this.changedAt[i] = this.tick;
    if (team >= 0) this.lastCaptures.push({ cell: i, team, from: prev });
  }

  private support(i: number, team: number): number {
    const x = i % this.W;
    const y = (i - x) / this.W;
    let s = 0, tot = 0;
    for (const [dx, dy] of N8) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= this.W || ny >= this.H) continue;
      const j = ny * this.W + nx;
      if (!this.mask[j]) continue;
      tot++;
      if (this.owner[j] === team) s++;
    }
    return tot ? s / tot : 0;
  }

  private collectTargets(): void {
    const T = this.teams.length;
    this.nTargets.fill(0);
    const stampBase = this.tick;
    for (let i = 0; i < this.n; i++) {
      const o = this.owner[i];
      if (o < 0) continue;
      for (let k = 0; k < 4; k++) {
        const j = this.nb4[i * 4 + k];
        if (j < 0 || this.owner[j] === o) continue;
        const key = j * T + o;
        if (this.stamp[key] === stampBase) continue;
        this.stamp[key] = stampBase;
        this.targets[o][this.nTargets[o]++] = j;
      }
    }
  }

  private recomputeSupply(ev?: TerritoryEvents): void {
    // mark cells not in their team's largest 4-connected component
    const prev = this.pocket.slice();
    this.pocket.fill(0);
    const seen = new Int32Array(this.n).fill(-1);
    const comps: { team: number; cells: number[] }[] = [];
    for (let i = 0; i < this.n; i++) {
      const o = this.owner[i];
      if (o < 0 || seen[i] >= 0) continue;
      const cells = [i];
      seen[i] = comps.length;
      for (let h = 0; h < cells.length; h++) {
        const c = cells[h];
        for (let k = 0; k < 4; k++) {
          const j = this.nb4[c * 4 + k];
          if (j >= 0 && seen[j] < 0 && this.owner[j] === o) {
            seen[j] = comps.length;
            cells.push(j);
          }
        }
      }
      comps.push({ team: o, cells });
    }
    const biggest = new Map<number, number>();
    comps.forEach((c, idx) => {
      const b = biggest.get(c.team);
      if (b === undefined || comps[b].cells.length < c.cells.length) biggest.set(c.team, idx);
    });
    const minCut = Math.max(25, this.inside * this.opts.cutoffMin);
    comps.forEach((c, idx) => {
      if (biggest.get(c.team) === idx || this.opts.pocketImmune.includes(this.teams[c.team].strategy)) return;
      let fresh = 0, sx = 0, sy = 0;
      for (const cell of c.cells) {
        this.pocket[cell] = 1;
        if (!prev[cell]) fresh++;
        sx += cell % this.W;
        sy += Math.floor(cell / this.W);
      }
      if (ev && fresh >= minCut) ev.cutoffs.push({ team: c.team, cells: c.cells.length, x: sx / c.cells.length, y: sy / c.cells.length });
    });
  }

  private budget(team: number): number {
    const alive = this.aliveCount();
    const m = Math.min(0.95, this.opts.momentum + (this.opts.momentumRamp * this.tick) / 1000);
    const rel = this.share(team) * alive; // 1 = average
    return Math.max(1, Math.round(this.opts.actions * (1 - m + m * rel)));
  }

  private tryTake(team: number, j: number, drill = 0): boolean {
    const o = this.owner[j];
    if (o === team || !this.mask[j]) return false;
    if (o < 0) {
      this.set(j, team);
      return true;
    }
    const s = this.support(j, team);
    const floor = this.opts.floors[this.teams[team].strategy] ?? 0;
    const p = Math.max(drill, floor, this.opts.captureBase + this.opts.captureSlope * s);
    if (this.rng.float() < p) {
      this.set(j, team);
      return true;
    }
    return false;
  }

  step(): TerritoryEvents {
    const T = this.teams.length;
    const ev: TerritoryEvents = { captures: new Array(T).fill(0), steals: new Array(T).fill(0), eliminated: [], jackpots: [], hazards: [], cutoffs: [] };
    this.lastCaptures = [];
    this.tick++;
    // hazards landing this tick
    for (const h of this.hazards) {
      if (h.tick !== this.tick) continue;
      if (h.team < 0) this.armHazards(0);
      for (let i = 0; i < this.n; i++) {
        if (!this.mask[i]) continue;
        const d = Math.hypot((i % this.W) - h.x, Math.floor(i / this.W) - h.y);
        if (d <= h.radius && this.owner[i] >= 0) {
          this.counts[this.owner[i]]--;
          this.owner[i] = -1;
          this.changedAt[i] = this.tick;
        }
      }
      ev.hazards.push(h);
    }
    if (this.tick % this.opts.supplyEvery === 0) this.recomputeSupply(ev);
    this.collectTargets();
    const order = [...Array(T).keys()].filter((k) => this.alive[k]);
    this.rng.shuffle(order);
    for (const k of order) {
      const budget = this.budget(k);
      const before = this.counts[k];
      this.act(k, budget, ev);
      ev.captures[k] += Math.max(0, this.counts[k] - before);
    }
    // pockets crumble
    for (let i = 0; i < this.n; i++) {
      if (!this.pocket[i] || this.owner[i] < 0) continue;
      if (this.rng.float() > this.opts.pocketDecay) continue;
      const o = this.owner[i];
      let taker = -1;
      for (let k = 0; k < 4; k++) {
        const j = this.nb4[i * 4 + k];
        if (j >= 0 && this.owner[j] >= 0 && this.owner[j] !== o) {
          taker = this.owner[j];
          break;
        }
      }
      if (taker >= 0) {
        this.set(i, taker);
        this.pocket[i] = 0;
        ev.steals[taker]++;
      }
    }
    for (const c of this.lastCaptures) if (c.from >= 0) ev.steals[c.team]++;
    const filled = this.counts.reduce((a, b) => a + b, 0) > this.inside * 0.9;
    for (let k = 0; k < T; k++) {
      if (!this.alive[k]) continue;
      const tooSmall = filled && this.counts[k] < this.inside * this.opts.eliminateBelow && this.aliveCount() > 1;
      if (this.counts[k] <= 0 || tooSmall) {
        this.alive[k] = false;
        if (this.counts[k] > 0) this.absorb(k);
        ev.eliminated.push(k);
      }
    }
    return ev;
  }

  /** Hand an eliminated team's remaining cells to adjacent living teams (flood-fill outward). */
  private absorb(k: number): void {
    let remaining = this.counts[k];
    for (let pass = 0; pass < 200 && remaining > 0; pass++) {
      const flips: [number, number][] = [];
      for (let i = 0; i < this.n; i++) {
        if (this.owner[i] !== k) continue;
        for (let d = 0; d < 4; d++) {
          const j = this.nb4[i * 4 + d];
          if (j >= 0 && this.owner[j] >= 0 && this.owner[j] !== k && this.alive[this.owner[j]]) {
            flips.push([i, this.owner[j]]);
            break;
          }
        }
      }
      if (flips.length === 0) break;
      for (const [i, to] of flips) this.set(i, to);
      remaining = this.counts[k];
    }
    // anything unreachable becomes neutral
    if (this.counts[k] > 0) for (let i = 0; i < this.n; i++) if (this.owner[i] === k) {
      this.owner[i] = -1;
      this.changedAt[i] = this.tick;
    }
    this.counts[k] = 0;
  }

  private act(k: number, budget: number, ev: TerritoryEvents): void {
    const strat = this.teams[k].strategy;
    const tl = this.targets[k];
    let nt = this.nTargets[k];
    if (strat === 'serpent') {
      this.serpent(k, budget);
      return;
    }
    if (nt === 0) return;
    if (strat === 'gambler' && this.opts.jackpotChance > 0 && this.rng.float() < this.opts.jackpotChance) {
      // jackpot: claim a disc around a random frontier cell
      const c = tl[this.rng.int(0, nt - 1)];
      const cx = c % this.W;
      const cy = Math.floor(c / this.W);
      const r = this.opts.jackpotRadius;
      for (let y = Math.max(0, cy - r); y <= Math.min(this.H - 1, cy + r); y++) {
        for (let x = Math.max(0, cx - r); x <= Math.min(this.W - 1, cx + r); x++) {
          const i = y * this.W + x;
          if (this.mask[i] && Math.hypot(x - cx, y - cy) <= r) this.set(i, k);
        }
      }
      ev.jackpots.push({ team: k, x: cx, y: cy, r });
    }
    if (strat === 'gambler') {
      for (let a = 0; a < budget && nt > 0; a++) {
        const idx = this.rng.int(0, nt - 1);
        const j = tl[idx];
        this.tryTake(k, j);
        tl[idx] = tl[--nt];
      }
      return;
    }
    if (strat === 'flood') {
      // BFS wavefront: uniform pressure over the whole frontier, filling concave
      // cells first so the front stays smooth and round.
      let tries = 0;
      for (let a = 0; a < budget && nt > 0 && tries < budget * 6; tries++) {
        const idx = this.rng.int(0, nt - 1);
        const j = tl[idx];
        const s = this.support(j, k);
        if (this.rng.float() < 0.15 + 0.85 * Math.min(1, s * 2.2)) {
          this.tryTake(k, j);
          tl[idx] = tl[--nt];
          a++;
        }
      }
      return;
    }
    if (strat === 'volt') {
      // lightning: prefer tips (low own support) far from home → branching bolts
      const d = this.distFromSpawn[k];
      let maxD = 1;
      for (let a = 0; a < nt; a++) maxD = Math.max(maxD, d[tl[a]]);
      let tries = 0;
      for (let a = 0; a < budget && nt > 0 && tries < budget * 8; tries++) {
        const idx = this.rng.int(0, nt - 1);
        const j = tl[idx];
        const s = this.support(j, k);
        const w = Math.pow(1 - s, 3) * (0.25 + 0.75 * Math.pow(d[j] / maxD, 2));
        if (this.rng.float() < w) {
          this.tryTake(k, j);
          tl[idx] = tl[--nt];
          a++;
        }
      }
      return;
    }
    if (strat === 'hunter') {
      // greedy best-first toward the strongest rival's centre of mass
      let prey = -1;
      for (let q = 0; q < this.teams.length; q++) if (q !== k && this.alive[q] && (prey < 0 || this.counts[q] > this.counts[prey])) prey = q;
      if (prey < 0) return;
      const c = this.centroidSim(prey);
      const keyed: [number, number][] = [];
      for (let a = 0; a < nt; a++) {
        const j = tl[a];
        const bonus = this.owner[j] === prey ? -6 : 0;
        keyed.push([Math.hypot((j % this.W) - c[0], Math.floor(j / this.W) - c[1]) + bonus + this.rng.float() * 3, j]);
      }
      keyed.sort((x, y) => x[0] - y[0]);
      for (let a = 0; a < Math.min(budget, keyed.length); a++) this.tryTake(k, keyed[a][1]);
      return;
    }
    if (strat === 'spiral') {
      // angular sweep around its spawn
      const sp = this.teams[k].spawn;
      const ang = (this.tick * 0.05) % (Math.PI * 2);
      const keyed: [number, number][] = [];
      for (let a = 0; a < nt; a++) {
        const j = tl[a];
        const x = j % this.W;
        const y = Math.floor(j / this.W);
        let da = Math.abs(Math.atan2(y - sp[1], x - sp[0]) - ang);
        if (da > Math.PI) da = Math.PI * 2 - da;
        keyed.push([da + this.rng.float() * 0.3, j]);
      }
      keyed.sort((x, y) => x[0] - y[0]);
      for (let a = 0; a < Math.min(budget, keyed.length); a++) this.tryTake(k, keyed[a][1]);
    }
  }

  /** DFS snake: a head that keeps moving into non-owned cells, backtracking when stuck. */
  private serpent(k: number, budget: number): void {
    const hs = this.heads[k];
    for (let a = 0; a < budget; a++) {
      const head = hs[a % hs.length];
      let moved = false;
      let guard = 0;
      while (!moved && guard++ < 400) {
        if (head.stack.length === 0) {
          // respawn the head on a random frontier cell
          const nt = this.nTargets[k];
          if (nt === 0) return;
          const j = this.targets[k][this.rng.int(0, nt - 1)];
          if (this.owner[j] !== k && this.tryTake(k, j)) {
            head.stack.push(j);
            moved = true;
          }
          if (!moved) return;
          break;
        }
        const cur = head.stack[head.stack.length - 1];
        if (this.owner[cur] !== k) {
          head.stack.pop();
          continue;
        }
        const opts: number[] = [];
        for (let d = 0; d < 4; d++) {
          const j = this.nb4[cur * 4 + d];
          if (j >= 0 && this.owner[j] !== k) opts.push(d);
        }
        if (opts.length === 0) {
          head.stack.pop();
          continue;
        }
        // prefer neutral cells, then keep heading straight
        const neutral = opts.filter((d) => this.owner[this.nb4[cur * 4 + d]] < 0);
        const pool = neutral.length ? neutral : opts;
        let d = pool.includes(head.dir) && this.rng.float() < 0.55 ? head.dir : this.rng.pick(pool);
        const j = this.nb4[cur * 4 + d];
        if (this.tryTake(k, j)) {
          head.dir = d;
          head.stack.push(j);
        } else {
          head.dir = this.rng.int(0, 3);
        }
        moved = true;
      }
    }
  }

  private centroidCache = new Map<number, { bucket: number; c: [number, number] }>();
  /** Simulation-internal centroid, refreshed every 5 ticks (deterministic: only the sim calls it). */
  private centroidSim(team: number): [number, number] {
    const bucket = Math.floor(this.tick / 5);
    const hit = this.centroidCache.get(team);
    if (hit && hit.bucket === bucket) return hit.c;
    const c = this.centroid(team);
    this.centroidCache.set(team, { bucket, c });
    return c;
  }

  /** Centre of mass of a team's cells (pure; safe to call from renderers). */
  centroid(team: number): [number, number] {
    let sx = 0, sy = 0, n = 0;
    for (let i = 0; i < this.n; i++) if (this.owner[i] === team) {
      sx += i % this.W;
      sy += (i - (i % this.W)) / this.W;
      n++;
    }
    return n ? [sx / n, sy / n] : [this.W / 2, this.H / 2];
  }

  /** Current serpent head cell for team k (or -1). */
  headOf(k: number, h = 0): number {
    const s = this.heads[k][h]?.stack;
    return s && s.length ? s[s.length - 1] : -1;
  }

  headCount(k: number): number {
    return this.heads[k].length;
  }
}

/** Circular arena mask of diameter D cells. */
export function circleMask(D: number): Uint8Array {
  const m = new Uint8Array(D * D);
  const r = D / 2;
  for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) if (Math.hypot(x + 0.5 - r, y + 0.5 - r) <= r - 0.25) m[y * D + x] = 1;
  return m;
}
