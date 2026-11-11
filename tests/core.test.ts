import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  Rng, TimeWarp, WarpBuilder, SORTS, SortRunner, isSorted, integratedLoudness,
  Territory, circleMask, symmetricArena, Search, parseMelody, THEMES,
} from 'algoreel';

test('Rng is deterministic and forks are stable', () => {
  const a = new Rng(42), b = new Rng(42);
  for (let i = 0; i < 100; i++) assert.equal(a.nextU32(), b.nextU32());
  assert.equal(new Rng(7).fork('x').float(), new Rng(7).fork('x').float());
  assert.notEqual(new Rng(7).fork('x').float(), new Rng(7).fork('y').float());
});

test('TimeWarp ticksAt / timeAtTick are inverses', () => {
  const w = new WarpBuilder(1, 50).holdFor(2).rampTo(10, 0.5).holdFor(1).rampTo(200, 1).build();
  for (const t of [1.2, 2.9, 3.3, 4.1, 5.7, 9]) assert.ok(Math.abs(w.timeAtTick(w.ticksAt(t)) - t) < 1e-6);
  assert.equal(new TimeWarp([{ t: 0, rate: 10 }]).ticksAt(2), 20);
});

test('every sort sorts', () => {
  const input = new Rng(3).shuffle(Array.from({ length: 40 }, (_, i) => i + 1));
  for (const [name, algo] of Object.entries(SORTS)) {
    if (name === 'bogo') continue;
    const r = new SortRunner(input, algo, new Rng(1));
    r.advance(1e9);
    assert.ok(isSorted(r.a), name);
  }
});

test('BS.1770 meter: stereo 1 kHz sine at 0.1 amplitude = −20.0 LUFS (K-weighting is +0.69 dB at 1 kHz)', () => {
  const n = 48000 * 3;
  const L = new Float32Array(n), R = new Float32Array(n);
  for (let i = 0; i < n; i++) L[i] = R[i] = 0.1 * Math.sin((2 * Math.PI * 1000 * i) / 48000);
  const lufs = integratedLoudness(L, R, 48000);
  assert.ok(Math.abs(lufs - -20.0) < 0.1, `got ${lufs}`);
});

test('territory sim is pure: renderer-style reads do not change the outcome', () => {
  const D = 60;
  const spawns: [number, number][] = [[5, 30], [54, 30], [30, 5]];
  const make = () => new Territory(D, D, circleMask(D), spawns.map((s, i) => ({ strategy: (['flood', 'hunter', 'gambler'] as const)[i], spawn: s })), new Rng(9), { eliminateBelow: 0.02 });
  const a = make(), b = make();
  while (!a.done() && a.tick < 4000) a.step();
  while (!b.done() && b.tick < 4000) {
    b.step();
    for (let k = 0; k < 3; k++) { b.centroid(k); b.leader(); b.share(k); } // what a renderer does
  }
  assert.equal(a.tick, b.tick);
  assert.equal(a.leader(), b.leader());
});

test('symmetric arena quadrants are rotations of each other', () => {
  const A = symmetricArena(25, new Rng(5), { braid: 10 });
  for (let i = 0; i < A.maze.n; i++) {
    const q = A.quadrant[i];
    if (q !== 0) continue;
    for (const nb of A.maze.neighbors(i)) {
      for (let k = 1; k < 4; k++) assert.ok(A.maze.connected(A.rotate(i, k), A.rotate(nb, k)));
    }
  }
  // every agent can reach the centre
  for (const s of A.starts) {
    const S = new Search(A.maze, 'bfs', s, A.center);
    while (!S.done) S.step();
    assert.ok(S.found);
  }
});

test('themes parse', () => {
  for (const [k, v] of Object.entries(THEMES)) assert.ok(parseMelody(v).length > 10, k);
});
