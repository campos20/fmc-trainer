import { createContext, useContext, useState, type ReactNode } from "react";
import { CaseImage } from "./CaseImage.tsx";
import { CubeViewer } from "./CubeViewer.tsx";
import { useNotation } from "./notation.ts";
import { CASES, DR_CORNER_STATES, FB_STATES, KINNEY_CASES, NUMBERED_CASES, SPOTS, UD_STATES, type Spot } from "../core/cases.ts";

type Open = (scramble: string, solution: string) => void;

const SECTIONS = [
  ["route", "The route"],
  ["niss", "NISS in two minutes"],
  ["eo", "EO: edge orientation"],
  ["dr", "DR: domino reduction"],
  ["htr", "HTR: half-turn reduction"],
  ["cases", "Reading a DR case: 4a1, 2c3…"],
  ["notation", "The other notation: S/OF 1, B/OB…"],
  ["finish", "The finish"],
  ["more", "Further reading"],
] as const;

const go = (id: string) => document.getElementById(`learn-${id}`)?.scrollIntoView({ behavior: "smooth" });

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section className="card learn" id={`learn-${id}`}>
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** A cube state to look at: hidden until asked, so the page stays light. The 3D/2D switch is shared by the whole page. */
type Viz = "3D" | "2D";
/** One 3D/2D choice for the whole page: switching any cube switches them all. */
const VizContext = createContext<{ viz: Viz; setViz: (v: Viz) => void }>({ viz: "3D", setViz: () => {} });

function Try({ alg, caption, onOpen }: { alg: string; caption?: string; onOpen: Open }) {
  const [show, setShow] = useState(false);
  const { viz, setViz } = useContext(VizContext);
  return (
    <div className="try">
      <div className="row">
        <code>{alg}</code>
        {caption && <span className="muted small">{caption}</span>}
        <button className="link" onClick={() => setShow(!show)}>{show ? "hide cube" : "show cube"}</button>
        <button className="link" onClick={() => onOpen(alg, "")}>open in trainer</button>
      </div>
      {show && (
        <div className="try-cube">
          <div className="toggle small-toggle">
            <button className={viz === "3D" ? "on" : ""} onClick={() => setViz("3D")}>3D</button>
            <button className={viz === "2D" ? "on" : ""} onClick={() => setViz("2D")}>2D</button>
          </div>
          <CubeViewer alg={alg} visualization={viz} />
        </div>
      )}
    </div>
  );
}

/** F and B faces as 2×2 corner grids, B seen through the cube (x-ray), with the bad corners marked. */
function Pattern({ f, b, label }: { f: Spot[]; b: Spot[]; label: string }) {
  const face = (name: string, marked: Spot[]) => (
    <div className="pat-face">
      <div className="pat-grid">{SPOTS.map((s) => <span key={s} className={marked.includes(s) ? "bad" : ""} />)}</div>
      <div className="pat-name">{name}</div>
    </div>
  );
  return (
    <figure className="pattern">
      <div className="row">{face("F", f)}{face("B (x-ray)", b)}</div>
      <figcaption>{label}</figcaption>
    </figure>
  );
}

export function Learn({ onOpen }: { onOpen: Open }) {
  const [viz, setViz] = useState<Viz>("3D");
  const kinney = useNotation() === "kinney";
  return (
    <VizContext.Provider value={{ viz, setViz }}>
      <section className="card learn">
        <h2>Learn: EO, DR and HTR</h2>
        <p>
          This page explains the ideas behind the trainer, for anyone learning Fewest Moves (FMC) with the
          EO → DR → HTR method. You only need standard move notation (<code>R U' F2</code> and so on).
          Every example has a cube you can show, and a link that opens it in the trainer, where you can
          play with it.
        </p>
        <nav className="toc">
          {SECTIONS.map(([id, t], i) => <button key={id} className="link" onClick={() => go(id)}>{i + 1}. {t}</button>)}
        </nav>
      </section>

      <Section id="route" title="1. The route">
        <p>
          Solving optimally by hand is impossible, so the method splits the solve into steps. Each step
          puts the cube into a smaller set of states, and from then on uses only moves that stay in it.
          Every step is easier to see than a whole solve, and each one has a short solution.
        </p>
        <table className="learn-table">
          <thead><tr><th>Step</th><th>Goal</th><th>Moves after it (axis example)</th><th>Avg. optimal</th><th>Max</th></tr></thead>
          <tbody>
            <tr><td><b>EO</b></td><td>all edges oriented for F/B</td><td>U, D, R, L, F2, B2</td><td>4.6</td><td>7</td></tr>
            <tr><td><b>DR</b></td><td>"domino": U/D colors on U/D, middle-layer edges in the middle layer</td><td>U, D, R2, L2, F2, B2</td><td>7.8</td><td>10</td></tr>
            <tr><td><b>HTR</b></td><td>solvable with half turns only</td><td>U2, D2, R2, L2, F2, B2</td><td>8.8</td><td>13</td></tr>
            <tr><td><b>Finish</b></td><td>solved</td><td>—</td><td>10.1</td><td>15</td></tr>
          </tbody>
        </table>
        <p className="muted small">
          Average and maximum optimal length of each step on its own, from a random state, counted in
          half-turn metric, with the move sets above. They come from the solver's own lookup tables.
        </p>
        <p>
          Adding up the averages gives over 30 moves. Good solutions are much shorter (the trainer finds
          many of 26 or fewer) because you don't take the first option at each step. You compare several
          EOs, several DRs from each one, and so on, and you use <b>NISS</b>. Moves at the end of one step
          can also cancel with the start of the next.
        </p>
      </Section>

      <Section id="niss" title="2. NISS in two minutes">
        <p>
          NISS (Normal-Inverse Scramble Switch) lets you find part of your solution on the <b>inverse
          scramble</b>, the scramble read backwards with each move inverted. In this trainer, moves in
          parentheses are inverse moves: <code>R U (F' D)</code> means <code>R U</code> on the normal
          scramble and <code>F' D</code> on the inverse.
        </p>
        <p>
          What makes it work: if a sequence works on the inverse, its inverse works at the very start of
          the normal solution. The state you are left with is
        </p>
        <pre className="formula">inverse(inverse moves) · scramble · normal moves</pre>
        <p>
          and the final solution is <code>normal moves + inverse(inverse moves)</code>. EO, DR and HTR are
          "symmetric": a state is in EO, DR or HTR exactly when its inverse is. So you can switch sides
          between steps, or in the middle of one, whenever the other side looks better.
        </p>
        <Try alg="R' U' F R2 B2 L2 B2 U R2 D2 U R2 D' B2 D' L' R B' R' F' R' B U B R' U' F" caption="the reference scramble: compare its normal and inverse rows in the trainer" onOpen={onOpen} />
      </Section>

      <Section id="eo" title="3. EO: edge orientation">
        <h3>What it is</h3>
        <p>
          An edge is <b>oriented</b> (good) for an axis when it can be solved without quarter turns of that
          axis's faces. On the F/B axis, <code>F</code>, <code>F'</code>, <code>B</code> and <code>B'</code>
          flip the four edges of their layer. Every other move (U, D, R, L, F2, B2) leaves orientation
          alone. So once all 12 edges are good for F/B ("EO on F/B", or <i>EO fb</i>), you can solve the
          rest without F or B quarter turns.
        </p>
        <h3>How to spot bad edges (EO on F/B)</h3>
        <ol>
          <li>For each edge, look at its <b>U or D sticker</b>. If it has none (it is one of the four middle-layer edges FR, FL, BR, BL), look at its <b>F or B sticker</b> instead.</li>
          <li>The edge is <b>good</b> if that sticker is on the U or D face. For an edge sitting in the middle layer, it is also good if that sticker is on the F or B face.</li>
          <li>Otherwise it is <b>bad</b>.</li>
        </ol>
        <p>
          For the other two axes, rotate the cube so that axis is in front, and use the same rule. The
          number of bad edges is always even: 0, 2, 4, 6, 8, 10 or 12.
        </p>
        <h3>What the trainer shows</h3>
        <p>
          For each axis the trainer shows the number of bad edges and where they are, by layer. For F/B the
          layers are F, S (the middle slice) and B. <code>132</code> means 1 bad edge in F, 3 in S and 2
          in B. This tells you how to proceed: a quarter turn of F flips the four F edges, so you want bad
          edges gathered in F or B before turning them.
        </p>
        <Try alg="F" caption="4 bad edges, all in F, on the F/B axis only; F' solves the EO" onOpen={onOpen} />
        <Try alg="F R" caption="R moves edges without flipping them: still 4 bad for F/B, now spread out" onOpen={onOpen} />
        <h3>Tips</h3>
        <ul>
          <li>Check all three axes, on the normal and inverse scramble: that is six chances for a short EO.</li>
          <li>Optimal EO is at most 7 moves and 4.6 on average. Over the board, aim for EOs of 3 to 5 moves, and keep several.</li>
          <li>You can stop before every edge is good, and finish the EO later on the other side (NISS).</li>
        </ul>
      </Section>

      <Section id="dr" title="4. DR: domino reduction">
        <h3>What it is</h3>
        <p>
          A cube is in <b>DR on U/D</b> when it can be solved with <code>U, D, R2, L2, F2, B2</code>, like a
          3×3×2 "domino" puzzle. You can recognize it by three things:
        </p>
        <ul>
          <li>every <b>corner</b> has its U or D sticker on the U or D face;</li>
          <li>every <b>edge</b> has its U or D sticker on the U or D face;</li>
          <li>the four <b>E-slice edges</b> (FR, FL, BR, BL) are in the E slice (the middle layer).</li>
        </ul>
        <p>
          DR comes after an EO, and on another axis: after EO on F/B, you can do DR on U/D or on L/R (the
          trainer writes <i>DR ud</i> or <i>DR rl</i>). From EO on F/B, you use <code>U D R L F2 B2</code> so
          you don't break the EO.
        </p>
        <h3>The case: bad corners and bad edges</h3>
        <p>
          For DR on U/D from EO on F/B:
        </p>
        <ul>
          <li><b>Bad corners</b> are corners whose U/D sticker is not on U or D.</li>
          <li><b>Bad edges</b> are E-slice edges out of the E slice. Each one also pushes a U/D edge into the E slice.</li>
        </ul>
        <p>
          The trainer counts edges both ways, so <code>4e4c</code> means 2 E-slice edges out (and 2 U/D
          edges in), plus 4 bad corners. Many cubers write it corners first, as <i>4c4e</i>.
        </p>
        <p>
          Here is the key fact: <b>only R and L quarter turns change the case</b>. U and D turns, and all
          half turns, keep the numbers of bad corners and edges. They only move the pieces around. A
          findable DR is therefore made of three parts:
        </p>
        <ul>
          <li><b>RZP</b> (reduce to a trigger case): a few moves, ending with an R or L quarter turn, that reach a case a trigger can solve;</li>
          <li><b>setup</b>: U/D turns and half turns, which place the pieces without changing the case;</li>
          <li><b>trigger</b>: a short sequence that finishes DR.</li>
        </ul>
        <table className="learn-table">
          <thead><tr><th>Trigger</th><th>Solves</th><th>Example case</th></tr></thead>
          <tbody>
            <tr><td><code>R</code></td><td>4e4c</td><td><Try alg="R'" onOpen={onOpen} /></td></tr>
            <tr><td><code>R U R</code></td><td>2e3c</td><td><Try alg="R' U' R'" onOpen={onOpen} /></td></tr>
            <tr><td><code>R U2 R</code></td><td>2e4c</td><td><Try alg="R' U2 R'" onOpen={onOpen} /></td></tr>
            <tr><td><code>R F2 R</code></td><td>2e4c</td><td><Try alg="R' F2 R'" onOpen={onOpen} /></td></tr>
            <tr><td><code>R U L</code></td><td>8e7c</td><td><Try alg="L' U' R'" onOpen={onOpen} /></td></tr>
          </tbody>
        </table>
        <p className="muted small">
          Triggers work in any direction: R or L first, U or D in the middle, primes anywhere.
          <code>R U2 R</code> and <code>R F2 R</code> solve the same case, a column and a bar, seen from two sides: check both. The trainer
          only uses <code>R U L</code> right after the EO, never after an RZP. Optimal DR from EO is 7.8 moves on average and at most 10.
        </p>
        <p>
          Try the <b>DR drill</b> page: it gives you a scramble and an EO, and checks your DR against every
          findable one.
        </p>
      </Section>

      <Section id="htr" title="5. HTR: half-turn reduction">
        <h3>What it is</h3>
        <p>
          A cube is in <b>HTR</b> when it can be solved with half turns only (<code>U2 D2 R2 L2 F2 B2</code>).
          From DR on U/D, you get there with <code>U, D, R2, L2, F2, B2</code>. Two things must be fixed:
        </p>
        <ul>
          <li><b>edges</b>: each edge must be in its own slice. The M-slice edges (UF, UB, DF, DB) must sit in the M slice, between R and L;</li>
          <li><b>corners</b>: the corner permutation must be one that half turns alone can reach (96 of the 40 320 possible in DR).</li>
        </ul>
        <h3>How it looks</h3>
        <p>
          In HTR, every face shows only <b>its own color and the opposite color</b>. That is necessary, but
          not enough for corners. A state can look like that and still need quarter turns. This is a
          <b> fake HTR</b> ({kinney ? <>cases <code>S/S (3QT)</code> and <code>B/S</code></> : <>cases <code>0c3</code> and <code>0c4</code></>} below). The hard part of HTR is the
          corners, and that is what the hyper-parity case describes: how many quarter turns the corners
          still need.
        </p>
        <Try alg="U R2 U2 F2 U R2 U2 F2 U" caption={`a fake HTR (${kinney ? "S/S (3QT)" : "0c3"}): two colors per face, yet 3 quarter turns away`} onOpen={onOpen} />
        <p className="muted small">Optimal HTR from DR is 8.8 moves on average and at most 13.</p>
      </Section>

      <Section id="cases" title="6. Reading a DR case: 4a1, 2c3…">
        <p>
          There are two notations for DR cases. This section explains Chong Wen's, which
          Rodney Kinney's <i>Hyper-Parity</i> (2020) uses today. Section 7 explains the one from Kinney's
          first version, and how to go from one to the other. The trainer shows the one you choose
          in <a href="#settings">Settings</a>. A name like <b>4a1</b> has two parts:
        </p>
        <ul>
          <li><b>4a</b>, the FB label: which corners show a wrong color on the F and B faces;</li>
          <li><b>1</b>, the QT: the fewest U/D <b>quarter turns</b> needed to bring the corners into HTR (half turns are free). Fewer is better.</li>
        </ul>
        <p>All of this assumes DR on U/D. For another DR axis, rotate the cube first.</p>

        <h3>Step 1: count the bad corner stickers on F and B</h3>
        <p>
          Look at the 8 corner stickers on F and B (4 on each). In DR, each one shows either an F/B color
          (good) or an R/L color (<b>bad</b>).
        </p>
        <table className="learn-table">
          <thead><tr><th>Bad stickers on F + B</th><th>FB label</th></tr></thead>
          <tbody>
            <tr><td>0 or 8</td><td><b>0c</b></td></tr>
            <tr><td>2 or 6</td><td><b>2c</b></td></tr>
            <tr><td>4</td><td><b>4a</b> or <b>4b</b>: see step 2</td></tr>
          </tbody>
        </table>

        <h3>Step 2: with 4 bad corners, tell 4a from 4b</h3>
        <p>
          Picture B <b>as an x-ray seen through F</b>: the B corner "behind" UFL is UBL, and so on. (If you
          turn the cube to look at B, its left and right are swapped.) A <b>bar</b> is two corners on the
          same side of a face. A <b>diagonal</b> is two opposite corners.
        </p>
        <div className="patterns">
          <Pattern f={["UL", "UR", "DL", "DR"]} b={[]} label="4a: all four on one face" />
          <Pattern f={["UL", "UR"]} b={["UL", "UR"]} label="4a: the same bar on F and B" />
          <Pattern f={["UL", "DR"]} b={["UL", "DR"]} label="4a: the same diagonal on F and B" />
          <Pattern f={["UL", "UR"]} b={["DL", "DR"]} label="4a: opposite parallel bars" />
          <Pattern f={["UL", "UR"]} b={["UR", "DR"]} label="4b: perpendicular bars" />
          <Pattern f={["UL", "UR", "DL"]} b={["UR"]} label="4b: three and one, the lone corner beside the gap" />
        </div>
        <p>
          Any bar or diagonal works in the 4a patterns, and any rotation of the 4b patterns. Shapes not
          listed here, such as a bar with a diagonal, can't happen in DR.
        </p>

        <h3>Step 3: the QT</h3>
        <p>
          The FB label narrows the QT down, but doesn't fix it (see the table). The trainer computes it
          exactly. One shortcut: <b>the QT is odd exactly when the corner permutation is odd</b>, so if
          you can trace the corner parity, you know whether it is 1 or 3, or 2 or 4.
        </p>

        <h3>The UD label</h3>
        <p>
          The trainer also shows a <b>UD label</b>, which describes the D-colored corners. The 8 corners
          split into two <b>tetrads</b> of 4 that half turns never mix: {"{"}UFR, UBL, DFL, DBR{"}"} and{" "}
          {"{"}UFL, UBR, DFR, DBL{"}"}. Look at which positions hold the 4 D-colored corners:
        </p>
        <ul>
          <li><b>4d</b>: all 4 in one tetrad;</li>
          <li><b>4c</b>: 3 in one tetrad, 1 in the other;</li>
          <li><b>4a</b> or <b>4b</b>: 2 and 2. It is 4a when half turns could bring them all into the D layer, and 4b when they can't.</li>
        </ul>
        <p>
          The FB label (across) and the UD label (down) give the 4×4 grid in the trainer. The QT is the
          number in the marked cell.
        </p>

        <h3>All the cases</h3>
        <table className="learn-table cases-table">
          <thead><tr><th>Case</th><th>Share</th><th>UD labels</th><th>Parity</th><th>Example</th></tr></thead>
          <tbody>
            {CASES.map((c) => (
              <tr key={c.name}>
                <td><b>{c.name}</b></td>
                <td className="num">{(100 * c.count / DR_CORNER_STATES).toFixed(1)}%</td>
                <td>{c.ud.join(", ")}</td>
                <td>{c.parity}</td>
                <td><Try alg={c.example} onOpen={onOpen} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="small muted">
          <li><b>Share</b> is the fraction of all 40 320 corner positions possible in DR, so it is the chance of each case for a random DR. DRs you find yourself may not follow these odds.</li>
          <li><b>0c0</b>: the corners are already in HTR.</li>
          <li><b>0c2*</b>: HTR up to a y rotation (for example <code>U D'</code>). The paper counts it as solved, but with fixed centers it needs 2 quarter turns.</li>
          <li><b>0c3</b> and <b>0c4</b> are fake HTRs.</li>
        </ul>
        <p>
          In the trainer's solutions, each DR step is followed by its case, on the side the HTR is done
          on: <i>{kinney ? "DR ud S/OF 1 (1QT)" : "DR ud 4a1"}</i>. The <b>Hyper-parity lab</b> lets you collect many DR states and compare
          their normal and inverse cases.
        </p>
      </Section>

      <Section id="notation" title="7. The other notation: S/OF 1, B/OB…">
        <p>
          Rodney Kinney's first version of hyper-parity names a case by its place in the 4×4 grid: the
          <b> UD</b> state first, then the <b>FB</b> state, as in <b>Solved/One Face (1QT)</b>. Some
          places hold several cases, told apart by a number. The trainer shortens the words to their
          initials, so there is less to write: <b>S/OF 1 (1QT)</b>. This is shorthand for Kinney's
          notation. The labels are the same four on
          each axis, renamed:
        </p>
        <p className="small muted">
          Only the corners are colored. The faces at the back are drawn away from the cube, seen through
          it. In parentheses: the label in section 6. Each picture shows one state; half turns change how
          it looks, but not the label.
        </p>
        <h4>FB (across): green is an F or B color, red an R or L color. A red sticker on F or B is bad</h4>
        <div className="patterns case-images">
          {FB_STATES.map((x) => (
            <figure key={x.label} className="pattern">
              <CaseImage alg={x.alg} axis="fb" label={`${x.words}: ${x.note}`} />
              <figcaption><b>{x.label}</b> — {x.words} <span className="muted">({x.mcneill})</span><br /><span className="muted">{x.note}</span></figcaption>
            </figure>
          ))}
        </div>
        <h4>UD (down): white is the U color, yellow the D color</h4>
        <div className="patterns case-images">
          {UD_STATES.map((x) => (
            <figure key={x.label} className="pattern">
              <CaseImage alg={x.alg} axis="ud" label={`${x.words}: ${x.note}`} />
              <figcaption><b>{x.label}</b> — {x.words} <span className="muted">({x.mcneill})</span><br /><span className="muted">{x.note}</span></figcaption>
            </figure>
          ))}
        </div>

        <h3>Reading the UD state</h3>
        <p>
          Use half turns until two D-colored corners are on U and two on D (often they already are). Look
          at both faces from above, D seen through the cube:
        </p>
        <ul>
          <li><b>SL</b>: a diagonal on each face, and they cross;</li>
          <li><b>S</b>: the same diagonal on both faces, or two parallel bars;</li>
          <li><b>B</b>: two perpendicular bars;</li>
          <li><b>BS</b>: a bar on one face, a diagonal on the other.</li>
        </ul>

        <h3>The number: 1, 2 or 3</h3>
        <p>
          Three places hold several cases. Take the <b>bad corners</b> of section 6 (the 2 odd ones out
          if there are 6), and look at their U/D colors:
        </p>
        <ul>
          <li><b>S/OF 1</b>: the 4 bad corners have the same U/D color. <b>S/OF 2</b>: two of each.</li>
          <li><b>B/B 2</b>: the 4 bad corners have the same U/D color. Otherwise it is 1 or 3: use half turns until two bad corners are on U and two on D. <b>B/B 1</b>: the D-colored corners are 2 and 2 as well. <b>B/B 3</b>: they are 3 and 1.</li>
          <li><b>BS/OB 1</b>: half turns can put one bad corner on U and one on D, with the D-colored corners 2 and 2. <b>BS/OB 2</b>: whenever the bad corners are one and one, the D-colored corners are 3 and 1.</li>
        </ul>
        <p className="small muted">
          White and yellow are the U and D colors, on every corner. Green and red are shown on the bad
          corners only.
        </p>
        {["S/OF", "B/B", "BS/OB"].map((place) => (
          <div key={place} className="patterns case-images">
            {NUMBERED_CASES.filter((x) => x.name.startsWith(`${place} `)).map((x) => (
              <figure key={x.name} className="pattern">
                <CaseImage alg={x.alg} axis="both" label={`${x.name}: ${x.note}`} />
                <figcaption><b>{x.name}</b><br /><span className="muted">{x.note}</span></figcaption>
              </figure>
            ))}
          </div>
        ))}

        <h3>From one notation to the other</h3>
        <p>
          The FB part is always the same label, renamed. The rest is not a renaming: one notation says the
          UD state and the number, the other says the QT.
        </p>
        <ul>
          <li><b>S/OF 1 → 4a1</b>: rename the FB part, then add the QT. If you don't know it, use the parity of the corner permutation: each case has one QT when it is even and one when it is odd (the table). <i>B/B 1</i> is <i>4b2</i> when even and <i>4b3</i> when odd.</li>
          <li><b>4a1 → S/OF 1</b>: rename the FB part, then read the UD state and, if needed, the number. <i>4b2</i> can be <i>B/B 1</i>, <i>S/B</i> or <i>BS/B</i>.</li>
        </ul>
        <table className="learn-table">
          <thead><tr><th>Case</th><th>Even parity</th><th>Odd parity</th><th>Share</th></tr></thead>
          <tbody>
            {KINNEY_CASES.map((c) => (
              <tr key={c.name}>
                <td className="nowrap"><b>{c.name}</b></td>
                <td>{c.even.join(", ")}</td>
                <td>{c.odd.join(", ")}</td>
                <td className="num">{(100 * c.count / DR_CORNER_STATES).toFixed(1)}%</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table className="learn-table">
          <thead><tr><th>Section 6</th><th>Can be</th></tr></thead>
          <tbody>
            {CASES.map((c) => (
              <tr key={c.name}>
                <td><b>{c.name}</b></td>
                <td>{KINNEY_CASES.filter((k) => [...k.even, ...k.odd].includes(c.name)).map((k) => k.name).join(", ")}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h3>An example of each</h3>
        {KINNEY_CASES.map((c) => <Try key={c.name} alg={c.example} caption={c.name} onOpen={onOpen} />)}
      </Section>

      <Section id="finish" title="8. The finish">
        <p>
          After HTR, only half turns are needed. The finish is 10.1 moves on average from a random HTR
          state, and at most 15. Since it is the same length on the normal and inverse side, the trainer
          always does it on the normal side. Different HTRs leave very different finishes, which is why
          the trainer tries several HTRs per DR.
        </p>
      </Section>

      <Section id="more" title="9. Further reading">
        <ul>
          <li>Rodney Kinney, <i>Hyper-Parity</i> (2020): the maze of cases, and the original notation (Solved/One Face, Bars/One Bar…).</li>
          <li>Chong Wen, <a href="https://docs.google.com/spreadsheets/d/1ZhulzHeNgv2Hiy4x9R1MzsMRlPlI-E8DRiHFJlPlboM/edit" target="_blank" rel="noreferrer"><i>HTR better smh</i></a> (sheet): the 4a1, 2c3… notation, with a table of how to solve each case.</li>
          <li>Jayden McNeill (ottozing), <a href="https://www.speedsolving.com/threads/fmc-a-guide-for-finding-drs-domino-reduction-guide.87402/" target="_blank" rel="noreferrer"><i>A guide for finding DR's</i></a> (2022): EO, then moves to a trigger case, then the trigger; which triggers to learn first. Also <a href="https://www.speedsolving.com/threads/fmc-a-guide-for-finding-htrs-once-youve-found-a-dr.87220/" target="_blank" rel="noreferrer"><i>A guide for finding HTR's once you've found a DR</i></a> (2022): recognizing the corner case after DR.</li>
          <li>The <b>About</b> page has a link to this project's source code.</li>
        </ul>
      </Section>
    </VizContext.Provider>
  );
}
