// Code-level fact check: every date, dollar amount, percentage, form number, code section and
// IRS citation in a draft must match a line quoted from the official source. Each fact keeps the
// source sentence it matched, for the approval screen. Any fact without a quote holds the draft.
// Pure functions: also used by the Cloudflare functions when a reviewer edits a draft.

export type FactKind = "date" | "amount" | "form" | "percent" | "section" | "citation";
export interface Fact {
  kind: FactKind;
  value: string;
}
export interface MatchedFact extends Fact {
  /** The source sentence containing this fact, or null if none was found. */
  quote: string | null;
}

const MONTHS = "january|february|march|april|may|june|july|august|september|october|november|december";
const MONTH_ABBR: Record<string, string> = {
  jan: "january", feb: "february", mar: "march", apr: "april", jun: "june", jul: "july",
  aug: "august", sep: "september", sept: "september", oct: "october", nov: "november", dec: "december",
};
const AMOUNT_RE = /\$\s?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:\s?(?:k|thousand|million|billion)\b)?/g;
const SECTION_PREFIX = String.raw`(?:sections?|secs?\.|§§?|u\.?s\.?c\.?\s*§?|irc|code section)`;
// A section number may carry subsections, e.g. 6038A(a)(1); lists like "sections 23, 24, 25A, and 32" share one prefix.
const SECTION_ITEM = String.raw`\d{1,4}[a-z]{0,2}(?:\.\d+[a-z]?(?:-\d+[a-z]?)?)?(?:\([a-z0-9]{1,4}\))*`;
const SECTION_SEP = String.raw`(?:,\s*(?:and\s+|or\s+)?|\s+(?:and|or|through)\s+)`;
// "31" in "and 31 C.F.R." / "26 U.S.C." is a title number, not another section in the list.
const NOT_TITLE = String.raw`(?!\s*(?:c\.?f\.?r|u\.?s\.?c))`;
const SECTION_LIST_RE = new RegExp(`${SECTION_PREFIX}\\s*(${SECTION_ITEM}(?:${SECTION_SEP}${SECTION_ITEM}${NOT_TITLE})*)(?![\\d])`, "g");
const sectionBases = (list: string) =>
  [...list.matchAll(new RegExp(SECTION_ITEM, "g"))].map((m) => m[0].replace(/\(.*$/, "")).filter((v) => v.length > 0);
const CITATION_RE = /\b(notice|rev\.? proc\.?|revenue procedure|rev\.? rul\.?|revenue ruling|announcement|t\.?d\.?|treasury decision|reg)\.?\s*(\d{4}-\d{1,3}|\d{4,5})\b/g;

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

const citationKind = (word: string) => {
  const w = word.replace(/[.\s]/g, "");
  if (w.startsWith("revproc") || w === "revenueprocedure") return "rev. proc.";
  if (w.startsWith("revrul") || w === "revenueruling") return "rev. rul.";
  if (w === "td" || w === "treasurydecision") return "t.d.";
  return w; // notice, announcement, reg
};

export function extractFacts(markdown: string): Fact[] {
  // Links and URLs are not claims; drop them before scanning.
  const text = normalize(markdown.replace(/\]\([^)]*\)/g, "]").replace(/https?:\/\/\S+/g, ""));
  const facts = new Map<string, Fact>();
  const add = (kind: FactKind, rawValue: string) => {
    // "W-9s" / "1099-NECs" are plurals of the form, not different forms.
    const value = kind === "form" ? rawValue.replace(/^((?:w-\d{1,2}|1099-[a-z]+|\d{3,4}(?:-[a-z]+)?))s$/, "$1") : rawValue;
    facts.set(`${kind}:${value}`, { kind, value });
  };

  for (const m of text.matchAll(new RegExp(`\\b(${MONTHS}) (\\d{1,2})(?:st|nd|rd|th)?(?:, (\\d{4}))?`, "g"))) {
    add("date", `${m[1]} ${Number(m[2])}${m[3] ? `, ${m[3]}` : ""}`);
  }
  for (const m of text.matchAll(AMOUNT_RE)) add("amount", m[0].replace(/\s/g, ""));
  for (const m of text.matchAll(/\b\d+(?:\.\d+)?\s?(?:%|percent\b)/g)) {
    add("percent", m[0].replace(/\s?percent/, "%").replace(/\s/g, ""));
  }
  for (const m of text.matchAll(/\b(?:form|schedule)s? ([a-z0-9]{1,6}(?:-[a-z0-9]{1,6})*)\b/g)) {
    if (/\d/.test(m[1])) add("form", m[1]);
  }
  for (const m of text.matchAll(/\b(fincen (?:form )?\d{3}|fbar|w-\d{1,2}[a-z]*|1099-[a-z]+|1040(?:-[a-z]+)?|941|940|5472|8938|8832|8865|8858|2553|ss-4|w-8ben(?:-e)?)\b/g)) {
    add("form", m[1]);
  }
  for (const m of text.matchAll(SECTION_LIST_RE)) {
    for (const base of sectionBases(m[1])) add("section", base);
  }
  for (const m of text.matchAll(CITATION_RE)) add("citation", `${citationKind(m[1])} ${m[2]}`);
  return [...facts.values()];
}

/** Splits source text into sentences (and list lines), keeping the original wording for quotes. */
function sentences(sourceText: string): { raw: string; norm: string }[] {
  return sourceText
    .split(/\n+/)
    .flatMap((line) => line.split(/(?<=[.;!?])\s+(?=[A-Z(“"§])/))
    .map((s) => s.trim())
    .filter((s) => s.length > 3)
    .map((raw) => ({ raw: raw.length > 400 ? `${raw.slice(0, 397)}…` : raw, norm: normalize(raw) }));
}

function matcher(f: Fact): (norm: string) => boolean {
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  switch (f.kind) {
    case "amount": {
      const want = amountNumber(f.value);
      return (n) => [...n.matchAll(AMOUNT_RE)].some((m) => amountNumber(m[0]) === want);
    }
    case "date": {
      const [dayPart] = f.value.split(", ");
      const re = new RegExp(`\\b${esc(dayPart).replace(" ", "\\.? ")}(?:st|nd|rd|th)?\\b`);
      return (n) => re.test(n);
    }
    case "percent": {
      const re = new RegExp(`\\b${esc(f.value.replace("%", ""))}\\s?(?:%|percent)`);
      return (n) => re.test(n);
    }
    case "form": {
      const re = new RegExp(`\\b${esc(f.value).replace(/-/g, "[- ]?")}\\b`);
      return (n) => re.test(n);
    }
    case "section":
      // Exact base number only: section 24 must not match section 243(h).
      return (n) => [...n.matchAll(SECTION_LIST_RE)].some((m) => sectionBases(m[1]).includes(f.value));
    case "citation": {
      const [kind, num] = [f.value.slice(0, f.value.lastIndexOf(" ")), f.value.slice(f.value.lastIndexOf(" ") + 1)];
      return (n) => [...n.matchAll(CITATION_RE)].some((m) => citationKind(m[1]) === kind && m[2] === num);
    }
  }
}

/** Matches every fact in the draft to a sentence of the source. */
export function matchFacts(draftMarkdown: string, sourceText: string): { checked: number; facts: MatchedFact[]; missing: Fact[] } {
  const lines = sentences(sourceText);
  const sourceNorm = normalize(sourceText);
  const facts = extractFacts(draftMarkdown).map((f): MatchedFact => {
    const test = matcher(f);
    let hit = lines.find((l) => test(l.norm));
    if (f.kind === "date" && hit) {
      const year = f.value.split(", ")[1];
      if (year) {
        // Prefer a sentence with the year too; otherwise the year must at least appear in the source.
        hit = lines.find((l) => test(l.norm) && l.norm.includes(year)) ?? (sourceNorm.includes(year) ? hit : undefined);
      }
    }
    return { ...f, quote: hit?.raw ?? null };
  });
  return {
    checked: facts.length,
    facts,
    missing: facts.filter((f) => !f.quote).map(({ kind, value }) => ({ kind, value })),
  };
}

/** Returns the facts from the draft that can't be found in the source text. */
export function missingFacts(draftMarkdown: string, sourceText: string): { checked: number; missing: Fact[] } {
  const { checked, missing } = matchFacts(draftMarkdown, sourceText);
  return { checked, missing };
}
