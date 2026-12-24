import { strict as assert } from "node:assert";
import { test } from "node:test";
import { addReadNext, sanitizeLinks } from "./links";

const allowed = {
  sourceUrls: ["https://www.fincen.gov/boi-faqs"],
  basics: new Map([["fbar", "FBAR for NRIs"], ["form-5472-foreign-owned-llc", "Form 5472"]]),
  servicePaths: ["/ustax"],
};

test("keeps sources, live guides and service pages; strips the rest", () => {
  const md = "See [the FAQ](https://www.fincen.gov/boi-faqs) and [another FinCEN page](https://www.fincen.gov/news). Read [FBAR](https://eazytaxes.com/basics/fbar), not [made up](https://eazytaxes.com/basics/not-real). [File with us](https://eazytaxes.com/ustax). [Random blog](https://example.com/x).";
  const r = sanitizeLinks(md, allowed);
  assert.deepEqual(r.removed, ["https://eazytaxes.com/basics/not-real", "https://example.com/x"]);
  assert.match(r.markdown, /\[FBAR\]\(https:\/\/eazytaxes.com\/basics\/fbar\)/);
  assert.match(r.markdown, /not made up\./);
  assert.deepEqual(r.basicsLinked, ["fbar"]);
});

test("adds Read next once", () => {
  const out = addReadNext("Body.", ["fbar", "form-5472-foreign-owned-llc", "fbar", "nope"], allowed.basics);
  assert.match(out, /## Read next\n\n- \[FBAR for NRIs\]\(https:\/\/eazytaxes.com\/basics\/fbar\)\n- \[Form 5472\]/);
  assert.equal(addReadNext(out, ["fbar"], allowed.basics), out);
});
