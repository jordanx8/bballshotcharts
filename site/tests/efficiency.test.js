import { test } from "node:test";
import assert from "node:assert/strict";

import { CONFIG, adjustedDelta, computeHexes, hexOf, smoothAt } from "../js/efficiency.js";

test("hexOf puts the rim at the origin hex and neighbors in distinct hexes", () => {
  assert.equal(hexOf(0, 0).key, "0,0");
  assert.equal(hexOf(0.5, 0.5).key, "0,0");
  assert.notEqual(hexOf(5, 0).key, "0,0");
  const h = hexOf(10, 10);
  assert.ok(Math.hypot(h.cx - 10, h.cy - 10) <= CONFIG.hexRadius + 1e-9);
});

test("smoothAt matches a hand-computed Gaussian sum", () => {
  // One shot at the center (w=1) and one 4 ft away (w=exp(-16/32)=exp(-0.5)).
  const pts = [
    { X: 0, Y: 0, fga: 1, pts: 2 },
    { X: 4, Y: 0, fga: 1, pts: 0 },
    { X: 100, Y: 0, fga: 1, pts: 3 }, // beyond 3 sigma, ignored
  ];
  const { W, P } = smoothAt(0, 0, pts, 4);
  assert.ok(Math.abs(W - (1 + Math.exp(-0.5))) < 1e-12);
  assert.ok(Math.abs(P - 2) < 1e-12);
});

test("adjustedDelta shrinks toward the SEC value", () => {
  // W=10 shots worth 15 points, SEC 1.0, k=10 -> (15 + 10) / 20 = 1.25
  const { ppsAdj, delta } = adjustedDelta(10, 15, 1.0, 10);
  assert.ok(Math.abs(ppsAdj - 1.25) < 1e-12);
  assert.ok(Math.abs(delta - 0.25) < 1e-12);
});

test("a single make in an empty area is not a strong positive", () => {
  const shots = [{ x: 45, y: 20, pa: 3, made: true, pts: 3 }];
  const cells = [[45, 20, 3, 40, 14, 42]]; // SEC: 1.05 PPS there
  const [h] = computeHexes(shots, cells);
  assert.equal(h.count, 1);
  assert.equal(h.muted, true);
  assert.ok(h.delta < 0.2, `delta ${h.delta} should be small`);
});

test("a large hot sample shows a clear positive delta and is not muted", () => {
  const shots = [];
  for (let i = 0; i < 40; i++) shots.push({ x: 25, y: 1, pa: 2, made: i < 32, pts: i < 32 ? 2 : 0 });
  const cells = [[25, 1, 2, 400, 240, 480]]; // SEC: 1.2 PPS at the rim
  const [h] = computeHexes(shots, cells);
  assert.equal(h.muted, false);
  assert.ok(h.delta > 0.2, `delta ${h.delta}`);
});

test("hexes without located shots are not drawn", () => {
  const shots = [{ x: null, y: null, pa: 2, made: true, pts: 2 }];
  assert.deepEqual(computeHexes(shots, []), []);
});
