import type { DRDetail, DrillCase, SolveOptions } from "../core/solver.ts";
import type { AxisName } from "../core/cubie.ts";
import type { CaseNames } from "../core/notation.ts";
import type { HyperParity } from "../core/hyperparity.ts";

export interface SolveRequest {
  scramble: string;
  options: SolveOptions;
  /** moves already found, in NISS notation: every solution starts with them */
  start?: string;
}

export interface StepDTO {
  kind: "Start" | "EO" | "DR" | "HTR" | "Finish";
  label: string;
  /** the case this step leaves, in each notation: EO → "6e7c", DR → "4b2" */
  case?: CaseNames;
  side: "normal" | "inverse";
  moves: string;
  count: number;
  /** move count of the skeleton after this step */
  total: number;
  /** DR only: case after EO, setup moves and triggers */
  detail?: DRDetail;
}

export interface SolutionDTO {
  id: number;
  moves: string;
  length: number;
  steps: StepDTO[];
  /** EO + DR skeleton, used to group solutions that share a DR */
  drKey: string;
  /** hyper-parity case of the DR state (normal and inverse) */
  drCase?: { normal: HyperParity; inverse: HyperParity };
}

export type SolveMessage =
  | { type: "progress"; eoDone: number; eoTotal: number; found: number; phase: "tables" | "search" }
  | { type: "solutions"; items: SolutionDTO[] }
  /** the step the start has reached, e.g. "DR ud" */
  | { type: "start"; stage: string }
  | { type: "done"; ms: number; found: number }
  | { type: "error"; message: string };

// ---------- DR drill ----------
export interface DrillRequest {
  scramble: string;
  eoMax: number;
  /** skip EOs shorter than this (0-move EOs teach little) */
  minEO: number;
  /** EO + DR at most */
  maxTotal: number;
  niss: boolean;
  /** RZP moves before setup + trigger */
  rzpMax: number;
}
export interface DrillEODTO { side: "normal" | "inverse"; axis: AxisName; moves: string }
export interface DrillDRDTO {
  side: "normal" | "inverse";
  axis: AxisName;
  moves: string;
  detail: DRDetail;
  total: number;
  normal?: HyperParity;
  inverse?: HyperParity;
}
export type DrillMessage =
  | { type: "drill"; scramble: string; eo: DrillEODTO; cases: DrillCase[]; drs: DrillDRDTO[] }
  | { type: "none" }
  | { type: "error"; message: string };
