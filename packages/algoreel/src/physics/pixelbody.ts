/**
 * Destructible pixel bodies: a static grid of solid cells grouped into pieces
 * (e.g. stained-glass panes) with hit points. Balls collide against the cells
 * directly, so any eroded / shattered shape stays physically correct.
 */
import { Rng } from '../core/rng.ts';
import { bounce, type Ball, type Collider, type Contact } from './world.ts';

export interface Piece {
  id: number;
  hp: number;
  maxHp: number;
  cells: number[];
  /** centre of mass in world px */
  cx: number;
  cy: number;
  alive: boolean;
  /** seed point (for colouring) */
  sx: number;
  sy: number;
}

export class PixelBody implements Collider {
  enabled = true;
  readonly solid: Uint8Array;
  readonly piece: Int32Array;
  readonly pieces: Piece[] = [];
  aliveCells = 0;
  totalCells: number;

  constructor(
    readonly cols: number,
    readonly rows: number,
    /** world position of cell (0,0)'s top-left corner */
    readonly x0: number,
    readonly y0: number,
    /** cell size in px */
    readonly cs: number,
    public e = 1,
    public minReport = 60,
    mask?: Uint8Array,
  ) {
    this.solid = mask ? mask.slice() : new Uint8Array(cols * rows);
    this.piece = new Int32Array(cols * rows).fill(-1);
    for (let i = 0; i < this.solid.length; i++) if (this.solid[i]) this.aliveCells++;
    this.totalCells = this.aliveCells;
  }

  cellCenter(i: number): [number, number] {
    return [this.x0 + ((i % this.cols) + 0.5) * this.cs, this.y0 + (Math.floor(i / this.cols) + 0.5) * this.cs];
  }

  /** Fraction of the original cells still standing. */
  remaining(): number {
    return this.totalCells ? this.aliveCells / this.totalCells : 0;
  }

  collide(b: Ball, out: Contact[]): void {
    const cs = this.cs;
    const r = b.r;
    const c0 = Math.max(0, Math.floor((b.x - r - this.x0) / cs));
    const c1 = Math.min(this.cols - 1, Math.floor((b.x + r - this.x0) / cs));
    const r0 = Math.max(0, Math.floor((b.y - r - this.y0) / cs));
    const r1 = Math.min(this.rows - 1, Math.floor((b.y + r - this.y0) / cs));
    if (c0 > c1 || r0 > r1) return;
    let ax = 0, ay = 0, maxPen = 0, hitPiece = -1, bestW = 0, cxs = 0, cys = 0, cnt = 0;
    for (let row = r0; row <= r1; row++) {
      const yTop = this.y0 + row * cs;
      for (let col = c0; col <= c1; col++) {
        const i = row * this.cols + col;
        if (!this.solid[i]) continue;
        const xLeft = this.x0 + col * cs;
        const qx = b.x < xLeft ? xLeft : b.x > xLeft + cs ? xLeft + cs : b.x;
        const qy = b.y < yTop ? yTop : b.y > yTop + cs ? yTop + cs : b.y;
        const dx = b.x - qx;
        const dy = b.y - qy;
        const d2 = dx * dx + dy * dy;
        if (d2 >= r * r) continue;
        const d = Math.sqrt(d2);
        const w = r - d;
        if (d > 1e-6) {
          ax += (dx / d) * w;
          ay += (dy / d) * w;
        }
        cxs += xLeft + cs / 2;
        cys += yTop + cs / 2;
        cnt++;
        if (w > maxPen) maxPen = w;
        if (w > bestW) {
          bestW = w;
          hitPiece = this.piece[i];
        }
      }
    }
    if (cnt === 0) return;
    let len = Math.hypot(ax, ay);
    if (len < 1e-6) {
      // centre is inside the mass: push away from the overlapped cells' centroid
      ax = b.x - cxs / cnt;
      ay = b.y - cys / cnt;
      len = Math.hypot(ax, ay) || 1;
    }
    const nx = ax / len;
    const ny = ay / len;
    const imp = bounce(b, nx, ny, Math.min(maxPen, cs), Math.min(this.e, b.e));
    if (imp > this.minReport) out.push({ a: b, b: null, collider: this, nx, ny, x: b.x - nx * r, y: b.y - ny * r, impulse: imp, detail: hitPiece });
  }

  /**
   * Remove cells where fn(x, y) is true as part of building the shape (not
   * destruction): pieces are updated and the "100 %" baseline is reset.
   */
  carve(fn: (x: number, y: number) => boolean): void {
    const touched = new Set<number>();
    for (let i = 0; i < this.solid.length; i++) {
      if (!this.solid[i]) continue;
      const [x, y] = this.cellCenter(i);
      if (!fn(x, y)) continue;
      this.solid[i] = 0;
      this.aliveCells--;
      if (this.piece[i] >= 0) touched.add(this.piece[i]);
      this.piece[i] = -1;
    }
    for (const id of touched) {
      const p = this.pieces[id];
      p.cells = p.cells.filter((c) => this.piece[c] === id);
      if (p.cells.length === 0) p.alive = false;
    }
    this.totalCells = this.aliveCells;
  }

  /** Remove a piece's cells. Returns the removed cell indices. */
  breakPiece(id: number): number[] {
    const p = this.pieces[id];
    if (!p || !p.alive) return [];
    p.alive = false;
    p.hp = 0;
    for (const c of p.cells) {
      if (this.solid[c]) {
        this.solid[c] = 0;
        this.aliveCells--;
      }
    }
    return p.cells;
  }

  /** Is cell i on the boundary of its piece (neighbour is another piece or empty)? */
  isEdge(i: number): boolean {
    const p = this.piece[i];
    const x = i % this.cols;
    const y = Math.floor(i / this.cols);
    if (x === 0 || y === 0 || x === this.cols - 1 || y === this.rows - 1) return true;
    return this.piece[i - 1] !== p || this.piece[i + 1] !== p || this.piece[i - this.cols] !== p || this.piece[i + this.cols] !== p;
  }

  /**
   * A disc of stained glass: cells inside the circle, partitioned into Voronoi
   * panes around `count` well-spaced seeds.
   */
  static stainedDisc(cx: number, cy: number, radius: number, cs: number, count: number, hp: (piece: Piece) => number, rng: Rng, e = 1): PixelBody {
    const cols = Math.ceil((radius * 2) / cs);
    const rows = cols;
    const x0 = cx - (cols * cs) / 2;
    const y0 = cy - (rows * cs) / 2;
    const mask = new Uint8Array(cols * rows);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const px = x0 + (i + 0.5) * cs;
      const py = y0 + (j + 0.5) * cs;
      if (Math.hypot(px - cx, py - cy) <= radius) mask[j * cols + i] = 1;
    }
    const body = new PixelBody(cols, rows, x0, y0, cs, e, 60, mask);
    // well-spaced seeds (best-candidate sampling)
    const seeds: [number, number][] = [];
    for (let k = 0; k < count; k++) {
      let best: [number, number] = [cx, cy];
      let bestD = -1;
      for (let tries = 0; tries < 24; tries++) {
        const a = rng.float() * Math.PI * 2;
        const rr = radius * Math.sqrt(rng.float()) * 0.98;
        const p: [number, number] = [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
        let dmin = Infinity;
        for (const s of seeds) dmin = Math.min(dmin, Math.hypot(s[0] - p[0], s[1] - p[1]));
        // boundary counts as a neighbour so panes near the rim are not slivers
        dmin = Math.min(dmin, (radius - Math.hypot(p[0] - cx, p[1] - cy)) * 1.6 + cs);
        if (dmin > bestD) {
          bestD = dmin;
          best = p;
        }
      }
      seeds.push(best);
    }
    seeds.forEach((s, id) => body.pieces.push({ id, hp: 1, maxHp: 1, cells: [], cx: 0, cy: 0, alive: true, sx: s[0], sy: s[1] }));
    for (let i = 0; i < mask.length; i++) {
      if (!mask[i]) continue;
      const [px, py] = body.cellCenter(i);
      let best = 0, bd = Infinity;
      for (let k = 0; k < seeds.length; k++) {
        const d = (seeds[k][0] - px) ** 2 + (seeds[k][1] - py) ** 2;
        if (d < bd) {
          bd = d;
          best = k;
        }
      }
      body.piece[i] = best;
      body.pieces[best].cells.push(i);
    }
    for (const p of body.pieces) {
      let sx = 0, sy = 0;
      for (const c of p.cells) {
        const [x, y] = body.cellCenter(c);
        sx += x;
        sy += y;
      }
      p.cx = sx / Math.max(1, p.cells.length);
      p.cy = sy / Math.max(1, p.cells.length);
      p.maxHp = p.hp = hp(p);
      if (p.cells.length === 0) p.alive = false;
    }
    return body;
  }
}
