// Hyper-parity lab: build datasets of DR states with their case on the
// normal and inverse side, for looking for patterns.

import { hyperParityOf, type HyperParity } from "./hyperparity.ts";
import { kinneyCase } from "./notation.ts";
import { parseNiss, stateAlg } from "./niss.ts";
import type { DRAxis } from "./cube.ts";

export interface LabRecord {
  id: number;
  source: "random" | "pasted";
  /** what the user gave (or the generated moves) */
  input: string;
  /** moves from solved to the DR state */
  alg: string;
  axis: DRAxis;
  normal: HyperParity;
  inverse: HyperParity;
}

const DR_MOVES = ["U", "U'", "U2", "D", "D'", "D2", "R2", "L2", "F2", "B2"];

/** A random DR-UD state as a random walk in ⟨U, D, R2, L2, F2, B2⟩ (no two moves in a row on the same face). */
export function randomDRAlg(length = 60, rand: () => number = Math.random): string {
  const out: string[] = [];
  let lastFace = "";
  while (out.length < length) {
    const m = DR_MOVES[Math.floor(rand() * DR_MOVES.length)];
    if (m[0] === lastFace) continue;
    out.push(m);
    lastFace = m[0];
  }
  return out.join(" ");
}

export function generateRandom(count: number, startId = 1): LabRecord[] {
  const out: LabRecord[] = [];
  for (let i = 0; i < count; i++) {
    const alg = randomDRAlg();
    const [r] = hyperParityOf(alg);
    out.push({ id: startId + i, source: "random", input: alg, alg, axis: r.axis, ...pick(r) });
  }
  return out;
}

const pick = (r: { normal: HyperParity; inverse: HyperParity }) => ({ normal: r.normal, inverse: r.inverse });

/** Records saved before subcases existed: classify them again from their moves. */
export function upgradeRecords(records: LabRecord[]): LabRecord[] {
  const old = (h: HyperParity) => h.sub === undefined && ["4a4a", "4b4b", "4c2c"].includes(h.ud + h.fb);
  return records.map((r) => {
    if (!old(r.normal) && !old(r.inverse)) return r;
    const now = hyperParityOf(r.alg).find((x) => x.axis === r.axis);
    return now ? { ...r, ...pick(now) } : r;
  });
}

export interface PasteResult { records: LabRecord[]; errors: { line: number; text: string; error: string }[] }

/**
 * One DR state per line: `scramble | solution` (solution may use NISS
 * parentheses), or just a move sequence. Text after `//` is ignored.
 */
export function parseLines(text: string, startId = 1): PasteResult {
  const records: LabRecord[] = [];
  const errors: PasteResult["errors"] = [];
  text.split("\n").forEach((raw, i) => {
    const line = raw.replace(/\/\/.*$/, "").trim();
    if (!line) return;
    try {
      const [scr, sol = ""] = line.split("|");
      const alg = stateAlg(parseNiss(scr).normal, parseNiss(sol));
      const results = hyperParityOf(alg);
      if (!results.length) throw new Error("not in DR on any axis");
      const r = results[0];
      records.push({ id: startId + records.length, source: "pasted", input: raw.trim(), alg, axis: r.axis, ...pick(r) });
    } catch (e) {
      errors.push({ line: i + 1, text: raw.trim(), error: (e as Error).message });
    }
  });
  return { records, errors };
}

export function toCSV(records: LabRecord[]): string {
  const cols = ["id", "source", "axis", "input", "alg"];
  const side = ["name", "fb", "ud", "parity", "qt", "htrUpToRotation", "dCorners", "fbBadCorners"] as const;
  const header = [...cols, ...side.map((c) => `normal_${c}`), ...side.map((c) => `inverse_${c}`), "normal_kinney", "inverse_kinney"];
  const esc = (v: unknown) => {
    const s = Array.isArray(v) ? v.join(" ") : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = records.map((r) => [
    r.id, r.source, r.axis, r.input, r.alg,
    ...side.map((c) => r.normal[c]),
    ...side.map((c) => r.inverse[c]),
    kinneyCase(r.normal), kinneyCase(r.inverse),
  ].map(esc).join(","));
  return [header.join(","), ...rows].join("\n");
}
