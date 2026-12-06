import { test } from "node:test";
import assert from "node:assert/strict";
import { cancel, formatMoves, fromMoves, invertMoves, isSolved, MOVE_CUBES, multiply, parseMoves, solvedCube } from "./cubie.ts";
import { DEFAULT_OPTIONS, getTables, solve } from "./solver.ts";
import { caseNames } from "./notation.ts";
import { applyMoves, solved } from "./cube.ts";

const SCRAMBLE = "R' U' F R2 B2 L2 B2 U R2 D2 U R2 D' B2 D' L' R B' R' F' R' B U B R' U' F";

test("cubie moves: order 4, and scramble + inverse = solved", () => {
  for (let f = 0; f < 6; f++) {
    let c = solvedCube();
    for (let i = 0; i < 4; i++) c = multiply(c, MOVE_CUBES[f * 3]);
    assert.ok(isSolved(c));
  }
  const s = parseMoves(SCRAMBLE);
  assert.ok(isSolved(fromMoves([...s, ...invertMoves(s)])));
  // F/B edge orientation: 6 bad edges (1 + 3 + 2) for the reference scramble
  assert.equal(fromMoves(s).eo.reduce((a, b) => a + b, 0), 6);
});

test("cancel merges moves", () => {
  assert.equal(formatMoves(cancel(parseMoves("R U U' R'"))), "");
  assert.equal(formatMoves(cancel(parseMoves("R L R"))), "R2 L");
  assert.equal(formatMoves(cancel(parseMoves("F F2"))), "F'");
});

test("solver finds many valid solutions of 26 moves or fewer", () => {
  let t = performance.now();
  getTables();
  console.log("tables:", Math.round(performance.now() - t), "ms");
  t = performance.now();
  const sols = [...solve(parseMoves(SCRAMBLE), DEFAULT_OPTIONS)];
  console.log("search:", Math.round(performance.now() - t), "ms,", sols.length, "solutions");
  assert.ok(sols.length > 5);
  sols.sort((a, b) => a.moves.length - b.moves.length);
  for (const s of sols) {
    assert.ok(s.moves.length <= 26);
    // check with the independent sticker model
    assert.deepEqual(applyMoves(solved(), `${SCRAMBLE} ${formatMoves(s.moves)}`), solved(), formatMoves(s.moves));
  }
  for (const s of sols.slice(0, 3)) {
    console.log(`${s.moves.length}: ${formatMoves(s.moves)}`);
    for (const st of s.steps) console.log(`   ${st.side === "inverse" ? `(${formatMoves(st.moves)})` : formatMoves(st.moves)}  // ${st.label}`);
  }
  const lengths = new Map<number, number>();
  for (const s of sols) lengths.set(s.moves.length, (lengths.get(s.moves.length) ?? 0) + 1);
  console.log("by length:", [...lengths].sort((a, b) => a[0] - b[0]).map(([l, n]) => `${l}:${n}`).join(" "));
});

test("loading a skeleton up to DR gives a DR state in the trainer", async () => {
  const { parseNiss, stateAlg, skeletonText } = await import("./niss.ts");
  const { hyperParityOf } = await import("./hyperparity.ts");
  const sols = [...solve(parseMoves(SCRAMBLE), DEFAULT_OPTIONS)].slice(0, 20);
  for (const s of sols) {
    const steps = s.steps.map((st, i) => ({ ...st, moves: formatMoves(st.moves), count: st.moves.length, total: s.totals[i] }));
    const dr = steps.findIndex((st) => st.kind === "DR");
    const text = skeletonText(steps.slice(0, dr + 1));
    assert.equal(hyperParityOf(stateAlg(SCRAMBLE, parseNiss(text))).length > 0, true, text);
    // the full skeleton solves the cube
    const all = stateAlg(SCRAMBLE, parseNiss(skeletonText(steps)));
    assert.deepEqual(applyMoves(solved(), all), solved());
  }
});

test("triggers: the DR case each trigger solves", async () => {
  const { eoCandidates, drillDRs } = await import("./solver.ts");
  // from a solved cube, the inverse of a trigger gives its case; EO is already done
  const cases: Record<string, string> = { "R": "4e4c", "R U R": "2e3c", "R U2 R": "2e4c", "R F2 R": "2e4c", "R U L": "8e7c" };
  for (const [trig, name] of Object.entries(cases)) {
    const sc = invertMoves(parseMoves(trig));
    const eo = eoCandidates(sc, 0, false).find((e) => e.axis === "fb")!;
    const { cases: after, drs } = drillDRs(sc, eo, { niss: false, maxTotal: 3, slack: 0, limit: 10, rzpMax: 3 });
    assert.equal(after.find((c) => c.axis === "ud")?.name, name, trig);
    const ud = drs.filter((d) => d.axis === "ud");
    assert.ok(ud.some((d) => d.detail.family === trig && d.detail.rzp === ""), trig);
  }
});

test("findable mode: the R F2 R trigger finds Tronto's 16 (FMC 2019 world record)", () => {
  // EO (U D' F R), then setup L2 F' B2 and trigger D' R2 D' on the inverse: framed, that is B2 U' D2 [R' F2 R']
  const sc = "R' U' F D2 L2 F R2 U2 R2 B D2 L B2 D' B2 L' R' B D2 B U2 L U2 R' U' F";
  const best = [...solve(parseMoves(sc), DEFAULT_OPTIONS)].sort((a, b) => a.moves.length - b.moves.length)[0];
  assert.equal(best.moves.length, 16);
  assert.equal(best.steps[1].detail?.family, "R F2 R");
  assert.deepEqual(applyMoves(solved(), `${sc} ${formatMoves(best.moves)}`), solved());
});

test("findable mode: short EO, DR made of setup moves + triggers", () => {
  const opts = DEFAULT_OPTIONS;
  const sols = [...solve(parseMoves(SCRAMBLE), opts)];
  assert.ok(sols.length > 5);
  for (const s of sols) {
    const [eo, dr] = s.steps;
    assert.ok(eo.moves.length <= opts.findable.eoMax);
    assert.ok(dr.detail?.findable);
    assert.ok(dr.moves.length === 0 || dr.detail.text.endsWith("]"), dr.detail.text); // DR ends with a trigger
    assert.ok(parseMoves(dr.detail.rzp).length <= opts.findable.rzpMax);
    if (dr.detail.rzp) assert.notEqual(dr.detail.family, "R U L"); // no RZP to 8e7c
    assert.deepEqual(applyMoves(solved(), `${SCRAMBLE} ${formatMoves(s.moves)}`), solved());
  }
  // a single R from solved is the 4c4e case, solved by one trigger
  // case names: bad corners, bad edges (edges counted both ways, so always even)
  for (const s of sols) for (const c of s.steps[1].detail!.cases) {
    const m = /^(\d)e(\d)c$/.exec(c);
    assert.ok(m && +m[1] % 2 === 0 && +m[1] <= 8 && +m[2] <= 8, c);
  }
});

test("drill: EO candidates and findable DRs are real DRs", async () => {
  const { eoCandidates, drillDRs, describeDR } = await import("./solver.ts");
  const { hyperParityOf } = await import("./hyperparity.ts");
  const sc = parseMoves(SCRAMBLE);
  const eos = eoCandidates(sc, 5, true);
  assert.ok(eos.length > 10);
  assert.ok(eos.every((e) => e.moves.length <= 5));
  let checked = 0;
  for (const eo of eos.slice(0, 15)) {
    const { cases, drs } = drillDRs(sc, eo, { niss: true, maxTotal: 13, slack: 3, limit: 60, rzpMax: 3 });
    assert.equal(cases.length, 4); // two DR axes × normal/inverse
    for (const d of drs) {
      assert.ok(d.total <= 13);
      const normal = [...(eo.side === "normal" ? eo.moves : []), ...(d.side === "normal" ? d.moves : [])];
      const inverse = [...(eo.side === "inverse" ? eo.moves : []), ...(d.side === "inverse" ? d.moves : [])];
      const axes = hyperParityOf(formatMoves([...invertMoves(inverse), ...sc, ...normal])).map((r) => r.axis.toLowerCase().replace("lr", "rl"));
      assert.ok(axes.includes(d.axis), `${formatMoves(eo.moves)} | ${d.detail.text}`);
      assert.deepEqual(describeDR(sc, eo, d.side, d.axis, d.moves), d.detail);
      checked++;
    }
  }
  console.log("drill DRs checked:", checked);
  assert.ok(checked > 0);
});

test("EO and DR steps carry the case they leave, on the side of the next step", async () => {
  const { hyperParityOf } = await import("./hyperparity.ts");
  const sc = parseMoves(SCRAMBLE);
  const sols = [...solve(sc, DEFAULT_OPTIONS)];
  let inverseSeen = false;
  for (const s of sols.slice(0, 300)) {
    const drIdx = s.steps.findIndex((st) => st.kind === "DR");
    const htr = s.steps[drIdx + 1];
    const upTo = s.steps.slice(0, drIdx + 1);
    const normal = upTo.filter((st) => st.side === "normal").flatMap((st) => st.moves);
    const inverse = upTo.filter((st) => st.side === "inverse").flatMap((st) => st.moves);
    const axis = { ud: "UD", fb: "FB", rl: "LR" }[s.steps[drIdx].label.split(" ")[1]];
    const r = hyperParityOf(formatMoves([...invertMoves(inverse), ...sc, ...normal])).find((x) => x.axis === axis)!;
    const [eo, dr] = upTo;
    assert.equal(eo.label, `EO ${eo.label.split(" ")[1]}`);
    assert.equal(eo.case?.mcneill, dr.detail!.cases[0]);
    assert.match(dr.label, /^DR (ud|fb|rl)$/);
    assert.deepEqual(dr.case, caseNames(r[htr.side]));
    assert.equal(htr.label, "HTR");
    if (htr.side === "inverse") inverseSeen = true;
  }
  assert.ok(inverseSeen);
});

test("continue from a start: every solution begins with it, from the step it reaches", async () => {
  const { startStage } = await import("./solver.ts");
  const sc = parseMoves(SCRAMBLE);
  const ref = [...solve(sc, DEFAULT_OPTIONS)].sort((a, b) => a.moves.length - b.moves.length)[0];
  const startOf = (upTo: number) => {
    const steps = ref.steps.slice(0, upTo);
    return {
      normal: steps.filter((st) => st.side === "normal").flatMap((st) => st.moves),
      inverse: steps.filter((st) => st.side === "inverse").flatMap((st) => st.moves),
    };
  };
  const expected = ["none", "EO", "DR", "HTR", "solved"];
  for (let upTo = 0; upTo <= 4; upTo++) {
    const start = startOf(upTo);
    assert.equal(startStage(sc, start).stage, expected[upTo], `up to step ${upTo}`);
    const sols = [...solve(sc, DEFAULT_OPTIONS, undefined, start)];
    assert.ok(sols.length > 0, `up to step ${upTo}`);
    // a start that reaches EO or DR carries the case, since it has no step of its own for it
    if (upTo === 1 || upTo === 2) {
      const re = upTo === 1 ? /^EO (ud|fb|rl) \de\dc$/ : /^DR (ud|fb|rl) \d[a-d]\d$/;
      for (const s of sols) assert.match(s.steps.filter((st) => st.kind === "Start").at(-1)!.case!.mcneill, re);
    }
    const kinds = ["EO", "DR", "HTR", "Finish"].slice(upTo);
    for (const s of sols) {
      const rest = s.steps.filter((st) => st.kind !== "Start");
      assert.deepEqual(rest.map((st) => st.kind), kinds);
      // the start is kept as is, on its side
      const n = s.steps.filter((st) => st.side === "normal").flatMap((st) => st.moves);
      const i = s.steps.filter((st) => st.side === "inverse").flatMap((st) => st.moves);
      assert.deepEqual(n.slice(0, start.normal.length), start.normal);
      assert.deepEqual(i.slice(0, start.inverse.length), start.inverse);
      assert.ok(s.moves.length <= DEFAULT_OPTIONS.maxLength);
      assert.deepEqual(applyMoves(solved(), `${SCRAMBLE} ${formatMoves(s.moves)}`), solved(), formatMoves(s.moves));
    }
    // the reference solution is found again from any of its own steps
    if (upTo >= 2) assert.ok(sols.some((s) => s.moves.length <= ref.moves.length), `up to step ${upTo}`);
  }
});
