import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { applyFilters, periodLabel, periodOptions, readState, resolveTeam, stateQuery, teamInfo } from "../js/data.js";
import { classify, setZoneGeometry, zoneAt } from "../js/zones.js";
import { COURT, setCourtGeometry } from "../js/court.js";
import { contextTable, filterPossessions, nbaPlayType, playType, playTypeTable } from "../js/possessions.js";

const registry = JSON.parse(readFileSync(new URL("../../data/teams.json", import.meta.url)));
const store = (vals) => (k) => (k in vals ? vals[k] : null);
const NBA = teamInfo(registry, "nop").league;
const NCAAM = teamInfo(registry, "lsu").league;

test("team: the address wins", () => {
  assert.equal(resolveTeam("?team=nop", store({ team: "lsu" }), registry), "nop");
  assert.equal(resolveTeam("?team=lsu&player=5", store({ team: "nop" }), registry), "lsu");
});

test("team: a bare address opens the remembered team, else LSU", () => {
  assert.equal(resolveTeam("", store({ team: "nop" }), registry), "nop");
  assert.equal(resolveTeam("", store({}), registry), "lsu");
  assert.equal(resolveTeam("?team=bogus", store({ team: "zzz" }), registry), "lsu");
});

test("team: a link from before the toggle opens LSU even for a Pelicans viewer", () => {
  assert.equal(resolveTeam("?season=2027&player=123&base=d1", store({ team: "nop" }), registry), "lsu");
});

test("team rides in the address and round-trips", () => {
  const state = { team: "nop", season: "2027", base: "nba", samePos: false, player: "9", game: "", venue: "", half: "4", assist: "" };
  const q = stateQuery(state);
  assert.ok(q.startsWith("team=nop"));
  assert.equal(readState(`?${q}`, store({})).team, "nop");
});

test("teamInfo joins the league", () => {
  const t = teamInfo(registry, "nop");
  assert.equal(t.name, "New Orleans Pelicans");
  assert.equal(t.data, "data/nba");
  assert.deepEqual(t.league.baselines, ["nba"]);
  assert.equal(t.league.period, "quarter");
});

test("period labels and filter options follow the league", () => {
  assert.equal(periodLabel(1, NCAAM), "1st half");
  assert.equal(periodLabel(3, NCAAM), "OT");
  assert.equal(periodLabel(4, NBA), "4th quarter");
  assert.equal(periodLabel(5, NBA), "OT");
  assert.equal(periodLabel(6, NBA), "OT2");
  assert.deepEqual(periodOptions(NBA).map(([v]) => v), ["", "1", "2", "3", "4", "ot"]);
  assert.deepEqual(periodOptions(NCAAM).map(([, l]) => l), ["Both", "1st half", "2nd half", "Overtime"]);
});

test("period filter: 4th quarter and NBA overtime", () => {
  const shots = [1, 2, 3, 4, 5].map((h) => ({ half: h, shooter_id: "1", made: false }));
  assert.deepEqual(applyFilters(shots, { half: "4", periods: 4 }).map((s) => s.half), [4]);
  assert.deepEqual(applyFilters(shots, { half: "ot", periods: 4 }).map((s) => s.half), [5]);
  assert.deepEqual(applyFilters(shots, { half: "ot" }).map((s) => s.half), [3, 4, 5]);   // college default
  const poss = [3, 5].map((h) => ({ half: h, game_id: "g", home_away: "home", lineup: [] }));
  assert.deepEqual(filterPossessions(poss, { half: "ot", periods: 4 }).map((p) => p.half), [5]);
});

test("NBA court and zones", () => {
  setCourtGeometry(NBA.court);
  setZoneGeometry(NBA.court);
  try {
    assert.equal(COURT.arc3, 23.75);
    assert.equal(COURT.laneHalf, 8);
    // A corner three 22 ft from the rim along the baseline, about 7 ft up: corner 3.
    assert.equal(classify(3, 7, 3), "C3-L");
    assert.equal(classify(47, 7, 3), "C3-R");
    // A 23-ft two straight out front is a long 2.
    assert.equal(classify(25, 23, 2), "LONG2");
    // On the court map, 23 ft out is still inside the NBA arc; 24 ft is outside.
    assert.equal(zoneAt(0, 23), "LONG2");
    assert.equal(zoneAt(0, 24), "AB3-C");
    assert.equal(zoneAt(-22.5, 8), "C3-L");
    assert.equal(zoneAt(-22.5, 10), "AB3-L");
  } finally {
    setCourtGeometry(NCAAM.court);
    setZoneGeometry(NCAAM.court);
  }
  // College geometry is back: 23 ft straight out is beyond the college arc.
  assert.equal(zoneAt(0, 23), "AB3-C");
});

test("NBA play types come from the shot type", () => {
  const cases = [
    ["Step Back Jump Shot", 3, "Step-back 3"],
    ["Step Back Bank Jump Shot", 2, "Step-back 2"],
    ["Tip Shot", 2, "Tip-in"],
    ["Layup Shot Putback", 2, "Tip-in"],
    ["Putback Dunk Shot", 2, "Tip-in"],
    ["Turnaround Hook Shot", 2, "Hook"],
    ["Turnaround Fade Away Jump Shot", 2, "Turnaround / fade-away"],
    ["Fade Away Jump Shot", 2, "Turnaround / fade-away"],
    ["Pullup Jump Shot", 3, "Pull-up 3"],
    ["Running Pullup Jump Shot", 2, "Pull-up 2"],
    ["Driving Floating Jump Shot", 2, "Floater"],
    ["Driving Finger Roll Layup", 2, "Driving layup"],
    ["Layup Driving Reverse", 2, "Driving layup"],
    ["Cutting Layup Shot", 2, "Layup"],
    ["Alley Oop Dunk Shot", 2, "Alley-oop"],
    ["Cutting Dunk Shot", 2, "Dunk"],
    ["Jump Shot", 3, "Catch-and-shoot 3"],
    ["Jump Shot", 2, "Mid-range jumper"],
  ];
  for (const [type, pa, want] of cases) assert.equal(nbaPlayType(type, pa), want, type);
  const shots = [{ shot_type: "Step Back Jump Shot", desc: "makes 26-foot three point jumper", pa: 3, made: true, pts: 3 }];
  assert.equal(playTypeTable(shots, 1, "nba")[0].type, "Step-back 3");
  // College keeps reading the play text, so its categories don't change.
  assert.equal(playTypeTable(shots, 1, "ncaam")[0].type, playType(shots[0].desc, 3));
});

test("context table names the period and counts the team's code", () => {
  const P = (team, start) => ({ team, start, context: "half_court", pts: 1, tov: 0, oreb: false, second_chance_pts: 0 });
  const rows = [P("NOP", "period_start"), P("NOP", "opp_score"), P("OPP", "period_start")];
  const t = contextTable(rows, "quarter");
  assert.equal(t.total.poss, 2);
  assert.ok(t.rows.some((r) => r.label === "Start of a quarter"));
  assert.ok(!t.rows.some((r) => r.label === "Start of a half"));
  assert.ok(contextTable(rows).rows.some((r) => r.label === "Start of a half"));
});
