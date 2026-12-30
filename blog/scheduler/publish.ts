// Scheduled publishing. Runs on GitHub Actions every 30 minutes through the US day and publishes
// one post per slot (8:00, 10:30, 13:00, 15:30, 18:00 US Eastern), up to the daily limit. If runs
// were skipped, it catches up so the day's count is still met.
// Order: posts a reviewer approved first; then, unless AUTO_PUBLISH=false, news drafts that passed
// every check (newest news first, then evergreen). Held drafts are never published by this script.
// The blog_publisher role can only move those posts to published and log it.
// Env: BLOG_DB_URL_PUBLISHER, PUBLISH_LIMIT (default 5), AUTO_PUBLISH (default true). --dry-run only reports.
import { neon } from "@neondatabase/serverless";
import { slotsDue } from "./slots";

const dryRun = process.argv.includes("--dry-run");
const url = process.env.BLOG_DB_URL_PUBLISHER;
if (!url) throw new Error("BLOG_DB_URL_PUBLISHER is not set");
const sql = neon(url);
const limit = Math.max(1, Number(process.env.PUBLISH_LIMIT) || 5);
const auto = process.env.AUTO_PUBLISH !== "false";
const due = Math.min(limit, slotsDue(new Date()));
const AUTO_DAYS = 14; // drafts older than this are left for a person to look at

const [{ published, approved, passing }] = (await sql`
  select count(*) filter (where status = 'published'
           and published_at >= (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York'))::int as published,
         count(*) filter (where status = 'approved')::int as approved,
         count(*) filter (where status = 'draft' and checks_passed and created_at > now() - make_interval(days => ${AUTO_DAYS}))::int as passing
  from posts where kind = 'blog'`) as { published: number; approved: number; passing: number }[];

const available = approved + (auto ? passing : 0);
const toPublish = Math.min(Math.max(0, due - published), available);
console.log(`slots due ${due}/${limit}, published today ${published}, approved ${approved}, passed checks ${passing}${auto ? "" : " (auto-publish off)"}`);
if (!toPublish) {
  console.log(!available ? "Nothing to publish." : "Nothing due yet.");
  process.exit(0);
}
if (dryRun) {
  console.log(`Dry run: would publish ${toPublish}.`);
  process.exit(0);
}

for (let i = 0; i < toPublish; i++) {
  // Midnight US Eastern starts the day. The lock and the count in the same statement keep the
  // daily limit even if a reviewer publishes at the same moment.
  const [, rows] = await sql.transaction([
    sql`select pg_advisory_xact_lock(4242)`,
    sql`with next as (
          select id, status from posts
          where kind = 'blog'
            and ((status = 'approved' and reviewed_by is not null)
              or (${auto} and status = 'draft' and checks_passed and created_at > now() - make_interval(days => ${AUTO_DAYS})))
          order by (status = 'approved') desc, reviewed_at, (topic_id is null) desc, created_at desc
          limit 1),
        pub as (
          update posts set status = 'published', published_at = now(),
                 reviewed_by = coalesce(reviewed_by, 'auto-publish'),
                 reviewed_at = coalesce(reviewed_at, now()),
                 review_note = coalesce(review_note, 'Published automatically: every check passed')
          where id = (select id from next)
            and (select count(*) from posts where kind = 'blog' and status = 'published'
                   and published_at >= (date_trunc('day', now() at time zone 'America/New_York') at time zone 'America/New_York')) < ${due}
          returning id, slug, title),
        ev as (
          insert into post_events (post_id, action, actor, note)
          select pub.id, 'published', 'scheduler',
                 case when next.status = 'approved' then 'Published at its scheduled slot' else 'Published automatically: every check passed' end
          from pub join next on next.id = pub.id)
        select pub.slug, pub.title, next.status as was from pub join next on next.id = pub.id`,
  ]);
  const done = (rows as { slug: string; title: string; was: string }[])[0];
  if (!done) {
    console.log("Stopped: daily limit reached.");
    break;
  }
  console.log(`Published (${done.was === "approved" ? "approved" : "auto"}): ${done.title}\n  https://eazytaxes.com/blog/${done.slug}`);
}
