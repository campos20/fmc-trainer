// NISS notation: moves inside parentheses are applied on the inverse scramble.
// "R U (F' D) L2" -> normal "R U L2", inverse "F' D".
// The resulting state is:  invert(inverse) · scramble · normal

import { invertAlg, parseAlg } from "./edges.ts";

export interface NissSolution { normal: string; inverse: string }

export function parseNiss(text: string): NissSolution {
  const normal: string[] = [];
  const inverse: string[] = [];
  let depth = 0;
  // "//" starts a comment until end of line
  const clean = text.replace(/\/\/[^\n]*/g, " ");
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
