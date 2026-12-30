-- Automatic publishing: the scheduler may also publish news drafts that passed every check
-- (checks_passed), recording itself as the reviewer. Held drafts still need a person.
--   psql "$OWNER_URL" -f blog/db/migrations/007_auto_publish.sql

grant select (checks_passed, created_at, topic_id, review_note) on posts to blog_publisher;
grant update (reviewed_by, reviewed_at, review_note) on posts to blog_publisher;

drop policy if exists publisher_publish on posts;
create policy publisher_publish on posts for update to blog_publisher
  using (
    (status = 'approved' and reviewed_by is not null)
    or (status = 'draft' and checks_passed and kind = 'blog')
  )
  with check (status = 'published' and reviewed_by is not null and reviewed_at is not null and published_at is not null);
