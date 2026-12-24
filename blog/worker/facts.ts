// Code-level fact check: every date, dollar amount, percentage and form number in a draft
// must also appear in the official source text. Anything missing holds the draft for review.

export type FactKind = "date" | "amount" | "form" | "percent";
export interface Fact {
  kind: FactKind;
  value: string;
}

const MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december";
const MONTH_ABBR: Record<string, string> = {
  jan: "january", feb: "february", mar: "march", apr: "april", jun: "june", jul: "july",
  aug: "august", sep: "september", sept: "september", oct: "october", nov: "november", dec: "december",
};

/** Lowercases, unifies dashes/spaces and expands month abbreviations so "Apr. 15" matches "April 15". */
export function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[‐-―−]/g, "-")
    .replace(/ /g, " ")
    .replace(/\b(jan|feb|mar|apr|jun|jul|aug|sept?|oct|nov|dec)\.?(?=\s+\d)/g, (_, m: string) => MONTH_ABBR[m])
    .replace(/\s+/g, " ");
}

const amountNumber = (s: string) => {
  const m = s.replace(/[$,\s]/g, "").match(/^([\d.]+)(k|thousand|million|billion|m|b)?$/i);
  if (!m) return null;
  const mult = { k: 1e3, thousand: 1e3, m: 1e6, million: 1e6, b: 1e9, billion: 1e9 }[(m[2] ?? "").toLowerCase()] ?? 1;
  return Math.round(parseFloat(m[1]) * mult * 100) / 100;
};

export function extractFacts(markdown: string): Fact[] {
  // Links and URLs are not claims; drop them before scanning.
  const text = normalize(markdown.replace(/\]\([^)]*\)/g, "]").replace(/https?:\/\/\S+/g, ""));
  const facts = new Map<string, Fact>();
  const add = (kind: FactKind, value: string) => facts.set(`${kind}:${value}`, { kind, value });

  for (const m of text.matchAll(new RegExp(`\\b(${MONTHS}) (\\d{1,2})(?:st|nd|rd|th)?(?:, (\\d{4}))?`, "g"))) {
    add("date", `${m[1]} ${Number(m[2])}${m[3] ? `, ${m[3]}` : ""}`);
  }
  for (const m of text.matchAll(/\$\s?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:\s?(?:k|thousand|million|billion)\b)?/g)) {
    add("amount", m[0].replace(/\s/g, ""));
  }
  for (const m of text.matchAll(/\b\d+(?:\.\d+)?\s?(?:%|percent\b)/g)) {
    add("percent", m[0].replace(/\s?percent/, "%").replace(/\s/g, ""));
  }
  for (const m of text.matchAll(/\b(?:form|schedule)s? ([a-z0-9]{1,6}(?:-[a-z0-9]{1,6})*)\b/g)) {
    if (/\d/.test(m[1])) add("form", m[1]);
  }
  for (const m of text.matchAll(/\b(fincen (?:form )?\d{3}|fbar|w-\d{1,2}[a-z]*|1099-[a-z]+|1040(?:-[a-z]+)?|941|940|5472|8938|8832|8865|8858|2553|ss-4|w-8ben(?:-e)?)\b/g)) {
    add("form", m[1]);
  }
  return [...facts.values()];
}

/** Returns the facts from the draft that can't be found in the source text. */
export function missingFacts(draftMarkdown: string, sourceText: string): { checked: number; missing: Fact[] } {
  const source = normalize(sourceText);
  const sourceAmounts = new Set(
    [...source.matchAll(/\$\s?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:\s?(?:k|thousand|million|billion)\b)?/g)].map((m) => amountNumber(m[0])),
  );
  const facts = extractFacts(draftMarkdown);

  const missing = facts.filter((f) => {
    switch (f.kind) {
      case "amount":
        return !sourceAmounts.has(amountNumber(f.value));
      case "date": {
        // "april 15, 2027" in the draft is fine if the source says "april 15" and "2027" nearby,
        // so check the day first, then the year anywhere in the source.
        const [dayPart, year] = f.value.split(", ");
        const dayRe = new RegExp(`\\b${dayPart.replace(" ", "\\.? ")}(?:st|nd|rd|th)?\\b`);
        return !dayRe.test(source) || (year !== undefined && !source.includes(year));
      }
      case "percent": {
        const n = f.value.replace("%", "");
        return !new RegExp(`\\b${n.replace(".", "\\.")}\\s?(?:%|percent)`).test(source);
      }
      case "form":
        return !new RegExp(`\\b${f.value.replace(/[-]/g, "[- ]?")}\\b`).test(source);
    }
  });
  return { checked: facts.length, missing };
}
