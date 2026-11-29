import { test } from "node:test";
import assert from "node:assert/strict";
import { CASES, DR_CORNER_STATES, fourCornerLabel, type Spot } from "./cases.ts";
import { applyMoves, solved, CORNERS } from "./cube.ts";
import { classifyDRud, tetradLabel } from "./hyperparity.ts";

test("learn page: every example is in the case it illustrates", () => {
  for (const c of CASES) {
    const h = classifyDRud(applyMoves(solved(), c.example));
    assert.equal(h.htrUpToRotation ? `${h.name}*` : h.name, c.name, c.example);
    assert.equal(h.parity, c.parity, c.name);
    assert.ok(c.ud.includes(h.ud), c.name);
  }
  assert.equal(CASES.reduce((a, c) => a + c.count, 0), DR_CORNER_STATES);
});

test("learn page: the 4a / 4b rule matches the tetrad labels", () => {
  const spot = (name: string) => name.replace(/[FB]/, "") as Spot;
  let checked = 0;
  for (let m = 0; m < 256; m++) {
    const set = [...Array(8).keys()].filter((i) => (m >> i) & 1);
    if (set.length !== 4) continue;
    const label = tetradLabel(set);
    const names = set.map((i) => CORNERS[i]);
    const rule = fourCornerLabel(names.filter((n) => n.includes("F")).map(spot), names.filter((n) => n.includes("B")).map(spot));
    if (label === "4a" || label === "4b") { assert.equal(rule, label, names.join(" ")); checked++; }
    else assert.equal(rule, "other", names.join(" "));
  }
  assert.equal(checked, 36);
});
