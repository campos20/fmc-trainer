import { test } from "node:test";
import assert from "node:assert/strict";
import { applyMoves, isDRud, solved } from "./cube.ts";
import { HTR_CORNERS, classifyDRud, hyperParityOf } from "./hyperparity.ts";
import { invertAlg } from "./edges.ts";

const hp = (alg: string) => classifyDRud(applyMoves(solved(), alg));
const short = (alg: string) => {
  const h = hp(alg);
  return `FB ${h.fb} UD ${h.ud} ${h.parity} ${h.qt}`;
};

test("HTR corner group has 96 elements", () => {
  assert.equal(HTR_CORNERS.length, 96);
});

test("solved and half-turn states are 0c, UD 4a, 0 QT", () => {
  assert.equal(short(""), "FB 0c UD 4a even 0");
  assert.equal(short("R2 F2 U2 L2 B2 D2"), "FB 0c UD 4a even 0");
});

test("paper examples (from solved)", () => {
  // Generators table: U -> FB 4a + UD 4a, 1 QT sub-case
  assert.equal(short("U"), "FB 4a UD 4a odd 1");
  // Basic trigger R2 U R2 U' -> FB 4b, UD 4c (grid arrow), 2 QT
  assert.equal(short("R2 U R2 U'"), "FB 4b UD 4c even 2");
  // U R2 U' -> FB 4b, UD 4b
  const h = hp("U R2 U'");
  assert.equal(`${h.fb} ${h.ud}`, "4b 4b");
  // Generators table rows, each with its QT sub-case (odd/even variant by parity)
  assert.equal(short("R2 U R2 U2 F2 U F2"), "FB 4a UD 4a even 2"); // 2/3, even
  assert.equal(short("U R2 U R2 U2 F2 U"), "FB 4a UD 4a odd 3"); // 2/3, odd
  assert.equal(short("R2 U2 F2 U R2 U2 F2 U"), "FB 4a UD 4a even 2"); // 1/2 sub-case, even
  assert.equal(short("U R2 U R2 U"), "FB 2c UD 4c odd 3"); // 3/4, odd
  assert.equal(short("R2 U R2 U R2 U' B2 U"), "FB 2c UD 4c even 4"); // 4/5, even
  assert.equal(short("R2 U R2 U R2 U2 F2 U' R2 U"), "FB 4b UD 4b even 4"); // 4/5, even
});

test("U D' is HTR up to a y rotation: 0c+4a even 2, flagged", () => {
  const h = hp("U D'");
  assert.equal(`${h.fb} ${h.ud} ${h.parity} ${h.qt}`, "0c 4a even 2");
  assert.equal(h.htrUpToRotation, true);
  assert.equal(hp("U").htrUpToRotation, false);
  assert.equal(hp("").htrUpToRotation, false);
});

test("diagonal corner swap returns to 0c+4a but with odd parity: fake HTR", () => {
  const h = hp("U R2 U2 F2 U R2 U2 F2 U' R2 U2 F2");
  assert.equal(`${h.fb} ${h.ud} ${h.parity}`, "0c 4a odd");
  assert.equal(h.qt, 3); // "0c3" fake HTR
});

test("paper example solve: 2c4 and its path 2c4-2c3-4b2-4a1-0c0", () => {
  const scr = "U' R2 L2 F2 B2 R2 F2 B2 U' B2 R2 L2 U' B2 R2 F2 U2 R2 L2 F2 U2 B2 L2 U F2 B2";
  assert.ok(isDRud(applyMoves(solved(), scr)));
  assert.equal(hp(scr).name, "2c4");
  assert.equal(hp(`${scr} D`).name, "2c3");
  assert.equal(hp(`${scr} D R2 D'`).name, "4b2");
  assert.equal(hp(`${scr} D R2 D' U2 R2 D`).name, "4a1");
  assert.equal(hp(`${scr} D R2 D' U2 R2 D U2 L2 D' B2`).name, "0c0");
  // the full 14-move solution solves the cube
  const sol = "D B2 R2 U2 B2 R2 B2 D' R2 D U2 L2 D' B2";
  assert.deepEqual(applyMoves(solved(), `${scr} ${sol}`), solved());
});

test("QT parity always matches corner parity", () => {
  let alg = "";
  const moves = ["U", "U'", "D", "D'", "U2", "D2", "R2", "L2", "F2", "B2"];
  for (let i = 0; i < 300; i++) {
    alg += " " + moves[(i * 7 + (i >> 2)) % moves.length];
    const h = hp(alg);
    assert.equal(h.qt % 2 === 1, h.parity === "odd");
    assert.ok(h.qt <= 5);
  }
});

test("hyperParityOf finds the DR axis, including on other axes, and the inverse", () => {
  const scr = "U' R2 L2 F2 B2 R2 F2 B2 U' B2 R2 L2 U' B2 R2 F2 U2 R2 L2 F2 U2 B2 L2 U F2 B2";
  const r = hyperParityOf(scr);
  assert.deepEqual(r.map((x) => x.axis), ["UD"]);
  assert.equal(r[0].normal.name, "2c4");
  assert.equal(r[0].inverse.name, hp(invertAlg(scr)).name);
  // same case rotated so the DR axis is F/B: relabel U->F, F->D, D->B, B->U
  const rot = scr.replace(/[UFDB]/g, (f) => ({ U: "F", F: "D", D: "B", B: "U" })[f]!);
  const r2 = hyperParityOf(rot);
  assert.deepEqual(r2.map((x) => x.axis), ["FB"]);
  assert.equal(r2[0].normal.name, "2c4");
  // a random-ish non-DR scramble has no DR axis
  assert.deepEqual(hyperParityOf("R' U' F R2 B2 L2 B2 U R2 D2 U R2 D' B2 D' L' R B' R' F' R' B U B R' U' F"), []);
});
