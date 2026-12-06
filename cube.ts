// cube.ts — Cubie-level Rubik's cube model.
//
// Written from scratch from the published description of the cubie model used
// by the Kociemba two-phase method. A cube state is four small arrays:
//
//   cp[8]  corner permutation: cp[i] = corner cubie sitting at corner position i
//   co[8]  corner orientation: co[i] = twist of that cubie, 0..2
//   ep[12] edge permutation:   ep[i] = edge cubie sitting at edge position i
//   eo[12] edge orientation:   eo[i] = flip of that cubie, 0..1
//
// Corner positions/cubies: 0=URF 1=UFL 2=ULB 3=UBR 4=DFR 5=DLF 6=DBL 7=DRB
// Edge positions/cubies:   0=UR 1=UF 2=UL 3=UB 4=DR 5=DF 6=DL 7=DB
//                          8=FR 9=FL 10=BL 11=BR   (8..11 are the middle slice)
//
// A move is itself a cubie cube. Applying move M to state C follows the cubie
// multiplication rule: the cubie that lands on position i comes from position
// M.cp[i] (resp. M.ep[i]) of C, and its orientation grows by M.co[i]
// (resp. M.eo[i]). The six tables below are the basic clockwise quarter turns;
// they are part of the mathematical definition of the cube group.

export const CORNERS: string[] = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB'];
export const EDGES: string[] = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR'];
export const FACES: string[] = ['U', 'R', 'F', 'D', 'L', 'B'];

interface MoveDef {
  cp: number[]; co: number[]; ep: number[]; eo: number[];
}

// Basic clockwise quarter turns, faces in the order U, R, F, D, L, B.
const BASE_MOVES: MoveDef[] = [
  { // U
    cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  { // R
    cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2],
    ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  { // F
    cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0],
    ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0],
  },
  { // D
    cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0],
    ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  { // L
    cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0],
    ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  },
  { // B
    cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1],
    ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1],
  },
];

export class CubieCube {
  cp: number[];
  co: number[];
  ep: number[];
  eo: number[];

  constructor(cp?: number[], co?: number[], ep?: number[], eo?: number[]) {
    this.cp = cp ? cp.slice() : [0, 1, 2, 3, 4, 5, 6, 7];
    this.co = co ? co.slice() : [0, 0, 0, 0, 0, 0, 0, 0];
    this.ep = ep ? ep.slice() : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    this.eo = eo ? eo.slice() : [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  }

  static solved(): CubieCube {
    return new CubieCube();
  }

  clone(): CubieCube {
    return new CubieCube(this.cp, this.co, this.ep, this.eo);
  }

  // Apply move cube mc to this cube in place: this = this followed by mc.
  applyMoveCube(mc: CubieCube): CubieCube {
    const ncp = new Array<number>(8), nco = new Array<number>(8);
    const nep = new Array<number>(12), neo = new Array<number>(12);
    for (let i = 0; i < 8; i++) {
      ncp[i] = this.cp[mc.cp[i]];
      nco[i] = (this.co[mc.cp[i]] + mc.co[i]) % 3;
    }
    for (let i = 0; i < 12; i++) {
      nep[i] = this.ep[mc.ep[i]];
      neo[i] = (this.eo[mc.ep[i]] + mc.eo[i]) % 2;
    }
    this.cp = ncp; this.co = nco; this.ep = nep; this.eo = neo;
    return this;
  }

  // Apply one of the 18 moves (index = face * 3 + (power - 1), power 1..3).
  applyMove(moveIndex: number): CubieCube {
    return this.applyMoveCube(MOVES[moveIndex]);
  }

  applyMoves(moveIndices: number[]): CubieCube {
    for (const m of moveIndices) this.applyMove(m);
    return this;
  }

  isSolved(): boolean {
    for (let i = 0; i < 8; i++) if (this.cp[i] !== i || this.co[i] !== 0) return false;
    for (let i = 0; i < 12; i++) if (this.ep[i] !== i || this.eo[i] !== 0) return false;
    return true;
  }

  equals(other: CubieCube): boolean {
    return this.cp.join() === other.cp.join() && this.co.join() === other.co.join()
      && this.ep.join() === other.ep.join() && this.eo.join() === other.eo.join();
  }

  // The group inverse of this state: the cube C' with C followed by C'
  // (equivalently C' followed by C) equal to the solved state. Permutations
  // invert directly; a corner's twist negates modulo 3, an edge's flip is its
  // own inverse modulo 2.
  inverse(): CubieCube {
    const inv = new CubieCube();
    for (let i = 0; i < 8; i++) {
      inv.cp[this.cp[i]] = i;
      inv.co[this.cp[i]] = (3 - this.co[i]) % 3;
    }
    for (let i = 0; i < 12; i++) {
      inv.ep[this.ep[i]] = i;
      inv.eo[this.ep[i]] = this.eo[i];
    }
    return inv;
  }
}

// The 18 move cubes: for each face, the quarter turn, half turn and
// counter-clockwise quarter turn, built by powering the basic move.
export const MOVES: CubieCube[] = [];
for (let f = 0; f < 6; f++) {
  const base = new CubieCube(BASE_MOVES[f].cp, BASE_MOVES[f].co, BASE_MOVES[f].ep, BASE_MOVES[f].eo);
  const half = base.clone().applyMoveCube(base);
  const inv = half.clone().applyMoveCube(base);
  MOVES.push(base, half, inv);
}

// Move index helpers: index = faceIndex * 3 + (power - 1); power 3 means the
// inverse quarter turn (written with a prime in standard notation).
export function moveFace(moveIndex: number): number { return (moveIndex / 3) | 0; }
export function movePower(moveIndex: number): number { return (moveIndex % 3) + 1; }

export function moveName(moveIndex: number): string {
  const suffix = ['', '', '2', "'"][movePower(moveIndex)];
  return FACES[moveFace(moveIndex)] + suffix;
}

export function movesToString(moveIndices: number[]): string {
  return moveIndices.map(moveName).join(' ');
}

// Parse a standard-notation sequence such as "R U R' U' F2" into move indices.
// Throws on an unknown token so typos in tests and scrambles fail loudly.
export function parseSequence(text: string): number[] {
  const out: number[] = [];
  for (const tok of text.trim().split(/\s+/)) {
    if (!tok) continue;
    const face = FACES.indexOf(tok[0]);
    if (face < 0 || tok.length > 2) throw new Error(`bad move token: ${tok}`);
    let power = 1;
    if (tok[1] === '2') power = 2;
    else if (tok[1] === "'" || tok[1] === '3') power = 3;
    else if (tok.length > 1) throw new Error(`bad move token: ${tok}`);
    out.push(face * 3 + (power - 1));
  }
  return out;
}

// The inverse of a move sequence: reverse order, each power p becomes 4 - p
// (quarter turns swap 1 <-> 3, half turns stay).
export function invertSequence(moveIndices: number[]): number[] {
  const out: number[] = [];
  for (let i = moveIndices.length - 1; i >= 0; i--) {
    const m = moveIndices[i];
    out.push(moveFace(m) * 3 + ((4 - movePower(m)) - 1));
  }
  return out;
}

// A random scramble of n moves with no two consecutive moves on the same face
// (the usual convention; keeps the scramble honest without wasting moves).
// rng is injectable so tests can seed it if they ever need to.
export function randomScramble(n: number = 25, rng: () => number = Math.random): number[] {
  const out: number[] = [];
  let lastFace = -1;
  while (out.length < n) {
    const face = (rng() * 6) | 0;
    if (face === lastFace) continue;
    lastFace = face;
    out.push(face * 3 + ((rng() * 3) | 0));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Facelet strings. cube.txt names a cube by its 54 stickers in Kociemba's
// order: faces U, R, F, D, L, B, nine facelets each, read row by row as the
// face is seen from outside with U up (F at the bottom of U's picture, F at
// the top of D's). Each letter names the face whose centre colour the sticker
// carries. The tables below are the standard net of that order — part of the
// definition of the string format, shared by every solver that reads it.
// ---------------------------------------------------------------------------

function faceletIndex(face: string, n: number): number {
  return 9 * FACES.indexOf(face) + n - 1;
}

// Facelets of each corner position, in the corner's own (primary, next, last)
// sticker order: the primary sticker is the one on U or D.
const CORNER_FACELET: number[][] = [
  [faceletIndex('U', 9), faceletIndex('R', 1), faceletIndex('F', 3)],
  [faceletIndex('U', 7), faceletIndex('F', 1), faceletIndex('L', 3)],
  [faceletIndex('U', 1), faceletIndex('L', 1), faceletIndex('B', 3)],
  [faceletIndex('U', 3), faceletIndex('B', 1), faceletIndex('R', 3)],
  [faceletIndex('D', 3), faceletIndex('F', 9), faceletIndex('R', 7)],
  [faceletIndex('D', 1), faceletIndex('L', 9), faceletIndex('F', 7)],
  [faceletIndex('D', 7), faceletIndex('B', 9), faceletIndex('L', 7)],
  [faceletIndex('D', 9), faceletIndex('R', 9), faceletIndex('B', 7)],
];

// Facelets of each edge position, primary (U/D-face or F/B-slice) first.
const EDGE_FACELET: number[][] = [
  [faceletIndex('U', 6), faceletIndex('R', 2)],
  [faceletIndex('U', 8), faceletIndex('F', 2)],
  [faceletIndex('U', 4), faceletIndex('L', 2)],
  [faceletIndex('U', 2), faceletIndex('B', 2)],
  [faceletIndex('D', 6), faceletIndex('R', 8)],
  [faceletIndex('D', 2), faceletIndex('F', 8)],
  [faceletIndex('D', 4), faceletIndex('L', 8)],
  [faceletIndex('D', 8), faceletIndex('B', 8)],
  [faceletIndex('F', 6), faceletIndex('R', 4)],
  [faceletIndex('F', 4), faceletIndex('L', 6)],
  [faceletIndex('B', 6), faceletIndex('L', 4)],
  [faceletIndex('B', 4), faceletIndex('R', 6)],
];

// The facelet string of this cube.
export function toFacelets(c: CubieCube): string {
  const out = new Array<string>(54);
  for (let i = 0; i < 6; i++) out[9 * i + 4] = FACES[i];
  for (let i = 0; i < 8; i++) {
    for (let n = 0; n < 3; n++) out[CORNER_FACELET[i][(n + c.co[i]) % 3]] = CORNERS[c.cp[i]][n];
  }
  for (let i = 0; i < 12; i++) {
    for (let n = 0; n < 2; n++) out[EDGE_FACELET[i][(n + c.eo[i]) % 2]] = EDGES[c.ep[i]][n];
  }
  return out.join('');
}

// The cube a facelet string names, or null when the string names no state a
// cube can be in (bad letters, moved centres, a cubie named twice, or a
// sticker pattern no permutation produces). Reachability (parity and
// orientation sums) is the solver's concern, not this parser's.
export function fromFacelets(s: string): CubieCube | null {
  if (typeof s !== 'string' || !/^[URFDLB]{54}$/.test(s)) return null;
  for (let i = 0; i < 6; i++) if (s[9 * i + 4] !== FACES[i]) return null;
  const c = new CubieCube();
  const seenC = new Set<number>();
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const col1 = s[CORNER_FACELET[i][(ori + 1) % 3]];
    const col2 = s[CORNER_FACELET[i][(ori + 2) % 3]];
    const j = CORNERS.findIndex((cc) => cc[0] === s[CORNER_FACELET[i][ori]] && cc[1] === col1 && cc[2] === col2);
    if (j < 0 || seenC.has(j)) return null;
    seenC.add(j);
    c.cp[i] = j;
    c.co[i] = ori;
  }
  const seenE = new Set<number>();
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]];
    const b = s[EDGE_FACELET[i][1]];
    let j = EDGES.findIndex((ec) => ec[0] === a && ec[1] === b);
    let o = 0;
    if (j < 0) {
      j = EDGES.findIndex((ec) => ec[0] === b && ec[1] === a);
      o = 1;
    }
    if (j < 0 || seenE.has(j)) return null;
    seenE.add(j);
    c.ep[i] = j;
    c.eo[i] = o;
  }
  if (toFacelets(c) !== s) return null;
  return c;
}
