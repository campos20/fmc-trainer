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
