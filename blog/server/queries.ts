// SQL used by the blog functions. Runs as the blog_web role.

import type { PostListItem, PublicPost, ReviewPost, PostStatus } from "../../shared/blog";
import { db, HttpError, type Env } from "./env";

export async function listPublished(env: Env, limit = 20, before?: string): Promise<PostListItem[]> {
  const sql = db(env);
  const rows = await sql`
    select p.slug, p.title, p.description, p.tags, s.name as source_name, p.published_at
    from posts p join sources s on s.key = p.source_key
    where p.status = 'published' and (${before ?? null}::timestamptz is null or p.published_at < ${before ?? null}::timestamptz)
    order by p.published_at desc
    limit ${Math.min(Math.max(limit, 1), 50)}`;
  return rows as PostListItem[];
}

export async function getPublished(env: Env, slug: string): Promise<PublicPost | null> {
  const sql = db(env);
  const rows = await sql`
    select p.slug, p.title, p.description, p.body_md, p.tags, p.source_url, p.source_title,
           s.name as source_name, p.disclaimer, p.published_at, p.updated_at
    from posts p join sources s on s.key = p.source_key
    where p.slug = ${slug} and p.status = 'published'`;
  return (rows[0] as PublicPost) ?? null;
}

const REVIEW_COLUMNS = `
  p.id, p.slug, p.title, p.description, p.body_md, p.tags, p.status, p.source_key, p.source_url,
  p.source_title, s.name as source_name, p.disclaimer, p.checks, p.checks_passed, p.model,
  p.created_at, p.updated_at, p.reviewed_by, p.reviewed_at, p.review_note, p.published_at`;

export async function listForReview(env: Env, statuses: PostStatus[]): Promise<ReviewPost[]> {
  const sql = db(env);
  const rows = await sql.query(
    `select ${REVIEW_COLUMNS} from posts p join sources s on s.key = p.source_key
     where p.status = any($1) order by p.created_at desc limit 100`,
    [statuses],
  );
  return rows as ReviewPost[];
}

export async function getForReview(env: Env, id: string): Promise<ReviewPost> {
  const sql = db(env);
  const rows = await sql.query(
    `select ${REVIEW_COLUMNS} from posts p join sources s on s.key = p.source_key where p.id = $1`,
    [id],
  );
  if (!rows[0]) throw new HttpError(404, "Post not found.");
  return rows[0] as ReviewPost;
}

export interface PostEdit {
  title?: string;
  description?: string;
  body_md?: string;
  slug?: string;
  tags?: string[];
}

export async function editPost(env: Env, id: string, edit: PostEdit, reviewer: string) {
  const current = await getForReview(env, id);
  if (current.status === "published" && edit.slug && edit.slug !== current.slug) {
    throw new HttpError(409, "A published post's address can't change. Unpublish it first.");
  }
  const sql = db(env);
  await sql.transaction([
    sql`update posts set
          title = coalesce(${edit.title ?? null}, title),
          description = coalesce(${edit.description ?? null}, description),
          body_md = coalesce(${edit.body_md ?? null}, body_md),
          slug = coalesce(${edit.slug ?? null}, slug),
          tags = coalesce(${edit.tags ?? null}::text[], tags)
        where id = ${id}`,
    sql`insert into post_events (post_id, action, actor) values (${id}, 'edited', ${reviewer})`,
  ]);
  return getForReview(env, id);
}

export type Decision = "publish" | "hold" | "reject" | "unpublish";

export async function decide(env: Env, id: string, decision: Decision, reviewer: string, note: string | null) {
  const current = await getForReview(env, id);
  const sql = db(env);
  const event = { publish: "published", hold: "held", reject: "rejected", unpublish: "unpublished" }[decision];

  if (decision === "publish") {
    if (current.status === "published") throw new HttpError(409, "This post is already published.");
    if (current.status === "rejected") throw new HttpError(409, "Rejected posts can't be published.");
    await sql.transaction([
      sql`update posts set status = 'published', reviewed_by = ${reviewer}, reviewed_at = now(),
            review_note = ${note}, published_at = now() where id = ${id}`,
      sql`insert into post_events (post_id, action, actor, note) values (${id}, ${event}, ${reviewer}, ${note})`,
    ]);
  } else {
    if (decision === "unpublish" && current.status !== "published") {
      throw new HttpError(409, "Only published posts can be unpublished.");
    }
    const status = decision === "reject" ? "rejected" : "held";
    await sql.transaction([
      sql`update posts set status = ${status}, reviewed_by = ${reviewer}, reviewed_at = now(),
            review_note = ${note}, published_at = null where id = ${id}`,
      sql`insert into post_events (post_id, action, actor, note) values (${id}, ${event}, ${reviewer}, ${note})`,
    ]);
  }
  return getForReview(env, id);
}

export async function lastRuns(env: Env) {
  const sql = db(env);
  return sql`select id, started_at, finished_at, status, items_found, drafts_created, held, error
             from runs order by started_at desc limit 5`;
}
