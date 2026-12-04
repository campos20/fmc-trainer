import { useEffect, useMemo, useState } from "react";
import { generateRandom, parseLines, toCSV, upgradeRecords, type LabRecord, type PasteResult } from "../core/lab.ts";
import type { HyperParity } from "../core/hyperparity.ts";
import { caseName, fbName, udName } from "../core/notation.ts";
import { useNotation } from "./notation.ts";
import { caseNotes } from "./CaseCard.tsx";

const STORAGE_KEY = "fmc-trainer:lab";
const SHOW_ROWS = 300;

function download(name: string, text: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = Object.assign(document.createElement("a"), { href: url, download: name });
  a.click();
  URL.revokeObjectURL(url);
}

export function Lab() {
  const notation = useNotation();
  const nameOf = (h: HyperParity) => caseName(h, notation);
  const [records, setRecords] = useState<LabRecord[]>(() => upgradeRecords(JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "[]")));
  const [paste, setPaste] = useState("");
  const [errors, setErrors] = useState<PasteResult["errors"]>([]);
  const [count, setCount] = useState(500);
  const [filter, setFilter] = useState<{ normal?: string; inverse?: string }>({});
  const [persistError, setPersistError] = useState("");

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
      setPersistError("");
    } catch {
      setPersistError("Too many records to keep in browser storage. Export them to keep them.");
    }
  }, [records]);

  const nextId = records.length ? Math.max(...records.map((r) => r.id)) + 1 : 1;

  function addPasted() {
    const res = parseLines(paste, nextId);
    setRecords([...records, ...res.records]);
    setErrors(res.errors);
    if (!res.errors.length) setPaste("");
  }

  const names = useMemo(() => {
    const n = new Set<string>(), i = new Set<string>();
    for (const r of records) { n.add(nameOf(r.normal)); i.add(nameOf(r.inverse)); }
    const qtOf = (name: string) => +/(\d)(QT\))?$/.exec(name)![1];
    const sort = (s: Set<string>) => [...s].sort((a, b) => qtOf(a) - qtOf(b) || a.localeCompare(b));
    return { normal: sort(n), inverse: sort(i) };
  }, [records, notation]);

  const cross = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of records) {
      const k = `${nameOf(r.normal)}|${nameOf(r.inverse)}`;
      m.set(k, (m.get(k) ?? 0) + 1);
    }
    return m;
  }, [records, notation]);

  const filtered = records.filter(
    (r) => (!filter.normal || nameOf(r.normal) === filter.normal) && (!filter.inverse || nameOf(r.inverse) === filter.inverse),
  );

  return (
    <>
      <section className="card">
        <h2>Add DR states</h2>
        <div className="lab-inputs">
          <div>
            <label htmlFor="paste">
              Paste one DR state per line: <code>scramble | solution</code>, or just moves. NISS parentheses work in the solution.
            </label>
            <textarea id="paste" rows={5} value={paste} onChange={(e) => setPaste(e.target.value)} spellCheck={false}
              placeholder={"U' R2 L2 F2 B2 R2 F2 B2 U' B2 R2 L2 U' B2 R2 F2 U2 R2 L2 F2 U2 B2 L2 U F2 B2\nR' U' F ... | F R (D' R2) U2 ..."} />
            <div className="row">
              <button onClick={addPasted} disabled={!paste.trim()}>Classify and add</button>
            </div>
            {errors.map((e) => (
              <p key={e.line} className="error small">Line {e.line}: {e.error} — <code>{e.text}</code></p>
            ))}
          </div>
          <div>
            <label htmlFor="count">Random DR states (random walks in ⟨U, D, R2, L2, F2, B2⟩)</label>
            <div className="row">
              <input id="count" type="number" min={1} max={20000} value={count} onChange={(e) => setCount(+e.target.value)} />
              <button onClick={() => setRecords([...records, ...generateRandom(count, nextId)])}>Generate</button>
            </div>
          </div>
        </div>
        <div className="row">
          <span className="muted">{records.length} records</span>
          <button onClick={() => download("hyper-parity.csv", toCSV(records), "text/csv")} disabled={!records.length}>Export CSV</button>
          <button onClick={() => download("hyper-parity.json", JSON.stringify(records, null, 2), "application/json")} disabled={!records.length}>Export JSON</button>
          <button onClick={() => confirm("Delete all records?") && (setRecords([]), setFilter({}))} disabled={!records.length}>Clear</button>
        </div>
        {persistError && <p className="error small">{persistError}</p>}
      </section>

      {records.length > 0 && (
        <section className="card">
          <h2>Normal case × inverse case</h2>
          <p className="muted small">Rows are the case on the normal side, columns on the inverse side. Click a cell to filter the table.</p>
          <div className="scroll">
            <table className="cross">
              <thead>
                <tr>
                  <th>normal \ inverse</th>
                  {names.inverse.map((i) => <th key={i}>{i}</th>)}
                  <th>total</th>
                </tr>
              </thead>
              <tbody>
                {names.normal.map((n) => (
                  <tr key={n}>
                    <th>{n}</th>
                    {names.inverse.map((i) => {
                      const c = cross.get(`${n}|${i}`) ?? 0;
                      const on = filter.normal === n && filter.inverse === i;
                      return (
                        <td key={i} className={`${c ? "has" : ""} ${on ? "on" : ""}`}
                          onClick={() => c && setFilter(on ? {} : { normal: n, inverse: i })}>
                          {c || ""}
                        </td>
                      );
                    })}
                    <td className="tot">{records.filter((r) => nameOf(r.normal) === n).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {records.length > 0 && (
        <section className="card">
          <div className="row">
            <h2 className="inline">Records</h2>
            <select value={filter.normal ?? ""} onChange={(e) => setFilter({ ...filter, normal: e.target.value || undefined })}>
              <option value="">any normal case</option>
              {names.normal.map((n) => <option key={n}>{n}</option>)}
            </select>
            <select value={filter.inverse ?? ""} onChange={(e) => setFilter({ ...filter, inverse: e.target.value || undefined })}>
              <option value="">any inverse case</option>
              {names.inverse.map((n) => <option key={n}>{n}</option>)}
            </select>
            <span className="muted small">
              {filtered.length} matching{filtered.length > SHOW_ROWS ? `, showing first ${SHOW_ROWS}` : ""}
            </span>
          </div>
          <div className="scroll">
            <table className="records">
              <thead>
                <tr>
                  <th>#</th><th>Axis</th>
                  <th>Normal</th><th>FB</th><th>UD</th><th>par</th>
                  <th>Inverse</th><th>FB</th><th>UD</th><th>par</th>
                  <th>Input</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, SHOW_ROWS).map((r) => (
                  <tr key={r.id}>
                    <td>{r.id}</td><td>{r.axis}</td>
                    <td className="nm" title={caseNotes(r.normal).join("; ")}>{nameOf(r.normal)}{r.normal.htrUpToRotation ? "*" : ""}</td>
                    <td>{fbName(r.normal.fb, notation)}</td><td>{udName(r.normal.ud, notation)}</td><td>{r.normal.parity}</td>
                    <td className="nm" title={caseNotes(r.inverse).join("; ")}>{nameOf(r.inverse)}{r.inverse.htrUpToRotation ? "*" : ""}</td>
                    <td>{fbName(r.inverse.fb, notation)}</td><td>{udName(r.inverse.ud, notation)}</td><td>{r.inverse.parity}</td>
                    <td className="input"><code>{r.input}</code></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="muted small">* HTR up to a y rotation (the paper counts it as solved).</p>
        </section>
      )}
    </>
  );
}
