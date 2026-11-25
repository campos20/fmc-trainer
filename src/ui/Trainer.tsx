import { useEffect, useMemo, useState } from "react";
import { applyAlg, eoStats, invertAlg, solvedEdges } from "../core/edges.ts";
import { moveCount, parseNiss, stateAlg } from "../core/niss.ts";
import { CubeViewer } from "./CubeViewer.tsx";
import { StatsPanel } from "./StatsPanel.tsx";
import { HyperParityPanel } from "./HyperParityPanel.tsx";

const DEFAULT_SCRAMBLE = "R' U' F R2 B2 L2 B2 U R2 D2 U R2 D' B2 D' L' R B' R' F' R' B U B R' U' F";
const PAPER_SCRAMBLE = "U' R2 L2 F2 B2 R2 F2 B2 U' B2 R2 L2 U' B2 R2 F2 U2 R2 L2 F2 U2 B2 L2 U F2 B2";

function usePersisted(key: string, initial: string) {
  const [v, setV] = useState(() => localStorage.getItem(key) ?? initial);
  useEffect(() => localStorage.setItem(key, v), [key, v]);
  return [v, setV] as const;
}

function analyse(scramble: string, solution: string) {
  try {
    parseNiss(scramble); // validate (no parentheses expected, but harmless)
    const sol = parseNiss(solution);
    const alg = stateAlg(parseNiss(scramble).normal, sol);
    const inverse = alg ? invertAlg(alg) : "";
    return {
      ok: true as const,
      alg,
      inverse,
      length: (sol.normal ? moveCount(sol.normal) : 0) + (sol.inverse ? moveCount(sol.inverse) : 0),
      normal: eoStats(applyAlg(solvedEdges(), alg)),
      inv: eoStats(applyAlg(solvedEdges(), inverse)),
    };
  } catch (e) {
    return { ok: false as const, error: (e as Error).message };
  }
}

export function Trainer() {
  const [scramble, setScramble] = usePersisted("fmc-trainer:scramble", DEFAULT_SCRAMBLE);
  const [solution, setSolution] = usePersisted("fmc-trainer:solution", "");
  const [side, setSide] = useState<"normal" | "inverse">("normal");
  const [viz, setViz] = useState<"3D" | "2D">("3D");
  const [generating, setGenerating] = useState(false);

  const result = useMemo(() => analyse(scramble, solution), [scramble, solution]);

  async function randomScramble() {
    setGenerating(true);
    try {
      const { randomScrambleForEvent } = await import("cubing/scramble");
      setScramble((await randomScrambleForEvent("333fm")).toString());
      setSolution("");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <>
      <section className="card scramble">
        <label htmlFor="scramble">Scramble</label>
        <textarea id="scramble" value={scramble} onChange={(e) => setScramble(e.target.value)} spellCheck={false} rows={2} />
        <div className="row">
          <button onClick={randomScramble} disabled={generating}>{generating ? "Generating…" : "Random FMC scramble"}</button>
          <button onClick={() => { setScramble(DEFAULT_SCRAMBLE); setSolution(""); }}>Example</button>
          <button onClick={() => { setScramble(PAPER_SCRAMBLE); setSolution(""); }} title="DR scramble from the Hyper-Parity paper">
            Hyper-parity example (DR)
          </button>
        </div>
        <label htmlFor="solution" className="spaced">
          Solution so far <span className="muted">— NISS: moves in parentheses go on the inverse, e.g. <code>R U (F' D)</code></span>
        </label>
        <textarea id="solution" value={solution} onChange={(e) => setSolution(e.target.value)} spellCheck={false} rows={2}
          placeholder="e.g. F R (D' R2)  // comments after // are ignored" />
        <div className="row">
          {result.ok && <span className="muted">{result.length} moves</span>}
          <button onClick={() => setSolution("")} disabled={!solution}>Clear solution</button>
        </div>
        {!result.ok && <p className="error">{result.error}</p>}
      </section>

      {result.ok && (
        <div className="grid">
          <section className="card viewer">
            <div className="row">
              <div className="toggle">
                <button className={side === "normal" ? "on" : ""} onClick={() => setSide("normal")}>Normal</button>
                <button className={side === "inverse" ? "on" : ""} onClick={() => setSide("inverse")}>Inverse</button>
              </div>
              <div className="toggle">
                <button className={viz === "3D" ? "on" : ""} onClick={() => setViz("3D")}>3D</button>
                <button className={viz === "2D" ? "on" : ""} onClick={() => setViz("2D")}>2D</button>
              </div>
            </div>
            <CubeViewer alg={side === "normal" ? result.alg : result.inverse} visualization={viz} />
            <div className="muted small">
              Current state: scramble{solution.trim() ? " + solution" : ""}. Inverse: <code>{result.inverse || "—"}</code>
            </div>
          </section>
          <div className="stacks">
            <HyperParityPanel alg={result.alg} />
            <StatsPanel title="Bad edges — normal" stats={result.normal} />
            <StatsPanel title="Bad edges — inverse" stats={result.inv} />
          </div>
        </div>
      )}
    </>
  );
}
