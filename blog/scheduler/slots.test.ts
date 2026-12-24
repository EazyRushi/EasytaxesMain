import { test } from "node:test";
import assert from "node:assert/strict";
import { slotsDue } from "./slots";

test("slots follow US Eastern time, winter and summer", () => {
  assert.equal(slotsDue(new Date("2026-12-24T12:00:00Z")), 0); // 7:00 EST
  assert.equal(slotsDue(new Date("2026-12-24T13:00:00Z")), 1); // 8:00 EST
  assert.equal(slotsDue(new Date("2026-12-24T15:25:00Z")), 2); // 10:25 EST, within 10 min of 10:30
  assert.equal(slotsDue(new Date("2026-12-24T23:30:00Z")), 5); // 18:30 EST
  assert.equal(slotsDue(new Date("2027-07-01T12:00:00Z")), 1); // 8:00 EDT
  assert.equal(slotsDue(new Date("2027-07-01T03:00:00Z")), 5); // 23:00 EDT the day before
});
