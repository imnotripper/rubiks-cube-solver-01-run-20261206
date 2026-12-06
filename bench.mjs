// bench.mjs — local verification for the rubiks-cube-solver-01 entry.
//
// Run: node bench.mjs [drawn] [hard]
//   drawn: how many drawn 16-18-move scrambles to solve (default 300)
//   hard:  how many random 25-move scrambles to solve (default 200)
//
// Checks, in order:
//   1. Model sanity: move order 4, (R U R' U')^6 = identity, scramble +
//      inverse = identity, group inverse, facelet round-trip.
//   2. The practice set from the kit: every cube solved and verified, with
//      solution lengths (the exact practice score comes from the kit's own
//      grade-local; the estimate printed here uses par = L - 2 with L from
//      the reference key when present, else it prints lengths only).
//   3. Drawn scrambles, generated exactly as the kit's generator draws them
//      (length 16-18, no cancelling neighbours, opposite faces only in the
//      canonical order), scored against par = L - 2.
//   4. Random 25-move scrambles (no repeated face), correctness + lengths.
//   5. Determinism: a sample of cubes solved twice must match byte for byte.
//
// Timing uses the wall clock here in the bench only; the solver itself never
// reads a clock — its budget is a node count.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  CubieCube, parseSequence, invertSequence, randomScramble,
  fromFacelets, toFacelets, movesToString,
} from './cube.ts';
import { initTables, solve } from './solver.ts';

// Deterministic RNG (mulberry32) so the bench draws the same sets every run.
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The kit generator's draw: length 16-18, never the same face twice running,
// opposite faces only in the order U D, R L, F B.
function drawScramble(rng) {
  const L = 16 + ((rng() * 3) | 0);
  const moves = [];
  let last = -1;
  while (moves.length < L) {
    const m = (rng() * 18) | 0;
    const face = (m / 3) | 0;
    if (last !== -1 && (face === last || face === last - 3)) continue;
    moves.push(m);
    last = face;
  }
  return moves;
}

function points(par, moves) {
  return 200 + 800 * Math.min(1, par / moves) ** 2;
}

let failures = 0;
function check(name, ok) {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
  if (!ok) failures++;
}

// --- 1. model sanity -------------------------------------------------------
{
  const c = CubieCube.solved().applyMoves(parseSequence('R'));
  check('R has order 4', !c.isSolved()
    && c.applyMoves(parseSequence('R R R')).isSolved());
  const sexy = parseSequence("R U R' U'");
  const c2 = CubieCube.solved();
  for (let i = 0; i < 6; i++) c2.applyMoves(sexy);
  check("(R U R' U')^6 = identity", c2.isSolved());
  const rng = mulberry32(42);
  const scr = randomScramble(25, rng);
  const c3 = CubieCube.solved().applyMoves(scr).applyMoves(invertSequence(scr));
  check('scramble + inverse = identity', c3.isSolved());
  const c4 = CubieCube.solved().applyMoves(scr);
  check('group inverse: C then C^-1 = identity',
    c4.clone().applyMoveCube(c4.inverse()).isSolved());
  const s = toFacelets(c4);
  const back = fromFacelets(s);
  check('facelet round-trip', back !== null && back.equals(c4) && toFacelets(back) === s);
}

initTables();

// --- 2. practice set -------------------------------------------------------
const KIT = new URL('./kit/rubiks-cube-solver-01-run-20261206-kit/', import.meta.url).pathname;
{
  const inputDir = join(KIT, 'practice/input');
  const ids = readdirSync(inputDir).sort();
  let solvedCount = 0;
  const lens = [];
  const t0 = performance.now();
  for (const id of ids) {
    const text = readFileSync(join(inputDir, id, 'cube.txt'), 'utf8').trim();
    const cube = fromFacelets(text);
    const sol = solve(cube);
    if (cube.clone().applyMoves(sol).isSolved()) solvedCount++;
    lens.push(sol.length);
  }
  const ms = performance.now() - t0;
  console.log(`practice set: ${solvedCount}/${ids.length} solved, lengths ${lens.join(',')}, `
    + `avg ${(lens.reduce((a, b) => a + b, 0) / lens.length).toFixed(2)} moves, `
    + `${ms.toFixed(0)} ms for the set (incl. table build above)`);
  check('practice set fully solved', solvedCount === ids.length);
}

// --- 3 + 4. drawn and hard scramble sets -----------------------------------
function runSet(name, makeScramble, count, parOf) {
  const rng = mulberry32(20261206);
  let solvedCount = 0;
  let totalMoves = 0;
  let totalPoints = 0;
  let worstMs = 0;
  const t0 = performance.now();
  const samples = [];
  for (let i = 0; i < count; i++) {
    const scr = makeScramble(rng);
    const cube = CubieCube.solved().applyMoves(scr);
    const t1 = performance.now();
    const sol = solve(cube);
    const ms = performance.now() - t1;
    if (ms > worstMs) worstMs = ms;
    if (cube.clone().applyMoves(sol).isSolved()) solvedCount++;
    totalMoves += sol.length;
    totalPoints += points(parOf(scr), sol.length);
    if (i < 5) samples.push([cube, sol]);
  }
  const totalMs = performance.now() - t0;
  console.log(`${name}: ${solvedCount}/${count} solved, avg ${(totalMoves / count).toFixed(2)} moves, `
    + `est. score ${Math.round(1000 * totalPoints / count)}, `
    + `avg ${(totalMs / count).toFixed(0)} ms/cube, worst ${worstMs.toFixed(0)} ms, total ${(totalMs / 1000).toFixed(1)} s`);
  check(`${name} fully solved`, solvedCount === count);
  return samples;
}

const drawnCount = Number(process.argv[2] ?? 300);
const hardCount = Number(process.argv[3] ?? 200);
const samples = runSet('drawn 16-18', (rng) => drawScramble(rng), drawnCount, (scr) => scr.length - 2);
runSet('random 25', (rng) => randomScramble(25, rng), hardCount, () => 20);

// --- 5. determinism ---------------------------------------------------------
{
  let same = true;
  for (const [cube, sol] of samples) {
    const again = solve(cube);
    if (movesToString(again) !== movesToString(sol)) same = false;
  }
  check('determinism: re-solve matches byte for byte', same);
}

console.log(failures === 0 ? 'ALL CHECKS PASSED' : `${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
