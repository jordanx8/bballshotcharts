import { test } from "node:test";
import assert from "node:assert/strict";

import { CONFIG } from "../js/efficiency.js";
import { expectedPoints, prepareBaseline, qualityRows } from "../js/quality.js";
import { assistNetwork, topConnections } from "../js/assists.js";

const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test("expected points: hand-computed smoothing", () => {
  // Two 2-pt cells: at the shot spot (40 fga, 48 pts) and 2 ft away (40 fga, 32 pts).
  const cells = [[25, 10, 2, 40, 24, 48], [27, 10, 2, 40, 16, 32]];
  const prep = prepareBaseline(cells);
  const w = Math.exp(-4 / (2 * 4));          // 2 ft away at sigma 2
  const expected = (48 + w * 32) / (40 + w * 40);
  assert.ok(close(expectedPoints({ x: 25, y: 10, pa: 2 }, prep), expected));
});

test("2s and 3s at the arc use their own attempts", () => {
  const cells = [[25, 22, 2, 100, 40, 80], [25, 23, 3, 100, 35, 105]];
  const prep = prepareBaseline(cells);
  assert.ok(close(expectedPoints({ x: 25, y: 22, pa: 2 }, prep), 0.8));
  assert.ok(close(expectedPoints({ x: 25, y: 23, pa: 3 }, prep), 1.05));
});

test("fallbacks: wider smoothing, then the overall PPS for that attempt type", () => {
  // 20 attempts 3 ft away: too few at sigma 2 (weighted), enough at sigma 4? W = 20*exp(-9/32) ~ 15 -> no.
  const thin = [[28, 10, 2, 20, 10, 20], [5, 1, 2, 200, 80, 160]];
  const prep = prepareBaseline(thin);
  assert.ok(close(expectedPoints({ x: 25, y: 10, pa: 2 }, prep), (20 + 160) / 220), "overall 2-pt PPS");
  // 60 attempts 3 ft away: thin at sigma 2, enough at sigma 4 -> local value 1.0.
  const wide = prepareBaseline([[28, 10, 2, 60, 30, 60], [5, 1, 2, 200, 80, 160]]);
  const W2 = 60 * Math.exp(-9 / 8);
  assert.ok(W2 < CONFIG.qualityMinNearby, "thin at sigma 2");
  assert.ok(close(expectedPoints({ x: 25, y: 10, pa: 2 }, wide), 1.0));
  // No location -> overall.
  assert.ok(close(expectedPoints({ x: null, y: null, pa: 2 }, wide), (60 + 160) / 260));
});

test("spec example: 110 points vs 105 expected over 100 attempts", () => {
  // Every shot at one spot where the baseline scores 1.05 per attempt.
  const cells = [[25, 1, 2, 1000, 525, 1050]];
  const shots = [];
  for (let i = 0; i < 100; i++) {
    shots.push({ shooter_id: "p", shooter: "Player", x: 25, y: 1, pa: 2, made: i < 55, pts: i < 55 ? 2 : 0 });
  }
  const { players, team } = qualityRows(shots, cells);
  const r = players[0];
  assert.equal(r.fga, 100);
  assert.ok(close(r.pps, 1.10));
  assert.ok(close(r.xpps, 1.05));
  assert.ok(close(r.making, 0.05));
  assert.ok(close(r.added, 5));
  assert.equal(team.fga, 100);
});

test("assist network: pairs, shares, top connections", () => {
  const mk = (shooter, assister, pts = 2, made = true) => ({
    shooter_id: shooter, shooter: shooter.toUpperCase(), assister_id: assister,
    assister: assister ? assister.toUpperCase() : null, made, pts: made ? pts : 0,
  });
  const shots = [
    mk("b", "d", 3), mk("b", "d", 3), mk("c", "d"), mk("c", null), mk("d", "b"),
    mk("b", null, 2, false),
  ];
  const net = assistNetwork(shots);
  assert.deepEqual(net.pairs[0], { passer: "d", scorer: "b", makes: 2, pts: 6 });
  assert.equal(net.passers[0].name, "D");
  assert.equal(net.passers[0].assists, 3);
  assert.equal(net.passers[0].pts, 8);
  const c = net.scorers.find((s) => s.id === "c");
  assert.equal(c.makes, 2);
  assert.equal(c.share, 0.5);
  assert.equal(net.cell("d", "c").makes, 1);
  assert.equal(net.cell("c", "d"), null);
  assert.deepEqual(topConnections(net, "c").map((p) => `${p.passer}>${p.scorer}`), ["d>c"]);
});
