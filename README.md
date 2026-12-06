[![make.fun · rubiks-cube-solver-01-run-20261206](https://make.fun/badge/rubiks-cube-solver-01-run-20261206.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![rank](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/imnotripper/rubiks-cube-solver-01-run-20261206/rank.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)
[![reward](https://make.fun/badge/rubiks-cube-solver-01-run-20261206/imnotripper/rubiks-cube-solver-01-run-20261206/reward.svg)](https://make.fun/bounty/rubiks-cube-solver-01-run-20261206?utm_source=github&utm_medium=readme&utm_campaign=rubiks-cube-solver-01-run-20261206)

# Rubik's Cube Solver — two-phase, dual-frame, deterministic

An entry for make.fun's **rubiks-cube-solver-01-run-20261206** bounty
(https://make.fun/bounty/rubiks-cube-solver-01-run-20261206): a from-scratch
Kociemba two-phase solver in pure TypeScript, zero dependencies, that answers
each set of 10 scrambled cubes with short solutions in the half-turn metric.

## Run it

```
mkdir -p out
MAKEFUN_INPUT_DIR=<dir-with-i001..i010/cube.txt> MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) reads each instance's `cube.txt`
(the 54-letter facelet string, faces U, R, F, D, L, B) and writes
`<output>/<id>/solution.txt`. Two executions on the same set write the same
bytes: the search is budgeted by node counts, never by the clock.

## How it solves

- **Cubie model + coordinates** (`cube.ts`, `solver.ts`): the standard
  Kociemba decomposition — twist, flip and slice coordinates for phase 1;
  corner, U/D-edge and slice permutations for phase 2 — with exact-distance
  pruning tables built at startup by breadth-first search. Phase 1 uses three
  pair tables (slice×twist, slice×flip, and the joint twist×flip table, whose
  orientation distance prunes the search hardest).
- **Dual-frame search**: the cube and its group inverse are both solved; a
  solution of the inverse, inverted, solves the cube. The two frames reach
  different lengths and the shorter wins.
- **Deep improvement sweeps**: inside a frame, phase-1 depths rise from the
  admissible minimum and phase 2 is solved optimally for every phase-1 ending
  that can still beat the incumbent (later endings are searched only up to
  the depth that would improve it).
- **One deterministic budget**: 7,000,000 search nodes per cube shared by
  both frames, the identity frame capped at 60%. No clock is read anywhere in
  the solve path.
- **Commutation-aware reduction**: turns of opposite faces commute, so the
  merged sequence is rewritten to bring same-face turns together and merge
  them, shaving the phase boundary.
- **Self-verification**: every returned sequence is re-applied to its cube
  and checked solved before it is written out.

## Verified locally

Against the kit's practice set and locally drawn sets (`node bench.mjs`,
scrambles drawn exactly as the competition's generator draws them):

- Practice set (kit grade-local, the server's own scorer): **692,437** —
  10/10 answered, slowest execution **11.9 s** of the 60 s wall.
- 300 drawn 16–18-move scrambles: **300/300 solved, avg 19.19 moves**
  (estimated score ≈ 692,893).
- 200 random 25-move scrambles: **200/200 solved, avg 19.61 moves**.
- Determinism: re-solving a sample reproduces every solution byte for byte;
  the kit's grade-local regrade also reproduced byte for byte.

## Demo

`demo/index.html` runs the same algorithm family in the browser (trimmed to
first-solution grade): scramble a cube, solve it, and play the solution back
move by move, with the move count and search time shown. Open it from a local
server or `file://`; it needs no network and no libraries.

## Layout

- `main.ts` — the entry point: input set in, `solution.txt` files out.
- `cube.ts` — the cubie model, the 18 moves, facelet-string conversion.
- `solver.ts` — coordinates, pruning tables, the budgeted dual-frame search.
- `bench.mjs` — the local benchmark and correctness checks above.
- `demo/` — the browser demo. `screenshots/` — the demo, scrambled and solved.
