import { strict as assert } from "node:assert";
import { test } from "node:test";
import { weakPhrases } from "./quality";

test("flags the wording Nikunj called out", () => {
  const draft = "The rule starts in 2027. The excerpt reviewed does not state which tax years they cover. It does not address joint returns. Amounts are not stated in the notice.";
  assert.equal(weakPhrases(draft).length, 3);
});

test("leaves normal writing alone", () => {
  assert.deepEqual(weakPhrases("The rules apply to tax years ending on or after December 23, 2026. Only one spouse needs to qualify."), []);
});
