/**
 * Deterministic 2D ball physics for "satisfying simulation" videos.
 *
 * - Fixed timestep with substeps (no wall-clock, no Math.random) → a seed
 *   reproduces the exact same run, so plan() and the render agree.
 * - Balls are circles; colliders are containers, capsules (segments) and
 *   destructible pixel bodies.
 * - Every resolved contact is reported with its impulse so videos can turn
 *   collisions into notes, cracks and particles.
 */

export interface Ball {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  /** inverse mass (0 = immovable) */
  invMass: number;
  /** restitution used against walls */
  e: number;
  alive: boolean;
  /** free slot for video-specific data (team, tier, colour...) */
  tag: number;
}

export interface Contact {
  a: Ball;
  /** other ball, or null for a collider */
  b: Ball | null;
  collider: Collider | null;
  /** contact normal pointing from the obstacle toward ball a */
  nx: number;
  ny: number;
  /** contact point */
  x: number;
  y: number;
  /** magnitude of the normal impulse (≈ approach speed for unit mass) */
  impulse: number;
  /** collider-specific detail (e.g. pixel-body piece id) */
  detail: number;
}

export interface Collider {
  /** Resolve penetration and velocity for one ball; push contacts when it hits. */
  collide(ball: Ball, out: Contact[], world: World): void;
  /** Optional per-step update (kinematic motion). */
  advance?(dt: number): void;
  enabled: boolean;
}

export interface WorldOptions {
  gravity?: number;
  substeps?: number;
  /** restitution for ball–ball contacts */
  ballRestitution?: number;
  /** spatial hash cell size (≈ 2 × typical radius) */
  cell?: number;
  /** velocity damping per second (air drag), 0 = none */
  drag?: number;
  /** clamp speeds to avoid tunnelling */
  maxSpeed?: number;
}

export class World {
  readonly balls: Ball[] = [];
  readonly colliders: Collider[] = [];
  gravity: number;
  substeps: number;
  ballRestitution: number;
  drag: number;
  maxSpeed: number;
  time = 0;
  private nextId = 1;
  private cell: number;
  private hash = new Map<number, number[]>();

  constructor(opts: WorldOptions = {}) {
    this.gravity = opts.gravity ?? 1400;
    this.substeps = opts.substeps ?? 8;
    this.ballRestitution = opts.ballRestitution ?? 0.6;
    this.cell = opts.cell ?? 40;
    this.drag = opts.drag ?? 0;
    this.maxSpeed = opts.maxSpeed ?? 4000;
  }

  addBall(x: number, y: number, r: number, opts: Partial<Pick<Ball, 'vx' | 'vy' | 'e' | 'tag' | 'invMass'>> = {}): Ball {
    const b: Ball = {
      id: this.nextId++,
      x,
      y,
      vx: opts.vx ?? 0,
      vy: opts.vy ?? 0,
      r,
      invMass: opts.invMass ?? 1 / (r * r),
      e: opts.e ?? 0.8,
      alive: true,
      tag: opts.tag ?? 0,
    };
    this.balls.push(b);
    return b;
  }

  addCollider<C extends Collider>(c: C): C {
    this.colliders.push(c);
    return c;
  }

  /** Remove dead balls (call occasionally; keeps array order stable). */
  compact(): void {
    let w = 0;
    for (let i = 0; i < this.balls.length; i++) if (this.balls[i].alive) this.balls[w++] = this.balls[i];
    this.balls.length = w;
  }

  /** Advance by dt seconds; returns every contact resolved during the step. */
  step(dt: number): Contact[] {
    const contacts: Contact[] = [];
    const h = dt / this.substeps;
    const damp = this.drag > 0 ? Math.exp(-this.drag * h) : 1;
    const vmax = this.maxSpeed;
    for (let s = 0; s < this.substeps; s++) {
      for (const c of this.colliders) if (c.enabled && c.advance) c.advance(h);
      for (const b of this.balls) {
        if (!b.alive || b.invMass === 0) continue;
        b.vy += this.gravity * h;
        if (damp !== 1) {
          b.vx *= damp;
          b.vy *= damp;
        }
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > vmax) {
          b.vx *= vmax / sp;
          b.vy *= vmax / sp;
        }
        b.x += b.vx * h;
        b.y += b.vy * h;
      }
      this.solveBalls(contacts, s === this.substeps - 1);
      for (const b of this.balls) {
        if (!b.alive) continue;
        for (const c of this.colliders) if (c.enabled) c.collide(b, contacts, this);
      }
    }
    this.time += dt;
    return contacts;
  }

  private key(cx: number, cy: number): number {
    return (cx + 32768) * 65536 + (cy + 32768);
  }

  private solveBalls(contacts: Contact[], report: boolean): void {
    const n = this.balls.length;
    if (n < 2) return;
    this.hash.clear();
    const cs = this.cell;
    for (let i = 0; i < n; i++) {
      const b = this.balls[i];
      if (!b.alive) continue;
      const k = this.key(Math.floor(b.x / cs), Math.floor(b.y / cs));
      let list = this.hash.get(k);
      if (!list) this.hash.set(k, (list = []));
      list.push(i);
    }
    const e = this.ballRestitution;
    for (let i = 0; i < n; i++) {
      const a = this.balls[i];
      if (!a.alive) continue;
      const cx = Math.floor(a.x / cs);
      const cy = Math.floor(a.y / cs);
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          const list = this.hash.get(this.key(cx + dx, cy + dy));
          if (!list) continue;
          for (const j of list) {
            if (j <= i) continue;
            const b = this.balls[j];
            const ddx = b.x - a.x;
            const ddy = b.y - a.y;
            const rr = a.r + b.r;
            const d2 = ddx * ddx + ddy * ddy;
            if (d2 >= rr * rr || d2 === 0) continue;
            const d = Math.sqrt(d2);
            const nx = ddx / d;
            const ny = ddy / d;
            const pen = rr - d;
            const wsum = a.invMass + b.invMass;
            if (wsum === 0) continue;
            const corr = (pen / wsum) * 0.8;
            a.x -= nx * corr * a.invMass;
            a.y -= ny * corr * a.invMass;
            b.x += nx * corr * b.invMass;
            b.y += ny * corr * b.invMass;
            const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
            if (vn < 0) {
              const jimp = (-(1 + e) * vn) / wsum;
              a.vx -= jimp * a.invMass * nx;
              a.vy -= jimp * a.invMass * ny;
              b.vx += jimp * b.invMass * nx;
              b.vy += jimp * b.invMass * ny;
              if (report && -vn > 60) contacts.push({ a, b, collider: null, nx: -nx, ny: -ny, x: a.x + nx * a.r, y: a.y + ny * a.r, impulse: -vn, detail: -1 });
            }
          }
        }
      }
    }
  }
}

/** Reflect a ball off a surface with outward normal (nx, ny) after pushing it out by `pen`. */
export function bounce(b: Ball, nx: number, ny: number, pen: number, e: number, friction = 0): number {
  b.x += nx * pen;
  b.y += ny * pen;
  const vn = b.vx * nx + b.vy * ny;
  if (vn >= 0) return 0;
  b.vx -= (1 + e) * vn * nx;
  b.vy -= (1 + e) * vn * ny;
  if (friction > 0) {
    const tx = -ny;
    const ty = nx;
    const vt = b.vx * tx + b.vy * ty;
    b.vx -= vt * friction * tx;
    b.vy -= vt * friction * ty;
  }
  return -vn;
}

/** Keeps balls inside a circle (the classic arena). */
export class CircleContainer implements Collider {
  enabled = true;
  constructor(
    public cx: number,
    public cy: number,
    public R: number,
    public e = 1,
    public minReport = 80,
  ) {}
  collide(b: Ball, out: Contact[]): void {
    const dx = b.x - this.cx;
    const dy = b.y - this.cy;
    const d = Math.hypot(dx, dy);
    const lim = this.R - b.r;
    if (d <= lim || d === 0) return;
    const nx = -dx / d;
    const ny = -dy / d;
    const imp = bounce(b, nx, ny, d - lim, Math.min(this.e, b.e));
    if (imp > this.minReport) out.push({ a: b, b: null, collider: this, nx, ny, x: this.cx - nx * this.R, y: this.cy - ny * this.R, impulse: imp, detail: 0 });
  }
}

/** A capsule wall from (x1,y1) to (x2,y2) with half-thickness `rad`. Can be moved each frame. */
export class Segment implements Collider {
  enabled = true;
  constructor(
    public x1: number,
    public y1: number,
    public x2: number,
    public y2: number,
    public rad = 4,
    public e = 0.5,
    public friction = 0,
    public minReport = 80,
    public id = 0,
  ) {}
  collide(b: Ball, out: Contact[]): void {
    const ex = this.x2 - this.x1;
    const ey = this.y2 - this.y1;
    const len2 = ex * ex + ey * ey || 1e-9;
    let u = ((b.x - this.x1) * ex + (b.y - this.y1) * ey) / len2;
    u = u < 0 ? 0 : u > 1 ? 1 : u;
    const px = this.x1 + ex * u;
    const py = this.y1 + ey * u;
    const dx = b.x - px;
    const dy = b.y - py;
    const d = Math.hypot(dx, dy);
    const lim = b.r + this.rad;
    if (d >= lim) return;
    let nx: number, ny: number;
    if (d > 1e-9) {
      nx = dx / d;
      ny = dy / d;
    } else {
      nx = -ey / Math.sqrt(len2);
      ny = ex / Math.sqrt(len2);
    }
    const imp = bounce(b, nx, ny, lim - d, Math.min(this.e, b.e), this.friction);
    if (imp > this.minReport) out.push({ a: b, b: null, collider: this, nx, ny, x: px, y: py, impulse: imp, detail: this.id });
  }
}
