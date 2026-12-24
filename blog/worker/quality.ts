// Wording that means the writer didn't have, or didn't use, the whole source. Any match holds the draft.
const WEAK = [
  /\bexcerpts?\b/i,
  /\bnot (?:stated|specified|addressed)\b/i,
  /\b(?:does|do|did)\s?n[o']t (?:state|say|address|specify|mention|cover|indicate)\b/i,
  /\bis(?:n't| not) (?:stated|specified|clear from)\b/i,
  /\b(?:available|provided|reviewed) (?:text|document|source|material)s?\b/i,
  /\btruncated\b/i,
];

/** Sentences of the draft containing weak wording (trimmed for the reviewer). */
export function weakPhrases(text: string): string[] {
  const sentences = text.split(/(?<=[.!?])\s+|\n+/);
  const hits = sentences.filter((s) => WEAK.some((re) => re.test(s))).map((s) => s.trim().slice(0, 200));
  return [...new Set(hits)].slice(0, 10);
}
