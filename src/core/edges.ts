// Edge model + per-axis edge orientation (EO) statistics.
// Positions: UF UR UB UL DF DR DB DL FR FL BR BL
export const EDGE_NAMES = ["UF", "UR", "UB", "UL", "DF", "DR", "DB", "DL", "FR", "FL", "BR", "BL"] as const;

export type Axis = "FB" | "LR" | "UD";
type Face = "U" | "D" | "R" | "L" | "F" | "B";

const FACE_AXIS: Record<Face, Axis> = { U: "UD", D: "UD", R: "LR", L: "LR", F: "FB", B: "FB" };

// 4-cycle per clockwise quarter turn: piece at c[i] moves to c[i+1].
const CYCLES: Record<Face, number[]> = {
  U: [0, 3, 2, 1], // UF->UL->UB->UR
  D: [4, 5, 6, 7], // DF->DR->DB->DL
  R: [8, 1, 10, 5], // FR->UR->BR->DR
  L: [3, 9, 7, 11], // UL->FL->DL->BL
  F: [0, 8, 4, 9], // UF->FR->DF->FL
  B: [2, 11, 6, 10], // UB->BL->DB->BR
};

/** Layers used for "where are the bad edges": [face A, slice, face B]. */
export const AXIS_LAYERS: Record<Axis, { names: [string, string, string]; positions: [number[], number[], number[]] }> = {
  FB: { names: ["F", "S", "B"], positions: [[0, 4, 8, 9], [1, 3, 5, 7], [2, 6, 10, 11]] },
  LR: { names: ["L", "M", "R"], positions: [[3, 7, 9, 11], [0, 2, 4, 6], [1, 5, 8, 10]] },
  UD: { names: ["U", "E", "D"], positions: [[0, 1, 2, 3], [8, 9, 10, 11], [4, 5, 6, 7]] },
};

export interface EdgeState {
  /** piece[pos] = piece id currently at pos */
  piece: number[];
  /** ori[axis][pos] = 1 if the edge at pos is bad w.r.t. that axis */
  ori: Record<Axis, number[]>;
}

export function solvedEdges(): EdgeState {
  return {
    piece: [...Array(12).keys()],
    ori: { FB: Array(12).fill(0), LR: Array(12).fill(0), UD: Array(12).fill(0) },
  };
}

export interface Move { face: Face; amount: 1 | 2 | 3 }

export function parseAlg(alg: string): Move[] {
  return alg.trim().split(/\s+/).filter(Boolean).map((tok) => {
    const m = /^([UDRLFB])(2|'|2')?$/.exec(tok);
    if (!m) throw new Error(`Unsupported move: ${tok}`);
    const amount = m[2] === "'" ? 3 : m[2]?.startsWith("2") ? 2 : 1;
    return { face: m[1] as Face, amount };
  });
}

/** Inverse of an algorithm: reverse the order and invert each move. */
export function invertAlg(alg: string): string {
  return parseAlg(alg)
    .reverse()
    .map((m) => m.face + (m.amount === 1 ? "'" : m.amount === 2 ? "2" : ""))
    .join(" ");
}

function quarter(s: EdgeState, face: Face): void {
  const c = CYCLES[face];
  const flipAxis = FACE_AXIS[face]; // a quarter turn flips EO only on its own axis
  const last = c[3];
  const savedPiece = s.piece[last];
  const savedOri = { FB: s.ori.FB[last], LR: s.ori.LR[last], UD: s.ori.UD[last] };
  for (let i = 3; i > 0; i--) {
    s.piece[c[i]] = s.piece[c[i - 1]];
    for (const ax of ["FB", "LR", "UD"] as Axis[]) s.ori[ax][c[i]] = s.ori[ax][c[i - 1]];
  }
  s.piece[c[0]] = savedPiece;
  for (const ax of ["FB", "LR", "UD"] as Axis[]) s.ori[ax][c[0]] = savedOri[ax];
  for (const p of c) s.ori[flipAxis][p] ^= 1;
}

export function applyAlg(s: EdgeState, alg: string | Move[]): EdgeState {
  const moves = typeof alg === "string" ? parseAlg(alg) : alg;
  for (const m of moves) for (let i = 0; i < m.amount; i++) quarter(s, m.face);
  return s;
}

export interface AxisEOStats {
  axis: Axis;
  total: number;
  layers: { name: string; count: number; edges: string[] }[];
  /** e.g. "132" — counts per [face, slice, face] */
  signature: string;
}

export function eoStats(s: EdgeState): AxisEOStats[] {
  return (["FB", "LR", "UD"] as Axis[]).map((axis) => {
    const { names, positions } = AXIS_LAYERS[axis];
    const layers = names.map((name, i) => {
      const edges = positions[i].filter((p) => s.ori[axis][p]).map((p) => EDGE_NAMES[p]);
      return { name, count: edges.length, edges };
    });
    return {
      axis,
      total: layers.reduce((a, l) => a + l.count, 0),
      layers,
      signature: layers.map((l) => l.count).join(""),
    };
  });
}
