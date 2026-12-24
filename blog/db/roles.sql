-- Permissions for the two logins that use the blog database.
-- Create the roles in SQL as the database owner, NOT in the Neon console or `neonctl roles create`:
-- those add the role to neon_superuser with BYPASSRLS/CREATEROLE, which defeats the rules below.
--   create role blog_worker login password '<strong random>' nobypassrls nocreaterole nocreatedb noinherit;
--   create role blog_web    login password '<strong random>' nobypassrls nocreaterole nocreatedb noinherit;
-- Then apply as the database owner:  psql "$BLOG_DB_OWNER_URL" -f blog/db/roles.sql
--
-- blog_worker  GitHub Actions worker. Can read sources, record items and runs, and create drafts.
--              It cannot publish, edit existing posts, or delete anything.
-- blog_web     Cloudflare Pages functions. Reads published posts for visitors and applies
--              reviewer decisions (the API checks the reviewer's sign-in before any write).

revoke all on all tables in schema public from public;

-- Worker -------------------------------------------------------------------
grant usage on schema public to blog_worker;
grant select on sources to blog_worker;
grant select, insert, update (status, note) on source_items to blog_worker;
grant usage on sequence source_items_id_seq to blog_worker;
grant select (id, slug, status, source_url) on posts to blog_worker;   -- dedupe slugs and sources; read back new ids
grant insert on posts to blog_worker;
grant insert on post_events to blog_worker;
grant usage on sequence post_events_id_seq to blog_worker;
grant select, insert, update on runs to blog_worker;
grant usage on sequence runs_id_seq to blog_worker;

-- Row-level security: whatever the worker inserts must be an unreviewed draft or held post.
alter table posts enable row level security;

drop policy if exists worker_insert_drafts on posts;
create policy worker_insert_drafts on posts for insert to blog_worker
  with check (
    status in ('draft', 'held')
    and reviewed_by is null and reviewed_at is null and published_at is null
  );

drop policy if exists worker_read_slugs on posts;
create policy worker_read_slugs on posts for select to blog_worker using (true);

drop policy if exists worker_events on post_events;
alter table post_events enable row level security;
create policy worker_events on post_events for insert to blog_worker
  with check (action = 'created' and actor = 'worker');

-- Website ------------------------------------------------------------------
grant usage on schema public to blog_web;
grant select on sources to blog_web;
grant select, update on posts to blog_web;
grant select, insert on post_events to blog_web;
grant usage on sequence post_events_id_seq to blog_web;
grant select on runs to blog_web;

drop policy if exists web_all_posts on posts;
create policy web_all_posts on posts for all to blog_web using (true) with check (true);

drop policy if exists web_events_read on post_events;
create policy web_events_read on post_events for select to blog_web using (true);
drop policy if exists web_events_insert on post_events;
create policy web_events_insert on post_events for insert to blog_web with check (action <> 'created');
