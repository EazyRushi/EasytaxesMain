import { strict as assert } from "node:assert";
import { test } from "node:test";
import { addReadNext, factCheckText, sanitizeLinks, verifyExternalLinks } from "./links";

const allowed = {
  sourceUrls: ["https://www.fincen.gov/boi-faqs"],
  basics: new Map([["fbar", "FBAR for NRIs"], ["form-5472-foreign-owned-llc", "Form 5472"]]),
  servicePaths: ["/ustax"],
};

test("keeps sources, live guides and service pages; strips the rest", () => {
  const md = "See [the FAQ](https://www.fincen.gov/boi-faqs) and [another FinCEN page](https://www.fincen.gov/news). Read [FBAR](https://eazytaxes.com/basics/fbar), not [made up](https://eazytaxes.com/basics/not-real). [File with us](https://eazytaxes.com/ustax). [Random blog](https://example.com/x). [ITIN](https://en.wikipedia.org/wiki/Individual_Taxpayer_Identification_Number) [Investopedia](https://www.investopedia.com/terms/i/itin.asp)";
  const r = sanitizeLinks(md, allowed);
  assert.deepEqual(r.removed, ["https://eazytaxes.com/basics/not-real", "https://example.com/x", "https://www.investopedia.com/terms/i/itin.asp"]);
  assert.match(r.markdown, /\[ITIN\]\(https:\/\/en.wikipedia.org/);
  assert.match(r.markdown, /\[FBAR\]\(https:\/\/eazytaxes.com\/basics\/fbar\)/);
  assert.match(r.markdown, /not made up\./);
  assert.deepEqual(r.basicsLinked, ["fbar"]);
});

test("adds Read next once", () => {
  const out = addReadNext("Body.", ["fbar", "form-5472-foreign-owned-llc", "fbar", "nope"], allowed.basics);
  assert.match(out, /## Read next\n\n- \[FBAR for NRIs\]\(https:\/\/eazytaxes.com\/basics\/fbar\)\n- \[Form 5472\]/);
  assert.equal(addReadNext(out, ["fbar"], allowed.basics), out);
});

test("fact check ignores Read next and links to our own pages", () => {
  const md = "FinCEN set January 15, 2027. Foreign-owned LLCs also file [Form 5472](https://eazytaxes.com/basics/form-5472-foreign-owned-llc).\n\n## Read next\n\n- [1099-NEC Rules: New $2,000 Limit](https://eazytaxes.com/basics/1099-nec-rules)\n";
  const t = factCheckText(md);
  assert.match(t, /January 15, 2027/);
  assert.doesNotMatch(t, /5472|\$2,000|Read next/);
});

test("broken outside links are removed, sources and our pages are not fetched", async () => {
  const fetched: string[] = [];
  const md = "[source](https://www.fincen.gov/boi-faqs) [good](https://en.wikipedia.org/wiki/Good) [dead](https://en.wikipedia.org/wiki/Nope) [guide](https://eazytaxes.com/basics/fbar)";
  const r = await verifyExternalLinks(md, ["https://www.fincen.gov/boi-faqs"], async (u) => { fetched.push(u); return u.endsWith("Nope") ? 404 : 200; });
  assert.deepEqual(fetched, ["https://en.wikipedia.org/wiki/Good", "https://en.wikipedia.org/wiki/Nope"]);
  assert.deepEqual(r.broken, ["https://en.wikipedia.org/wiki/Nope"]);
  assert.match(r.markdown, /\[good\]\(https:\/\/en.wikipedia.org\/wiki\/Good\) dead \[guide\]/);
});
