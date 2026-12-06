// main.ts — entry point for the make.fun rubiks-cube-solver-01 entry.
//
// One run answers a whole set: for every instance directory under the input
// directory (i001..i010 on the graded sets), it reads cube.txt — the 54-letter
// facelet string in Kociemba's order (faces U, R, F, D, L, B) — solves the
// cube with the two-phase improvement solver in solver.ts, and writes the
// move string to <output>/<id>/solution.txt, creating the directory itself.
//
// The program is deterministic: the solver budgets its search by node counts,
// never by the clock, so two executions on the same set write the same bytes.
// It reads nothing but the instance files and writes nothing but the answers.

import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fromFacelets, movesToString } from './cube.ts';
import { initTables, solve } from './solver.ts';

const INPUT_DIR = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const OUTPUT_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Build the coordinate and pruning tables once, before any cube is solved,
// so the one-time cost is paid up front rather than inside a solve.
initTables();

for (const id of readdirSync(INPUT_DIR).sort()) {
  const text = readFileSync(join(INPUT_DIR, id, 'cube.txt'), 'utf8').trim();
  const cube = fromFacelets(text);
  let answer = '';
  if (cube) {
    answer = movesToString(solve(cube));
  }
  mkdirSync(join(OUTPUT_DIR, id), { recursive: true });
  writeFileSync(join(OUTPUT_DIR, id, 'solution.txt'), answer + '\n');
}
