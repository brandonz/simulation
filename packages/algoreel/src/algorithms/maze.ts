/**
 * Room-and-passage mazes on an R×R grid, including a 4-fold rotationally
 * symmetric "arena" maze where four corners race to a shared centre over
 * identical (rotated) quadrants.
 */
import { Rng } from '../core/rng.ts';
import type { Graph } from './graph.ts';

export class Maze implements Graph {
  readonly n: number;
  /** passage bits per room: 1 = east, 2 = south (west/north stored on the neighbour) */
  readonly open: Uint8Array;
  private adj: number[][] | null = null;

  constructor(readonly R: number) {
    this.n = R * R;
    this.open = new Uint8Array(this.n);
  }

  id(x: number, y: number): number {
    return y * this.R + x;
  }
  xy(i: number): [number, number] {
    return [i % this.R, Math.floor(i / this.R)];
  }

  /** Open the wall between two orthogonally adjacent rooms. */
  connect(a: number, b: number): void {
    const [ax, ay] = this.xy(a);
    const [bx, by] = this.xy(b);
    if (ay === by && Math.abs(ax - bx) === 1) this.open[this.id(Math.min(ax, bx), ay)] |= 1;
    else if (ax === bx && Math.abs(ay - by) === 1) this.open[this.id(ax, Math.min(ay, by))] |= 2;
    else throw new Error(`rooms ${a} and ${b} are not adjacent`);
    this.adj = null;
  }

  connected(a: number, b: number): boolean {
    const [ax, ay] = this.xy(a);
    const [bx, by] = this.xy(b);
    if (ay === by && Math.abs(ax - bx) === 1) return (this.open[this.id(Math.min(ax, bx), ay)] & 1) !== 0;
    if (ax === bx && Math.abs(ay - by) === 1) return (this.open[this.id(ax, Math.min(ay, by))] & 2) !== 0;
    return false;
  }

  /** Is the east wall of (x,y) open? */
  eastOpen(x: number, y: number): boolean {
    return (this.open[this.id(x, y)] & 1) !== 0;
  }
  southOpen(x: number, y: number): boolean {
    return (this.open[this.id(x, y)] & 2) !== 0;
  }

  /** Orthogonal grid neighbours (ignoring walls). */
  gridNeighbors(i: number): number[] {
    const [x, y] = this.xy(i);
    const out: number[] = [];
    if (y > 0) out.push(i - this.R);
    if (x < this.R - 1) out.push(i + 1);
    if (y < this.R - 1) out.push(i + this.R);
    if (x > 0) out.push(i - 1);
    return out;
  }

  neighbors(i: number): readonly number[] {
    if (!this.adj) {
      this.adj = [];
      for (let k = 0; k < this.n; k++) this.adj.push(this.gridNeighbors(k).filter((nb) => this.connected(k, nb)));
    }
    return this.adj[i];
  }
}

/** Recursive-backtracker spanning tree restricted to `region` rooms (long, winding corridors). */
export function carveBacktracker(maze: Maze, region: Set<number>, start: number, rng: Rng, order?: number[][]): void {
  const seen = new Set<number>([start]);
  const stack = [start];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = maze.gridNeighbors(cur).filter((nb) => region.has(nb) && !seen.has(nb));
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const nb = rng.pick(options);
    maze.connect(cur, nb);
    order?.push([cur, nb]);
    seen.add(nb);
    stack.push(nb);
  }
}

/** Open `count` extra walls inside the region to create loops (alternative routes). */
export function braid(maze: Maze, region: Set<number>, count: number, rng: Rng, order?: number[][]): void {
  const candidates: [number, number][] = [];
  for (const a of region) for (const b of maze.gridNeighbors(a)) if (b > a && region.has(b) && !maze.connected(a, b)) candidates.push([a, b]);
  rng.shuffle(candidates);
  for (const [a, b] of candidates.slice(0, count)) {
    maze.connect(a, b);
    order?.push([a, b]);
  }
}

export interface ArenaMaze {
  maze: Maze;
  R: number;
  center: number;
  /** starting room for quadrant q (0 = top-left, then clockwise) */
  starts: number[];
  /** quadrant index per room (-1 for the centre) */
  quadrant: Int8Array;
  /** carve order for quadrant 0, as room pairs (rotate for the others) — handy for build-up animations */
  carveOrder: number[][];
  rotate(i: number, times: number): number;
}

/**
 * 4-fold rotationally symmetric maze. R must be odd. Quadrants are the
 * pinwheel regions Q0={x<c,y≤c}, Q1={x≥c,y<c}, Q2={x>c,y≥c}, Q3={x≤c,y>c}
 * (c = centre), each an exact 90° rotation of Q0, joined only at the centre.
 */
export function symmetricArena(R: number, rng: Rng, opts: { braid?: number } = {}): ArenaMaze {
  if (R % 2 === 0) throw new Error('R must be odd');
  const maze = new Maze(R);
  const c = (R - 1) / 2;
  const center = maze.id(c, c);
  const quadrant = new Int8Array(R * R).fill(-1);
  for (let y = 0; y < R; y++) {
    for (let x = 0; x < R; x++) {
      let q = -1;
      if (x < c && y <= c) q = 0;
      else if (x >= c && y < c) q = 1;
      else if (x > c && y >= c) q = 2;
      else if (x <= c && y > c) q = 3;
      quadrant[maze.id(x, y)] = q;
    }
  }
  const rot1 = (i: number) => {
    const [x, y] = maze.xy(i);
    return maze.id(R - 1 - y, x);
  };
  const rotate = (i: number, times: number) => {
    let r = i;
    for (let k = 0; k < ((times % 4) + 4) % 4; k++) r = rot1(r);
    return r;
  };
  const q0 = new Set<number>();
  for (let i = 0; i < R * R; i++) if (quadrant[i] === 0) q0.add(i);
  // carve quadrant 0 on a scratch maze, then copy each passage into all four rotations
  const scratch = new Maze(R);
  const carveOrder: number[][] = [];
  const startCorner = maze.id(0, 0);
  carveBacktracker(scratch, q0, startCorner, rng, carveOrder);
  if (opts.braid) braid(scratch, q0, opts.braid, rng, carveOrder);
  for (const [a, b] of carveOrder) for (let k = 0; k < 4; k++) maze.connect(rotate(a, k), rotate(b, k));
  // join each quadrant to the centre
  const entry0 = maze.id(c - 1, c);
  carveOrder.push([entry0, center]);
  for (let k = 0; k < 4; k++) maze.connect(rotate(entry0, k), center);
  const starts = [0, 1, 2, 3].map((k) => rotate(startCorner, k));
  return { maze, R, center, starts, quadrant, carveOrder, rotate };
}
