-- Permanent basics pages under /basics/, stored with posts so they share the approval trail.
-- They don't count towards the daily publishing limit and don't appear in the /blog list.
--   psql "$OWNER_URL" -f blog/db/migrations/005_basics_pages.sql
alter table posts add column if not exists kind text not null default 'blog';
do $$ begin
  alter table posts add constraint posts_kind_check check (kind in ('blog', 'basics'));
exception when duplicate_object then null; end $$;
-- category, primary_keyword, related_keywords, service_link, related, facts_checked, reviewer_name
alter table posts add column if not exists meta jsonb not null default '{}'::jsonb;
create index if not exists posts_kind_published_idx on posts (kind, published_at desc) where status = 'published';

-- The worker reads which basics pages are live, to link news articles to them.
grant select (kind, meta) on posts to blog_worker;
