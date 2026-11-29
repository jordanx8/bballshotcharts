import { test } from "node:test";
import assert from "node:assert/strict";

import { getOptionalJSON, recordLine } from "../js/data.js";
import { AVERAGE_LABELS, initials, playerCard, resizedHeadshot } from "../js/playercard.js";

test("optional files: missing or bad means none", async () => {
  assert.equal(await getOptionalJSON("x", async () => { throw new Error("HTTP 404"); }), null);
  assert.equal(await getOptionalJSON("x", async () => "not an object"), null);
  assert.deepEqual(await getOptionalJSON("x", async () => ({ record: "6-14" })), { record: "6-14" });
});

test("record line", () => {
  assert.equal(recordLine({ record: "6-14", standing: "12th in the West" }), "6-14 · 12th in the West");
  assert.equal(recordLine({ record: "8-0", standing: null }), "8-0");
  assert.equal(recordLine({ record: null, standing: "1st in SEC" }), null);
  assert.equal(recordLine(null), null);
});

const JONES = {
  name: "Herbert Jones", jersey: "5", position: "F",
  headshot: "https://a.espncdn.com/i/headshots/nba/players/full/4277813.png",
  averages: { GP: "20", MIN: "25.2", PTS: "6.7", REB: "2.9", AST: "1.8", "FG%": "35.5", "3P%": "31.8", "FT%": "63.2" },
};

test("player card: full entry", () => {
  const c = playerCard(JONES, "ignored");
  assert.equal(c.name, "Herbert Jones");
  assert.equal(c.jersey, "#5");
  assert.equal(c.position, "F");
  assert.equal(c.headshot, "https://a.espncdn.com/combiner/i?img=/i/headshots/nba/players/full/4277813.png&w=160&h=116");
  assert.deepEqual(c.averages.map(([k]) => k), AVERAGE_LABELS);
  assert.deepEqual(c.averages[2], ["PTS", "6.7"]);
});

test("player card: no headshot, no averages, no entry", () => {
  const noShot = playerCard({ ...JONES, headshot: null });
  assert.equal(noShot.headshot, null);
  assert.equal(noShot.initials, "HJ");
  const noAvg = playerCard({ ...JONES, averages: null });
  assert.equal(noAvg.averages, null);
  const none = playerCard(undefined, "Trey Murphy III");
  assert.equal(none.name, "Trey Murphy III");
  assert.equal(none.initials, "TM");
  assert.equal(none.jersey, null);
  assert.equal(none.averages, null);
});

test("initials and resizing edge cases", () => {
  assert.equal(initials("Derrick Jones Jr."), "DJ");
  assert.equal(initials("Zion"), "Z");
  assert.equal(initials(""), "?");
  assert.equal(resizedHeadshot(null), null);
  assert.equal(resizedHeadshot("https://example.com/a.png"), "https://example.com/a.png");
});
