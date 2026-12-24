import { strict as assert } from "node:assert";
import { test } from "node:test";
import { extractFacts, matchFacts, missingFacts } from "./facts";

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

const ruleSource = `Notice 2027-3 provides guidance under section 25F of the Internal Revenue Code.
Foreign-owned disregarded entities must file Form 5472 under § 6038A. Withholding under 26 U.S.C. 1441 applies at 30 percent.
See Treas. Reg. § 1.6038A-2 and Rev. Proc. 2026-12. The credit is $1,700 per taxpayer.`;

test("extracts code sections and IRS citations", () => {
  const facts = extractFacts("Under IRC section 6038A and §1441, plus Treas. Reg. § 1.6038A-2, Notice 2027-3 and Rev. Proc. 2026-12 apply.");
  const values = facts.filter((f) => f.kind === "section" || f.kind === "citation").map((f) => `${f.kind}:${f.value}`).sort();
  assert.deepEqual(values, ["citation:notice 2027-3", "citation:rev. proc. 2026-12", "section:1.6038a-2", "section:1441", "section:6038a"]);
});

test("each fact keeps the source sentence as its quote", () => {
  const r = matchFacts("Section 25F credit of $1,700. Withholding under section 1441 is 30%. File Form 5472.", ruleSource);
  assert.equal(r.missing.length, 0, JSON.stringify(r.missing));
  const quote = (v: string) => r.facts.find((f) => f.value === v)?.quote ?? "";
  assert.match(quote("25f"), /section 25F of the Internal Revenue Code/);
  assert.match(quote("$1,700"), /\$1,700 per taxpayer/);
  assert.match(quote("1441"), /26 U\.S\.C\. 1441/);
});

test("holds wrong code sections and citations", () => {
  const r = matchFacts("This is under section 6039 and Notice 2027-4.", ruleSource);
  assert.deepEqual(r.missing.map((m) => m.value).sort(), ["6039", "notice 2027-4"]);
});

test("section lists share a prefix, and 24 does not match 243(h)", () => {
  const src = "Regulations under sections 23, 24, 25A, and 32 apply. An alien under section 243(h) of such Act.";
  const draft = "The rules cover sections 23 and 25A, section 24, and section 32(c)(1).";
  const r = matchFacts(draft, src);
  assert.deepEqual(r.facts.map((f) => f.value).sort(), ["23", "24", "25a", "32"]);
  assert.equal(r.missing.length, 0, JSON.stringify(r.missing));
  assert.match(r.facts.find((f) => f.value === "24")!.quote!, /sections 23, 24, 25A/);
  assert.deepEqual(matchFacts("Only section 24 here.", "An alien under section 243(h).").missing.map((m) => m.value), ["24"]);
});

test("CFR and U.S.C. title numbers are not sections", () => {
  const facts = extractFacts("Under 31 U.S.C. § 5318(a)(7) and 31 C.F.R. § 1010.970, relief applies.");
  assert.deepEqual(facts.filter((f) => f.kind === "section").map((f) => f.value).sort(), ["1010.970", "5318"]);
});

test("plural form names count as the form", () => {
  assert.deepEqual(extractFacts("Collect W-9s and file 1099-NECs.").map((f) => f.value).sort(), ["1099-nec", "w-9"]);
});
