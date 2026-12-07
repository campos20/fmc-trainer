import { test } from "node:test";
import assert from "node:assert/strict";
import { copyText, parseNiss, stateAlg } from "./niss.ts";
import { generateRandom, parseLines, toCSV } from "./lab.ts";

test("parseNiss splits normal and inverse moves", () => {
  assert.deepEqual(parseNiss("R U (F' D) L2 // comment"), { normal: "R U L2", inverse: "F' D" });
  assert.throws(() => parseNiss("R (U"));
  assert.throws(() => parseNiss("R X"));
});

test("stateAlg puts inverted inverse moves first", () => {
  assert.equal(stateAlg("R U", parseNiss("F (D B)")), "B' D' R U F");
});

test("lab: paper scramble pasted, random states are all in DR", () => {
  const scr = "U' R2 L2 F2 B2 R2 F2 B2 U' B2 R2 L2 U' B2 R2 F2 U2 R2 L2 F2 U2 B2 L2 U F2 B2";
  const { records, errors } = parseLines(`${scr}\n${scr} | D (B2)\nR U F\n`);
  assert.equal(records.length, 2);
  assert.equal(records[0].normal.name, "2c4");
  assert.equal(errors.length, 1);
  assert.equal(errors[0].line, 3);
  const rnd = generateRandom(50);
  assert.equal(rnd.length, 50);
  assert.ok(rnd.every((r) => r.axis === "UD"));
  assert.equal(toCSV(rnd).split("\n").length, 51);
});

test("copyText writes the skeleton as the table shows it, and it loads back", () => {
  const text = copyText([
    { side: "inverse", moves: "U D' F R", label: "EO rl", case: { wen: "2e4c", kinney: "2e4c" }, count: 4, total: 4 },
    { side: "inverse", moves: "L2 F' B2 D' R2 D'", label: "DR fb", case: { wen: "0c2", kinney: "0c2" }, count: 6, total: 10,
      detail: { cases: ["2e4c"], family: "R F2 R", findable: true, text: "L2 F' B2 [D' R2 D']" } },
    { side: "normal", moves: "D2", label: "Finish", count: 1, total: 16 },
  ]);
  assert.equal(text, "(U D' F R) // EO rl 2e4c 4/4\n(L2 F' B2 [D' R2 D']) // DR fb 0c2 · 2e4c · R F2 R 6/10\nD2 // Finish 1/16");
  assert.deepEqual(parseNiss(text), { normal: "D2", inverse: "U D' F R L2 F' B2 D' R2 D'" });
});
