-- Evergreen topics: terms, problems, solutions and comparisons, written from official guidance.
-- Apply as the database owner after schema.sql and roles.sql:
--   psql "$OWNER_URL" -f blog/db/migrations/002_evergreen_topics.sql

insert into sources (key, name, homepage, used_for, reuse) values
  ('irs-guidance', 'IRS forms, instructions and publications', 'https://www.irs.gov/forms-instructions', 'Evergreen explainers: terms, how-tos, problems', 'public-domain'),
  ('us-code',      'U.S. Code, Title 26 (Cornell LII)',        'https://www.law.cornell.edu/uscode/text/26', 'Code section wording for evergreen explainers', 'summarize-and-link')
on conflict (key) do update set name = excluded.name, homepage = excluded.homepage, used_for = excluded.used_for, reuse = excluded.reuse;

create table if not exists topics (
  id           bigserial primary key,
  kind         text not null check (kind in ('term', 'problem', 'solution', 'comparison')),
  title        text not null unique,          -- working title, e.g. "What is a disregarded entity?"
  angle        text,                          -- what the article should cover, for the writer
  source_key   text not null references sources(key),
  -- Official pages the article must be written from. Facts must match quoted lines from these.
  source_urls  text[] not null check (cardinality(source_urls) between 1 and 3),
  priority     int not null default 50,       -- higher is written sooner
  status       text not null default 'queued' check (status in ('queued', 'drafted', 'failed', 'retired')),
  note         text,
  created_by   text not null default 'seed',
  created_at   timestamptz not null default now(),
  used_at      timestamptz
);
create index if not exists topics_queue_idx on topics (status, priority desc, created_at);

-- Posts can cite several official pages (evergreen articles) and remember their topic.
alter table posts add column if not exists topic_id bigint references topics(id);
alter table posts add column if not exists sources jsonb not null default '[]'::jsonb;  -- [{title, url}]

-- Worker: read the queue, mark topics used.
grant select, update (status, note, used_at) on topics to blog_worker;
grant select (id, slug, status, source_url, topic_id) on posts to blog_worker;

-- Website: reviewers list, add and retire topics.
grant select, insert, update on topics to blog_web;
grant usage on sequence topics_id_seq to blog_web;
