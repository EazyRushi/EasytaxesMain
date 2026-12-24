-- Article photo (from Unsplash, credited) chosen by the worker or a reviewer.
--   psql "$OWNER_URL" -f blog/db/migrations/004_post_images.sql
alter table posts add column if not exists image jsonb;  -- {id, url, thumb, alt, author, author_url, page_url}
-- The worker reads chosen photos to avoid reusing the same one.
grant select (image) on posts to blog_worker;
