import { test } from "node:test";
import assert from "node:assert/strict";

import { applyFilters, playerPosition, readState, stateQuery } from "../js/data.js";

const store = (vals) => (k) => (k in vals ? vals[k] : null);

test("defaults when neither the URL nor storage say anything", () => {
  const s = readState("", store({}));
  assert.equal(s.base, "power");
  assert.equal(s.samePos, false);
  assert.equal(s.season, null);
  assert.deepEqual([s.player, s.game, s.venue, s.half, s.assist], ["", "", "", "", ""]);
});

test("storage fills in what the URL doesn't say", () => {
  const s = readState("?player=123", store({ baseline: "sec", samePos: "1" }));
  assert.equal(s.base, "sec");
  assert.equal(s.samePos, true);
  assert.equal(s.player, "123");
});

test("the URL wins over storage", () => {
  const s = readState("?base=d1&samepos=0&season=2027&shots=assisted&half=ot",
    store({ baseline: "sec", samePos: "1" }));
  assert.equal(s.base, "d1");
  assert.equal(s.samePos, false);
  assert.equal(s.season, "2027");
  assert.equal(s.assist, "assisted");
  assert.equal(s.half, "ot");
});

test("stateQuery round-trips through readState", () => {
  const state = { team: "lsu", season: "2027", base: "d1", samePos: true, player: "5", game: "", venue: "away", half: "2", assist: "" };
  const back = readState(`?${stateQuery(state)}`, store({}));
  assert.deepEqual(back, state);
  assert.ok(!stateQuery(state).includes("game="), "empty filters are left out");
});

test("applyFilters and playerPosition", () => {
  const shots = [
    { shooter_id: "1", position: "G", game_id: "a", home_away: "home", half: 1, made: true, assister_id: "2" },
    { shooter_id: "1", position: "G", game_id: "b", home_away: "away", half: 3, made: false, assister_id: null },
    { shooter_id: "2", position: "F", game_id: "a", home_away: "home", half: 2, made: true, assister_id: null },
  ];
  assert.equal(applyFilters(shots, { player: "1" }).length, 2);
  assert.equal(applyFilters(shots, { half: "ot" }).length, 1);
  assert.equal(applyFilters(shots, { assist: "unassisted" }).length, 1);
  assert.equal(playerPosition(shots, "1"), "G");
  assert.equal(playerPosition(shots, ""), null);
});
