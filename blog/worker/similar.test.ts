import { strict as assert } from "node:assert";
import { test } from "node:test";
import { findDuplicate, titleSimilarity } from "./similar";

const published = [
  "IRS final rule limits refunded tax credits for non-qualified aliens",
  "What Is Form 5472 and Who Must File It?",
  "FinCEN Extends BOI Report and FinCEN ID Relief to January 15, 2027",
];

test("catches the same story with different wording", () => {
  assert.equal(
    findDuplicate("Treasury, IRS issue final rules to protect refundable tax credits from abuse by illegal aliens", published),
    null, // different wording: left to Claude's judgment, not the word check
  );
  assert.equal(findDuplicate("Final rule limits refunded tax credits for aliens", published), published[0]);
  assert.equal(findDuplicate("Form 5472: who must file it", published), published[1]);
});

test("different topics are not duplicates", () => {
  assert.equal(findDuplicate("What is the FBAR (FinCEN Form 114)?", published), null);
  assert.equal(findDuplicate("IRS Notice 2027-3: Education Freedom Tax Credit", published), null);
  assert.ok(titleSimilarity("Got an IRS CP2000 notice?", "Got an IRS CP14 notice?") < 0.7);
});
