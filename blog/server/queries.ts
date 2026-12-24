// SQL used by the blog functions. Runs as the blog_web role.

import type { BasicsListItem, BasicsPage, CheckReport, PostImage, PostListItem, PublicPost, ReviewPost, PostStatus, Topic } from "../../shared/blog";
import { extractFacts } from "../worker/facts";
import { weakPhrases } from "../worker/quality";
import { factCheckText } from "../worker/links";
import { db, HttpError, type Env } from "./env";

// The Neon driver returns timestamps as Date objects; the API and HTML expect ISO strings.
function isoDates<T>(rows: Record<string, unknown>[]): T[] {
  return rows.map((row) => {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) out[k] = v instanceof Date ? v.toISOString() : v;
    return out as T;
  });
}

export async function listPublished(env: Env, limit = 20, before?: string): Promise<PostListItem[]> {
  const sql = db(env);
  const rows = await sql`
    select p.slug, p.title, p.description, p.tags, s.name as source_name, p.image, p.meta, p.published_at,
           greatest(1, round(length(p.body_md) / 1100.0))::int as minutes
    from posts p join sources s on s.key = p.source_key
    where p.status = 'published' and p.kind = 'blog' and (${before ?? null}::timestamptz is null or p.published_at < ${before ?? null}::timestamptz)
    order by p.published_at desc
    limit ${Math.min(Math.max(limit, 1), 50)}`;
  return isoDates<PostListItem>(rows);
}

export async function getPublished(env: Env, slug: string): Promise<PublicPost | null> {
  const sql = db(env);
  const rows = await sql`
    select p.slug, p.title, p.description, p.body_md, p.tags, p.source_url, p.source_title,
           s.name as source_name, p.disclaimer, p.sources, p.image, p.meta, p.published_at, p.updated_at
    from posts p join sources s on s.key = p.source_key
    where p.slug = ${slug} and p.status = 'published' and p.kind = 'blog'`;
  return isoDates<PublicPost>(rows)[0] ?? null;
}

const REVIEW_COLUMNS = `
  p.id, p.slug, p.title, p.description, p.body_md, p.tags, p.status, p.source_key, p.source_url,
  p.source_title, s.name as source_name, p.disclaimer, p.sources, p.image, p.kind, p.meta, p.topic_id, p.checks, p.checks_passed, p.model,
  p.created_at, p.updated_at, p.reviewed_by, p.reviewed_at, p.review_note, p.published_at`;

export async function listForReview(env: Env, statuses: PostStatus[], kind: "blog" | "basics" = "blog"): Promise<ReviewPost[]> {
  const sql = db(env);
  const rows = await sql.query(
    `select ${REVIEW_COLUMNS} from posts p join sources s on s.key = p.source_key
     where p.status = any($1) and p.kind = $2
     order by ${kind === "basics" ? "p.title" : "case when p.status = 'approved' then p.reviewed_at end asc nulls last, p.created_at desc"} limit 100`,
    [statuses, kind],
  );
  return isoDates<ReviewPost>(rows);
}

export async function getForReview(env: Env, id: string): Promise<ReviewPost> {
  const sql = db(env);
  const rows = await sql.query(
    `select ${REVIEW_COLUMNS} from posts p join sources s on s.key = p.source_key where p.id = $1`,
    [id],
  );
  if (!rows[0]) throw new HttpError(404, "Post not found.");
  return isoDates<ReviewPost>(rows)[0];
}

export interface PostEdit {
  /** undefined = unchanged, null = remove the photo. */
  image?: PostImage | null;
  title?: string;
  description?: string;
  body_md?: string;
  slug?: string;
  tags?: string[];
}

/** Facts in the edited text that the worker never matched to a source quote. */
function unverifiedFacts(checks: CheckReport, text: string) {
  const verified = new Set((checks.code?.facts ?? []).filter((f) => f.quote).map((f) => `${f.kind}:${f.value}`));
  return extractFacts(text).filter((f) => !verified.has(`${f.kind}:${f.value}`));
}

const passes = (checks: CheckReport) =>
  checks.ai?.verdict === "pass" &&
  (checks.ai?.issues.length ?? 0) === 0 &&
  (checks.code?.missing.length ?? 1) === 0 &&
  (checks.unverified_edits?.length ?? 0) === 0 &&
  (checks.quality?.weak_phrases.length ?? 0) === 0 &&
  (checks.quality?.missing_essentials.length ?? 0) === 0 &&
  !checks.error;

export async function editPost(env: Env, id: string, edit: PostEdit, reviewer: string) {
  const current = await getForReview(env, id);
  if (current.status === "published" && edit.slug && edit.slug !== current.slug) {
    throw new HttpError(409, "A published post's address can't change. Unpublish it first.");
  }
  // An edit can introduce a date, amount, form or section the source was never checked for.
  const text = [edit.title ?? current.title, edit.description ?? current.description, factCheckText(edit.body_md ?? current.body_md)].join("\n");
  const checks: CheckReport =
    current.kind === "basics"
      ? current.checks
      : {
          ...current.checks,
          unverified_edits: unverifiedFacts(current.checks, text),
          quality: { weak_phrases: weakPhrases(text), missing_essentials: current.checks.quality?.missing_essentials ?? [] },
        };
  const sql = db(env);
  await sql.transaction([
    sql`update posts set
          title = coalesce(${edit.title ?? null}, title),
          description = coalesce(${edit.description ?? null}, description),
          body_md = coalesce(${edit.body_md ?? null}, body_md),
          slug = coalesce(${edit.slug ?? null}, slug),
          tags = coalesce(${edit.tags ?? null}::text[], tags),
          image = case when ${edit.image !== undefined} then ${edit.image ? JSON.stringify(edit.image) : null}::jsonb else image end,
          checks = ${JSON.stringify(checks)}::jsonb,
          checks_passed = ${current.kind === "basics" ? true : passes(checks)}
        where id = ${id}`,
    sql`insert into post_events (post_id, action, actor) values (${id}, 'edited', ${reviewer})`,
  ]);
  return getForReview(env, id);
}

export type Decision = "publish" | "publish_now" | "unschedule" | "hold" | "reject" | "unpublish";

/** Publishing limit per day (US Eastern): up to 5 reviewed posts a day. */
export const publishLimit = (env: Env) => Number(env.MAX_PUBLISH_PER_DAY ?? 5);

export async function publishedToday(env: Env): Promise<number> {
  const sql = db(env);
  const [row] = await sql`
    select count(*)::int as n from posts
    where status = 'published' and kind = 'blog'
      and published_at >= (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')`;
  return row.n as number;
}

export async function decide(env: Env, id: string, decision: Decision, reviewer: string, note: string | null) {
  const current = await getForReview(env, id);
  const sql = db(env);
  const log = (action: string) => sql`insert into post_events (post_id, action, actor, note) values (${id}, ${action}, ${reviewer}, ${note})`;
  const fromDraft = current.status === "draft" || current.status === "held";

  if (decision === "publish" || decision === "publish_now") {
    if (current.status === "published") throw new HttpError(409, "This post is already published.");
    if (current.status === "rejected") throw new HttpError(409, "Rejected posts can't be published.");
    if (fromDraft && !current.checks_passed && !note) {
      throw new HttpError(400, "Some facts aren't matched to a quote from the source. Check them against the source, then add a note saying so.");
    }
    // Basics pages are permanent reference pages: they publish straight away, with no daily limit.
    // News: "publish" approves and queues it for the scheduler; "publish_now" publishes immediately.
    const immediate = decision === "publish_now" || current.kind === "basics";
    if (!immediate) {
      if (!fromDraft) throw new HttpError(409, "This post is already scheduled.");
      await sql.transaction([
        sql`update posts set status = 'approved', reviewed_by = ${reviewer}, reviewed_at = now(), review_note = ${note} where id = ${id}`,
        log("approved"),
      ]);
      return getForReview(env, id);
    }
    const limit = current.kind === "basics" ? 1_000_000 : publishLimit(env);
    // The lock makes the daily limit hold even if two reviewers (or the scheduler) publish at the same moment.
    const [, updated] = await sql.transaction([
      sql`select pg_advisory_xact_lock(4242)`,
      sql`update posts set status = 'published', reviewed_by = coalesce(case when ${fromDraft} then ${reviewer} end, reviewed_by),
            reviewed_at = case when ${fromDraft} then now() else reviewed_at end,
            review_note = coalesce(${note}, review_note), published_at = now()
          where id = ${id}
            and (select count(*) from posts where status = 'published' and kind = ${current.kind}
                   and published_at >= (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')) < ${limit}
          returning id`,
    ]);
    if (!updated[0]) throw new HttpError(409, `${limit} posts are already published today. It stays scheduled for the next free slot.`);
    await log("published");
    return getForReview(env, id);
  }

  if (decision === "unschedule") {
    if (current.status !== "approved") throw new HttpError(409, "Only scheduled posts can be unscheduled.");
    await sql.transaction([
      sql`update posts set status = 'draft', reviewed_by = null, reviewed_at = null where id = ${id}`,
      log("unscheduled"),
    ]);
    return getForReview(env, id);
  }

  if (decision === "unpublish" && current.status !== "published") throw new HttpError(409, "Only published posts can be unpublished.");
  const status = decision === "reject" ? "rejected" : "held";
  const event = { hold: "held", reject: "rejected", unpublish: "unpublished" }[decision as "hold" | "reject" | "unpublish"];
  await sql.transaction([
    sql`update posts set status = ${status}, reviewed_by = ${reviewer}, reviewed_at = now(), review_note = ${note}, published_at = null where id = ${id}`,
    log(event),
  ]);
  return getForReview(env, id);
}

/** Approved posts waiting for the scheduler, in the order they'll publish. */
export async function scheduledQueue(env: Env) {
  const sql = db(env);
  return isoDates<{ id: string }>(await sql`select id from posts where kind = 'blog' and status = 'approved' order by reviewed_at, created_at`);
}

export async function postHistory(env: Env, id: string) {
  const sql = db(env);
  return isoDates<{ action: string; actor: string; note: string | null; at: string }>(
    await sql`select action, actor, note, at from post_events where post_id = ${id} order by at desc limit 20`,
  );
}

export async function lastRuns(env: Env) {
  const sql = db(env);
  return isoDates(
    await sql`select id, started_at, finished_at, status, items_found, drafts_created, held, error
              from runs order by started_at desc limit 5`,
  );
}

// Evergreen topic queue ------------------------------------------------------------------------

export async function listTopics(env: Env) {
  const sql = db(env);
  return isoDates<Topic>(
    await sql`select id::int as id, kind, title, angle, source_key, source_urls, priority, status, note, created_by, created_at, used_at
              from topics order by (status = 'queued') desc, priority desc, created_at limit 300`,
  );
}

export async function addTopic(env: Env, t: Pick<Topic, "kind" | "title" | "angle" | "source_key" | "source_urls" | "priority">, reviewer: string) {
  const sql = db(env);
  const rows = await sql`insert into topics (kind, title, angle, source_key, source_urls, priority, created_by)
    values (${t.kind}, ${t.title}, ${t.angle}, ${t.source_key}, ${t.source_urls}, ${t.priority}, ${reviewer})
    on conflict (title) do nothing returning id`;
  if (!rows[0]) throw new HttpError(409, "A topic with that title already exists.");
  return listTopics(env);
}

export async function setTopicStatus(env: Env, id: number, status: "queued" | "retired", priority?: number) {
  const sql = db(env);
  await sql`update topics set status = ${status}, priority = coalesce(${priority ?? null}::int, priority) where id = ${id}`;
  return listTopics(env);
}

// Basics pages ----------------------------------------------------------------------------------

export async function listBasics(env: Env): Promise<BasicsListItem[]> {
  const sql = db(env);
  return isoDates<BasicsListItem>(
    await sql`select slug, title, description, meta from posts where kind = 'basics' and status = 'published' order by title`,
  );
}

export async function getBasics(env: Env, slug: string): Promise<BasicsPage | null> {
  const sql = db(env);
  const rows = await sql`
    select p.slug, p.title, p.description, p.body_md, p.tags, p.source_url, p.source_title, s.name as source_name,
           p.disclaimer, p.sources, p.image, p.meta, p.published_at, p.updated_at
    from posts p join sources s on s.key = p.source_key
    where p.slug = ${slug} and p.kind = 'basics' and p.status = 'published'`;
  return isoDates<BasicsPage>(rows)[0] ?? null;
}

/** Publishes every basics page waiting for review, recording the reviewer and time for each one. */
export async function approveAllBasics(env: Env, reviewer: string, note: string | null): Promise<number> {
  const sql = db(env);
  const waiting = await sql`select id from posts where kind = 'basics' and status in ('draft', 'held')`;
  for (const row of waiting) {
    await sql.transaction([
      sql`update posts set status = 'published', reviewed_by = ${reviewer}, reviewed_at = now(), review_note = ${note}, published_at = now()
          where id = ${row.id} and kind = 'basics'`,
      sql`insert into post_events (post_id, action, actor, note) values (${row.id}, 'published', ${reviewer}, ${note})`,
    ]);
  }
  return waiting.length;
}

/** Counts for the approval screen's sidebar. */
export async function reviewCounts(env: Env) {
  const sql = db(env);
  const [row] = await sql`
    select
      count(*) filter (where kind = 'blog' and status in ('draft', 'held'))::int as waiting,
      count(*) filter (where kind = 'blog' and status = 'held')::int as held,
      count(*) filter (where kind = 'blog' and status = 'published')::int as published,
      count(*) filter (where kind = 'blog' and status = 'approved')::int as scheduled,
      count(*) filter (where kind = 'blog' and status = 'rejected')::int as rejected,
      count(*) filter (where kind = 'basics' and status in ('draft', 'held'))::int as basics_waiting,
      count(*) filter (where kind = 'basics')::int as basics_total,
      (select count(*) from topics where status = 'queued')::int as topics_queued
    from posts`;
  return row as Record<"waiting" | "held" | "scheduled" | "published" | "rejected" | "basics_waiting" | "basics_total" | "topics_queued", number>;
}
