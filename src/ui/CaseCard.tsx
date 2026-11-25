import type { HyperParity } from "../core/hyperparity.ts";

const FB_COLS = ["0c", "4a", "4b", "2c"];
const UD_ROWS = ["4d", "4a", "4b", "4c"];

export function caseNotes(h: HyperParity): string[] {
  const notes: string[] = [];
  if (h.qt === 0) notes.push("Corners in HTR");
  if (h.htrUpToRotation) notes.push("HTR up to a y rotation (e.g. U D'); the paper counts this as solved");
  else if (h.fb === "0c" && h.qt > 0) notes.push("Fake HTR: corner colors look right but QTs are still needed");
  return notes;
}

/** The 4×4 hyper-parity grid (FB across, UD down) with the case marked. */
function Maze({ h }: { h: HyperParity }) {
  return (
    <div className="maze">
      <div />
      {FB_COLS.map((c) => <div key={c} className="maze-head">{c}</div>)}
      {UD_ROWS.map((r) => (
        <div key={r} className="maze-row">
          <div className="maze-head">{r}</div>
          {FB_COLS.map((c) => (
            <div key={c} className={`maze-cell ${h.fb === c && h.ud === r ? "here" : ""}`}>
              {h.fb === c && h.ud === r ? h.qt : ""}
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export function CaseCard({ title, h }: { title: string; h: HyperParity }) {
  return (
    <div className="case">
      <div className="case-title">{title}</div>
      <div className="case-name">{h.name}</div>
      <dl>
        <dt>FB</dt><dd>{h.fb}</dd>
        <dt>UD</dt><dd>{h.ud}</dd>
        <dt>Parity</dt><dd>{h.parity}</dd>
        <dt>QT to HTR</dt><dd>{h.qt}</dd>
      </dl>
      <Maze h={h} />
      <div className="case-detail">
        <div>D-colored corners: {h.dCorners.join(" ")}</div>
        <div>FB-bad corners: {h.fbBadCorners.length ? h.fbBadCorners.join(" ") : "none"}</div>
      </div>
      {caseNotes(h).map((n) => <p key={n} className="note">{n}</p>)}
    </div>
  );
}
