import { test } from "node:test";
import assert from "node:assert/strict";

import { cellValue, compareValues } from "../js/tablesort.js";

test("cell values", () => {
  assert.equal(cellValue("36.2%"), 36.2);
  assert.equal(cellValue("+0.42"), 0.42);
  assert.equal(cellValue("−5.1"), -5.1);
  assert.equal(cellValue("147/146"), 293);
  assert.equal(cellValue("14 · 42"), 42);
  assert.equal(cellValue("1,234"), 1234);
  assert.equal(cellValue("117"), 117);
  assert.equal(cellValue("Donovan Dent"), "donovan dent");
  assert.equal(cellValue("Dioubate, Clark, Dent, Niang, Dessert"), "dioubate, clark, dent, niang, dessert");
  assert.equal(cellValue("–"), null);
  assert.equal(cellValue(""), null);
  assert.equal(cellValue(undefined), null);
});

test("compare: numbers, text, and empty cells always last", () => {
  const vals = [3, null, -1, 10];
  assert.deepEqual([...vals].sort((a, b) => compareValues(a, b, 1)), [-1, 3, 10, null]);
  assert.deepEqual([...vals].sort((a, b) => compareValues(a, b, -1)), [10, 3, -1, null]);
  assert.deepEqual(["b", null, "a"].sort((a, b) => compareValues(a, b, 1)), ["a", "b", null]);
});
