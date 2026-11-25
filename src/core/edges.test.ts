import { test } from "node:test";
import assert from "node:assert/strict";
import { applyAlg, eoStats, solvedEdges } from "./edges.ts";

test("EO stats for the reference scramble", () => {
  const scramble = "R' U' F R2 B2 L2 B2 U R2 D2 U R2 D' B2 D' L' R B' R' F' R' B U B R' U' F";
  const stats = eoStats(applyAlg(solvedEdges(), scramble));
  for (const s of stats) console.log(s.axis, s.signature, s.layers.map((l) => `${l.name}:${l.edges.join(",")}`).join(" | "));
  assert.deepEqual(stats.map((s) => s.signature), ["132", "413", "101"]);
});

test("superflip-ish sanity: single F flips 4 edges on FB only", () => {
  const stats = eoStats(applyAlg(solvedEdges(), "F"));
  assert.deepEqual(stats.map((s) => s.total), [4, 0, 0]);
});
