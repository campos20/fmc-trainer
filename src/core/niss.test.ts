import { test } from "node:test";
import assert from "node:assert/strict";
import { parseNiss, stateAlg } from "./niss.ts";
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
