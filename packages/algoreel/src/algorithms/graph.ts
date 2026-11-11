/**
 * Step-able graph search over any graph with integer node ids.
 * One step() = one node expansion, so algorithms race fairly tick-for-tick.
 */
import { Rng } from '../core/rng.ts';

export interface Graph {
  n: number;
  neighbors(i: number): readonly number[];
}

/** Binary min-heap with stable (FIFO or LIFO) tie-breaking. */
export class MinHeap {
  private keys: number[] = [];
  private tie: number[] = [];
  private vals: number[] = [];
  private counter = 0;
  constructor(private lifoTies = false) {}
  get size(): number {
    return this.vals.length;
  }
  push(v: number, key: number): void {
    this.keys.push(key);
    this.tie.push(this.lifoTies ? -this.counter++ : this.counter++);
    this.vals.push(v);
    this.up(this.vals.length - 1);
  }
  pop(): number | undefined {
    if (this.vals.length === 0) return undefined;
    const top = this.vals[0];
    const last = this.vals.length - 1;
    this.swap(0, last);
    this.keys.pop();
    this.tie.pop();
    this.vals.pop();
    this.down(0);
    return top;
  }
  private less(a: number, b: number): boolean {
    return this.keys[a] < this.keys[b] || (this.keys[a] === this.keys[b] && this.tie[a] < this.tie[b]);
  }
  private swap(a: number, b: number): void {
    [this.keys[a], this.keys[b]] = [this.keys[b], this.keys[a]];
    [this.tie[a], this.tie[b]] = [this.tie[b], this.tie[a]];
    [this.vals[a], this.vals[b]] = [this.vals[b], this.vals[a]];
  }
  private up(i: number): void {
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (!this.less(i, p)) break;
      this.swap(i, p);
      i = p;
    }
  }
  private down(i: number): void {
    const n = this.vals.length;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let m = i;
      if (l < n && this.less(l, m)) m = l;
      if (r < n && this.less(r, m)) m = r;
      if (m === i) break;
      this.swap(i, m);
      i = m;
    }
  }
}

export type SearchKind = 'bfs' | 'dfs' | 'astar' | 'greedy' | 'dijkstra';

/**
 * A single search agent. Call step() once per tick.
 * - visitedAt[i]: tick when node i was expanded (-1 = never)
 * - inFrontier[i]: 1 while i is discovered but not yet expanded
 */
export class Search {
  readonly visitedAt: Int32Array;
  readonly inFrontier: Uint8Array;
  readonly parent: Int32Array;
  readonly g: Float64Array;
  expansions = 0;
  done = false;
  found = false;
  last = -1;
  private queue: number[] = [];
  private qHead = 0;
  private stack: number[] = [];
  private heap: MinHeap;

  constructor(
    readonly graph: Graph,
    readonly kind: SearchKind,
    readonly start: number,
    readonly goal: number,
    readonly h: (i: number) => number = () => 0,
    private rng?: Rng,
  ) {
    const n = graph.n;
    this.visitedAt = new Int32Array(n).fill(-1);
    this.inFrontier = new Uint8Array(n);
    this.parent = new Int32Array(n).fill(-1);
    this.g = new Float64Array(n).fill(Infinity);
    this.heap = new MinHeap(kind === 'greedy' || kind === 'astar');
    this.g[start] = 0;
    this.discover(start, -1);
  }

  private discover(i: number, from: number): void {
    this.inFrontier[i] = 1;
    this.parent[i] = from;
    switch (this.kind) {
      case 'bfs':
        this.queue.push(i);
        break;
      case 'dfs':
        this.stack.push(i);
        break;
      case 'astar':
        this.heap.push(i, this.g[i] + this.h(i));
        break;
      case 'greedy':
        this.heap.push(i, this.h(i));
        break;
      case 'dijkstra':
        this.heap.push(i, this.g[i]);
        break;
    }
  }

  private next(): number | undefined {
    if (this.kind === 'bfs') return this.qHead < this.queue.length ? this.queue[this.qHead++] : undefined;
    if (this.kind === 'dfs') return this.stack.pop();
    return this.heap.pop();
  }

  /** Expand one node. Returns the expanded node id or -1 when finished. */
  step(): number {
    if (this.done) return -1;
    let cur: number | undefined;
    do {
      cur = this.next();
    } while (cur !== undefined && this.visitedAt[cur] >= 0);
    if (cur === undefined) {
      this.done = true;
      return -1;
    }
    this.inFrontier[cur] = 0;
    this.visitedAt[cur] = this.expansions++;
    this.last = cur;
    if (cur === this.goal) {
      this.done = true;
      this.found = true;
      return cur;
    }
    let nbrs = this.graph.neighbors(cur);
    if (this.kind === 'dfs' && this.rng) nbrs = this.rng.shuffle(nbrs.slice());
    for (const nb of nbrs) {
      if (this.visitedAt[nb] >= 0) continue;
      const ng = this.g[cur] + 1;
      if (this.kind === 'dfs') {
        // DFS re-pushes so the most recent discovery wins (true depth-first order).
        this.parent[nb] = cur;
        this.g[nb] = ng;
        this.inFrontier[nb] = 1;
        this.stack.push(nb);
      } else if (ng < this.g[nb] || this.inFrontier[nb] === 0) {
        if (ng < this.g[nb]) this.g[nb] = ng;
        if (this.inFrontier[nb] === 0 || this.kind !== 'bfs') this.discover(nb, cur);
      }
    }
    return cur;
  }

  /** Path from start to `to` following parents (inclusive). */
  path(to = this.goal): number[] {
    const p: number[] = [];
    for (let c = to; c !== -1; c = this.parent[c]) p.push(c);
    return p.reverse();
  }
}
