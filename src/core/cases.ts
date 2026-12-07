// Reference data for the Learn page: every hyper-parity case of a DR state
// (DR on U/D), with how often it comes up and a short example.
//
// "share" is the fraction of the 40 320 corner positions reachable in DR
// (a uniformly random DR corner state), computed by enumerating them all.
// The tests check every example against classifyDRud.

export interface CaseInfo {
  /** FB label + QT, as in the paper; "0c2*" is HTR up to a y rotation */
  name: string;
  /** number of the 40 320 DR corner permutations in this case */
  count: number;
  /** UD labels this case can come with */
  ud: string[];
  parity: "even" | "odd";
  /** a move sequence (in ⟨U, D, R2, L2, F2, B2⟩) whose result is in this case */
  example: string;
}

export const DR_CORNER_STATES = 40320;

export const CASES: CaseInfo[] = [
  { name: "0c0", count: 96, ud: ["4a"], parity: "even", example: "U2 R2" },
  { name: "0c2*", count: 96, ud: ["4a"], parity: "even", example: "U D'" },
  { name: "0c3", count: 576, ud: ["4a", "4b"], parity: "odd", example: "U R2 U2 F2 U R2 U2 F2 U" },
  { name: "0c4", count: 384, ud: ["4b"], parity: "even", example: "U R2 U R2 U2 F2 U R2 U" },
  { name: "2c3", count: 6144, ud: ["4b", "4c"], parity: "odd", example: "U R2 U R2 U" },
  { name: "2c4", count: 9216, ud: ["4a", "4b", "4c"], parity: "even", example: "U R2 U R2 U' R2 U" },
  { name: "2c5", count: 3072, ud: ["4a", "4c"], parity: "odd", example: "U R2 U R2 U' R2 U R2 U" },
  { name: "4a1", count: 1152, ud: ["4a", "4b", "4d"], parity: "odd", example: "U" },
  { name: "4a2", count: 1152, ud: ["4a", "4d"], parity: "even", example: "U R2 U2 F2 U" },
  { name: "4a3", count: 2304, ud: ["4a", "4c"], parity: "odd", example: "U R2 U R2 U2 F2 U" },
  { name: "4a4", count: 2304, ud: ["4b", "4c"], parity: "even", example: "U R2 U R2 U2 F2 U' F2 U" },
  { name: "4b2", count: 4608, ud: ["4a", "4b", "4c"], parity: "even", example: "U R2 U" },
  { name: "4b3", count: 2304, ud: ["4a", "4b", "4d"], parity: "odd", example: "U R2 U2 F2 U R2 U" },
  { name: "4b4", count: 2304, ud: ["4b", "4d"], parity: "even", example: "U R2 U R2 U2 F2 U' R2 U" },
  { name: "4b5", count: 4608, ud: ["4b", "4c"], parity: "odd", example: "U R2 U R2 U' R2 U F2 U" },
];

/** Corner spots on one face, seen from the front (B is seen through the cube, as an x-ray). */
export type Spot = "UL" | "UR" | "DL" | "DR";
export const SPOTS: Spot[] = ["UL", "UR", "DL", "DR"];

/**
 * The 4a / 4b rule, as written on the Learn page, for exactly 4 bad corners
 * (F/B sticker showing an R or L color). `f` and `b` are the spots of the bad
 * corners on F and on B (x-ray view: the B corner behind UFL is "UL").
 */
export function fourCornerLabel(f: Spot[], b: Spot[]): "4a" | "4b" | "other" {
  const has = (s: Spot[], x: Spot) => s.includes(x);
  const bar = (s: Spot[]) => s.length === 2 && (s[0][0] === s[1][0] || s[0][1] === s[1][1]); // same row or same column
  const horizontal = (s: Spot[]) => s[0][0] === s[1][0];
  if (f.length === 4 || b.length === 4) return "4a";
  if (f.length === 2) {
    const same = f.every((x) => has(b, x));
    if (same) return "4a"; // same two spots on both faces (bar or diagonal)
    if (bar(f) && bar(b)) {
      if (horizontal(f) === horizontal(b)) return "4a"; // opposite parallel bars
      return "4b"; // perpendicular bars
    }
    return "other";
  }
  // 3 + 1: compare the lone corner with the gap on the other face
  const [three, one] = f.length === 3 ? [f, b] : [b, f];
  const gap = SPOTS.find((x) => !has(three, x))!;
  const lone = one[0];
  const beside = (gap[0] === lone[0]) !== (gap[1] === lone[1]); // shares exactly one of row / column
  return beside ? "4b" : "other";
}

/** Every case in Kinney's notation (abbreviated), in the order of the maze (UD down, FB across). Even and odd have the same UD and FB patterns. */
export interface KinneyCase {
  /** without the QT, e.g. "B/B 1" */
  name: string;
  /** number of the 40 320 DR corner permutations */
  count: number;
  /** Chong Wen's name (4a1 notation) by parity of the corner permutation; "0c2*" is HTR up to a y rotation */
  even: string[];
  odd: string[];
  example: string;
}

export const KINNEY_CASES: KinneyCase[] = [
  { name: "SL/OF", count: 384, even: ["4a2"], odd: ["4a1"], example: "R2 U2 F2 U" },
  { name: "SL/B", count: 768, even: ["4b4"], odd: ["4b3"], example: "R2 U R2 U2 F2 U' R2 U" },
  { name: "S/S", count: 384, even: ["0c0", "0c2*"], odd: ["0c3"], example: "U R2 U2 F2 U R2 U2 F2 U" },
  { name: "S/OF 1", count: 384, even: ["4a2"], odd: ["4a1"], example: "U" },
  { name: "S/OF 2", count: 1536, even: ["4a2"], odd: ["4a3"], example: "R2 U R2 U2 F2 U" },
  { name: "S/B", count: 1536, even: ["4b2"], odd: ["4b3"], example: "R2 U2 F2 U R2 U" },
  { name: "S/OB", count: 3072, even: ["2c4"], odd: ["2c5"], example: "R2 U R2 U' R2 U R2 U" },
  { name: "B/S", count: 768, even: ["0c4"], odd: ["0c3"], example: "R2 U R2 U2 F2 U R2 U2 F2 U" },
  { name: "B/OF", count: 1536, even: ["4a4"], odd: ["4a1"], example: "R2 U" },
  { name: "B/B 1", count: 1536, even: ["4b2"], odd: ["4b3"], example: "U R2 U" },
  { name: "B/B 2", count: 768, even: ["4b4"], odd: ["4b3"], example: "R2 U R2 U2 F2 U R2 U" },
  { name: "B/B 3", count: 3072, even: ["4b4"], odd: ["4b5"], example: "R2 U R2 U R2 U2 F2 U' R2 U" },
  { name: "B/OB", count: 6144, even: ["2c4"], odd: ["2c3"], example: "R2 U R2 U' R2 U" },
  { name: "BS/OF", count: 3072, even: ["4a4"], odd: ["4a3"], example: "R2 U R2 U R2 U2 F2 U" },
  { name: "BS/B", count: 6144, even: ["4b2"], odd: ["4b5"], example: "R2 U R2 U" },
  { name: "BS/OB 1", count: 6144, even: ["2c4"], odd: ["2c3"], example: "U R2 U R2 U" },
  { name: "BS/OB 2", count: 3072, even: ["2c4"], odd: ["2c5"], example: "R2 U R2 U R2 U' F2 U" },
];

/** The UD rule on the Learn page, when two D-colored corners are on U and two on D (both seen from above). */
export function udPatternName(u: Spot[], d: Spot[]): "S" | "SL" | "B" | "BS" {
  const bar = (s: Spot[]) => s[0][0] === s[1][0] || s[0][1] === s[1][1];
  if (bar(u) !== bar(d)) return "BS";
  if (!bar(u)) return u.every((x) => d.includes(x)) ? "S" : "SL"; // same diagonal, or crossed
  return (u[0][0] === u[1][0]) === (d[0][0] === d[1][0]) ? "S" : "B"; // parallel bars, or perpendicular
}

/** The labels of each axis, in maze order, with a state to draw (D-colored corners are 2-2 on U and D, or solved). */
export const FB_STATES = [
  { label: "S", words: "Solved", mcneill: "0c", note: "no bad sticker on F and B", alg: "" },
  { label: "OF", words: "One Face", mcneill: "4a", note: "here a U turn away from solved", alg: "U" },
  { label: "B", words: "Bars", mcneill: "4b", note: "here a bad bar on top of F and one on the side of B", alg: "U R2 U R2" },
  { label: "OB", words: "One Bar", mcneill: "2c", note: "only 2 bad corners (or 2 good ones)", alg: "U R2 U L2 D" },
] as const;
export const UD_STATES = [
  { label: "SL", words: "Slashes", mcneill: "4d", note: "diagonals that cross", alg: "R2 U2 B2 U" },
  { label: "S", words: "Solved", mcneill: "4a", note: "or solvable with half turns alone", alg: "" },
  { label: "B", words: "Bars", mcneill: "4b", note: "perpendicular bars", alg: "R2 U" },
  { label: "BS", words: "Bar/Slash", mcneill: "4c", note: "a bar on one face, a diagonal on the other", alg: "R2 U R2 U R2" },
] as const;

/** A state to draw for each numbered case, with the pattern its rule needs on the Learn page. Within a pair or trio, the bad corners are in the same places. */
export const NUMBERED_CASES = [
  { name: "S/OF 1", note: "bad corners: one U/D color (here all white)", alg: "U R2 U2" },
  { name: "S/OF 2", note: "bad corners: two white, two yellow", alg: "U R2 U R2 U2 F2 U'" },
  { name: "B/B 1", note: "bad corners: two of each; yellow 2 on U, 2 on D", alg: "U R2 U" },
  { name: "B/B 2", note: "bad corners: one U/D color (here all yellow)", alg: "R2 U R2 U2 F2 U R2 D'" },
  { name: "B/B 3", note: "bad corners: two of each; yellow 3 on U, 1 on D", alg: "R2 U R2 U R2 U2 F2 U' L2 U'" },
  { name: "BS/OB 1", note: "bad corners one on U, one on D; yellow 2 and 2", alg: "U R2 U B2 U L2" },
  { name: "BS/OB 2", note: "bad corners one on U, one on D; yellow 3 and 1", alg: "R2 U R2 U R2 U' F2 D L2 U2" },
] as const;
