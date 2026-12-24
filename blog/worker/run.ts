// Daily blog worker (GitHub Actions). Finds new items from the official sources, picks the ones
// worth a post, writes a draft from the source text, checks it twice, and saves it for review.
// It never publishes: the database role it uses can only create drafts.
//
//   pnpm blog:worker              normal run (news first, then evergreen topics, up to MAX_POSTS_PER_RUN drafts; reviewers publish up to 5 a day)
//   pnpm blog:worker --dry-run    fetch and list new items only; no AI calls, no database writes
//
// Env: BLOG_DB_URL_WORKER, ANTHROPIC_API_KEY, RESEND_API_KEY, REVIEWER_EMAILS, SITE_URL,
//      CONGRESS_API_KEY (optional), MAX_POSTS_PER_RUN (default 8), MIN_SCORE (default 3), LOOKBACK_DAYS (default 7)

import { neon } from "@neondatabase/serverless";
import { DEFAULT_DISCLAIMER, slugify } from "../../shared/blog";
import { checkDraft, MODEL, scoreItems, writeDraft, writeEvergreen, type Candidate, type Draft, type LinkTarget } from "./ai";
import { matchFacts } from "./facts";
import { findDuplicate } from "./similar";
import { addReadNext, factCheckText, sanitizeLinks, verifyExternalLinks } from "./links";
import { weakPhrases } from "./quality";
import { readFileSync } from "fs";
import path from "path";
import { servicePage } from "../basics/services";
import { registerDownload, searchPhotos, stripDownload } from "../server/unsplash";
import { notifyDrafts, notifyFailure } from "./notify";
import { SOURCES } from "./sources";
import type { FoundItem, SourceAdapter } from "./sources/types";
import { fetchArticleText, fetchPage } from "./text";

const DRY_RUN = process.argv.includes("--dry-run");
const MAX_POSTS = Number(process.env.MAX_POSTS_PER_RUN ?? 8);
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
    console.log(`${itemsFound} news items to consider`);

    // Saves a written draft with its checks. Anything that fails a check is held for review.
    const saveDraft = async (args: {
      draft: Draft;
      sourceText: string;
      isBill: boolean;
      sourceKey: string;
      sourceUrl: string;
      sourceTitle: string;
      sources: { title: string; url: string }[];
      sourceItemId: number | null;
      topicId: number | null;
    }) => {
      const { draft } = args;
      // Links: keep only official sources, live guides and service pages; add Read next for the guides used.
      const linked = sanitizeLinks(draft.body_markdown, { sourceUrls: args.sources.map((s) => s.url), basics: basicsTitles, servicePaths });
      if (linked.removed.length) console.log(`  removed ${linked.removed.length} link(s) not on the allowed list`);
      const verified = await verifyExternalLinks(linked.markdown, args.sources.map((s) => s.url));
      if (verified.broken.length) console.log(`  removed ${verified.broken.length} outside link(s) that didn't load`);
      draft.body_markdown = addReadNext(verified.markdown, [...linked.basicsLinked, ...(draft.related_basics ?? [])], basicsTitles);

      const ai = await checkDraft(draft, args.sourceText, args.isBill);
      const glanceText = (draft.at_a_glance ?? []).map((g) => g.value).join(". ");
      const code = matchFacts(`${draft.title}\n${draft.description}\n${glanceText}\n${factCheckText(draft.body_markdown)}`, args.sourceText);
      // Hold drafts that hedge about the source, and rule changes missing who, which tax years or from when.
      const e = ai.essentials;
      const missing_essentials = e?.is_rule_change
        ? [
            !e.who_is_affected && "who is affected",
            // Some rules (reporting deadlines, forms) aren't tied to tax years; the checker says "not applicable" then.
            !e.tax_years && "which tax years",
            !e.applies_from && "from what date",
          ].filter(Boolean) as string[]
        : [];
      const quality = { weak_phrases: weakPhrases(`${draft.description}\n${factCheckText(draft.body_markdown)}`), missing_essentials };
      const passed =
        ai.verdict === "pass" && ai.issues.length === 0 && code.missing.length === 0 &&
        quality.weak_phrases.length === 0 && quality.missing_essentials.length === 0;

      // A matching photo from Unsplash, not reused from recent articles. Optional: skipped without a key.
      let image = null;
      const unsplashKey = process.env.UNSPLASH_ACCESS_KEY;
      if (unsplashKey && draft.image_query) {
        try {
          const used = new Set(
            (await sql`select image->>'id' as id from posts where image is not null and created_at > now() - interval '120 days'`).map((r) => r.id as string),
          );
          const choice = (await searchPhotos(draft.image_query, unsplashKey)).find((p) => !used.has(p.id));
          if (choice) {
            await registerDownload(choice.download_location, unsplashKey);
            image = stripDownload(choice);
          }
        } catch (err) {
          console.warn(`photo search failed for "${draft.image_query}": ${(err as Error).message}`);
        }
      }

      let slug = slugify(draft.title);
      const taken = await sql`select slug from posts where slug like ${slug + "%"}`;
      if (taken.some((r) => r.slug === slug)) slug = `${slug}-${new Date().toISOString().slice(0, 10)}`;

      const [post] = await sql`
        insert into posts (slug, title, description, body_md, tags, status, source_item_id, topic_id, source_key,
                           source_url, source_title, sources, image, disclaimer, checks, checks_passed, model, meta)
        values (${slug}, ${draft.title.slice(0, 200)}, ${draft.description.slice(0, 320)}, ${draft.body_markdown},
                ${draft.tags.slice(0, 5).map((t) => t.toLowerCase())}, ${passed ? "draft" : "held"}, ${args.sourceItemId}, ${args.topicId},
                ${args.sourceKey}, ${args.sourceUrl}, ${args.sourceTitle.slice(0, 500)}, ${JSON.stringify(args.sources)}::jsonb,
                ${image ? JSON.stringify(image) : null}::jsonb,
                ${DEFAULT_DISCLAIMER}, ${JSON.stringify({ ai, code, quality })}::jsonb, ${passed}, ${MODEL},
                ${JSON.stringify({ topic: draft.topic, glance: (draft.at_a_glance ?? []).filter((g) => g.label && g.value).slice(0, 3) })}::jsonb)
        returning id`;
      await sql`insert into post_events (post_id, action, actor, note) values (${post.id}, 'created', 'worker', ${passed ? null : "held by checks"})`;
      drafts.push({ title: draft.title, held: !passed });
      console.log(`drafted "${draft.title}" (${passed ? "checks passed" : "held"})`);
    };

    // 2. News first: score every item, keep the best, and record why the others were skipped.
    let picks: { id: number; score: number; reason: string }[] = [];
    // Articles from the last 60 days (published, waiting or held), so the same story isn't written twice.
    const existing = (
      await sql`select title from posts where status <> 'rejected' and created_at > now() - interval '60 days' order by created_at desc limit 200`
    ).map((r) => r.title as string);
    // Basics guides that are live, with their link-map entries, for internal links in every draft.
    const linkMap = JSON.parse(readFileSync(path.join(import.meta.dirname, "../basics/link-map.json"), "utf8")) as {
      slug: string; title: string; primary_keyword: string; link_when_news_is_about: string; service: string;
    }[];
    const liveBasics = new Set(
      (await sql`select slug from posts where kind = 'basics' and status = 'published'`).map((r) => r.slug as string),
    );
    const linkTargets: LinkTarget[] = linkMap
      .map((e) => ({ ...e, slug: e.slug.replace(/^\/basics\//, "") }))
      .filter((e) => liveBasics.has(e.slug))
      .map((e) => ({ slug: e.slug, title: e.title, about: e.link_when_news_is_about, keyword: e.primary_keyword, service: e.service, servicePath: servicePage(e.service) }));
    const basicsTitles = new Map(linkTargets.map((t) => [t.slug, t.title]));
    const servicePaths = [...new Set(["/ustax", "/tax-resolution", "/assurance-soc2", "/cfo-advisory", "/valuations", "/us-formation"])];
    console.log(`${linkTargets.length} live basics guides available for links`);

    if (fresh.length > 0) {
      const candidates: Candidate[] = fresh.map(({ id, adapter, item }) => ({
        id,
        source: sourceInfo.get(adapter.key)!.name,
        title: item.title,
        published: item.publishedAt?.toISOString().slice(0, 10) ?? null,
        summary: item.summary,
      }));
      const scores = await scoreItems(candidates, existing);
      console.log(`scored ${scores.length} of ${candidates.length} items`);
      if (scores.length === 0) throw new Error("Claude's scores didn't match any item id; nothing was drafted");
      // Backstop for Claude: a title nearly identical to an existing article is always a duplicate.
      for (const sc of scores) {
        const title = fresh.find((f) => f.id === sc.id)?.item.title ?? "";
        const dup = findDuplicate(title, existing);
        if (dup) Object.assign(sc, { score: 1, reason: `Duplicate of existing article "${dup}"` });
      }
      const ranked = [...scores].sort((a, b) => b.score - a.score);
      picks = ranked.filter((s) => s.score >= MIN_SCORE).slice(0, MAX_POSTS);
      const pickedIds = new Set(picks.map((p) => p.id));
      for (const s of ranked) {
        const title = fresh.find((f) => f.id === s.id)?.item.title ?? "";
        console.log(`  ${pickedIds.has(s.id) ? "WRITE" : "skip "} ${s.score}/5 ${title.slice(0, 80)} — ${s.reason}`);
        // Items that scored well but missed the per-run limit stay 'new' for the next run.
        if (!pickedIds.has(s.id) && s.score < MIN_SCORE) {
          await sql`update source_items set status = 'skipped', note = ${`${s.score}/5: ${s.reason}`.slice(0, 500)} where id = ${s.id}`;
        }
      }
    }

    // 3. Write and check each news pick. One failure doesn't stop the others.
    for (const pick of picks) {
      const { adapter, item } = fresh.find((f) => f.id === pick.id)!;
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
          links: linkTargets,
        });
        await saveDraft({
          draft,
          sourceText: `${item.title}\n${text}`,
          isBill: Boolean(adapter.isBill),
          sourceKey: adapter.key,
          sourceUrl: item.url,
          sourceTitle: item.title,
          sources: [{ title: item.title, url: item.url }],
          sourceItemId: pick.id,
          topicId: null,
        });
        await sql`update source_items set status = 'drafted' where id = ${pick.id}`;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[${adapter.key}] could not draft "${item.title}": ${message}`);
        await sql`update source_items set status = 'failed', note = ${message.slice(0, 500)} where id = ${pick.id}`;
      }
    }

    // 4. Evergreen topics fill the remaining slots, so there are MAX_POSTS drafts every day.
    const slots = Math.max(0, MAX_POSTS - picks.length);
    const topics = slots
      ? await sql`select id, kind, title, angle, source_key, source_urls from topics
                  where status = 'queued' order by priority desc, created_at limit ${slots}`
      : [];
    console.log(`${topics.length} evergreen topics for ${slots} remaining slots`);
    for (const t of topics) {
      const info = sourceInfo.get(t.source_key as string);
      const dup = findDuplicate(t.title as string, existing);
      if (dup) {
        console.log(`[topic] skipped "${t.title}": duplicate of "${dup}"`);
        await sql`update topics set status = 'retired', note = ${`Duplicate of existing article "${dup}"`.slice(0, 500)} where id = ${t.id}`;
        continue;
      }
      try {
        if (!info) throw new Error(`unknown source ${t.source_key}`);
        const pages = [];
        for (const url of t.source_urls as string[]) {
          pages.push({ url, ...(await fetchPage(url, url.includes("irs.gov") ? "field--name-body" : undefined)) });
        }
        if (pages.some((p) => p.text.length < 300)) throw new Error("a source page had too little text to write from");
        const draft = await writeEvergreen({
          kind: t.kind as "term" | "problem" | "solution" | "comparison",
          title: t.title as string,
          angle: t.angle as string | null,
          reuse: info.reuse,
          sources: pages,
          links: linkTargets,
        });
        await saveDraft({
          draft,
          sourceText: pages.map((p) => `${p.title}\n${p.text}`).join("\n\n"),
          isBill: false,
          sourceKey: info.key,
          sourceUrl: pages[0].url,
          sourceTitle: pages[0].title,
          sources: pages.map((p) => ({ title: p.title, url: p.url })),
          sourceItemId: null,
          topicId: Number(t.id),
        });
        await sql`update topics set status = 'drafted', used_at = now() where id = ${t.id}`;
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error(`[topic] could not draft "${t.title}": ${message}`);
        await sql`update topics set status = 'failed', note = ${message.slice(0, 500)} where id = ${t.id}`;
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
