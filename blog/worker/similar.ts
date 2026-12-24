// Title similarity for duplicate detection: share of meaningful words two titles have in common.

const STOP = new Set(
  "a an and are as at be by for from has have how in into is it its of on or that the their this to under what when who why with will new irs us".split(" "),
);

export function titleWords(title: string): Set<string> {
  return new Set(
    title
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, " ")
      .split(/\s+/)
      .map((w) => w.replace(/^-+|-+$/g, "").replace(/s$/, ""))
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );
}

/** Overlap coefficient: shared words divided by the smaller title's word count (0..1). */
export function titleSimilarity(a: string, b: string): number {
  const wa = titleWords(a);
  const wb = titleWords(b);
  if (wa.size === 0 || wb.size === 0) return 0;
  let shared = 0;
  for (const w of wa) if (wb.has(w)) shared++;
  return shared / Math.min(wa.size, wb.size);
}

/** The existing title most similar to `title`, if it reaches the threshold. */
export function findDuplicate(title: string, existing: string[], threshold = 0.7): string | null {
  let best: { t: string; s: number } | null = null;
  for (const t of existing) {
    const s = titleSimilarity(title, t);
    if (s >= threshold && (!best || s > best.s)) best = { t, s };
  }
  return best?.t ?? null;
}
