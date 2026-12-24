-- Scheduled publishing: a reviewer approves a draft (status 'approved'), and the scheduler
-- publishes approved posts at set times, up to the daily limit.
-- Create the login first, in SQL (not the console, which grants BYPASSRLS):
--   create role blog_publisher login password '<strong random>' nobypassrls nocreaterole nocreatedb noinherit;
--   psql "$OWNER_URL" -f blog/db/migrations/006_scheduled_publishing.sql

alter table posts drop constraint if exists posts_status_check;
alter table posts add constraint posts_status_check check (status in ('draft', 'held', 'approved', 'published', 'rejected'));
-- An approved post must already carry its review trail.
alter table posts drop constraint if exists approved_has_review;
alter table posts add constraint approved_has_review check (status <> 'approved' or (reviewed_by is not null and reviewed_at is not null));
alter table post_events drop constraint if exists post_events_action_check;
alter table post_events add constraint post_events_action_check
  check (action in ('created', 'edited', 'approved', 'published', 'held', 'rejected', 'unpublished', 'unscheduled'));

-- Scheduler: may read what it needs and move approved posts to published. Nothing else.
grant usage on schema public to blog_publisher;
grant select (id, slug, title, kind, status, reviewed_by, reviewed_at, published_at) on posts to blog_publisher;
grant update (status, published_at) on posts to blog_publisher;
grant insert on post_events to blog_publisher;
grant usage on sequence post_events_id_seq to blog_publisher;

drop policy if exists publisher_read on posts;
create policy publisher_read on posts for select to blog_publisher using (true);
drop policy if exists publisher_publish on posts;
create policy publisher_publish on posts for update to blog_publisher
  using (status = 'approved' and reviewed_by is not null)
  with check (status = 'published' and reviewed_by is not null and published_at is not null);
drop policy if exists publisher_events on post_events;
create policy publisher_events on post_events for insert to blog_publisher with check (action = 'published' and actor = 'scheduler');
