// Sticker-level cube model. Every sticker slot is (piece position, face).
// A move permutes slots; the state records, for each slot, which original
// slot's sticker is there now. This makes "which color is on which face"
// questions (DR checks, hyper-parity orientation) direct.

import { parseAlg, type Move } from "./edges.ts";

export type Face = "U" | "R" | "F" | "D" | "L" | "B";

export const CORNERS = ["UFR", "UFL", "UBL", "UBR", "DFR", "DFL", "DBL", "DBR"] as const;
export const EDGES = ["UF", "UR", "UB", "UL", "DF", "DR", "DB", "DL", "FR", "FL", "BR", "BL"] as const;

// Where each face goes under a clockwise quarter turn of the given face.
const FACE_MAP: Record<Face, Partial<Record<Face, Face>>> = {
  U: { F: "L", L: "B", B: "R", R: "F" },
  D: { F: "R", R: "B", B: "L", L: "F" },
  R: { F: "U", U: "B", B: "D", D: "F" },
  L: { F: "D", D: "B", B: "U", U: "F" },
  F: { U: "R", R: "D", D: "L", L: "U" },
  B: { U: "L", L: "D", D: "R", R: "U" },
};

const keyOf = (faces: string) => [...faces].sort().join("");

interface Slot { kind: "c" | "e"; pos: number; face: Face }
export const SLOTS: Slot[] = [];
const slotIndex = new Map<string, number>(); // `${sortedPosFaces}:${face}`
const cornerByKey = new Map<string, number>();
const edgeByKey = new Map<string, number>();

CORNERS.forEach((name, pos) => {
  cornerByKey.set(keyOf(name), pos);
  for (const f of name) {
    slotIndex.set(`${keyOf(name)}:${f}`, SLOTS.length);
    SLOTS.push({ kind: "c", pos, face: f as Face });
  }
});
EDGES.forEach((name, pos) => {
  edgeByKey.set(keyOf(name), pos);
  for (const f of name) {
    slotIndex.set(`${keyOf(name)}:${f}`, SLOTS.length);
    SLOTS.push({ kind: "e", pos, face: f as Face });
  }
});

const posName = (s: Slot) => (s.kind === "c" ? CORNERS[s.pos] : EDGES[s.pos]);

/** MOVE_PERM[face][slot] = slot that sticker moves to after one clockwise quarter turn. */
const MOVE_PERM = {} as Record<Face, number[]>;
for (const X of Object.keys(FACE_MAP) as Face[]) {
  const map = (f: Face) => FACE_MAP[X][f] ?? f;
  MOVE_PERM[X] = SLOTS.map((s, i) => {
    const name = posName(s);
    if (!name.includes(X)) return i;
    const newPos = keyOf([...name].map((f) => map(f as Face)).join(""));
    return slotIndex.get(`${newPos}:${map(s.face)}`)!;
  });
}

/** CORNER_MOVE[face][pos] = position the corner at pos moves to (one quarter turn). */
export const CORNER_MOVE = {} as Record<Face, number[]>;
for (const X of Object.keys(FACE_MAP) as Face[]) {
  CORNER_MOVE[X] = CORNERS.map((name) => {
    const s = slotIndex.get(`${keyOf(name)}:${name[0]}`)!;
    return SLOTS[MOVE_PERM[X][s]].pos;
  });
}

export type State = number[]; // state[slot] = original slot whose sticker is here

export const solved = (): State => SLOTS.map((_, i) => i);

export function applyMoves(s: State, moves: string | Move[]): State {
  const ms = typeof moves === "string" ? parseAlg(moves) : moves;
  let cur = s;
  for (const m of ms) {
    for (let k = 0; k < m.amount; k++) {
      const p = MOVE_PERM[m.face];
      const next = new Array<number>(cur.length);
      for (let i = 0; i < cur.length; i++) next[p[i]] = cur[i];
      cur = next;
    }
  }
  return cur;
}

/** Color (original face) of the sticker in a slot. */
export const colorAt = (s: State, slot: number): Face => SLOTS[s[slot]].face;
export const slotOf = (kind: "c" | "e", pos: number, face: Face): number => {
  const name = kind === "c" ? CORNERS[pos] : EDGES[pos];
  return slotIndex.get(`${keyOf(name)}:${face}`)!;
};

/** Corner permutation: perm[pos] = corner piece at pos. */
export function cornerPerm(s: State): number[] {
  return CORNERS.map((name, pos) => SLOTS[s[slotOf("c", pos, name[0] as Face)]].pos);
}

const UD = new Set<Face>(["U", "D"]);
const FB = new Set<Face>(["F", "B"]);

/** Is the state in DR on the U/D axis (⟨U, D, R2, L2, F2, B2⟩)? */
export function isDRud(s: State): boolean {
  for (let i = 0; i < SLOTS.length; i++) {
    const c = colorAt(s, i);
    if (UD.has(c) && !UD.has(SLOTS[i].face)) return false;
    // E-slice edges: their F/B sticker must be on an F/B face
    const piece = SLOTS[s[i]];
    if (piece.kind === "e" && piece.pos >= 8 && FB.has(c) && !FB.has(SLOTS[i].face)) return false;
  }
  return true;
}

// Rotations that bring each DR axis to U/D, expressed as a face relabeling of moves.
const AXIS_REMAP: Record<"UD" | "FB" | "LR", Record<Face, Face>> = {
  UD: { U: "U", D: "D", R: "R", L: "L", F: "F", B: "B" },
  FB: { F: "U", U: "B", B: "D", D: "F", R: "R", L: "L" }, // x
  LR: { L: "U", U: "R", R: "D", D: "L", F: "F", B: "B" }, // z
};

export type DRAxis = keyof typeof AXIS_REMAP;
export const DR_AXES: DRAxis[] = ["UD", "FB", "LR"];

/** State after `alg`, viewed so that `axis` becomes the U/D axis. */
export function stateOnAxis(alg: string, axis: DRAxis): State {
  const moves = parseAlg(alg).map((m) => ({ ...m, face: AXIS_REMAP[axis][m.face] }));
  return applyMoves(solved(), moves);
}
