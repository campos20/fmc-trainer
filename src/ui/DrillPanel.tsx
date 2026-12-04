import { useEffect, useMemo, useRef, useState } from "react";
import { cancel, parseMoves, type AxisName } from "../core/cubie.ts";
import { describeDR, type DRDetail } from "../core/solver.ts";
import { hyperParityOf, type HyperParity } from "../core/hyperparity.ts";
import { invertAlg } from "../core/edges.ts";
import { caseName, caseNames } from "../core/notation.ts";
import { useNotation } from "./notation.ts";
import { parseNiss, skeletonText, stateAlg } from "../core/niss.ts";
import type { DrillMessage, DrillRequest } from "../worker/protocol.ts";
import { CubeViewer } from "./CubeViewer.tsx";

type Drill = Extract<DrillMessage, { type: "drill" }>;
type Settings = Omit<DrillRequest, "scramble">;

const DEFAULTS: Settings = { eoMax: 5, minEO: 2, maxTotal: 13, niss: true, rzpMax: 3 };
const AXIS_OF: Record<string, AxisName> = { UD: "ud", FB: "fb", LR: "rl" };
const wrap = (side: "normal" | "inverse", moves: string) => (side === "inverse" && moves ? `(${moves})` : moves);

interface Attempt {
  text: string;
  error?: string;
  dr?: { axis: AxisName; total: number; normal: HyperParity; inverse: HyperParity; detail?: DRDetail; better: number };
  total?: number;
}

interface HistoryItem { at: number; scramble: string; best: number; yours?: number; yourQT?: number }

function loadJSON<T>(key: string, fallback: T): T {
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(key) ?? "") }; } catch { return fallback; }
}

export function DrillPanel({ onOpen }: { onOpen: (scramble: string, solution: string) => void }) {
  const notation = useNotation();
  const [settings, setSettings] = useState<Settings>(() => loadJSON("fmc-trainer:drill-settings", DEFAULTS));
  const [ownScramble, setOwnScramble] = useState("");
  const [drill, setDrill] = useState<Drill | null>(null);
  const [status, setStatus] = useState("");
  const [busy, setBusy] = useState(false);
  const [attempt, setAttempt] = useState("");
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [filter, setFilter] = useState<string | null>(null); // "side:axis"
  const [viz, setViz] = useState<"3D" | "2D">("3D");
  const [history, setHistory] = useState<HistoryItem[]>(() => {
    try { return JSON.parse(localStorage.getItem("fmc-trainer:drill-history") ?? "[]"); } catch { return []; }
  });
  const worker = useRef<Worker | null>(null);

  useEffect(() => localStorage.setItem("fmc-trainer:drill-settings", JSON.stringify(settings)), [settings]);
  useEffect(() => localStorage.setItem("fmc-trainer:drill-history", JSON.stringify(history.slice(-200))), [history]);
  useEffect(() => () => worker.current?.terminate(), []);

  function ask(req: DrillRequest): Promise<DrillMessage> {
    // one worker for the whole page: the tables are built once
    worker.current ??= new Worker(new URL("../worker/drill.worker.ts", import.meta.url), { type: "module" });
    const w = worker.current;
    return new Promise((resolve) => {
      w.onmessage = (e: MessageEvent<DrillMessage>) => resolve(e.data);
      w.postMessage(req);
    });
  }

  async function newDrill() {
    setBusy(true);
    setStatus("Looking for an EO with findable DRs…");
    try {
      const own = ownScramble.trim();
      for (let tries = 0; tries < (own ? 1 : 6); tries++) {
        let scramble = own;
        if (!own) {
          const { randomScrambleForEvent } = await import("cubing/scramble");
          scramble = (await randomScrambleForEvent("333fm")).toString();
        }
        const m = await ask({ scramble, ...settings });
        if (m.type === "error") { setStatus(`Error: ${m.message}`); return; }
        if (m.type === "drill") {
          setDrill(m);
          setAttempts([]);
          setAttempt("");
          setRevealed(false);
          setFilter(null);
          setStatus("");
          return;
        }
      }
      setStatus(own
        ? "No EO in range has a findable DR within the move limit for this scramble: raise the limits."
        : "No drill found in 6 scrambles: raise the limits.");
    } finally {
      setBusy(false);
    }
  }

  const eoText = drill ? wrap(drill.eo.side, drill.eo.moves) : "";
  const afterEO = useMemo(() => {
    if (!drill) return null;
    const alg = stateAlg(drill.scramble, parseNiss(eoText));
    return { alg, inverse: alg ? invertAlg(alg) : "" };
  }, [drill, eoText]);
  const best = drill ? Math.min(...drill.drs.map((d) => d.total)) : 0;

  function check() {
    if (!drill || !attempt.trim()) return;
    const a: Attempt = { text: attempt.trim() };
    try {
      const own = parseNiss(attempt);
      const sol = parseNiss(`${eoText} ${attempt}`);
      a.total = cancel(parseMoves(sol.normal)).length + cancel(parseMoves(sol.inverse)).length;
      const hp = hyperParityOf(stateAlg(drill.scramble, sol)).find((r) => AXIS_OF[r.axis] !== drill.eo.axis);
      if (hp) {
        const axis = AXIS_OF[hp.axis];
        const side = own.normal && !own.inverse ? "normal" : own.inverse && !own.normal ? "inverse" : null;
        const detail = side ? describeDR(parseMoves(drill.scramble), { side: drill.eo.side, axis: drill.eo.axis, moves: parseMoves(drill.eo.moves) }, side, axis, parseMoves(side === "normal" ? own.normal : own.inverse), settings.rzpMax) : undefined;
        const qt = hp.normal.qt;
        const better = drill.drs.filter((d) => d.total < a.total! || (d.total === a.total && (d.normal?.qt ?? 9) < qt)).length;
        a.dr = { axis, total: a.total, normal: hp.normal, inverse: hp.inverse, detail, better };
        setHistory((h) => [...h, { at: Date.now(), scramble: drill.scramble, best, yours: a.total, yourQT: qt }]);
      }
    } catch (e) {
      a.error = (e as Error).message;
    }
    setAttempts((xs) => [a, ...xs]);
  }

  function reveal() {
    if (!drill) return;
    if (!revealed && !attempts.some((a) => a.dr)) setHistory((h) => [...h, { at: Date.now(), scramble: drill.scramble, best }]);
    setRevealed(true);
  }

  const shownDRs = useMemo(() => {
    if (!drill) return [];
    return drill.drs
      .filter((d) => !filter || filter === `${d.side}:${d.axis}`)
      .sort((a, b) => a.total - b.total || (a.normal?.qt ?? 9) - (b.normal?.qt ?? 9));
  }, [drill, filter]);

  const solved = history.filter((h) => h.yours !== undefined);
  const recent = solved.slice(-20);
  const num = (k: keyof Settings, min: number, max: number) => (
    <input type="number" min={min} max={max} value={settings[k] as number}
      onChange={(e) => setSettings({ ...settings, [k]: Math.max(min, Math.min(max, +e.target.value)) })} />
  );

  return (
    <>
      <section className="card">
        <div className="row">
          <h2 className="inline">DR drill</h2>
          <span className="muted small">You get a scramble and an EO. Find a DR, then compare with the findable DRs.</span>
        </div>
        <div className="row small">
          <label>EO of {num("minEO", 0, 7)} to {num("eoMax", 1, 7)} moves</label>
          <label>EO + DR at most {num("maxTotal", 6, 20)}</label>
          <label>RZP at most {num("rzpMax", 0, 5)} moves</label>
          <label><input type="checkbox" checked={settings.niss} onChange={(e) => setSettings({ ...settings, niss: e.target.checked })} /> NISS</label>
        </div>
        <div className="row">
          <input className="grow" placeholder="Scramble (leave empty for a random FMC scramble)" value={ownScramble}
            onChange={(e) => setOwnScramble(e.target.value)} spellCheck={false} />
          <button className="primary" onClick={newDrill} disabled={busy}>{busy ? "Working…" : drill ? "Next drill" : "Start drill"}</button>
          <span className="muted small">{status}</span>
        </div>
        {solved.length > 0 && (
          <div className="row small muted">
            {solved.length} DRs found in {history.length} drills ·
            last {recent.length}: average {avg(recent.map((h) => h.yours!))} moves vs best {avg(recent.map((h) => h.best))},
            average QT {avg(recent.map((h) => h.yourQT!))}
            <button className="link" onClick={() => setHistory([])}>reset</button>
          </div>
        )}
      </section>

      {drill && afterEO && (
        <>
          <section className="card">
            <div className="drill-head">
              <div>
                <div className="small muted">Scramble</div>
                <code>{drill.scramble}</code>
                <div className="small muted spaced">EO ({drill.eo.side})</div>
                <code className="big">{eoText || "(already oriented)"}</code> <span className="muted">// EO {drill.eo.axis} ({parseMoves(drill.eo.moves).length})</span>
              </div>
              <table className="cases">
                <thead>
                  <tr><th>After EO</th>{[...new Set(drill.cases.map((c) => c.axis))].map((ax) => <th key={ax}>DR {ax}</th>)}</tr>
                </thead>
                <tbody>
                  {(["normal", "inverse"] as const).filter((s) => drill.cases.some((c) => c.side === s)).map((side) => (
                    <tr key={side}>
                      <th>{side}</th>
                      {drill.cases.filter((c) => c.side === side).map((c) => {
                        const key = `${c.side}:${c.axis}`;
                        const n = drill.drs.filter((d) => `${d.side}:${d.axis}` === key).length;
                        return (
                          <td key={key}>
                            <b>{c.name}</b>
                            {revealed && (
                              <button className={`chip ${filter === key ? "on" : ""}`} onClick={() => setFilter(filter === key ? null : key)}>
                                {n} DR{n === 1 ? "" : "s"}
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="row">
              <input className="grow mono" placeholder="Your DR, e.g. U2 F2 R U2 R'   or on the inverse: (U2 F2 R U2 R')" value={attempt}
                onChange={(e) => setAttempt(e.target.value)} onKeyDown={(e) => e.key === "Enter" && check()} spellCheck={false} />
              <button className="primary" onClick={check} disabled={!attempt.trim()}>Check</button>
              <button onClick={reveal} disabled={revealed}>Show findable DRs</button>
            </div>
            {attempts.length > 0 && (
              <ul className="attempts">
                {attempts.map((a, i) => (
                  <li key={i}>
                    <code>{a.text}</code>{" "}
                    {a.error ? <span className="error">{a.error}</span>
                      : a.dr ? (
                        <span>
                          ✓ DR {a.dr.axis} · EO + DR <b>{a.dr.total}</b> moves · case <b>{caseName(a.dr.normal, notation)}</b> / inv <b>{caseName(a.dr.inverse, notation)}</b> (QT {a.dr.normal.qt})
                          {a.dr.detail && (
                            <span className="muted"> · {a.dr.detail.cases.join(" > ")} · {a.dr.detail.text}
                              {a.dr.detail.findable ? <> · {a.dr.detail.family}</> : <> · <i>not in the findable pattern</i></>}
                            </span>
                          )}
                          {" · "}{a.dr.better === 0 ? <b>as good as any findable DR listed</b> : <>{a.dr.better} findable DR{a.dr.better === 1 ? " is" : "s are"} better (best {best})</>}
                        </span>
                      )
                      : <span className="muted">not DR yet ({a.total} moves after EO + attempt)</span>}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {revealed && (
            <section className="card">
              <div className="row">
                <h2 className="inline">Findable DRs after this EO</h2>
                <span className="muted small">{shownDRs.length} shown, sorted by EO + DR moves, then QT. Click a case above to filter.</span>
              </div>
              <div className="scroll">
              <table className="drills">
                <thead>
                  <tr><th>EO+DR</th><th>DR: RZP | setup [trigger]</th><th>On</th><th>Cases</th><th>Trigger</th><th>DR case</th><th></th></tr>
                </thead>
                <tbody>
                  {shownDRs.map((d, i) => (
                    <tr key={i}>
                      <td className="num">{d.total}</td>
                      <td><code>{wrap(d.side, d.detail.text)}</code></td>
                      <td className="small">{d.axis} {d.side === "inverse" ? "(inv)" : ""}</td>
                      <td className="small">{d.detail.cases.join(" > ")}</td>
                      <td className="small">{d.detail.family || "—"}</td>
                      <td className="small nowrap">{d.normal && <><b>{caseName(d.normal, notation)}</b> / inv <b>{d.inverse && caseName(d.inverse, notation)}</b></>}</td>
                      <td>
                        <button className="link" onClick={() => onOpen(drill.scramble, skeletonText([
                          { side: drill.eo.side, moves: drill.eo.moves, label: `EO ${drill.eo.axis}`, case: { mcneill: d.detail.cases[0], kinney: d.detail.cases[0] }, count: parseMoves(drill.eo.moves).length, total: parseMoves(drill.eo.moves).length },
                          { side: d.side, moves: d.moves, label: `DR ${d.axis}`, case: d.normal && caseNames(d.normal), count: parseMoves(d.moves).length, total: d.total, detail: d.detail },
                        ], notation))}>open in trainer</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            </section>
          )}

          <div className="row side-controls">
            <div className="toggle">
              <button className={viz === "3D" ? "on" : ""} onClick={() => setViz("3D")}>3D</button>
              <button className={viz === "2D" ? "on" : ""} onClick={() => setViz("2D")}>2D</button>
            </div>
            <span className="muted small">State after the EO</span>
          </div>
          <section className="card side-row">
            <div className="side-head"><h2>Normal</h2></div>
            <CubeViewer alg={afterEO.alg} visualization={viz} />
          </section>
          <section className="card side-row">
            <div className="side-head"><h2>Inverse</h2></div>
            <CubeViewer alg={afterEO.inverse} visualization={viz} />
          </section>
        </>
      )}
    </>
  );
}

const avg = (xs: number[]) => (xs.length ? (xs.reduce((a, b) => a + b, 0) / xs.length).toFixed(1) : "–");
