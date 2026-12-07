// NISS notation: moves inside parentheses are applied on the inverse scramble.
// "R U (F' D) L2" -> normal "R U L2", inverse "F' D".
// The resulting state is:  invert(inverse) · scramble · normal

import { invertAlg, parseAlg } from "./edges.ts";
import type { CaseNames, Notation } from "./notation.ts";

export interface NissSolution { normal: string; inverse: string }

export function parseNiss(text: string): NissSolution {
  const normal: string[] = [];
  const inverse: string[] = [];
  let depth = 0;
  // "//" starts a comment until end of line; "[", "]" and "|" only mark DR parts (RZP | setup [trigger])
  const clean = text.replace(/\/\/[^\n]*/g, " ").replace(/[[\]|]/g, " ");
  for (const tok of clean.replace(/[()]/g, (p) => ` ${p} `).split(/\s+/).filter(Boolean)) {
    if (tok === "(") { if (depth++) throw new Error("Nested parentheses are not allowed"); continue; }
    if (tok === ")") { if (!depth--) throw new Error("Unbalanced ')'"); continue; }
    parseAlg(tok); // validates
    (depth ? inverse : normal).push(tok);
  }
  if (depth) throw new Error("Missing ')'");
  return { normal: normal.join(" "), inverse: inverse.join(" ") };
}

/** Moves taking a solved cube to the current state: invert(inverse) + scramble + normal. */
export function stateAlg(scramble: string, sol: NissSolution): string {
  return [sol.inverse ? invertAlg(sol.inverse) : "", scramble, sol.normal].filter((x) => x.trim()).join(" ");
}

export const moveCount = (alg: string) => parseAlg(alg).length;

export interface SkeletonStep {
  side: "normal" | "inverse"; moves: string; label: string; case?: CaseNames; count: number; total: number;
  detail?: { cases: string[]; family: string; findable?: boolean; text?: string };
}

/** Skeleton in NISS notation, one step per line with a comment, e.g. "(F' L2 B') // EO fb 6e7c (3/3)". */
export function skeletonText(steps: SkeletonStep[], notation: Notation = "wen"): string {
  return steps
    .map((s) => {
      const body = s.side === "inverse" && s.moves ? `(${s.moves})` : s.moves;
      const name = s.case ? `${s.label} ${s.case[notation]}` : s.label;
      const note = s.detail ? ` · ${s.detail.cases.join(" > ")}${s.detail.family ? `, ${s.detail.family} trigger` : ""}` : "";
      return `${body} // ${name}${note} (${s.count}/${s.total})`.trim();
    })
    .join("\n");
}

/** Skeleton as the solution table shows it, one step per line, e.g.
 * "(L2 F' B2 [D' R2 D']) // DR fb 0c2 · 2e4c · R F2 R 6/10". Loads back with parseNiss. */
export function copyText(steps: SkeletonStep[], notation: Notation = "wen"): string {
  return steps
    .map((s) => {
      const m = s.detail?.text ?? s.moves;
      const body = s.side === "inverse" && m ? `(${m})` : m;
      const name = s.case ? `${s.label} ${s.case[notation]}` : s.label;
      const d = s.detail;
      const note = d ? ` · ${d.cases.join(" > ")}${d.family ? ` · ${d.family}` : ""}${d.findable === false ? " · not findable" : ""}` : "";
      return `${body} // ${name}${note} ${s.count}/${s.total}`.trim();
    })
    .join("\n");
}
