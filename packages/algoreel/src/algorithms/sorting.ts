/**
 * Instrumented sorting algorithms.
 *
 * Each algorithm is a generator that mutates the array in place and yields one
 * SortOp per elementary operation. Racing algorithms against each other with an
 * equal "operations per tick" budget makes the race honest: elapsed time is
 * proportional to work done.
 */
import { Rng } from '../core/rng.ts';

export type SortOp =
  | { k: 'cmp'; i: number; j: number }
  | { k: 'swap'; i: number; j: number }
  | { k: 'set'; i: number }
  | { k: 'read'; i: number };

export type SortAlgo = (a: number[], rng: Rng) => Generator<SortOp, void, void>;

const cmp = (i: number, j: number): SortOp => ({ k: 'cmp', i, j });
const swapOp = (i: number, j: number): SortOp => ({ k: 'swap', i, j });
const setOp = (i: number): SortOp => ({ k: 'set', i });
const readOp = (i: number): SortOp => ({ k: 'read', i });

function sw(a: number[], i: number, j: number): void {
  const t = a[i];
  a[i] = a[j];
  a[j] = t;
}

export function* bubbleSort(a: number[]): Generator<SortOp, void, void> {
  const n = a.length;
  for (let i = 0; i < n - 1; i++) {
    let swapped = false;
    for (let j = 0; j < n - 1 - i; j++) {
      yield cmp(j, j + 1);
      if (a[j] > a[j + 1]) {
        sw(a, j, j + 1);
        swapped = true;
        yield swapOp(j, j + 1);
      }
    }
    if (!swapped) return;
  }
}

export function* cocktailSort(a: number[]): Generator<SortOp, void, void> {
  let lo = 0;
  let hi = a.length - 1;
  while (lo < hi) {
    let last = lo;
    for (let j = lo; j < hi; j++) {
      yield cmp(j, j + 1);
      if (a[j] > a[j + 1]) {
        sw(a, j, j + 1);
        last = j;
        yield swapOp(j, j + 1);
      }
    }
    hi = last;
    for (let j = hi; j > lo; j--) {
      yield cmp(j - 1, j);
      if (a[j - 1] > a[j]) {
        sw(a, j - 1, j);
        last = j;
        yield swapOp(j - 1, j);
      }
    }
    lo = last;
  }
}

export function* insertionSort(a: number[]): Generator<SortOp, void, void> {
  for (let i = 1; i < a.length; i++) {
    for (let j = i; j > 0; j--) {
      yield cmp(j - 1, j);
      if (a[j - 1] <= a[j]) break;
      sw(a, j - 1, j);
      yield swapOp(j - 1, j);
    }
  }
}

export function* selectionSort(a: number[]): Generator<SortOp, void, void> {
  const n = a.length;
  for (let i = 0; i < n - 1; i++) {
    let m = i;
    for (let j = i + 1; j < n; j++) {
      yield cmp(m, j);
      if (a[j] < a[m]) m = j;
    }
    if (m !== i) {
      sw(a, i, m);
      yield swapOp(i, m);
    }
  }
}

export function* shellSort(a: number[]): Generator<SortOp, void, void> {
  const gaps = [701, 301, 132, 57, 23, 10, 4, 1].filter((g) => g < a.length);
  for (const gap of gaps) {
    for (let i = gap; i < a.length; i++) {
      for (let j = i; j >= gap; j -= gap) {
        yield cmp(j - gap, j);
        if (a[j - gap] <= a[j]) break;
        sw(a, j - gap, j);
        yield swapOp(j - gap, j);
      }
    }
  }
}

/** Quicksort, Lomuto partition with median-of-three pivot (the textbook "fast" version). */
export function* quickSort(a: number[]): Generator<SortOp, void, void> {
  function* qs(lo: number, hi: number): Generator<SortOp, void, void> {
    if (lo >= hi) return;
    const mid = (lo + hi) >> 1;
    // median of three → move to hi
    yield cmp(lo, mid);
    if (a[mid] < a[lo]) { sw(a, lo, mid); yield swapOp(lo, mid); }
    yield cmp(lo, hi);
    if (a[hi] < a[lo]) { sw(a, lo, hi); yield swapOp(lo, hi); }
    yield cmp(mid, hi);
    if (a[mid] < a[hi]) { sw(a, mid, hi); yield swapOp(mid, hi); }
    const pivot = a[hi];
    let i = lo;
    for (let j = lo; j < hi; j++) {
      yield cmp(j, hi);
      if (a[j] < pivot) {
        if (i !== j) {
          sw(a, i, j);
          yield swapOp(i, j);
        }
        i++;
      }
    }
    if (i !== hi) {
      sw(a, i, hi);
      yield swapOp(i, hi);
    }
    yield* qs(lo, i - 1);
    yield* qs(i + 1, hi);
  }
  yield* qs(0, a.length - 1);
}

/** Top-down merge sort with an auxiliary buffer; each write back is one op. */
export function* mergeSort(a: number[]): Generator<SortOp, void, void> {
  const aux = a.slice();
  function* ms(lo: number, hi: number): Generator<SortOp, void, void> {
    if (hi - lo < 1) return;
    const mid = (lo + hi) >> 1;
    yield* ms(lo, mid);
    yield* ms(mid + 1, hi);
    for (let k = lo; k <= hi; k++) aux[k] = a[k];
    let i = lo;
    let j = mid + 1;
    for (let k = lo; k <= hi; k++) {
      if (i > mid) a[k] = aux[j++];
      else if (j > hi) a[k] = aux[i++];
      else {
        yield cmp(i, j);
        if (aux[j] < aux[i]) a[k] = aux[j++];
        else a[k] = aux[i++];
      }
      yield setOp(k);
    }
  }
  yield* ms(0, a.length - 1);
}

export function* heapSort(a: number[]): Generator<SortOp, void, void> {
  const n = a.length;
  function* sift(start: number, end: number): Generator<SortOp, void, void> {
    let root = start;
    while (2 * root + 1 <= end) {
      const child = 2 * root + 1;
      let s = root;
      yield cmp(s, child);
      if (a[s] < a[child]) s = child;
      if (child + 1 <= end) {
        yield cmp(s, child + 1);
        if (a[s] < a[child + 1]) s = child + 1;
      }
      if (s === root) return;
      sw(a, root, s);
      yield swapOp(root, s);
      root = s;
    }
  }
  for (let start = (n - 2) >> 1; start >= 0; start--) yield* sift(start, n - 1);
  for (let end = n - 1; end > 0; end--) {
    sw(a, 0, end);
    yield swapOp(0, end);
    yield* sift(0, end - 1);
  }
}

/** LSD radix sort (base `base`). Counting pass reads + scatter writes are ops. */
export function radixSortLSD(base = 4): SortAlgo {
  return function* radix(a: number[]): Generator<SortOp, void, void> {
    const n = a.length;
    const max = Math.max(...a);
    const out = new Array<number>(n);
    for (let exp = 1; Math.floor(max / exp) > 0; exp *= base) {
      const count = new Array<number>(base).fill(0);
      for (let i = 0; i < n; i++) {
        count[Math.floor(a[i] / exp) % base]++;
        yield readOp(i);
      }
      for (let d = 1; d < base; d++) count[d] += count[d - 1];
      for (let i = n - 1; i >= 0; i--) out[--count[Math.floor(a[i] / exp) % base]] = a[i];
      for (let i = 0; i < n; i++) {
        a[i] = out[i];
        yield setOp(i);
      }
    }
  };
}

/** Bogosort: check (until first inversion), then Fisher–Yates shuffle (n-1 swaps). */
export function* bogoSort(a: number[], rng: Rng): Generator<SortOp, void, void> {
  for (;;) {
    let sorted = true;
    for (let i = 0; i < a.length - 1; i++) {
      yield cmp(i, i + 1);
      if (a[i] > a[i + 1]) {
        sorted = false;
        break;
      }
    }
    if (sorted) return;
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rng.float() * (i + 1));
      sw(a, i, j);
      yield swapOp(i, j);
    }
  }
}

export const SORTS: Record<string, SortAlgo> = {
  bubble: bubbleSort,
  cocktail: cocktailSort,
  insertion: insertionSort,
  selection: selectionSort,
  shell: shellSort,
  quick: quickSort,
  merge: mergeSort,
  heap: heapSort,
  radix: radixSortLSD(4),
  bogo: bogoSort,
};

/** Count ops an algorithm needs on a copy of `input` (capped). */
export function countOps(algo: SortAlgo, input: number[], rng: Rng, cap = 5_000_000): number {
  const a = input.slice();
  let n = 0;
  for (const _ of algo(a, rng)) {
    if (++n >= cap) return Infinity;
  }
  return n;
}

export function isSorted(a: number[]): boolean {
  for (let i = 1; i < a.length; i++) if (a[i - 1] > a[i]) return false;
  return true;
}

/**
 * Steps a sort generator under an external op budget and records what it
 * touched since the last frame (for highlight rendering and sonification).
 */
export class SortRunner {
  readonly a: number[];
  private gen: Generator<SortOp, void, void>;
  ops = 0;
  done = false;
  /** ops executed during the most recent advance() call */
  recent: SortOp[] = [];

  constructor(
    input: number[],
    algo: SortAlgo,
    rng: Rng,
  ) {
    this.a = input.slice();
    this.gen = algo(this.a, rng);
  }

  /** Advance until `targetOps` total ops have been executed (or finished). */
  advance(targetOps: number): SortOp[] {
    this.recent = [];
    while (!this.done && this.ops < targetOps) {
      const r = this.gen.next();
      if (r.done) {
        this.done = true;
        break;
      }
      this.ops++;
      this.recent.push(r.value);
    }
    return this.recent;
  }
}
