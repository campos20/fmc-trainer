/// <reference lib="webworker" />
// Picks an EO for a scramble and lists the findable DRs after it.
import { formatMoves, invertMoves, parseMoves } from "../core/cubie.ts";
import { drillDRs, eoCandidates, getTables, type DrillEO } from "../core/solver.ts";
import { hyperParityOf } from "../core/hyperparity.ts";
import type { DrillMessage, DrillRequest } from "./protocol.ts";

const post = (m: DrillMessage) => (self as unknown as DedicatedWorkerGlobalScope).postMessage(m);

self.onmessage = (e: MessageEvent<DrillRequest>) => {
  try {
    const { scramble, eoMax, minEO, maxTotal, niss, rzpMax } = e.data;
    const sc = parseMoves(scramble);
    getTables();
    const eos = eoCandidates(sc, eoMax, niss).filter((x) => x.moves.length >= minEO);
    // random order, so drills do not always start from the shortest EO
    for (let i = eos.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [eos[i], eos[j]] = [eos[j], eos[i]]; }
    for (const eo of eos) {
      const { cases, drs } = drillDRs(sc, eo, { niss, maxTotal, slack: 3, limit: 60, rzpMax });
      if (!drs.length) continue;
      post({
        type: "drill",
        scramble,
        eo: dto(eo),
        cases,
        drs: drs.map((d) => {
          const normal = [...(eo.side === "normal" ? eo.moves : []), ...(d.side === "normal" ? d.moves : [])];
          const inverse = [...(eo.side === "inverse" ? eo.moves : []), ...(d.side === "inverse" ? d.moves : [])];
          const [hp] = hyperParityOf(formatMoves([...invertMoves(inverse), ...sc, ...normal]));
          return { side: d.side, axis: d.axis, moves: formatMoves(d.moves), detail: d.detail, total: d.total, normal: hp?.normal, inverse: hp?.inverse };
        }),
      });
      return;
    }
    post({ type: "none" });
  } catch (err) {
    post({ type: "error", message: (err as Error).message });
  }
};

const dto = (eo: DrillEO) => ({ side: eo.side, axis: eo.axis, moves: formatMoves(eo.moves) });
