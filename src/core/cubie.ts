// Fast cubie-level cube (Kociemba conventions), used by the solver.
// Corners: URF UFL ULB UBR DFR DLF DBL DRB
// Edges:   UR UF UL UB DR DF DL DB FR FL BL BR
// Moves are numbers: face * 3 + k, faces U R F D L B, k = 0 (cw), 1 (2), 2 (ccw).

export interface Cubie { cp: number[]; co: number[]; ep: number[]; eo: number[] }

export const FACES = ["U", "R", "F", "D", "L", "B"] as const;
export type FaceName = (typeof FACES)[number];

const solvedCubie = (): Cubie => ({
  cp: [0, 1, 2, 3, 4, 5, 6, 7],
  co: [0, 0, 0, 0, 0, 0, 0, 0],
  ep: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11],
  eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
});
export const solvedCube = solvedCubie;

// "Replaced by" representation of the six clockwise quarter turns.
const BASIC: Cubie[] = [
  { cp: [3, 0, 1, 2, 4, 5, 6, 7], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [3, 0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // U
  { cp: [4, 1, 2, 0, 7, 5, 6, 3], co: [2, 0, 0, 1, 1, 0, 0, 2], ep: [8, 1, 2, 3, 11, 5, 6, 7, 4, 9, 10, 0], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // R
  { cp: [1, 5, 2, 3, 0, 4, 6, 7], co: [1, 2, 0, 0, 2, 1, 0, 0], ep: [0, 9, 2, 3, 4, 8, 6, 7, 1, 5, 10, 11], eo: [0, 1, 0, 0, 0, 1, 0, 0, 1, 1, 0, 0] }, // F
  { cp: [0, 1, 2, 3, 5, 6, 7, 4], co: [0, 0, 0, 0, 0, 0, 0, 0], ep: [0, 1, 2, 3, 5, 6, 7, 4, 8, 9, 10, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // D
  { cp: [0, 2, 6, 3, 4, 1, 5, 7], co: [0, 1, 2, 0, 0, 2, 1, 0], ep: [0, 1, 10, 3, 4, 5, 9, 7, 8, 2, 6, 11], eo: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0] }, // L
  { cp: [0, 1, 3, 7, 4, 5, 2, 6], co: [0, 0, 1, 2, 0, 0, 2, 1], ep: [0, 1, 2, 11, 4, 5, 6, 10, 8, 9, 3, 7], eo: [0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 1, 1] }, // B
];

export function multiply(a: Cubie, b: Cubie): Cubie {
  const cp = new Array<number>(8), co = new Array<number>(8), ep = new Array<number>(12), eo = new Array<number>(12);
  for (let i = 0; i < 8; i++) { cp[i] = a.cp[b.cp[i]]; co[i] = (a.co[b.cp[i]] + b.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { ep[i] = a.ep[b.ep[i]]; eo[i] = (a.eo[b.ep[i]] + b.eo[i]) % 2; }
  return { cp, co, ep, eo };
}

export const MOVE_CUBES: Cubie[] = [];
for (let f = 0; f < 6; f++) {
  let c = BASIC[f];
  for (let k = 0; k < 3; k++) { MOVE_CUBES[f * 3 + k] = c; c = multiply(c, BASIC[f]); }
}

export const faceOf = (m: number) => (m / 3) | 0;
export const moveName = (m: number) => FACES[faceOf(m)] + ["", "2", "'"][m % 3];
export const formatMoves = (ms: number[]) => ms.map(moveName).join(" ");

export function parseMoves(alg: string): number[] {
  return alg.trim().split(/\s+/).filter(Boolean).map((tok) => {
    const m = /^([URFDLB])(2|'|2')?$/.exec(tok);
    if (!m) throw new Error(`Unsupported move: ${tok}`);
    const k = m[2] === "'" ? 2 : m[2] ? 1 : 0;
    return FACES.indexOf(m[1] as FaceName) * 3 + k;
  });
}

export const invertMoves = (ms: number[]) => [...ms].reverse().map((m) => faceOf(m) * 3 + (2 - (m % 3)));

export function fromMoves(ms: number[]): Cubie {
  let c = solvedCubie();
  for (const m of ms) c = multiply(c, MOVE_CUBES[m]);
  return c;
}

export const isSolved = (c: Cubie) => c.cp.every((x, i) => x === i) && c.co.every((x) => x === 0)
  && c.ep.every((x, i) => x === i) && c.eo.every((x) => x === 0);

/** Merge adjacent moves on the same face (also across one move on the opposite face). */
export function cancel(ms: number[]): number[] {
  const out: number[] = [];
  for (const m of ms) {
    const f = faceOf(m);
    const n = out.length;
    let idx = -1;
    if (n && faceOf(out[n - 1]) === f) idx = n - 1;
    else if (n >= 2 && faceOf(out[n - 1]) === (f + 3) % 6 && faceOf(out[n - 2]) === f) idx = n - 2;
    if (idx < 0) { out.push(m); continue; }
    const q = ((out[idx] % 3) + 1 + (m % 3) + 1) % 4;
    if (q === 0) out.splice(idx, 1);
    else out[idx] = f * 3 + q - 1;
  }
  return out;
}

// ---------- whole-cube rotations as face relabelings ----------
// map[f] = face that old face f becomes. Moves are relabeled the same way.
export type Rotation = number[];
const U = 0, R = 1, F = 2, D = 3, L = 4, B = 5;
const ROT_X: Rotation = []; ROT_X[F] = U; ROT_X[U] = B; ROT_X[B] = D; ROT_X[D] = F; ROT_X[R] = R; ROT_X[L] = L;
const ROT_Y: Rotation = []; ROT_Y[F] = L; ROT_Y[L] = B; ROT_Y[B] = R; ROT_Y[R] = F; ROT_Y[U] = U; ROT_Y[D] = D;

const compose = (a: Rotation, b: Rotation): Rotation => a.map((x) => b[x]);
export const ROTATIONS: Rotation[] = (() => {
  const seen = new Map<string, Rotation>([["0,1,2,3,4,5", [0, 1, 2, 3, 4, 5]]]);
  const queue = [[0, 1, 2, 3, 4, 5]];
  while (queue.length) {
    const r = queue.shift()!;
    for (const g of [ROT_X, ROT_Y]) {
      const n = compose(r, g);
      if (!seen.has(n.join())) { seen.set(n.join(), n); queue.push(n); }
    }
  }
  return [...seen.values()];
})();

export type AxisName = "ud" | "rl" | "fb";
const AXIS_INDEX: Record<AxisName, number> = { ud: 0, rl: 1, fb: 2 }; // face % 3

/** A rotation taking each `from` axis to its `to` axis. */
export function findRotation(constraints: [AxisName, AxisName][]): Rotation {
  const r = ROTATIONS.find((rot) => constraints.every(([a, b]) => rot[AXIS_INDEX[a]] % 3 === AXIS_INDEX[b]));
  if (!r) throw new Error("no rotation");
  return r;
}
export const invertRotation = (r: Rotation): Rotation => { const inv: Rotation = []; r.forEach((to, from) => (inv[to] = from)); return inv; };
export const rotateMoves = (ms: number[], r: Rotation) => ms.map((m) => r[faceOf(m)] * 3 + (m % 3));
