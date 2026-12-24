-- Lets the worker see recent article titles and dates so it can skip stories already covered.
-- Still no access to article text, check results or reviewer details.
--   psql "$OWNER_URL" -f blog/db/migrations/003_worker_reads_titles.sql
grant select (title, created_at, published_at) on posts to blog_worker;
