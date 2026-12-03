import { test } from "node:test";
import assert from "node:assert/strict";

import { contextTable, filterPossessions, lineupTable, nameMap, onOffTable, playType, playTypeTable } from "../js/possessions.js";

const close = (a, b, eps = 1e-9) => Math.abs(a - b) <= eps;

test("play type rules and order", () => {
  const cases = [
    ["Pablo Tamba makes 0-foot tip in layup", 2, "Tip-in"],
    ["Brice Dessert makes 1-foot tip in dunk", 2, "Tip-in"],
    ["Mo Dioubate makes 2-foot alley oop dunk (Donovan Dent assists)", 2, "Alley-oop"],
    ["Brice Dessert makes 3-foot dunk", 2, "Dunk"],
    ["Donovan Dent misses driving layup", 2, "Driving layup"],
    ["Mo Dioubate makes layup", 2, "Layup"],
    ["Donovan Dent makes 8-foot floating jump shot", 2, "Floater"],
    ["Michael Ruzic misses 6-foot hook shot", 2, "Hook"],
    ["Skyy Clark makes 24-foot three point step back jumpshot", 3, "Step-back 3"],
    ["Skyy Clark misses 15-foot step back jumpshot", 2, "Step-back 2"],
    ["Donovan Dent misses 12-foot pullup jump shot", 2, "Pull-up 2"],
    ["Donovan Dent misses 25-foot three point pullup jump shot", 3, "Pull-up 3"],
    ["Mo Dioubate makes 9-foot turnaround jump shot", 2, "Turnaround"],
    ["Abdi Bashir Jr. makes 24-foot three point jumper", 3, "Catch-and-shoot 3"],
    ["Robert Miller III makes 15-foot jumper", 2, "Mid-range jumper"],
  ];
  for (const [desc, pa, want] of cases) assert.equal(playType(desc, pa), want, desc);
});

test("play type table", () => {
  const shots = [
    { desc: "a makes dunk", pa: 2, made: true, pts: 2 },
    { desc: "a makes dunk", pa: 2, made: true, pts: 2 },
    { desc: "a misses 25-foot three point jumper", pa: 3, made: false, pts: 0 },
    { desc: "a makes 25-foot three point jumper", pa: 3, made: true, pts: 3 },
  ];
  const t = playTypeTable(shots, 3);
  assert.equal(t[0].type, "Dunk");
  assert.equal(t[0].pps, 2);
  assert.equal(t[0].share, 0.5);
  assert.equal(t[1].type, "Catch-and-shoot 3");
  assert.equal(t[1].fgPct, 0.5);
  assert.ok(t.every((r) => r.thin));
});

const P = (team, start, context, pts, extra = {}) => ({
  team, start, context, pts, tov: 0, oreb: false, second_chance_pts: 0, lineup: ["a", "b", "c", "d", "e"],
  game_id: "g", home_away: "home", half: 1, ...extra,
});

test("context table partitions LSU possessions", () => {
  const rows = [
    P("LSU", "def_rebound", "transition", 2),
    P("LSU", "live_turnover", "transition", 3),
    P("LSU", "def_rebound", "half_court", 0, { tov: 1 }),
    P("LSU", "opp_score", "half_court", 2, { oreb: true, second_chance_pts: 2 }),
    P("LSU", "period_start", "half_court", 1),
    P("OPP", "opp_score", "half_court", 2),
  ];
  const t = contextTable(rows);
  const byId = Object.fromEntries(t.rows.map((r) => [r.id, r]));
  assert.equal(byId.transition.poss, 2);
  assert.ok(close(byId.transition.ppp, 2.5));
  assert.equal(byId.after_stop.tovRate, 1);
  assert.equal(byId.after_score.poss, 1);
  assert.equal(t.rows.reduce((a, r) => a + r.poss, 0), t.total.poss);
  assert.equal(t.total.poss, 5);
  assert.equal(t.secondChance.poss, 1);
  assert.equal(t.secondChance.secondChancePts, 2);
});

test("lineups: offense and defense per 100, min possessions, player filter", () => {
  const A = ["a", "b", "c", "d", "e"];
  const B = ["a", "b", "c", "d", "f"];
  const rows = [
    ...Array.from({ length: 10 }, () => P("LSU", "opp_score", "half_court", 1, { lineup: A })),
    ...Array.from({ length: 10 }, () => P("OPP", "opp_score", "half_court", 0.8, { lineup: A })),
    ...Array.from({ length: 4 }, () => P("LSU", "opp_score", "half_court", 2, { lineup: B })),
  ];
  const all = lineupTable(rows, { minPoss: 1 });
  const a = all.find((u) => u.key === A.join(","));
  assert.ok(close(a.ortg, 100) && close(a.drtg, 80) && close(a.net, 20));
  assert.equal(lineupTable(rows, { minPoss: 5 }).length, 1);
  assert.deepEqual(lineupTable(rows, { minPoss: 1, player: "f" }).map((u) => u.key), [B.join(",")]);
});

test("on/off splits", () => {
  const rows = [
    P("LSU", "x", "half_court", 2, { lineup: ["a", "b", "c", "d", "e"] }),
    P("LSU", "x", "half_court", 0, { lineup: ["f", "b", "c", "d", "e"] }),
    P("OPP", "x", "half_court", 3, { lineup: ["f", "b", "c", "d", "e"] }),
  ];
  const a = onOffTable(rows).find((r) => r.id === "a");
  assert.equal(a.on.offPoss, 1);
  assert.ok(close(a.on.ortg, 200));
  assert.equal(a.off.offPoss, 1);
  assert.ok(close(a.off.ortg, 0));
  assert.ok(close(a.off.drtg, 300));
  assert.equal(a.on.drtg, null);
});

test("possession filters", () => {
  const rows = [P("LSU", "x", "half_court", 2, { half: 3 }), P("LSU", "x", "half_court", 2, { lineup: ["z"] })];
  assert.equal(filterPossessions(rows, { half: "ot" }).length, 1);
  assert.equal(filterPossessions(rows, { player: "z" }).length, 1);
});

import { groupTable, subsets } from "../js/possessions.js";

test("subsets of a five-man lineup", () => {
  const five = ["a", "b", "c", "d", "e"];
  assert.equal(subsets(five, 5).length, 1);
  assert.equal(subsets(five, 4).length, 5);
  assert.equal(subsets(five, 3).length, 10);
  assert.equal(subsets(five, 2).length, 10);
  assert.deepEqual(subsets(five, 2)[0], ["a", "b"]);
});

test("groupTable credits every subset, rates pairs, filters by player", () => {
  const A = ["a", "b", "c", "d", "e"];
  const B = ["a", "b", "c", "d", "f"];
  const rows = [
    ...Array.from({ length: 6 }, () => P("LSU", "x", "half_court", 1, { lineup: A })),
    ...Array.from({ length: 4 }, () => P("OPP", "x", "half_court", 0.5, { lineup: A })),
    ...Array.from({ length: 2 }, () => P("LSU", "x", "half_court", 2, { lineup: B })),
  ];
  // One possession credits 5 four-man, 10 three-man and 10 two-man groups.
  const one = [P("LSU", "x", "half_court", 1, { lineup: A })];
  assert.equal(groupTable(one, { size: 4, minPoss: 1 }).length, 5);
  assert.equal(groupTable(one, { size: 3, minPoss: 1 }).length, 10);
  assert.equal(groupTable(one, { size: 2, minPoss: 1 }).length, 10);

  const pairs = groupTable(rows, { size: 2, minPoss: 1 });
  const ab = pairs.find((g) => g.key === "a,b");      // on the floor for all 12 possessions
  assert.equal(ab.offPoss, 8);
  assert.equal(ab.defPoss, 4);
  assert.ok(close(ab.ortg, 100 * (6 * 1 + 2 * 2) / 8));   // 125
  assert.ok(close(ab.drtg, 100 * (4 * 0.5) / 4));        // 50
  assert.ok(close(ab.net, 75));
  const ef = pairs.find((g) => g.key === "e,f");
  assert.equal(ef, undefined);                          // never on the floor together
  const ae = pairs.find((g) => g.key === "a,e");
  assert.equal(ae.poss, 10);                            // only the A possessions

  // Possessions of a pair = possessions with both on the floor.
  const both = rows.filter((p) => p.lineup.includes("a") && p.lineup.includes("f")).length;
  assert.equal(pairs.find((g) => g.key === "a,f").poss, both);

  assert.ok(groupTable(rows, { size: 2, minPoss: 1, player: "f" }).every((g) => g.players.includes("f")));
  assert.ok(groupTable(rows, { size: 3, minPoss: 11 }).every((g) => g.poss >= 11));
  // Sorted by net, high to low.
  const nets = pairs.map((g) => g.net);
  assert.ok(nets.every((n, i) => i === 0 || nets[i - 1] >= n || n === null));
});

test("nameMap names roster players who never shot or assisted", () => {
  const shots = [
    { shooter_id: "1", shooter: "Shot Taker", assister_id: "2", assister: "Pass Maker" },
    { shooter_id: "4", shooter: "Not On Roster", assister_id: null, assister: null },
  ];
  const roster = { "1": { name: "Shot Taker" }, "3": { name: "Bench Player" }, "5": { name: null } };
  const names = nameMap(shots, roster);
  assert.equal(names.get("3"), "Bench Player");
  assert.equal(names.get("2"), "Pass Maker");
  assert.equal(names.get("4"), "Not On Roster");
  assert.equal(names.has("5"), false);
  assert.equal(nameMap(shots).get("1"), "Shot Taker");
  assert.equal(nameMap(shots, null).size, 3);
});
