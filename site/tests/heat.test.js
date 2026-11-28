import { test } from "node:test";
import assert from "node:assert/strict";

import { attemptsNear, gridAt, heatGrid, heatThresholds } from "../js/heat.js";

// ESPN coordinates: x 0..50 with the rim at 25, y feet from the rim.
const shot = (x, y, made = false) => ({ x, y, pa: 2, made, pts: made ? 2 : 0 });
const close = (a, b, eps = 1e-6) => Math.abs(a - b) <= eps;

test("a lone shot counts 1 at its spot and about 0.61 at 1.5 ft", () => {
  const g = heatGrid([shot(25, 10)]);
  assert.equal(g.cols, 101);
  assert.equal(g.rows, 95);
  assert.ok(close(gridAt(g, 0, 10), 1), `${gridAt(g, 0, 10)}`);
  assert.ok(close(gridAt(g, 1.5, 10), Math.exp(-0.5)), `${gridAt(g, 1.5, 10)}`);
  assert.ok(close(g.max, 1));
  assert.ok(gridAt(g, 6, 10) < 1e-3, "beyond 3 sigma contributes ~nothing");
});

test("stacked shots add up", () => {
  const g = heatGrid([shot(25, 1), shot(25, 1, true), shot(25, 1)]);
  assert.ok(close(gridAt(g, 0, 1), 3));
  assert.ok(close(g.max, 3));
});

test("shots without a location are ignored", () => {
  const g = heatGrid([{ x: null, y: null, pa: 3, made: false, pts: 0 }]);
  assert.equal(g.max, 0);
});

test("attemptsNear counts exactly within the radius", () => {
  const shots = [shot(25, 1, true), shot(25, 3), shot(28, 1, true), shot(25, 4.5), shot(null, null)];
  // Distances from the rim spot (X 0, Y 1): 0, 2, 3, 3.5
  assert.deepEqual(attemptsNear(shots, 0, 1, 3), { attempts: 3, made: 2 });
  assert.deepEqual(attemptsNear(shots, 0, 30, 3), { attempts: 0, made: 0 });
});

test("thresholds for a small max", () => {
  const t = heatThresholds(3);
  assert.equal(t[0], 0.5);
  assert.ok(t.every((v, i) => i === 0 || v > t[i - 1]), "ascending");
  assert.ok(t.every((v) => v < 3), "all below max so the top band exists");
  assert.ok(t.length >= 4 && t.length <= 7, `${t}`);
});

test("thresholds for a large max", () => {
  const t = heatThresholds(120);
  assert.equal(t[0], 0.5);
  assert.ok(t.length >= 6 && t.length <= 7, `${t}`);
  assert.ok(t[t.length - 1] < 120 && t[t.length - 1] >= 40, `${t}`);
  const nice = new Set([0.5, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 15, 20, 25, 30, 40, 50, 60, 80, 100]);
  assert.ok(t.every((v) => nice.has(v)), `nice numbers: ${t}`);
});

test("empty selection gives no bands", () => {
  assert.deepEqual(heatThresholds(0), []);
  assert.deepEqual(heatThresholds(heatGrid([]).max), []);
});
