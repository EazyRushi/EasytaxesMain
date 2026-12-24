// Daily blog worker (GitHub Actions). Finds new items from the official sources, picks the ones
// worth a post, writes a draft from the source text, checks it twice, and saves it for review.
// It never publishes: the database role it uses can only create drafts.
//
//   pnpm blog:worker              normal run (suggests up to MAX_POSTS_PER_RUN drafts; reviewers publish 1-2 a day)
//   pnpm blog:worker --dry-run    fetch and list new items only; no AI calls, no database writes
//
// Env: BLOG_DB_URL_WORKER, ANTHROPIC_API_KEY, RESEND_API_KEY, REVIEWER_EMAILS, SITE_URL,
//      CONGRESS_API_KEY (optional), MAX_POSTS_PER_RUN (default 5), MIN_SCORE (default 3), LOOKBACK_DAYS (default 7)

import { neon } from "@neondatabase/serverless";
import { DEFAULT_DISCLAIMER, slugify } from "../../shared/blog";
import { checkDraft, MODEL, scoreItems, writeDraft, type Candidate } from "./ai";
import { matchFacts } from "./facts";
import { notifyDrafts, notifyFailure } from "./notify";
import { SOURCES } from "./sources";
import type { FoundItem, SourceAdapter } from "./sources/types";
import { fetchArticleText } from "./text";

const DRY_RUN = process.argv.includes("--dry-run");
const MAX_POSTS = Number(process.env.MAX_POSTS_PER_RUN ?? 5);
const LOOKBACK_DAYS = Number(process.env.LOOKBACK_DAYS ?? 7);
const MIN_SCORE = Number(process.env.MIN_SCORE ?? 3);

async function collect(): Promise<{ adapter: SourceAdapter; item: FoundItem }[]> {
  const cutoff = Date.now() - LOOKBACK_DAYS * 86400_000;
  const found: { adapter: SourceAdapter; item: FoundItem }[] = [];
  const results = await Promise.allSettled(SOURCES.map(async (adapter) => ({ adapter, items: await adapter.list() })));
  results.forEach((r, i) => {
    if (r.status === "rejected") {
      console.warn(`[${SOURCES[i].key}] skipped: ${r.reason instanceof Error ? r.reason.message : r.reason}`);
      return;
    }
    const recent = r.value.items.filter((it) => !it.publishedAt || it.publishedAt.getTime() >= cutoff).slice(0, 15);
    console.log(`[${r.value.adapter.key}] ${r.value.items.length} listed, ${recent.length} recent`);
    for (const item of recent) found.push({ adapter: r.value.adapter, item });
  });
  return found;
}

async function main() {
  if (DRY_RUN) {
    const found = await collect();
    for (const { adapter, item } of found) {
      console.log(`${adapter.key} | ${item.publishedAt?.toISOString().slice(0, 10) ?? "no date"} | ${item.title} | ${item.url}`);
    }
    console.log(`\nDry run: ${found.length} recent items. Nothing was saved.`);
    return;
  }

  const dbUrl = process.env.BLOG_DB_URL_WORKER;
  if (!dbUrl) throw new Error("BLOG_DB_URL_WORKER is not set");
  const sql = neon(dbUrl);

  const [run] = await sql`insert into runs default values returning id`;
  const runId = Number(run.id);
  let itemsFound = 0;
  const drafts: { title: string; held: boolean }[] = [];

  try {
    // 1. Record items we haven't seen before.
    const found = await collect();
    const sources = await sql`select key, name, reuse from sources where active`;
    const sourceInfo = new Map(sources.map((s) => [s.key as string, s as { key: string; name: string; reuse: "public-domain" | "summarize-and-link" }]));
    const adapters = new Map<string, { adapter: SourceAdapter; item: FoundItem }>();
    for (const { adapter, item } of found) {
      if (!sourceInfo.has(adapter.key)) continue;
      adapters.set(item.url, { adapter, item });
      await sql`
        insert into source_items (source_key, url, title, published_at, summary)
        values (${adapter.key}, ${item.url}, ${item.title.slice(0, 500)}, ${item.publishedAt?.toISOString() ?? null}, ${item.summary?.slice(0, 2000) ?? null})
        on conflict (url) do nothing`;
    }

    // Items still waiting (new now, or left over from an earlier run) that are still listed by their source.
    const waiting = await sql`select id, url from source_items where status = 'new' order by fetched_at desc limit 60`;
    const fresh = waiting
      .filter((r) => adapters.has(r.url as string))
      // bigint ids arrive from the driver as strings; the model answers with numbers.
      .map((r) => ({ id: Number(r.id), ...adapters.get(r.url as string)! }));
    itemsFound = fresh.length;
    console.log(`${itemsFound} items to consider`);
    if (fresh.length === 0) {
      await sql`update runs set status = 'ok', finished_at = now() where id = ${runId}`;
      return;
    }

    // 2. Score every item; keep the best few and record why the others were skipped.
    const candidates: Candidate[] = fresh.map(({ id, adapter, item }) => ({
      id,
      source: sourceInfo.get(adapter.key)!.name,
      title: item.title,
      published: item.publishedAt?.toISOString().slice(0, 10) ?? null,
      summary: item.summary,
    }));
    const scores = await scoreItems(candidates);
    console.log(`scored ${scores.length} of ${candidates.length} items`);
    if (scores.length === 0) throw new Error("Claude's scores didn't match any item id; nothing was drafted");
    const ranked = [...scores].sort((a, b) => b.score - a.score);
    const picks = ranked.filter((s) => s.score >= MIN_SCORE).slice(0, MAX_POSTS);
    const pickedIds = new Set(picks.map((p) => p.id));
    for (const s of ranked) {
      const title = fresh.find((f) => f.id === s.id)?.item.title ?? "";
      console.log(`  ${pickedIds.has(s.id) ? "WRITE" : "skip "} ${s.score}/5 ${title.slice(0, 80)} — ${s.reason}`);
      if (!pickedIds.has(s.id)) {
        // Items that scored well but missed the per-run limit stay 'new' for the next run.
        if (s.score < MIN_SCORE) await sql`update source_items set status = 'skipped', note = ${`${s.score}/5: ${s.reason}`.slice(0, 500)} where id = ${s.id}`;
      }
    }

    // 3. Write and check each pick. One failure doesn't stop the others.
    for (const pick of picks) {
      const entry = fresh.find((f) => f.id === pick.id)!;
      const { adapter, item } = entry;
      const info = sourceInfo.get(adapter.key)!;
      try {
        await sql`update source_items set status = 'selected', note = ${`${pick.score}/5: ${pick.reason}`.slice(0, 500)} where id = ${pick.id}`;
        const text = adapter.fullText ? await adapter.fullText(item) : await fetchArticleText(item.url);
        if (text.length < 300) throw new Error("source text too short to write from");

        const draft = await writeDraft({
          sourceName: info.name,
          sourceTitle: item.title,
          sourceUrl: item.url,
          reuse: info.reuse,
          isBill: Boolean(adapter.isBill),
          text,
        });
        const ai = await checkDraft(draft, text, Boolean(adapter.isBill));
        const code = matchFacts(`${draft.title}\n${draft.description}\n${draft.body_markdown}`, `${item.title}\n${text}`);
        const passed = ai.verdict === "pass" && ai.issues.length === 0 && code.missing.length === 0;

        let slug = slugify(draft.title);
        const taken = await sql`select slug from posts where slug like ${slug + "%"}`;
        if (taken.some((r) => r.slug === slug)) slug = `${slug}-${new Date().toISOString().slice(0, 10)}`;

        const [post] = await sql`
          insert into posts (slug, title, description, body_md, tags, status, source_item_id, source_key,
                             source_url, source_title, disclaimer, checks, checks_passed, model)
          values (${slug}, ${draft.title.slice(0, 200)}, ${draft.description.slice(0, 320)}, ${draft.body_markdown},
                  ${draft.tags.slice(0, 5).map((t) => t.toLowerCase())}, ${passed ? "draft" : "held"}, ${pick.id}, ${adapter.key},
                  ${item.url}, ${item.title.slice(0, 500)}, ${DEFAULT_DISCLAIMER},
                  ${JSON.stringify({ ai, code })}::jsonb, ${passed}, ${MODEL})
          returning id`;
        await sql`insert into post_events (post_id, action, actor, note) values (${post.id}, 'created', 'worker', ${passed ? null : "held by checks"})`;
        await sql`update source_items set status = 'drafted' where id = ${pick.id}`;
        drafts.push({ title: draft.title, held: !passed });
        console.log(`drafted "${draft.title}" (${passed ? "checks passed" : "held"})`);
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[${adapter.key}] could not draft "${item.title}": ${message}`);
        await sql`update source_items set status = 'failed', note = ${message.slice(0, 500)} where id = ${pick.id}`;
      }
    }

    await sql`update runs set status = 'ok', finished_at = now(), items_found = ${itemsFound},
              drafts_created = ${drafts.length}, held = ${drafts.filter((d) => d.held).length} where id = ${runId}`;
    await notifyDrafts(drafts);
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    await sql`update runs set status = 'failed', finished_at = now(), items_found = ${itemsFound}, error = ${message.slice(0, 1000)} where id = ${runId}`;
    throw err;
  }
}

main().catch(async (err) => {
  const message = err instanceof Error ? err.message : String(err);
  console.error("Run failed:", message);
  await notifyFailure(message).catch(() => {});
  process.exit(1);
});
