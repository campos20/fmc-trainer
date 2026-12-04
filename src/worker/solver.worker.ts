/// <reference lib="webworker" />
import { formatMoves, parseMoves } from "../core/cubie.ts";
import { getTables, solve, startStage, type Start } from "../core/solver.ts";
import { parseNiss } from "../core/niss.ts";
import type { SolutionDTO, SolveMessage, SolveRequest } from "./protocol.ts";

const post = (m: SolveMessage) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

self.onmessage = (e: MessageEvent<SolveRequest>) => {
  const t0 = performance.now();
  try {
    const scramble = parseMoves(e.data.scramble);
    post({ type: "progress", phase: "tables", eoDone: 0, eoTotal: 0, found: 0 });
    getTables();
    let start: Start | undefined;
    if (e.data.start?.trim()) {
      const n = parseNiss(e.data.start);
      start = { normal: parseMoves(n.normal), inverse: parseMoves(n.inverse) };
      const st = startStage(scramble, start);
      post({ type: "start", stage: st.stage === "EO" || st.stage === "DR" ? `${st.stage} ${st.axes.join(", ")}` : st.stage === "none" ? "no EO yet" : st.stage });
    }
    let batch: SolutionDTO[] = [];
    let last = performance.now();
    let id = 0;
    const flush = () => { if (batch.length) { post({ type: "solutions", items: batch }); batch = []; } };
    for (const sol of solve(scramble, e.data.options, (p) => post({ type: "progress", phase: "search", ...p }), start)) {
      const steps = sol.steps.map((st, i) => ({
        kind: st.kind, label: st.label, case: st.case, side: st.side, moves: formatMoves(st.moves), count: st.moves.length, total: sol.totals[i], detail: st.detail,
      }));
      // group by EO + DR; when the start already has the DR, by HTR
      const kinds = sol.steps.map((s) => s.kind);
      const drIdx = kinds.includes("DR") ? kinds.indexOf("DR") : kinds.includes("HTR") ? kinds.indexOf("HTR") : kinds.length - 1;
      const drKey = steps.slice(0, drIdx + 1).map((s) => `${s.side}:${s.moves}`).join("|");
      batch.push({ id: id++, moves: formatMoves(sol.moves), length: sol.moves.length, steps, drKey, drCase: sol.drCase });
      if (performance.now() - last > 150) { flush(); last = performance.now(); }
    }
    flush();
    post({ type: "done", ms: Math.round(performance.now() - t0), found: id });
  } catch (err) {
    post({ type: "error", message: (err as Error).message });
  }
};
