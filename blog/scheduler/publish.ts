// Scheduled publishing: publishes the oldest approved news post when a slot has come due.
// Runs on GitHub Actions every 30 minutes through the US day; publishes at most one post per run,
// so posts go out spaced through the day. It can only publish posts a reviewer approved: the
// blog_publisher database role can't see drafts' content or change anything else.
// Env: BLOG_DB_URL_PUBLISHER, PUBLISH_LIMIT (default 5). --dry-run only reports.
import { neon } from "@neondatabase/serverless";
import { slotsDue } from "./slots";

const dryRun = process.argv.includes("--dry-run");
const url = process.env.BLOG_DB_URL_PUBLISHER;
if (!url) throw new Error("BLOG_DB_URL_PUBLISHER is not set");
const sql = neon(url);
const limit = Math.max(1, Number(process.env.PUBLISH_LIMIT) || 5);
const due = Math.min(limit, slotsDue(new Date()));

const [{ published, queued }] = (await sql`
  select count(*) filter (where status = 'published' and published_at >= (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York'))::int as published,
         count(*) filter (where status = 'approved')::int as queued
  from posts where kind = 'blog'`) as { published: number; queued: number }[];

console.log(`slots due ${due}/${limit}, published today ${published}, scheduled ${queued}`);
if (!queued || published >= due) {
  console.log(queued ? "Nothing due yet." : "Nothing scheduled.");
  process.exit(0);
}
if (dryRun) {
  console.log("Dry run: would publish the oldest approved post.");
  process.exit(0);
}

// Midnight US Eastern starts the day. The lock and the count in the same statement keep the daily limit even if a reviewer publishes at the same moment.
const [, rows] = await sql.transaction([
  sql`select pg_advisory_xact_lock(4242)`,
  sql`with next as (
        select id from posts where kind = 'blog' and status = 'approved' and reviewed_by is not null
        order by reviewed_at, id limit 1),
      pub as (
        update posts set status = 'published', published_at = now()
        where id = (select id from next)
          and (select count(*) from posts where kind = 'blog' and status = 'published' and published_at >= (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')) < ${due}
        returning id, slug, title),
      ev as (
        insert into post_events (post_id, action, actor, note)
        select id, 'published', 'scheduler', 'Published at its scheduled slot' from pub)
      select id, slug, title from pub`,
]);
const done = (rows as { slug: string; title: string }[])[0];
console.log(done ? `Published: ${done.title}\n  https://eazytaxes.com/blog/${done.slug}` : "Nothing published (limit reached).");
