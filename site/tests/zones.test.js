import { test } from "node:test";
import assert from "node:assert/strict";

import { classify, zoneTable } from "../js/zones.js";

// ESPN coordinates: x 0..50 with the rim at 25, y feet from the rim.
const cases = [
  ["dunk", 25, 1, 2, "RIM"],
  ["left block", 21, 6, 2, "PAINT-L"],
  ["right block", 29, 6, 2, "PAINT-R"],
  ["left elbow jumper", 15, 12, 2, "MID-L"],
  ["free-throw line jumper", 25, 14, 2, "MID-C"],
  ["right baseline jumper", 40, 2, 2, "MID-R"],
  ["left corner 3", 3, 1, 3, "C3-L"],
  ["right corner 3", 48, -3, 3, "C3-R"],
  ["left wing 3", 9, 17, 3, "WING3-L"],
  ["top of the key 3", 25, 24, 3, "TOP3"],
  ["right wing 3", 41, 17, 3, "WING3-R"],
];

for (const [name, x, y, pa, zone] of cases) {
  test(`${name} -> ${zone}`, () => assert.equal(classify(x, y, pa), zone));
}

test("a 3PA right at the arc lands in a 3-point zone", () => {
  // 22 ft straight out: inside 22' 1.75" by location, but the source says it was a 3.
  assert.equal(classify(25, 22, 3), "TOP3");
  assert.equal(classify(25, 22, 2), "MID-C");
});

test("no location means no zone", () => {
  assert.equal(classify(null, null, 2), null);
});

test("zoneTable totals include shots without a location", () => {
  const shots = [
    { x: 25, y: 1, pa: 2, made: true, pts: 2 },
    { x: null, y: null, pa: 3, made: false, pts: 0 },
  ];
  const cells = [[25, 1, 2, 10, 6, 12]];
  const t = zoneTable(shots, cells);
  assert.equal(t.total.fga, 2);
  const rim = t.rows.find((r) => r.id === "RIM");
  assert.equal(rim.fga, 1);
  assert.equal(rim.secPps, 1.2);
  assert.ok(Math.abs(rim.delta - 0.8) < 1e-12);
});
