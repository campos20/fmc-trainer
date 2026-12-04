// Hyper-Parity classification of DR corner states (Rodney Kinney, 2020).
//
// For a cube in DR on the U/D axis, corners are described by:
//   - UD orientation: how the 4 D-colored corners sit relative to the two
//     HTR tetrads: 4a / 4b (2-2 split), 4c (3-1), 4d (4-0)
//   - FB orientation: which corners have an R/L sticker on an F/B face:
//     0c, 2c, or 4 corners labeled 4a / 4b like above (6/8 = 2/0 by rotation)
//   - parity of the corner permutation
//   - QT: the fewest U/D quarter turns needed to bring corners into HTR,
//     with any number of half turns allowed. Computed exactly by search.
// The paper's short name is FB label + QT, e.g. "2c4" or "4b2". notation.ts has the other notation.

import { CORNER_MOVE, CORNERS, DR_AXES, colorAt, cornerPerm, isDRud, slotOf, stateOnAxis, type DRAxis, type Face, type State } from "./cube.ts";
import { invertAlg } from "./edges.ts";

// ---------- corner permutation helpers ----------
type Perm = number[];

function rank(p: Perm): number {
  let r = 0;
  for (let i = 0; i < 8; i++) {
    let smaller = 0;
    for (let j = i + 1; j < 8; j++) if (p[j] < p[i]) smaller++;
    r = r * (8 - i) + smaller;
  }
  return r;
}

function applyCornerMove(p: Perm, face: Face, amount: number): Perm {
  let cur = p;
  for (let k = 0; k < amount; k++) {
    const m = CORNER_MOVE[face];
    const next = new Array<number>(8);
    for (let i = 0; i < 8; i++) next[m[i]] = cur[i];
    cur = next;
  }
  return cur;
}

const HALF_TURNS: [Face, number][] = (["U", "D", "R", "L", "F", "B"] as Face[]).map((f) => [f, 2]);
const QUARTER_TURNS: [Face, number][] = [["U", 1], ["U", 3], ["D", 1], ["D", 3]];
const N = 40320;

/** Corner permutations reachable with half turns only (the HTR corner group). */
function htrCornerGroup(): Perm[] {
  const id = [0, 1, 2, 3, 4, 5, 6, 7];
  const seen = new Map<number, Perm>([[rank(id), id]]);
  const queue = [id];
  while (queue.length) {
    const p = queue.shift()!;
    for (const [f, a] of HALF_TURNS) {
      const q = applyCornerMove(p, f, a);
      const r = rank(q);
      if (!seen.has(r)) { seen.set(r, q); queue.push(q); }
    }
  }
  return [...seen.values()];
}

export const HTR_CORNERS = htrCornerGroup();

/** QT_TABLE[rank(perm)] = fewest quarter turns to reach HTR corners (0-1 BFS), 255 = unreachable in DR. */
const QT_TABLE: Uint8Array = (() => {
  const dist = new Uint8Array(N).fill(255);
  let frontier: Perm[] = [];
  const relaxHalf = (start: Perm[], d: number) => {
    // close the set under half turns (cost 0)
    const out: Perm[] = [];
    const queue = [...start];
    while (queue.length) {
      const p = queue.pop()!;
      out.push(p);
      for (const [f, a] of HALF_TURNS) {
        const q = applyCornerMove(p, f, a);
        const r = rank(q);
        if (dist[r] === 255) { dist[r] = d; queue.push(q); }
      }
    }
    return out;
  };
  for (const p of HTR_CORNERS) dist[rank(p)] = 0;
  frontier = relaxHalf(HTR_CORNERS, 0);
  for (let d = 1; frontier.length; d++) {
    const next: Perm[] = [];
    for (const p of frontier) {
      for (const [f, a] of QUARTER_TURNS) {
        const q = applyCornerMove(p, f, a);
        const r = rank(q);
        if (dist[r] === 255) { dist[r] = d; next.push(q); }
      }
    }
    frontier = relaxHalf(next, d);
  }
  return dist;
})();

// ---------- tetrad labels for sets of 4 corner positions ----------
const pos = (n: string) => CORNERS.indexOf(n as (typeof CORNERS)[number]);
const D_LAYER = ["DFR", "DFL", "DBL", "DBR"].map(pos);
const TETRAD_A = new Set(["UFR", "DBR", "DFL", "UBL"].map(pos));

/** Position permutations of the HTR corner group, as maps pos -> pos. */
const HTR_POS_MAPS: number[][] = HTR_CORNERS.map((p) => {
  const m = new Array<number>(8);
  for (let i = 0; i < 8; i++) m[p[i]] = i; // piece p[i] (its home) ends at i
  return m;
});

const setKey = (s: number[]) => [...s].sort((a, b) => a - b).join(",");
const orbitOf = (s: number[]) => new Set(HTR_POS_MAPS.map((m) => setKey(s.map((x) => m[x]))));
const ORBIT_4A = orbitOf(D_LAYER);

export type TetradLabel = "4a" | "4b" | "4c" | "4d";

export function tetradLabel(set: number[]): TetradLabel {
  if (set.length !== 4) throw new Error("tetrad label needs 4 corners");
  const inA = set.filter((x) => TETRAD_A.has(x)).length;
  if (inA === 0 || inA === 4) return "4d";
  if (inA === 1 || inA === 3) return "4c";
  return ORBIT_4A.has(setKey(set)) ? "4a" : "4b";
}

// ---------- classification ----------
export type FBLabel = "0c" | "2c" | "4a" | "4b" | "4c" | "4d";

/** Tells apart the cases that share a UD and an FB label: 4a+4a (1-2), 4b+4b (1-3), 4c+2c (1-2). */
export type Subcase = 1 | 2 | 3;

export interface HyperParity {
  ud: TetradLabel;
  fb: FBLabel;
  /** only when UD + FB has several cases */
  sub?: Subcase;
  parity: "even" | "odd";
  qt: number;
  /** paper notation: FB label + QT, e.g. "2c4" */
  name: string;
  /**
   * Corners are in HTR up to a y rotation (e.g. one U D' away). The paper
   * counts these as solved; with fixed centers they need 2 QT (always 0c+4a, even).
   */
  htrUpToRotation: boolean;
  /** positions (names) of the D-colored corners and of the FB-bad corners, for display */
  dCorners: string[];
  fbBadCorners: string[];
}

function permParity(p: Perm): "even" | "odd" {
  let inv = 0;
  for (let i = 0; i < 8; i++) for (let j = i + 1; j < 8; j++) if (p[j] < p[i]) inv++;
  return inv % 2 ? "odd" : "even";
}

const [UFR, UBL] = [pos("UFR"), pos("UBL")];

/**
 * Swapping the pieces UFR and UBL flips the parity but keeps the UD and FB patterns, so a
 * pattern has two QTs (the paper's "1/2", "2/3", …). The lower one gives the subcase.
 */
function subcase(ud: TetradLabel, fb: FBLabel, p: Perm): Subcase | undefined {
  const first = { "4a4a": 1, "4b4b": 2, "4c2c": 3 }[ud + fb];
  if (first === undefined) return undefined;
  const swapped = p.map((x) => (x === UFR ? UBL : x === UBL ? UFR : x));
  return (Math.min(QT_TABLE[rank(p)], QT_TABLE[rank(swapped)]) - first + 1) as Subcase;
}

/** Classify a state that is in DR on the U/D axis. */
export function classifyDRud(s: State): HyperParity {
  const dSet: number[] = [];
  const fbBad: number[] = [];
  CORNERS.forEach((name, p) => {
    const udFace = name[0] as Face;
    if (colorAt(s, slotOf("c", p, udFace)) === "D") dSet.push(p);
    const fbFace = name[1] as Face; // F or B
    const c = colorAt(s, slotOf("c", p, fbFace));
    if (c === "R" || c === "L") fbBad.push(p);
  });
  const ud = tetradLabel(dSet);
  const fbSet = fbBad.length > 4 ? [...Array(8).keys()].filter((x) => !fbBad.includes(x)) : fbBad;
  const fb: FBLabel = fbSet.length === 0 ? "0c" : fbSet.length === 2 ? "2c" : tetradLabel(fbSet);
  const perm = cornerPerm(s);
  const qt = QT_TABLE[rank(perm)];
  const rotated = applyCornerMove(applyCornerMove(perm, "U", 1), "D", 3);
  const htrUpToRotation = qt > 0 && QT_TABLE[rank(rotated)] === 0;
  return {
    ud,
    fb,
    sub: subcase(ud, fb, perm),
    parity: permParity(perm),
    qt,
    name: `${fb}${qt}`,
    htrUpToRotation,
    dCorners: dSet.map((p) => CORNERS[p]),
    fbBadCorners: fbBad.map((p) => CORNERS[p]),
  };
}

export interface AxisHyperParity { axis: DRAxis; normal: HyperParity; inverse: HyperParity }

/** For every axis the state after `alg` is in DR on, the hyper-parity case of the state and of its inverse. */
export function hyperParityOf(alg: string): AxisHyperParity[] {
  const inv = invertAlg(alg);
  const out: AxisHyperParity[] = [];
  for (const axis of DR_AXES) {
    const s = stateOnAxis(alg, axis);
    if (!isDRud(s)) continue;
    out.push({ axis, normal: classifyDRud(s), inverse: classifyDRud(stateOnAxis(inv, axis)) });
  }
  return out;
}
