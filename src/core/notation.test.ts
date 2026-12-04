import { test } from "node:test";
import assert from "node:assert/strict";
import { CASES, FB_STATES, KINNEY_CASES, NUMBERED_CASES, UD_STATES, udPatternName, type Spot } from "./cases.ts";
import { applyMoves, CORNERS, cornerPerm, solved, type State } from "./cube.ts";
import { classifyDRud, tetradLabel, type HyperParity } from "./hyperparity.ts";
import { caseNames, fbName, kinneyCase, udName } from "./notation.ts";
import { hyperParityOf } from "./hyperparity.ts";
import { upgradeRecords, type LabRecord } from "./lab.ts";

const HALF = ["U2", "D2", "R2", "L2", "F2", "B2"];
const keyOf = (s: State) => cornerPerm(s).join();

/** One state per corner permutation reachable in DR. */
const ALL: { s: State; h: HyperParity }[] = (() => {
  const seen = new Set([keyOf(solved())]);
  const out = [solved()];
  for (let i = 0; i < out.length; i++) {
    for (const m of ["U", "D", ...HALF]) {
      const t = applyMoves(out[i], m);
      if (!seen.has(keyOf(t))) { seen.add(keyOf(t)); out.push(t); }
    }
  }
  return out.map((s) => ({ s, h: classifyDRud(s) }));
})();
const mcneill = (h: HyperParity) => (h.htrUpToRotation ? `${h.name}*` : h.name);

test("the case tables match all 40 320 corner states, and name + parity converts Kinney to McNeill", () => {
  assert.equal(ALL.length, 40320);
  const found = new Map<string, { count: number; even: Set<string>; odd: Set<string> }>();
  for (const { h } of ALL) {
    const k = kinneyCase(h);
    const f = found.get(k) ?? { count: 0, even: new Set<string>(), odd: new Set<string>() };
    f.count++;
    f[h.parity].add(mcneill(h));
    found.set(k, f);
    assert.equal(caseNames(h).kinney, `${k} (${h.qt}QT)`);
  }
  assert.equal(found.size, 17);
  for (const c of KINNEY_CASES) {
    const f = found.get(c.name)!;
    assert.equal(f.count, c.count, c.name);
    assert.deepEqual([...f.even].sort(), [...c.even].sort(), c.name);
    assert.deepEqual([...f.odd].sort(), [...c.odd].sort(), c.name);
    assert.equal(kinneyCase(classifyDRud(applyMoves(solved(), c.example))), c.name);
  }
  // both tables cover the same McNeill names
  assert.deepEqual([...new Set(KINNEY_CASES.flatMap((c) => [...c.even, ...c.odd]))].sort(), CASES.map((c) => c.name).sort());
});

test("half turns never change the case", () => {
  for (const { s, h } of ALL) {
    for (const m of ["R2", "F2", "U2"]) assert.equal(caseNames(classifyDRud(applyMoves(s, m))).kinney, caseNames(h).kinney);
  }
});

const badOf = (h: HyperParity) => (h.fbBadCorners.length > 4 ? CORNERS.filter((c) => !h.fbBadCorners.includes(c)) : h.fbBadCorners);
const onU = (cs: readonly string[]) => cs.filter((c) => c[0] === "U").length;

test("learn page: the 1/2/3 rules", () => {
  const telling = new Set<string>(); // half-turn classes of BS/OB 1 and B/B 3 where the rule shows
  for (const { h } of ALL) {
    if (!h.sub) continue;
    const bad = badOf(h);
    const d = bad.filter((c) => h.dCorners.includes(c)).length;
    const name = kinneyCase(h);
    if (name.startsWith("S/OF")) assert.equal(h.sub === 1, d === 0 || d === 4);
    if (name.startsWith("B/B")) {
      assert.equal(h.sub === 2, d === 0 || d === 4);
      // bad corners two on U and two on D: 1 has the D stickers 2-2 too, 3 has them 3-1
      if (onU(bad) === 2 && h.sub === 1) assert.equal(onU(h.dCorners), 2);
      if (onU(bad) === 2 && h.sub === 3) assert.notEqual(onU(h.dCorners), 2);
    }
    if (name.startsWith("BS/OB") && onU(bad) === 1 && onU(h.dCorners) === 2) { assert.equal(h.sub, 1); telling.add(name); }
  }
  assert.ok(telling.has("BS/OB 1"));
});

test("learn page: half turns alone always reach the pattern the rules need", () => {
  const good = ({ h }: { h: HyperParity }) => {
    const bad = badOf(h), name = kinneyCase(h);
    if (name.startsWith("B/B")) return onU(bad) === 2;
    if (name === "BS/OB 1") return onU(bad) === 1 && onU(h.dCorners) === 2;
    return name.startsWith("BS/OB") ? onU(bad) === 1 : true;
  };
  const uGood = ({ h }: { h: HyperParity }) => onU(h.dCorners) === 2;
  for (const ok of [good, uGood]) {
    const byKey = new Map(ALL.map((x) => [keyOf(x.s), x]));
    const reached = new Set(ALL.filter(ok).map((x) => keyOf(x.s)));
    const queue = [...reached];
    while (queue.length) {
      const x = byKey.get(queue.pop()!)!;
      for (const m of HALF) {
        const k = keyOf(applyMoves(x.s, m));
        if (!reached.has(k)) { reached.add(k); queue.push(k); }
      }
    }
    assert.equal(reached.size, ALL.length);
  }
});

test("learn page: the UD rule (2-2 split)", () => {
  // both faces seen from above: B side is the top row
  const spot = (n: string) => `${n.includes("B") ? "U" : "D"}${n.includes("L") ? "L" : "R"}` as Spot;
  let checked = 0;
  for (let m = 0; m < 256; m++) {
    const names = CORNERS.filter((_, i) => (m >> i) & 1);
    const u = names.filter((n) => n[0] === "U").map(spot), d = names.filter((n) => n[0] === "D").map(spot);
    if (u.length !== 2 || d.length !== 2) continue;
    assert.equal(udPatternName(u, d), udName(tetradLabel(names.map((n) => CORNERS.indexOf(n))), "kinney"), names.join(" "));
    checked++;
  }
  assert.equal(checked, 36);
});

test("lab: records saved without a subcase get one", () => {
  const alg = "U R2 U";
  const [r] = hyperParityOf(alg);
  const strip = (h: HyperParity) => { const c = { ...h }; delete c.sub; return c; };
  const rec: LabRecord = { id: 1, source: "pasted", input: alg, alg, axis: r.axis, normal: strip(r.normal), inverse: strip(r.inverse) };
  assert.equal(kinneyCase(upgradeRecords([rec])[0].normal), "B/B 1");
});

test("learn page: every picture is in the state it illustrates", () => {
  for (const x of FB_STATES) {
    const h = classifyDRud(applyMoves(solved(), x.alg));
    assert.deepEqual([fbName(h.fb, "kinney"), h.fb], [x.label, x.mcneill]);
  }
  for (const x of UD_STATES) {
    const h = classifyDRud(applyMoves(solved(), x.alg));
    assert.deepEqual([udName(h.ud, "kinney"), h.ud], [x.label, x.mcneill]);
  }
});

test("learn page: the pictures of the numbered cases show what their captions say", () => {
  const badAt = new Map<string, string>();
  for (const x of NUMBERED_CASES) {
    const h = classifyDRud(applyMoves(solved(), x.alg));
    assert.equal(kinneyCase(h), x.name);
    const bad = h.fbBadCorners, place = x.name.split(" ")[0];
    assert.ok(bad.length <= 4, x.name); // the odd ones out, not the good ones
    assert.equal(badAt.get(place) ?? bad.join(), bad.join(), x.name);
    badAt.set(place, bad.join());
    const yellowBad = bad.filter((c) => h.dCorners.includes(c)).length;
    const expected: Record<string, unknown> = {
      "S/OF 1": yellowBad === 0, "S/OF 2": yellowBad === 2,
      "B/B 1": yellowBad === 2 && onU(bad) === 2 && onU(h.dCorners) === 2,
      "B/B 2": yellowBad === 4,
      "B/B 3": yellowBad === 2 && onU(bad) === 2 && onU(h.dCorners) === 3,
      "BS/OB 1": onU(bad) === 1 && onU(h.dCorners) === 2,
      "BS/OB 2": onU(bad) === 1 && onU(h.dCorners) === 3,
    };
    assert.equal(expected[x.name], true, x.name);
  }
});
