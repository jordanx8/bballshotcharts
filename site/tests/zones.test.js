import { test } from "node:test";
import assert from "node:assert/strict";

import { ZONES, classify, rateZone, zoneTable } from "../js/zones.js";

// ESPN coordinates: x 0..50 with the rim at 25, y feet from the rim.
const cases = [
  ["dunk", 25, 1, 2, "LT8"],
  ["7 ft floater, left", 20, 5, 2, "LT8"],
  ["left baseline 10 ft", 14, 2, 2, "MID8-L"],
  ["free-throw line", 25, 14, 2, "MID8-C"],
  ["right elbow 12 ft", 33, 9, 2, "MID8-R"],
  ["17 ft straight on", 25, 17, 2, "LONG2"],
  ["long 2 from the baseline", 6, 1, 2, "LONG2"],
  ["left corner 3", 3, 1, 3, "C3-L"],
  ["right corner 3, behind the rim plane", 48, -3, 3, "C3-R"],
  ["left wing 3", 9, 17, 3, "AB3-L"],
  ["top of the key 3", 25, 24, 3, "AB3-C"],
  ["right wing 3", 41, 17, 3, "AB3-R"],
];

for (const [name, x, y, pa, zone] of cases) {
  test(`${name} -> ${zone}`, () => assert.equal(classify(x, y, pa), zone));
}

test("every zone is covered by a case", () => {
  const hit = new Set(cases.map((c) => c[4]));
  assert.deepEqual([...hit].sort(), ZONES.map((z) => z.id).sort());
});

test("distance edges: 8 ft and 16 ft start the next band", () => {
  assert.equal(classify(25, 7.99, 2), "LT8");
  assert.equal(classify(25, 8, 2), "MID8-C");
  assert.equal(classify(25, 15.99, 2), "MID8-C");
  assert.equal(classify(25, 16, 2), "LONG2");
});

test("a 3PA right at the arc lands in a 3-point zone", () => {
  assert.equal(classify(25, 22, 3), "AB3-C");
  assert.equal(classify(25, 22, 2), "LONG2");
});

test("a 2 recorded beyond the arc lands in LONG2", () => {
  assert.equal(classify(25, 26, 2), "LONG2");
  assert.equal(classify(2, 2, 2), "LONG2");
});

test("no location means no zone", () => {
  assert.equal(classify(null, null, 2), null);
});

test("rating boundaries: exactly ±3 points is average", () => {
  // baseline 40% (40/100)
  assert.equal(rateZone(43, 100, 40, 100, 10).rating, "ok");     // +3.0
  assert.equal(rateZone(37, 100, 40, 100, 10).rating, "ok");     // -3.0
  assert.equal(rateZone(44, 100, 40, 100, 10).rating, "good");   // +4
  assert.equal(rateZone(36, 100, 40, 100, 10).rating, "bad");    // -4
  const r = rateZone(9, 20, 40, 100, 10);                       // 45% vs 40%
  assert.equal(r.rating, "good");
  assert.equal(r.diff, 5);
});

test("below the minimum or with no baseline there is no rating", () => {
  assert.equal(rateZone(9, 9, 40, 100, 10).rating, "none");
  assert.equal(rateZone(5, 6, 40, 100, 5).rating, "good");
  assert.equal(rateZone(5, 10, 0, 0, 10).rating, "none");
  assert.equal(rateZone(0, 0, 40, 100, 10).diff, null);
});

test("zoneTable rows, totals and shots without a location", () => {
  const shots = [
    { x: 25, y: 1, pa: 2, made: true, pts: 2 },
    { x: 25, y: 1, pa: 2, made: false, pts: 0 },
    { x: null, y: null, pa: 3, made: false, pts: 0 },
  ];
  const cells = [[25, 1, 2, 10, 6, 12], [25, 24, 3, 10, 3, 9]];
  const t = zoneTable(shots, cells, 1);
  assert.equal(t.rows.length, 10);
  const lt8 = t.rows.find((r) => r.id === "LT8");
  assert.equal(lt8.fga, 2);
  assert.equal(lt8.fgm, 1);
  assert.equal(lt8.baseFgPct, 0.6);
  assert.equal(lt8.diff, -10);
  assert.equal(lt8.rating, "bad");
  assert.equal(t.total.fga, 3);
  assert.equal(t.total.rating, "none");
  assert.equal(t.total.baseFgPct, 9 / 20);
});

import { zoneAt } from "../js/zones.js";

test("zoneAt agrees with classify for shots on the right side of the arc", () => {
  // ESPN (x, y) -> court X = x - 25
  for (const [x, y, pa, zone] of cases.map((c) => c.slice(1))) {
    const inside = zone.startsWith("C3") || zone.startsWith("AB3") ? pa === 3 : pa === 2;
    if (inside) assert.equal(zoneAt(x - 25, y), zone, `(${x}, ${y})`);
  }
});

test("zoneAt splits corners from wings at the break", () => {
  assert.equal(zoneAt(-23, 4), "C3-L");
  assert.equal(zoneAt(-23, 5), "AB3-L");
  assert.equal(zoneAt(-21, 4), "LONG2");
  assert.equal(zoneAt(0, 30), "AB3-C");
});
