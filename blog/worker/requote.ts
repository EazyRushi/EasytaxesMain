// Re-runs the code fact check for existing drafts against their official source and (with --write)
// stores each fact's source quote. Used once to give drafts written before quotes existed their quotes.
//   BLOG_DB_URL=<blog_web url> pnpm tsx blog/worker/requote.ts [--write]
import { neon } from "@neondatabase/serverless";
import { matchFacts } from "./facts";
import { SOURCES } from "./sources";
import { fetchArticleText } from "./text";

const WRITE = process.argv.includes("--write");
const sql = neon(process.env.BLOG_DB_URL!);
const posts = await sql`select id, title, description, body_md, source_key, source_url, source_title, checks from posts where status in ('draft','held')`;
for (const p of posts) {
  const adapter = SOURCES.find((s) => s.key === p.source_key);
  const item = { url: p.source_url as string, title: p.source_title as string, publishedAt: null, summary: null };
  const text = adapter?.fullText ? await adapter.fullText(item) : await fetchArticleText(item.url);
  const code = matchFacts(`${p.title}\n${p.description}\n${p.body_md}`, `${p.source_title}\n${text}`);
  console.log(`\n${p.title}\n  ${code.checked} facts, ${code.missing.length} without a quote`);
  for (const f of code.facts) console.log(`  ${f.quote ? "✓" : "✗"} ${f.kind}:${f.value}${f.quote ? `  “${f.quote.slice(0, 110)}”` : ""}`);
  if (WRITE) {
    const checks = { ...(p.checks as object), code };
    const ai = (p.checks as { ai?: { verdict: string; issues: unknown[] } }).ai;
    const passed = ai?.verdict === "pass" && (ai?.issues.length ?? 0) === 0 && code.missing.length === 0;
    await sql`update posts set checks = ${JSON.stringify(checks)}::jsonb, checks_passed = ${passed},
              status = case when ${passed} then status else 'held' end where id = ${p.id}`;
    console.log(`  saved (${passed ? "passes" : "held"})`);
  }
}
