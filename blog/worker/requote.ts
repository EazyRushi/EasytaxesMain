// Re-runs the code fact check for existing drafts against their official source and (with --write)
// stores each fact's source quote. Used once to give drafts written before quotes existed their quotes.
//   BLOG_DB_URL=<blog_web url> pnpm tsx blog/worker/requote.ts [--write]
import { neon } from "@neondatabase/serverless";
import { matchFacts } from "./facts";
import { factCheckText } from "./links";
import { weakPhrases } from "./quality";
import { SOURCES } from "./sources";
import { fetchArticleText } from "./text";

const WRITE = process.argv.includes("--write");
const sql = neon(process.env.BLOG_DB_URL!);
const posts = await sql`select id, title, description, body_md, source_key, source_url, source_title, sources, checks from posts where kind = 'blog' and status in ('draft','held')`;
for (const p of posts) {
  // Evergreen drafts cite several pages; news drafts one. Read them all, in full.
  const pages = (p.sources as { title: string; url: string }[])?.length ? (p.sources as { title: string; url: string }[]) : [{ title: p.source_title, url: p.source_url }];
  const adapter = SOURCES.find((s) => s.key === p.source_key);
  const texts: string[] = [];
  for (const pg of pages) {
    const item = { url: pg.url, title: pg.title, publishedAt: null, summary: null };
    texts.push(`${pg.title}\n${pages.length === 1 && adapter?.fullText ? await adapter.fullText(item) : await fetchArticleText(pg.url, pg.url.includes("irs.gov") ? "field--name-body" : undefined)}`);
  }
  const text = texts.join("\n\n");
  const code = matchFacts(`${p.title}\n${p.description}\n${factCheckText(p.body_md)}`, text);
  console.log(`\n${p.title}\n  ${code.checked} facts, ${code.missing.length} without a quote`);
  for (const f of code.facts) console.log(`  ${f.quote ? "✓" : "✗"} ${f.kind}:${f.value}${f.quote ? `  “${f.quote.slice(0, 110)}”` : ""}`);
  if (WRITE) {
    const prev = p.checks as { ai?: { verdict: string; issues: unknown[] }; quality?: { missing_essentials: string[] } };
    const quality = { weak_phrases: weakPhrases(`${p.description}\n${factCheckText(p.body_md)}`), missing_essentials: prev.quality?.missing_essentials ?? [] };
    const checks = { ...(p.checks as object), code, quality };
    const ai = prev.ai;
    const passed = ai?.verdict === "pass" && (ai?.issues.length ?? 0) === 0 && code.missing.length === 0 && quality.weak_phrases.length === 0 && quality.missing_essentials.length === 0;
    await sql`update posts set checks = ${JSON.stringify(checks)}::jsonb, checks_passed = ${passed},
              status = case when ${passed} then 'draft' else 'held' end where id = ${p.id}`;
    console.log(`  saved (${passed ? "passes" : "held"})`);
  }
}
