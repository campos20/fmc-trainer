import { useEffect, useMemo, useRef, useState } from "react";
import { DEFAULT_OPTIONS, type SolveOptions } from "../core/solver.ts";
import type { SolutionDTO, SolveMessage, StepDTO } from "../worker/protocol.ts";
import { caseName } from "../core/notation.ts";
import { useNotation } from "./notation.ts";
import { copyText, skeletonText } from "../core/niss.ts";

const PAGE = 50;

type SortMode = "length" | "dr";
const drStep = (s: SolutionDTO) => s.steps.find((st) => st.kind === "DR");
const eoDrLength = (s: SolutionDTO) => drStep(s)?.total ?? 99;
const drQT = (s: SolutionDTO) => s.drCase?.normal.qt ?? 9;

function DRTag({ st }: { st: StepDTO }) {
  if (!st.detail) return null;
  const d = st.detail;
  return (
    <>
      {d.cases.join(" > ")}
      {d.family && <> · {d.family}</>}
      {!d.findable && (
        <>
          {" "}
          · <i>not findable</i>
        </>
      )}
    </>
  );
}

/** `start` is the "solution so far" text (NISS notation); with `fromStart`, every solution begins with it. */
export function SolverPanel({
  scramble,
  start,
  onLoad,
}: {
  scramble: string;
  start: string;
  onLoad: (text: string) => void;
}) {
  const notation = useNotation();
  const [opts, setOpts] = useState<SolveOptions>(DEFAULT_OPTIONS);
  const [sortMode, setSortMode] = useState<SortMode>("dr");
  const [maxDrQT, setMaxDrQT] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [status, setStatus] = useState("");
  const [solutions, setSolutions] = useState<SolutionDTO[]>([]);
  const [onePerDR, setOnePerDR] = useState(true);
  const [lengthFilter, setLengthFilter] = useState<number | null>(null);
  const [shown, setShown] = useState(PAGE);
  const [open, setOpen] = useState<number | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [copied, setCopied] = useState<number | null>(null);
  const [fromStart, setFromStart] = useState(false);
  const [startStage, setStartStage] = useState("");
  const worker = useRef<Worker | null>(null);
  const solvedFor = useRef("");

  useEffect(() => () => worker.current?.terminate(), []);

  function stop() {
    worker.current?.terminate();
    worker.current = null;
    setRunning(false);
  }

  function run() {
    stop();
    setSolutions([]);
    setOpen(null);
    setShown(PAGE);
    setLengthFilter(null);
    setRunning(true);
    const useStart = fromStart && start.trim() !== "";
    solvedFor.current = useStart ? `${scramble}|${start}` : scramble;
    setStartStage("");
    const w = new Worker(
      new URL("../worker/solver.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.current = w;
    w.onmessage = (e: MessageEvent<SolveMessage>) => {
      const m = e.data;
      if (m.type === "progress") {
        setStatus(
          m.phase === "tables"
            ? "Building tables (first run only)…"
            : `Searching… EO ${m.eoDone}/${m.eoTotal}, ${m.found} solutions`,
        );
      } else if (m.type === "start") {
        setStartStage(m.stage);
      } else if (m.type === "solutions") {
        setSolutions((prev) => [...prev, ...m.items]);
      } else if (m.type === "done") {
        setStatus(`${m.found} solutions in ${(m.ms / 1000).toFixed(1)} s`);
        setRunning(false);
        w.terminate();
      } else {
        setStatus(`Error: ${m.message}`);
        setRunning(false);
        w.terminate();
      }
    };
    w.postMessage({
      scramble,
      options: opts,
      start: useStart ? start : undefined,
    });
  }

  const sorted = useMemo(
    () =>
      [...solutions].sort((a, b) =>
        sortMode === "dr"
          ? eoDrLength(a) - eoDrLength(b) ||
            drQT(a) - drQT(b) ||
            a.length - b.length ||
            a.id - b.id
          : a.length - b.length || a.id - b.id,
      ),
    [solutions, sortMode],
  );
  const byLength = useMemo(() => {
    const m = new Map<number, number>();
    for (const s of sorted) m.set(s.length, (m.get(s.length) ?? 0) + 1);
    return [...m].sort((a, b) => a[0] - b[0]);
  }, [sorted]);
  const visible = useMemo(() => {
    const seen = new Set<string>();
    return sorted.filter((s) => {
      if (lengthFilter !== null && s.length !== lengthFilter) return false;
      if (maxDrQT !== null && drQT(s) > maxDrQT) return false;
      if (!onePerDR) return true;
      if (seen.has(s.drKey)) return false;
      seen.add(s.drKey);
      return true;
    });
  }, [sorted, onePerDR, lengthFilter, maxDrQT]);

  const hasStart = start.trim() !== "";
  const stale =
    solutions.length > 0 &&
    solvedFor.current !==
      (fromStart && hasStart ? `${scramble}|${start}` : scramble);
  const fd = opts.findable;
  const setFd = (patch: Partial<SolveOptions["findable"]>) =>
    setOpts({ ...opts, findable: { ...fd, ...patch } });
  const num = (v: number, set: (n: number) => void, min = 0, max = 40) => (
    <input
      type="number"
      min={min}
      max={max}
      value={v}
      onChange={(e) => set(Math.max(min, Math.min(max, +e.target.value)))}
    />
  );

  return (
    <section className="card solver">
      <div className="row">
        <h2 className="inline">Solutions</h2>
        <span className="seg small">
          <button
            className={fd.on ? "on" : ""}
            onClick={() => setFd({ on: true })}
            title="EO of a few moves, DR = setup moves + triggers"
          >
            Findable
          </button>
          <button
            className={fd.on ? "" : "on"}
            onClick={() => setFd({ on: false })}
            title="Shortest steps, any moves"
          >
            Any moves
          </button>
        </span>
        <label className="small">
          Max length{" "}
          {num(
            opts.maxLength,
            (n) => setOpts({ ...opts, maxLength: n }),
            10,
            40,
          )}
        </label>
        <label className="small">
          <input
            type="checkbox"
            checked={opts.niss}
            onChange={(e) => setOpts({ ...opts, niss: e.target.checked })}
          />{" "}
          NISS
        </label>
        <label
          className="small"
          title="Every solution starts with the moves in “Solution so far”: the search goes on from the step they reach (none, EO, DR or HTR)"
        >
          <input
            type="checkbox"
            checked={fromStart}
            disabled={!hasStart}
            onChange={(e) => setFromStart(e.target.checked)}
          />{" "}
          Continue from solution so far
        </label>
        {running ? (
          <button onClick={stop}>Stop</button>
        ) : (
          <button className="primary" onClick={run}>
            Find solutions
          </button>
        )}
        <button className="link" onClick={() => setShowSettings(!showSettings)}>
          {showSettings ? "Hide" : "Search"} settings
        </button>
        <span className="muted small">{status}</span>
        {startStage && (
          <span className="small">
            Start reaches: <b>{startStage}</b>
          </span>
        )}
        {stale && (
          <span className="note-inline small">
            Scramble or start changed: search again
          </span>
        )}
      </div>

      {fd.on && (
        <div className="row small muted">
          EO at most {num(fd.eoMax, (n) => setFd({ eoMax: n }), 0, 7)} moves ·
          DR = RZP of at most{" "}
          {num(fd.rzpMax, (n) => setFd({ rzpMax: n }), 0, 5)} moves, setup, then
          a trigger
          <span title="Triggers (DR on U/D after EO on F/B): R (4e4c), R U R (2e3c), R U2 R or R F2 R (2e4c), R U L (8e7c), any directions, R or L first, U or D in the middle (or F2/B2 between two turns of the same face). Setup moves are U/D turns and half turns: they keep the case. The RZP ends with an R/L quarter turn and leads to a trigger case. R U L is only used straight after the EO, never after an RZP.">
            ⓘ
          </span>
        </div>
      )}

      {showSettings && (
        <div className="settings small">
          <div>
            <b>EO</b> per axis &amp; side{" "}
            {num(
              opts.eo.perAxis,
              (n) => setOpts({ ...opts, eo: { ...opts.eo, perAxis: n } }),
              1,
              100,
            )}{" "}
            up to optimal +{" "}
            {num(
              opts.eo.slack,
              (n) => setOpts({ ...opts, eo: { ...opts.eo, slack: n } }),
              0,
              4,
            )}{" "}
            max{" "}
            {num(
              opts.eo.maxLen,
              (n) => setOpts({ ...opts, eo: { ...opts.eo, maxLen: n } }),
              1,
              10,
            )}{" "}
            moves
          </div>
          <div>
            <b>DR</b> per EO, axis &amp; side{" "}
            {num(
              opts.dr.perAxis,
              (n) => setOpts({ ...opts, dr: { ...opts.dr, perAxis: n } }),
              1,
              100,
            )}{" "}
            up to optimal +{" "}
            {num(
              opts.dr.slack,
              (n) => setOpts({ ...opts, dr: { ...opts.dr, slack: n } }),
              0,
              4,
            )}{" "}
            EO + DR at most{" "}
            {num(
              opts.dr.maxTotal,
              (n) => setOpts({ ...opts, dr: { ...opts.dr, maxTotal: n } }),
              1,
              30,
            )}
          </div>
          <div>
            <b>HTR</b> per DR &amp; side{" "}
            {num(
              opts.htr.perSide,
              (n) => setOpts({ ...opts, htr: { ...opts.htr, perSide: n } }),
              1,
              100,
            )}{" "}
            up to optimal +{" "}
            {num(
              opts.htr.slack,
              (n) => setOpts({ ...opts, htr: { ...opts.htr, slack: n } }),
              0,
              4,
            )}{" "}
            skeleton at most{" "}
            {num(
              opts.htr.maxTotal,
              (n) => setOpts({ ...opts, htr: { ...opts.htr, maxTotal: n } }),
              1,
              40,
            )}
          </div>
          <div>
            <b>Finish</b> per HTR{" "}
            {num(
              opts.finish.limit,
              (n) => setOpts({ ...opts, finish: { ...opts.finish, limit: n } }),
              1,
              50,
            )}{" "}
            up to optimal +{" "}
            {num(
              opts.finish.slack,
              (n) => setOpts({ ...opts, finish: { ...opts.finish, slack: n } }),
              0,
              3,
            )}
          </div>
          <button className="link" onClick={() => setOpts(DEFAULT_OPTIONS)}>
            Reset to defaults
          </button>
        </div>
      )}

      {sorted.length > 0 && (
        <>
          <div className="row">
            <span className="small muted">By length:</span>
            {byLength.map(([l, n]) => (
              <button
                key={l}
                className={`chip ${lengthFilter === l ? "on" : ""}`}
                onClick={() => setLengthFilter(lengthFilter === l ? null : l)}
              >
                {l} <span className="muted">×{n}</span>
              </button>
            ))}
            <label className="small">
              Sort{" "}
              <select
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as SortMode)}
              >
                <option value="dr">
                  best DR first (EO+DR moves, then DR QT)
                </option>
                <option value="length">shortest solution first</option>
              </select>
            </label>
            <label className="small">
              DR QT{" "}
              <select
                value={maxDrQT ?? ""}
                onChange={(e) =>
                  setMaxDrQT(e.target.value === "" ? null : +e.target.value)
                }
              >
                <option value="">any</option>
                {[0, 1, 2, 3, 4].map((q) => (
                  <option key={q} value={q}>
                    ≤ {q}
                  </option>
                ))}
              </select>
            </label>
            <label className="small">
              <input
                type="checkbox"
                checked={onePerDR}
                onChange={(e) => setOnePerDR(e.target.checked)}
              />{" "}
              best solution per DR only
            </label>
            <span className="small muted">{visible.length} shown</span>
          </div>
          <ol className="solutions">
            {visible.slice(0, shown).map((s) => (
              <li key={s.id} className={open === s.id ? "open" : ""}>
                <button
                  className="sol-head"
                  onClick={() => setOpen(open === s.id ? null : s.id)}
                >
                  <span className="sol-len">{s.length}</span>
                  <span className="sol-drlen" title="moves after EO + DR">
                    {eoDrLength(s)}
                  </span>
                  <code className="sol-moves">{s.moves}</code>
                  <span className="sol-tags">
                    {s.steps
                      .filter((st) => st.kind !== "Start")
                      .slice(0, 2)
                      .map((st) => st.label)
                      .join(" → ")}
                    {drStep(s)?.detail && (
                      <>
                        {" "}
                        · <DRTag st={drStep(s)!} />
                      </>
                    )}
                    {s.drCase && (
                      <>
                        {" "}
                        · DR case <b>{caseName(s.drCase.normal, notation)}</b> /
                        inv <b>{caseName(s.drCase.inverse, notation)}</b>
                      </>
                    )}
                  </span>
                </button>
                {open === s.id && (
                  <div className="sol-body">
                    <table className="skeleton">
                      <tbody>
                        {s.steps.map((st, i) => (
                          <tr key={i}>
                            <td className="sk-moves">
                              <code>
                                {(() => {
                                  const m = st.detail?.text ?? st.moves;
                                  return st.side === "inverse" && m
                                    ? `(${m})`
                                    : m || "—";
                                })()}
                              </code>
                            </td>
                            <td className="sk-label">
                              {st.label}
                              {st.case && (
                                <>
                                  {" "}
                                  <b>{st.case[notation]}</b>
                                </>
                              )}
                              {st.detail && (
                                <span className="muted">
                                  {" "}
                                  · <DRTag st={st} />
                                </span>
                              )}
                            </td>
                            <td className="sk-count">
                              {st.count}/{st.total}
                            </td>
                            <td>
                              <button
                                className="link"
                                onClick={() =>
                                  onLoad(
                                    skeletonText(
                                      s.steps.slice(0, i + 1),
                                      notation,
                                    ),
                                  )
                                }
                              >
                                load up to here
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    <div className="row">
                      <span className="small muted">
                        Solution ({s.length}): <code>{s.moves}</code>
                      </span>
                      <button
                        className="link"
                        onClick={() => {
                          navigator.clipboard
                            .writeText(copyText(s.steps, notation))
                            .then(
                              () => {
                                setCopied(s.id);
                                setTimeout(
                                  () =>
                                    setCopied((c) => (c === s.id ? null : c)),
                                  1500,
                                );
                              },
                              () => setCopied(null),
                            );
                        }}
                      >
                        {copied === s.id ? "copied ✓" : "copy solution"}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ol>
          {visible.length > shown && (
            <button onClick={() => setShown(shown + PAGE)}>
              Show {Math.min(PAGE, visible.length - shown)} more
            </button>
          )}
        </>
      )}
    </section>
  );
}
