// EO -> DR -> HTR -> finish solver with NISS, returning many solutions.
//
// Every step is searched in a normalized frame (the cube is rotated so the
// step's axes become the standard ones), with an exact distance table, so
// all solutions of a given length can be listed quickly:
//   EO      edges oriented for F/B             all 18 moves               2 048 states
//   DR      U/D from EO F/B                    U D R L F2 B2              2 187 × 495
//   HTR     from DR U/D                        U D R2 L2 F2 B2            40 320 × 70
//   finish  from HTR                           U2 D2 R2 L2 F2 B2          96 × 24³

import {
  cancel, faceOf, moveName as moveNameOf, findRotation, fromMoves, invertMoves, invertRotation, isSolved, MOVE_CUBES, multiply, rotateMoves, solvedCube,
  type AxisName, type Cubie,
} from "./cubie.ts";
import { caseNames, type CaseNames } from "./notation.ts";
import { hyperParityOf, type HyperParity } from "./hyperparity.ts";

// ---------- coordinates ----------
const twist = (c: Cubie) => { let t = 0; for (let i = 0; i < 7; i++) t = t * 3 + c.co[i]; return t; };
const flip = (c: Cubie) => { let f = 0; for (let i = 0; i < 11; i++) f = f * 2 + c.eo[i]; return f; };

function comboIndex(bits: number, nbits: number, k: number): Int16Array {
  // maps every bitmask with k bits set (of nbits) to 0..C(nbits,k)-1
  const idx = new Int16Array(1 << nbits).fill(-1);
  let n = 0;
  for (let m = 0; m < 1 << nbits; m++) {
    let c = 0; for (let x = m; x; x &= x - 1) c++;
    if (c === k) idx[m] = n++;
  }
  void bits;
  return idx;
}
const SLICE_IDX = comboIndex(0, 12, 4);
const SPLIT_IDX = comboIndex(0, 8, 4);

const slice = (c: Cubie) => { let m = 0; for (let i = 0; i < 12; i++) if (c.ep[i] >= 8) m |= 1 << i; return SLICE_IDX[m]; };
/** Which of the 8 U/D edge positions hold M-slice edges (UF UB DF DB). */
const split = (c: Cubie) => { let m = 0; for (let i = 0; i < 8; i++) if (c.ep[i] < 8 && c.ep[i] % 2 === 1) m |= 1 << i; return SPLIT_IDX[m]; };

function rankPerm(p: number[]): number {
  let r = 0;
  const n = p.length;
  for (let i = 0; i < n; i++) {
    let s = 0; for (let j = i + 1; j < n; j++) if (p[j] < p[i]) s++;
    r = r * (n - i) + s;
  }
  return r;
}
const cpRank = (c: Cubie) => rankPerm(c.cp);

// ---------- generic tables ----------
const ALL = [...Array(18).keys()];
const HALF = [1, 4, 7, 10, 13, 16]; // U2 R2 F2 D2 L2 B2
const DR_MOVES = [0, 1, 2, 9, 10, 11, 4, 13, 7, 16]; // U U2 U' D D2 D' R2 L2 F2 B2
const EO_FB_MOVES = [0, 1, 2, 9, 10, 11, 3, 4, 5, 12, 13, 14, 7, 16]; // U* D* R* L* F2 B2

function moveTable(size: number, coord: (c: Cubie) => number, moves: number[]): Int32Array {
  const nm = moves.length;
  const t = new Int32Array(size * nm).fill(-1);
  const reps: (Cubie | undefined)[] = new Array(size);
  const s = solvedCube();
  const queue = [coord(s)];
  reps[queue[0]] = s;
  while (queue.length) {
    const i = queue.pop()!;
    const c = reps[i]!;
    for (let j = 0; j < nm; j++) {
      const d = multiply(c, MOVE_CUBES[moves[j]]);
      const k = coord(d);
      t[i * nm + j] = k;
      if (!reps[k]) { reps[k] = d; queue.push(k); }
    }
  }
  return t;
}

function distanceTable(size: number, targets: number[], nm: number, next: (s: number, j: number) => number): Uint8Array {
  const dist = new Uint8Array(size).fill(255);
  let frontier = new Int32Array(size);
  let n = 0;
  for (const t of targets) if (dist[t] === 255) { dist[t] = 0; frontier[n++] = t; }
  let nextFrontier = new Int32Array(size);
  for (let d = 0; n; d++) {
    let m = 0;
    for (let i = 0; i < n; i++) {
      const s = frontier[i];
      for (let j = 0; j < nm; j++) {
        const t = next(s, j);
        if (dist[t] === 255) { dist[t] = d + 1; nextFrontier[m++] = t; }
      }
    }
    [frontier, nextFrontier] = [nextFrontier, frontier];
    n = m;
  }
  return dist;
}

interface Step {
  moves: number[];
  start: (c: Cubie) => number;
  next: (s: number, j: number) => number;
  dist: Uint8Array;
  /** the last move must leave the target (otherwise the solution is padded) */
  lastOk: (m: number) => boolean;
}

const quarter = (m: number) => m % 3 !== 1;

function buildEO(): Step {
  const T = moveTable(2048, flip, ALL);
  const next = (s: number, j: number) => T[s * 18 + j];
  return {
    moves: ALL, start: flip, next, dist: distanceTable(2048, [0], 18, next),
    lastOk: (m) => (faceOf(m) === 2 || faceOf(m) === 5) && quarter(m),
  };
}

function buildDR(): Step {
  const nm = EO_FB_MOVES.length;
  const TW = moveTable(2187, twist, EO_FB_MOVES);
  const SL = moveTable(495, slice, EO_FB_MOVES);
  const next = (s: number, j: number) => TW[((s / 495) | 0) * nm + j] * 495 + SL[(s % 495) * nm + j];
  const solvedSlice = slice(solvedCube());
  return {
    moves: EO_FB_MOVES, start: (c) => twist(c) * 495 + slice(c), next,
    dist: distanceTable(2187 * 495, [solvedSlice], nm, next),
    lastOk: (m) => (faceOf(m) === 1 || faceOf(m) === 4) && quarter(m),
  };
}

/** Corner permutations of the half-turn group. */
function htrCornerRanks(): number[] {
  const seen = new Map<number, Cubie>();
  const s = solvedCube();
  seen.set(cpRank(s), s);
  const queue = [s];
  while (queue.length) {
    const c = queue.pop()!;
    for (const m of HALF) {
      const d = multiply(c, MOVE_CUBES[m]);
      const r = cpRank(d);
      if (!seen.has(r)) { seen.set(r, d); queue.push(d); }
    }
  }
  return [...seen.keys()];
}

function buildHTR(): Step {
  const nm = DR_MOVES.length;
  const CP = moveTable(40320, cpRank, DR_MOVES);
  const SP = moveTable(70, split, DR_MOVES);
  const next = (s: number, j: number) => CP[((s / 70) | 0) * nm + j] * 70 + SP[(s % 70) * nm + j];
  const solvedSplit = split(solvedCube());
  return {
    moves: DR_MOVES, start: (c) => cpRank(c) * 70 + split(c), next,
    dist: distanceTable(40320 * 70, htrCornerRanks().map((r) => r * 70 + solvedSplit), nm, next),
    lastOk: (m) => (faceOf(m) === 0 || faceOf(m) === 3) && quarter(m),
  };
}

function buildFinish(): Step {
  const h96 = new Int16Array(40320).fill(-1);
  htrCornerRanks().forEach((r, i) => (h96[r] = i));
  const sub = (c: Cubie, pos: number[], id: (e: number) => number) => rankPerm(pos.map((p) => id(c.ep[p])));
  const E = (c: Cubie) => sub(c, [8, 9, 10, 11], (e) => e - 8);
  const M = (c: Cubie) => sub(c, [1, 3, 5, 7], (e) => (e - 1) / 2);
  const S = (c: Cubie) => sub(c, [0, 2, 4, 6], (e) => e / 2);
  const C = (c: Cubie) => h96[cpRank(c)];
  const TC = moveTable(96, C, HALF), TE = moveTable(24, E, HALF), TM = moveTable(24, M, HALF), TS = moveTable(24, S, HALF);
  const next = (s: number, j: number) => {
    const sl = s % 24, m = ((s / 24) | 0) % 24, e = ((s / 576) | 0) % 24, c = (s / 13824) | 0;
    return ((TC[c * 6 + j] * 24 + TE[e * 6 + j]) * 24 + TM[m * 6 + j]) * 24 + TS[sl * 6 + j];
  };
  return {
    moves: HALF, start: (c) => ((C(c) * 24 + E(c)) * 24 + M(c)) * 24 + S(c), next,
    dist: distanceTable(96 * 13824, [0], 6, next),
    lastOk: () => true,
  };
}

let tables: { eo: Step; dr: Step; htr: Step; finish: Step } | null = null;
export function getTables() {
  if (!tables) tables = { eo: buildEO(), dr: buildDR(), htr: buildHTR(), finish: buildFinish() };
  return tables;
}

// ---------- step search ----------
/** All solutions from `opt` to `opt + slack` moves (at most `maxLen`, at most `limit`), shortest first. */
function searchStep(step: Step, c: Cubie, slack: number, maxLen: number, limit: number): number[][] {
  const s0 = step.start(c);
  const d0 = step.dist[s0];
  const out: number[][] = [];
  if (d0 === 255) return out;
  const path: number[] = [];
  const dfs = (s: number, depth: number, prev: number) => {
    if (depth === 0) {
      if (step.dist[s] === 0 && step.lastOk(path[path.length - 1])) out.push([...path]);
      return;
    }
    for (let j = 0; j < step.moves.length && out.length < limit; j++) {
      const m = step.moves[j];
      if (prev >= 0) {
        const f = faceOf(m), pf = faceOf(prev);
        if (f === pf || (f === (pf + 3) % 6 && f < pf)) continue; // same face, or opposite faces out of order
      }
      const t = step.next(s, j);
      if (step.dist[t] > depth - 1) continue;
      path.push(m);
      dfs(t, depth - 1, m);
      path.pop();
    }
  };
  for (let L = d0; L <= Math.min(d0 + slack, maxLen) && out.length < limit; L++) {
    if (L === 0) out.push([]);
    else dfs(s0, L, -1);
  }
  return out;
}

// ---------- findable DR: RZP + setup + trigger ----------
// Work in the DR frame (EO on F/B, DR on U/D). Quarter turns on R/L are the only
// moves that change the DR case (bad edges, bad corners). A findable DR is:
//   RZP      0..3 moves of any kind, ending with an R/L quarter turn, reaching a trigger case
//   setup    U/D turns and half turns only: they keep the case, they place the pieces
//   trigger  R | R U R | R U2 R | R F2 R | R U L  (any directions, R or L first; U or D in the
//            middle, or F2/B2 between two turns of the same face)
// The R U L trigger (8e7c) is only used straight after the EO, never after an RZP.

const isTriggerQT = (m: number) => (faceOf(m) === 1 || faceOf(m) === 4) && m % 3 !== 1;
export type TriggerFamily = "R" | "R U R" | "R U2 R" | "R F2 R" | "R U L";
interface Trigger { moves: number[]; family: TriggerFamily }

const TRIGGERS: Trigger[] = (() => {
  const out: Trigger[] = [];
  const qts = [3, 5, 12, 14]; // R R' L L'
  for (const q of qts) out.push({ moves: [q], family: "R" });
  for (const q1 of qts) for (const mid of [0, 1, 2, 9, 10, 11, 7, 16]) for (const q2 of qts) {
    const same = faceOf(q1) === faceOf(q2);
    const half = mid % 3 === 1;
    const fb = mid === 7 || mid === 16; // F2 or B2
    if (!same && half) continue;
    out.push({ moves: [q1, mid, q2], family: fb ? "R F2 R" : !same ? "R U L" : half ? "R U2 R" : "R U R" });
  }
  return out;
})();

interface FindableTables {
  /** trigger indexes by the DR coordinate they solve from */
  byCoord: Map<number, number[]>;
  /** fewest setup + trigger moves to DR: with every trigger, and without R U L */
  distAll: Uint8Array;
  distNoRUL: Uint8Array;
}

function buildFindable(dr: Step): FindableTables {
  const j = (m: number) => dr.moves.indexOf(m);
  const goal = (() => { let g = -1; dr.dist.forEach((d, i) => { if (d === 0 && g < 0) g = i; }); return g; })();
  const byCoord = new Map<number, number[]>();
  const ready = TRIGGERS.map((t, ti) => {
    let s = goal;
    for (const m of invertMoves(t.moves)) s = dr.next(s, j(m));
    byCoord.set(s, [...(byCoord.get(s) ?? []), ti]);
    return s;
  });
  const setupJ = dr.moves.map((m, i) => (isTriggerQT(m) ? -1 : i)).filter((i) => i >= 0);
  const size = dr.dist.length;
  const bfs = (use: (t: Trigger) => boolean) => {
    const dist = new Uint8Array(size).fill(255);
    const levels: number[][] = [[], [], [], []];
    TRIGGERS.forEach((t, ti) => {
      if (!use(t)) return;
      const s = ready[ti], l = t.moves.length;
      if (l < dist[s]) { dist[s] = l; levels[l].push(s); }
    });
    for (let d = 0; d < levels.length; d++) {
      levels[d + 1] ??= [];
      for (const s of levels[d]) {
        if (dist[s] !== d) continue;
        for (const jj of setupJ) {
          const t = dr.next(s, jj);
          if (dist[t] > d + 1) { dist[t] = d + 1; levels[d + 1].push(t); }
        }
      }
      if (!levels[d + 1].length && d >= 3) break;
    }
    return dist;
  };
  return { byCoord, distAll: bfs(() => true), distNoRUL: bfs((t) => t.family !== "R U L") };
}

let findableTables: FindableTables | null = null;
const getFindable = () => (findableTables ??= buildFindable(getTables().dr));

interface FindableDR { moves: number[]; rzp: number; setup: number; trigger: number }

const canon = (prev: number, m: number) => {
  if (prev < 0) return true;
  const f = faceOf(m), pf = faceOf(prev);
  return !(f === pf || (f === (pf + 3) % 6 && f < pf));
};

/** Findable DRs (DR frame), from the shortest to shortest + slack, at most maxLen moves. */
function searchFindableDR(step: Step, c: Cubie, slack: number, maxLen: number, limit: number, rzpMax: number): FindableDR[] {
  const F = getFindable();
  const s0 = step.start(c);
  if (step.dist[s0] === 0) return [{ moves: [], rzp: 0, setup: 0, trigger: -1 }];
  if (step.dist[s0] === 255) return [];

  // every RZP: empty, or up to rzpMax moves ending with an R/L quarter turn
  const rzps: { path: number[]; s: number; tot: number }[] = [];
  const add = (path: number[], s: number) => {
    const d = (path.length ? F.distNoRUL : F.distAll)[s];
    if (d !== 255) rzps.push({ path: [...path], s, tot: path.length + d });
  };
  add([], s0);
  const path: number[] = [];
  const rz = (s: number, depth: number) => {
    if (depth === rzpMax) return;
    for (let jj = 0; jj < step.moves.length; jj++) {
      const m = step.moves[jj];
      if (!canon(path.length ? path[path.length - 1] : -1, m)) continue;
      const t = step.next(s, jj);
      path.push(m);
      if (isTriggerQT(m)) add(path, t);
      rz(t, depth + 1);
      path.pop();
    }
  };
  rz(s0, 0);
  if (!rzps.length) return [];
  const best = Math.min(...rzps.map((r) => r.tot));
  const bound = Math.min(best + slack, maxLen);
  rzps.sort((a, b) => a.path.length - b.path.length); // prefer the simplest reading of a sequence

  const out: FindableDR[] = [];
  const seen = new Set<string>();
  const setup: number[] = [];
  const complete = (r: (typeof rzps)[number], s: number, rem: number, prev: number, dist: Uint8Array) => {
    for (const ti of F.byCoord.get(s) ?? []) {
      const t = TRIGGERS[ti];
      if (t.moves.length > rem || (r.path.length && t.family === "R U L")) continue;
      if (prev >= 0 && faceOf(t.moves[0]) === faceOf(prev)) continue;
      const moves = [...r.path, ...setup, ...t.moves];
      const key = moves.join();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ moves, rzp: r.path.length, setup: setup.length, trigger: ti });
    }
    for (let jj = 0; jj < step.moves.length; jj++) {
      const m = step.moves[jj];
      if (isTriggerQT(m) || !canon(prev, m)) continue;
      const t = step.next(s, jj);
      if (dist[t] > rem - 1) continue;
      setup.push(m);
      complete(r, t, rem - 1, m, dist);
      setup.pop();
    }
  };
  for (let b = best; b <= bound && out.length < limit; b++) {
    for (const r of rzps) {
      if (r.tot > b) continue;
      complete(r, r.s, b - r.path.length, r.path.length ? r.path[r.path.length - 1] : -1, r.path.length ? F.distNoRUL : F.distAll);
    }
  }
  return out.sort((a, b) => a.moves.length - b.moves.length).slice(0, limit);
}

/** DR case as bad edges / bad corners, e.g. "4e4c" (edges counted both ways: E edges outside E and U/D edges in E). */
function drCaseName(c: Cubie): string {
  const corners = c.co.filter((x) => x !== 0).length;
  let edges = 0;
  for (let i = 0; i < 8; i++) if (c.ep[i] >= 8) edges++;
  return `${edges * 2}e${corners}c`;
}

export interface DRDetail {
  /** case after the EO, then after the RZP if there is one, e.g. ["6e5c", "4e4c"] */
  cases: string[];
  rzp: string;
  setup: string;
  trigger: string;
  family: TriggerFamily | "";
  /** fits the findable pattern (RZP of at most 3 moves, a listed trigger, no RZP to 8e7c) */
  findable: boolean;
  /** e.g. "R U' | F2 D [R U2 R']": RZP, then setup, trigger in brackets */
  text: string;
}

function drDetail(c0: Cubie, framed: number[], original: number[], rzp: number, setup: number, family: TriggerFamily | "", findable: boolean): DRDetail {
  const cases = [drCaseName(c0)];
  if (rzp) cases.push(drCaseName(framed.slice(0, rzp).reduce((c, m) => multiply(c, MOVE_CUBES[m]), c0)));
  const part = (a: number, b: number) => original.slice(a, b).map(moveNameOf).join(" ");
  const r = part(0, rzp), s = part(rzp, rzp + setup), t = part(rzp + setup, original.length);
  const text = family
    ? [r && `${r} |`, s, t && `[${t}]`].filter(Boolean).join(" ")
    : original.map(moveNameOf).join(" ");
  return { cases, rzp: r, setup: s, trigger: t, family, findable, text };
}

/** Read any DR (DR frame) as RZP + setup + trigger, preferring a findable reading. */
function decomposeDR(framed: number[], rzpMax: number): { rzp: number; setup: number; family: TriggerFamily | ""; findable: boolean } {
  const key = (ms: number[]) => ms.join();
  const readings: { rzp: number; setup: number; family: TriggerFamily; findable: boolean }[] = [];
  for (const len of [3, 1]) {
    if (framed.length < len) continue;
    const tail = key(framed.slice(-len));
    const t = TRIGGERS.find((x) => key(x.moves) === tail);
    if (!t) continue;
    let i = framed.length - len;
    while (i > 0 && !isTriggerQT(framed[i - 1])) i--; // setup = non-trigger moves before the trigger
    const rzp = i, setup = framed.length - len - i;
    readings.push({ rzp, setup, family: t.family, findable: rzp <= rzpMax && !(rzp && t.family === "R U L") });
  }
  return readings.find((r) => r.findable) ?? readings[0] ?? { rzp: 0, setup: 0, family: "", findable: false };
}

// ---------- pipeline ----------
export type Side = "normal" | "inverse";
export interface StepRecord {
  kind: "Start" | "EO" | "DR" | "HTR" | "Finish";
  label: string;
  /** the case this step leaves, in each notation: EO → "6e7c", DR → "4b2" (on the side of the next step) */
  case?: CaseNames;
  side: Side;
  moves: number[];
  detail?: DRDetail;
}
export interface Partial { normal: number[]; inverse: number[]; steps: StepRecord[] }
export interface FullSolution {
  moves: number[];
  steps: StepRecord[];
  /** move count after each step */
  totals: number[];
  /** hyper-parity case of the DR state, normal and inverse */
  drCase?: DRCase;
}
export interface DRCase { normal: HyperParity; inverse: HyperParity }

const HP_AXIS: Record<AxisName, string> = { ud: "UD", fb: "FB", rl: "LR" };

/** Hyper-parity case of the state after `p`, read on the given DR axis. */
function drCaseOf(scramble: number[], p: Partial, axis: AxisName): DRCase | undefined {
  const state = [...invertMoves(p.inverse), ...scramble, ...p.normal].map(moveNameOf).join(" ");
  const r = hyperParityOf(state).find((x) => x.axis === HP_AXIS[axis]);
  return r && { normal: r.normal, inverse: r.inverse };
}

/** `p` with the case its last step leaves. A start has no EO or DR step of its own, so there the case names the stage too. */
function withCase(p: Partial, stage: string, name: CaseNames | undefined): Partial {
  const last = p.steps.at(-1);
  if (!last || !name) return p;
  const named = last.kind === "Start" ? { mcneill: `${stage} ${name.mcneill}`, kinney: `${stage} ${name.kinney}` } : name;
  return { ...p, steps: [...p.steps.slice(0, -1), { ...last, case: named }] };
}

export interface SolveOptions {
  maxLength: number;
  eo: { slack: number; perAxis: number; maxLen: number };
  dr: { slack: number; perAxis: number; maxTotal: number };
  htr: { slack: number; perSide: number; maxTotal: number };
  finish: { slack: number; limit: number };
  niss: boolean;
  /** only EOs and DRs a human finds over the board: short EO, DR = setup moves + triggers */
  findable: { on: boolean; eoMax: number; rzpMax: number };
}

export const DEFAULT_OPTIONS: SolveOptions = {
  maxLength: 26,
  eo: { slack: 2, perAxis: 15, maxLen: 7 },
  dr: { slack: 2, perAxis: 12, maxTotal: 16 },
  htr: { slack: 2, perSide: 6, maxTotal: 22 },
  finish: { slack: 1, limit: 4 },
  niss: true,
  findable: { on: true, eoMax: 5, rzpMax: 3 },
};

const AXES: AxisName[] = ["ud", "rl", "fb"];

export const partialLength = (p: Partial) => cancel(p.normal).length + cancel(p.inverse).length;
export const finalMoves = (p: Partial) => cancel([...p.normal, ...invertMoves(p.inverse)]);

function stateMoves(scramble: number[], p: Partial, side: Side): number[] {
  const base = [...invertMoves(p.inverse), ...scramble, ...p.normal];
  return side === "normal" ? base : invertMoves(base);
}

function extend(p: Partial, rec: StepRecord): Partial {
  return {
    normal: rec.side === "normal" ? [...p.normal, ...rec.moves] : p.normal,
    inverse: rec.side === "inverse" ? [...p.inverse, ...rec.moves] : p.inverse,
    steps: [...p.steps, rec],
  };
}

/** Run one step on one side, in the frame given by `rot`; solutions come back in the original frame. */
function runStep(step: Step, scramble: number[], p: Partial, side: Side, rot: number[], slack: number, maxLen: number, limit: number): number[][] {
  const c = fromMoves(rotateMoves(stateMoves(scramble, p, side), rot));
  const back = invertRotation(rot);
  return searchStep(step, c, slack, maxLen, limit).map((sol) => rotateMoves(sol, back));
}

export interface Progress { eoDone: number; eoTotal: number; found: number }

/** Where a start (scramble + moves already found) stands: the most advanced step it has reached. */
export type StartStage =
  | { stage: "none" }
  | { stage: "EO"; axes: AxisName[] }
  | { stage: "DR"; axes: AxisName[] }
  | { stage: "HTR" }
  | { stage: "solved" };

/** Moves already found, in NISS form: normal moves, and moves on the inverse. */
export interface Start { normal: number[]; inverse: number[] }

export function startStage(scramble: number[], start: Start): StartStage {
  const T = getTables();
  const c = fromMoves(stateMoves(scramble, { ...start, steps: [] }, "normal"));
  if (isSolved(c)) return { stage: "solved" };
  const inFrame = (rot: number[]) => fromMoves(rotateMoves(stateMoves(scramble, { ...start, steps: [] }, "normal"), rot));
  const eoOn = (axis: AxisName) => T.eo.dist[T.eo.start(inFrame(findRotation([[axis, "fb"]])))] === 0;
  const drOn = (axis: AxisName) => {
    const other = AXES.find((a) => a !== axis)!;
    const f = inFrame(findRotation([[axis, "ud"], [other, "fb"]]));
    return T.eo.dist[T.eo.start(f)] === 0 && T.dr.dist[T.dr.start(f)] === 0;
  };
  const drAxes = AXES.filter(drOn);
  if (drAxes.length) {
    const f = inFrame(findRotation([[drAxes[0], "ud"]]));
    if (T.htr.dist[T.htr.start(f)] === 0) return { stage: "HTR" };
    return { stage: "DR", axes: drAxes };
  }
  const eoAxes = AXES.filter(eoOn);
  return eoAxes.length ? { stage: "EO", axes: eoAxes } : { stage: "none" };
}

/** Yields full solutions as they are found (not sorted). With `start`, every solution begins with those moves. */
export function* solve(scramble: number[], opts: SolveOptions = DEFAULT_OPTIONS, onProgress?: (p: Progress) => void, start?: Start): Generator<FullSolution> {
  const T = getTables();
  const sides: Side[] = opts.niss ? ["normal", "inverse"] : ["normal"];
  const empty: Partial = { normal: [], inverse: [], steps: [] };
  const seen = new Set<string>();
  const fd = opts.findable ?? { ...DEFAULT_OPTIONS.findable, on: false };
  let found = 0;

  // the start, as one step per side
  let base = empty;
  if (start?.normal.length) base = extend(base, { kind: "Start", label: "Start", side: "normal", moves: start.normal });
  if (start?.inverse.length) base = extend(base, { kind: "Start", label: "Start", side: "inverse", moves: start.inverse });
  const stage = start ? startStage(scramble, start) : { stage: "none" as const };

  function* emit(full: Partial, drCase?: DRCase): Generator<FullSolution> {
    const moves = finalMoves(full);
    if (moves.length > opts.maxLength) return;
    const key = moves.join(",");
    if (seen.has(key)) return;
    seen.add(key);
    found++;
    const totals: number[] = [];
    let acc: Partial = empty;
    for (const st of full.steps) { acc = extend(acc, st); totals.push(partialLength(acc)); }
    if (totals.length) totals[totals.length - 1] = moves.length;
    yield { moves, steps: full.steps, totals, drCase };
  }

  function* fromHTR(htrP: Partial, drCase?: DRCase): Generator<FullSolution> {
    const fBudget = opts.maxLength - partialLength(htrP);
    if (fBudget < 0) return;
    // the finish is the same length on either side; do it on the normal side
    for (const fin of runStep(T.finish, scramble, htrP, "normal", [0, 1, 2, 3, 4, 5], opts.finish.slack, fBudget, opts.finish.limit)) {
      yield* emit(extend(htrP, { kind: "Finish", label: "Finish", side: "normal", moves: fin }), drCase);
    }
  }

  function* fromDR(drP: Partial, drAxis: AxisName): Generator<FullSolution> {
    const htrRot = findRotation([[drAxis, "ud"]]);
    const drCase = drCaseOf(scramble, drP, drAxis);
    for (const htrSide of sides) {
      const hBudget = opts.htr.maxTotal - partialLength(drP);
      if (hBudget < 0) continue;
      for (const htrSol of runStep(T.htr, scramble, drP, htrSide, htrRot, opts.htr.slack, hBudget, opts.htr.perSide)) {
        // the DR is named after its case on the side the HTR is done on, e.g. "4a1"
        const named = withCase(drP, `DR ${drAxis}`, drCase && caseNames(drCase[htrSide]));
        const htrP = extend(named, { kind: "HTR", label: "HTR", side: htrSide, moves: htrSol });
        if (partialLength(htrP) > opts.htr.maxTotal) continue;
        yield* fromHTR(htrP, drCase);
      }
    }
  }

  function* fromEO(eoP: Partial, eoAxis: AxisName): Generator<FullSolution> {
    for (const drAxis of AXES) {
      if (drAxis === eoAxis) continue;
      const drRot = findRotation([[drAxis, "ud"], [eoAxis, "fb"]]);
      for (const drSide of sides) {
        const budget = opts.dr.maxTotal - partialLength(eoP);
        if (budget < 0) continue;
        const drStart = fromMoves(rotateMoves(stateMoves(scramble, eoP, drSide), drRot));
        const drSols = fd.on
          ? searchFindableDR(T.dr, drStart, opts.dr.slack, budget, opts.dr.perAxis, fd.rzpMax)
          : searchStep(T.dr, drStart, opts.dr.slack, budget, opts.dr.perAxis).map((moves) => ({ moves, ...decomposeDR(moves, fd.rzpMax) }));
        const drBack = invertRotation(drRot);
        for (const sol of drSols) {
          const framed = sol.moves;
          const drSol = rotateMoves(framed, drBack);
          const d = "trigger" in sol
            ? { rzp: sol.rzp, setup: sol.setup, family: sol.trigger < 0 ? "" as const : TRIGGERS[sol.trigger].family, findable: true }
            : sol;
          const detail = drDetail(drStart, framed, drSol, d.rzp, d.setup, d.family, d.findable);
          const named = withCase(eoP, `EO ${eoAxis}`, { mcneill: detail.cases[0], kinney: detail.cases[0] });
          const drP = extend(named, { kind: "DR", label: `DR ${drAxis}`, side: drSide, moves: drSol, detail });
          if (partialLength(drP) > opts.dr.maxTotal) continue;
          yield* fromDR(drP, drAxis);
        }
      }
    }
  }

  // continue from the most advanced step the start has reached
  if (stage.stage === "solved") { yield* emit(base); return; }
  if (stage.stage === "HTR") { yield* fromHTR(base); return; }
  if (stage.stage === "DR") {
    for (let i = 0; i < stage.axes.length; i++) {
      onProgress?.({ eoDone: i, eoTotal: stage.axes.length, found });
      yield* fromDR(base, stage.axes[i]);
    }
    onProgress?.({ eoDone: stage.axes.length, eoTotal: stage.axes.length, found });
    return;
  }

  // EO on every axis and side (or the EO axes the start already has)
  const eos: { p: Partial; axis: AxisName }[] = [];
  if (stage.stage === "EO") {
    for (const axis of stage.axes) eos.push({ p: base, axis });
  } else {
    for (const axis of AXES) {
      const rot = findRotation([[axis, "fb"]]);
      for (const side of sides) {
        for (const sol of runStep(T.eo, scramble, base, side, rot, opts.eo.slack, fd.on ? Math.min(fd.eoMax, opts.eo.maxLen) : opts.eo.maxLen, opts.eo.perAxis)) {
          eos.push({ p: extend(base, { kind: "EO", label: `EO ${axis}`, side, moves: sol }), axis });
        }
      }
    }
  }
  eos.sort((a, b) => partialLength(a.p) - partialLength(b.p));

  for (let i = 0; i < eos.length; i++) {
    onProgress?.({ eoDone: i, eoTotal: eos.length, found });
    yield* fromEO(eos[i].p, eos[i].axis);
  }
  onProgress?.({ eoDone: eos.length, eoTotal: eos.length, found });
}

// ---------- DR drill ----------
export interface DrillEO { side: Side; axis: AxisName; moves: number[] }
export interface DrillDR { side: Side; axis: AxisName; moves: number[]; detail: DRDetail; /** EO + DR moves */ total: number }
/** DR case right after the EO, for one DR axis and side. */
export interface DrillCase { side: Side; axis: AxisName; name: string }

const eoPartial = (eo: DrillEO): Partial =>
  extend({ normal: [], inverse: [], steps: [] }, { kind: "EO", label: `EO ${eo.axis}`, side: eo.side, moves: eo.moves });

/** EOs of at most `eoMax` moves on every axis (and on the inverse with NISS), shortest first. */
export function eoCandidates(scramble: number[], eoMax: number, niss: boolean, perAxis = 30): DrillEO[] {
  const T = getTables();
  const out: DrillEO[] = [];
  for (const axis of AXES) {
    const rot = findRotation([[axis, "fb"]]);
    for (const side of (niss ? ["normal", "inverse"] : ["normal"]) as Side[]) {
      for (const moves of runStep(T.eo, scramble, { normal: [], inverse: [], steps: [] }, side, rot, 2, eoMax, perAxis)) {
        out.push({ side, axis, moves });
      }
    }
  }
  return out.sort((a, b) => a.moves.length - b.moves.length);
}

/** Findable DRs after one EO, on both other axes (and the inverse with NISS), shortest first. */
export function drillDRs(scramble: number[], eo: DrillEO, o: { niss: boolean; maxTotal: number; slack: number; limit: number; rzpMax: number }) {
  const T = getTables();
  const p = eoPartial(eo);
  const cases: DrillCase[] = [];
  const drs: DrillDR[] = [];
  for (const axis of AXES) {
    if (axis === eo.axis) continue;
    const rot = findRotation([[axis, "ud"], [eo.axis, "fb"]]);
    const back = invertRotation(rot);
    for (const side of (o.niss ? ["normal", "inverse"] : ["normal"]) as Side[]) {
      const start = fromMoves(rotateMoves(stateMoves(scramble, p, side), rot));
      cases.push({ side, axis, name: drCaseName(start) });
      for (const f of searchFindableDR(T.dr, start, o.slack, o.maxTotal - eo.moves.length, o.limit, o.rzpMax)) {
        const moves = rotateMoves(f.moves, back);
        const total = partialLength(extend(p, { kind: "DR", label: "", side, moves }));
        const family = f.trigger < 0 ? "" : TRIGGERS[f.trigger].family;
        drs.push({ side, axis, moves, detail: drDetail(start, f.moves, moves, f.rzp, f.setup, family, true), total });
      }
    }
  }
  return { cases, drs: drs.sort((a, b) => a.total - b.total) };
}

/** Setup/trigger breakdown of any DR attempt done on one side after an EO. */
export function describeDR(scramble: number[], eo: DrillEO, side: Side, drAxis: AxisName, moves: number[], rzpMax = 3): DRDetail {
  const rot = findRotation([[drAxis, "ud"], [eo.axis, "fb"]]);
  const start = fromMoves(rotateMoves(stateMoves(scramble, eoPartial(eo), side), rot));
  const framed = rotateMoves(moves, rot);
  const d = decomposeDR(framed, rzpMax);
  return drDetail(start, framed, moves, d.rzp, d.setup, d.family, d.findable);
}
