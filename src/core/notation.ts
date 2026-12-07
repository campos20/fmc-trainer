// The two notations for the hyper-parity case of a DR state.
//   mcneill: FB label + QT, e.g. "4b2" (Chong Wen; used in the current Hyper-Parity paper. The id "mcneill" is kept because it is saved in localStorage)
//   kinney:  UD state, FB state, subcase, e.g. "B/B 1 (2QT)" (Rodney Kinney's first version,
//            "Bars/Bars (2QT)", abbreviated to initials)
// They are not a renaming of each other: one name in either can be several in the other.

import type { FBLabel, HyperParity, Subcase, TetradLabel } from "./hyperparity.ts";

export type Notation = "mcneill" | "kinney";
export const NOTATIONS: Notation[] = ["mcneill", "kinney"];

/** One case, written in every notation. */
export type CaseNames = Record<Notation, string>;

/** Every label either axis can have (0c/2c are FB only, 4c/4d are UD only). */
const KINNEY_UD: Record<TetradLabel, string> = { "4d": "SL", "4a": "S", "4b": "B", "4c": "BS" };
const KINNEY_FB: Record<FBLabel, string> = { "0c": "S", "4a": "OF", "4b": "B", "2c": "OB", "4c": "4c", "4d": "4d" };

export const udName = (ud: TetradLabel, n: Notation) => (n === "kinney" ? KINNEY_UD[ud] : ud);
export const fbName = (fb: FBLabel, n: Notation) => (n === "kinney" ? KINNEY_FB[fb] : fb);

/** Kinney's case, abbreviated, without the QT, e.g. "BS/OB 1" or "SL/OF". */
export const kinneyCase = (h: { ud: TetradLabel; fb: FBLabel; sub?: Subcase }) =>
  `${KINNEY_UD[h.ud]}/${KINNEY_FB[h.fb]}${h.sub ? ` ${h.sub}` : ""}`;

export const caseNames = (h: HyperParity): CaseNames => ({ mcneill: h.name, kinney: `${kinneyCase(h)} (${h.qt}QT)` });
export const caseName = (h: HyperParity, n: Notation) => caseNames(h)[n];
