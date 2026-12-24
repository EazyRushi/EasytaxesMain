import { strict as assert } from "node:assert";
import { test } from "node:test";
import { extractFacts, missingFacts } from "./facts";

const source = `IR-2026-180, Oct. 22, 2026 — The IRS announced the 2027 standard deduction of $32,900 for married couples
filing jointly, up $700. Single filers get $16,450. The 401(k) limit rises to $24,500. File Form 1040-NR by April 15, 2027.
Owners of foreign-owned LLCs must file Form 5472; the penalty is $25,000. The rate is 3.8 percent. FinCEN Form 114 (FBAR) is due April 15.`;

test("extracts dates, amounts, percents and forms", () => {
  const facts = extractFacts("Due **April 15, 2027**. Deduction: $32,900. Rate 3.8%. File [Form 5472](https://irs.gov/f5472) and FBAR.");
  const values = facts.map((f) => `${f.kind}:${f.value}`).sort();
  assert.deepEqual(values, ["amount:$32,900", "date:april 15, 2027", "form:5472", "form:fbar", "percent:3.8%"]);
});

test("passes a faithful draft", () => {
  const draft = `The IRS set the 2027 standard deduction at $32,900 for joint filers and $16,450 for singles.
Form 1040-NR is due Apr. 15, 2027. Form 5472 penalties start at $25,000. The rate is 3.8%. FBAR (FinCEN Form 114) is due April 15.`;
  const r = missingFacts(draft, source);
  assert.equal(r.missing.length, 0, JSON.stringify(r.missing));
  assert.ok(r.checked >= 7);
});

test("flags changed numbers, dates and forms", () => {
  const draft = "The deduction is $33,000, due April 18, 2027, on Form 8938, at 4.1%. Penalty $25k.";
  const r = missingFacts(draft, source);
  assert.deepEqual(
    r.missing.map((m) => m.value).sort(),
    ["$33,000", "4.1%", "8938", "april 18, 2027"],
  );
});

test("matches $25k against $25,000", () => {
  assert.equal(missingFacts("Penalty: $25k.", source).missing.length, 0);
});
