import { applyMoves, colorAt, CORNERS, slotOf, solved, type Face } from "../core/cube.ts";
import { classifyDRud } from "../core/hyperparity.ts";

// A still picture of the corners of a state, for one axis: the U/D stickers ("ud") or the side
// stickers as F/B color against R/L color ("fb"), or the U/D stickers of every corner and the side
// stickers of the bad corners only ("both"). Faces at the back are drawn pulled away from the cube.
type V = [number, number, number]; // x right, y up, z front
const AXES: Record<Face, { n: V; u: V; v: V }> = {
  U: { n: [0, 1, 0], u: [1, 0, 0], v: [0, 0, 1] }, D: { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  F: { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] }, B: { n: [0, 0, -1], u: [1, 0, 0], v: [0, 1, 0] },
  R: { n: [1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] }, L: { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
};
const PULL = 2.9;
const VIEW = { ud: "-2.8 -3.2 5.6 9.2", fb: "-5.4 -4.8 10.8 8", both: "-5.4 -4.8 10.8 10.8" };
const at = (f: Face, a: number, b: number, dist: number) => {
  const { n, u, v } = AXES[f];
  const [x, y, z] = [0, 1, 2].map((i) => n[i] * dist + u[i] * a + v[i] * b);
  return `${((x - z) * 0.866).toFixed(2)},${((x + z) / 2 - y).toFixed(2)}`;
};
const quad = (f: Face, a: number, b: number, half: number, dist: number) =>
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => at(f, a + i * half, b + j * half, dist)).join(" ");
const dot = (p: V, q: V) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2];

export function CaseImage({ alg, axis, label }: { alg: string; axis: "ud" | "fb" | "both"; label: string }) {
  const s = applyMoves(solved(), alg);
  const bad = axis === "both" ? classifyDRud(s).fbBadCorners : [];
  const isUD = (f: Face) => f === "U" || f === "D";
  const colorClass = (c: Face) => (c === "U" ? "white" : c === "D" ? "yellow" : c === "F" || c === "B" ? "green" : "red");
  const corners = CORNERS.flatMap((name, p) => ([...name] as Face[]).filter((f) => (axis === "both" ? isUD(f) || bad.includes(name) : isUD(f) === (axis === "ud"))).map((f) => {
    const { u, v } = AXES[f];
    const pos = [0, 1, 2].map((i) => [...name].reduce((sum, x) => sum + AXES[x as Face].n[i], 0)) as V;
    const back = "DLB".includes(f);
    return { key: name + f, back, points: quad(f, dot(pos, u), dot(pos, v), 0.43, back ? 1.5 + PULL : 1.5), color: colorClass(colorAt(s, slotOf("c", p, f))) };
  }));
  const sticker = (c: (typeof corners)[number]) => <polygon key={c.key} points={c.points} className={`st-${c.color}`} />;
  return (
    <svg className={`case-image ${axis}`} viewBox={VIEW[axis]} role="img" aria-label={label}>
      {corners.filter((c) => c.back).map(sticker)}
      {(["U", "F", "R"] as Face[]).map((f) => <polygon key={f} points={quad(f, 0, 0, 1.5, 1.5)} className="st-body" />)}
      {(["U", "F", "R"] as Face[]).flatMap((f) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => (
        <polygon key={`${f}${a}${b}`} points={quad(f, a, b, 0.43, 1.5)} className="st-blank" />
      ))))}
      {corners.filter((c) => !c.back).map(sticker)}
    </svg>
  );
}
