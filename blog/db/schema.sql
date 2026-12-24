-- Eazytaxes blog database (Neon Postgres). Separate database from client records.
-- Apply as the database owner:  psql "$BLOG_DB_OWNER_URL" -f blog/db/schema.sql
-- Then create the two login roles and apply blog/db/roles.sql.

create extension if not exists pgcrypto;

-- The official sources the worker reads. Facts come only from these.
create table if not exists sources (
  key          text primary key,            -- e.g. 'irs-newsroom'
  name         text not null,               -- shown under each post
  homepage     text not null,
  used_for     text not null,
  -- 'public-domain' for US federal works; 'summarize-and-link' where reuse terms are unclear.
  reuse        text not null check (reuse in ('public-domain', 'summarize-and-link')),
  active       boolean not null default true
);

-- Every item the worker has seen, so each one is only considered once.
create table if not exists source_items (
  id            bigserial primary key,
  source_key    text not null references sources(key),
  url           text not null unique,
  title         text not null,
  published_at  timestamptz,
  summary       text,
  fetched_at    timestamptz not null default now(),
  status        text not null default 'new'
                check (status in ('new', 'selected', 'skipped', 'drafted', 'failed')),
  note          text
);
create index if not exists source_items_status_idx on source_items (status, fetched_at desc);

create table if not exists posts (
  id               uuid primary key default gen_random_uuid(),
  slug             text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title            text not null,
  description      text not null,            -- meta description / card summary
  body_md          text not null,            -- Markdown; raw HTML is escaped when rendered
  tags             text[] not null default '{}',
  -- draft: waiting for review. held: a check failed or the reviewer paused it.
  -- published: approved and live. rejected: will not be published.
  status           text not null default 'draft'
                   check (status in ('draft', 'held', 'published', 'rejected')),
  source_item_id   bigint references source_items(id),
  source_key       text not null references sources(key),
  source_url       text not null,
  source_title     text not null,
  disclaimer       text not null,
  checks           jsonb not null default '{}'::jsonb,  -- AI check + code comparison results
  checks_passed    boolean not null default false,
  model            text,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  reviewed_by      text,
  reviewed_at      timestamptz,
  review_note      text,
  published_at     timestamptz,
  -- A published post must carry its review trail.
  constraint published_has_review check (
    status <> 'published' or (reviewed_by is not null and reviewed_at is not null and published_at is not null)
  )
);
create index if not exists posts_published_idx on posts (published_at desc) where status = 'published';
create index if not exists posts_status_idx on posts (status, created_at desc);

-- Append-only audit trail: who did what to which post, and when.
create table if not exists post_events (
  id        bigserial primary key,
  post_id   uuid not null references posts(id) on delete cascade,
  action    text not null check (action in ('created', 'edited', 'published', 'held', 'rejected', 'unpublished')),
  actor     text not null,
  note      text,
  at        timestamptz not null default now()
);
create index if not exists post_events_post_idx on post_events (post_id, at desc);

-- One row per worker run, for alerts and troubleshooting.
create table if not exists runs (
  id              bigserial primary key,
  started_at      timestamptz not null default now(),
  finished_at     timestamptz,
  status          text not null default 'running' check (status in ('running', 'ok', 'failed')),
  items_found     int not null default 0,
  drafts_created  int not null default 0,
  held            int not null default 0,
  error           text
);

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists posts_touch on posts;
create trigger posts_touch before update on posts for each row execute function touch_updated_at();

insert into sources (key, name, homepage, used_for, reuse) values
  ('irs-newsroom',      'IRS Newsroom',                       'https://www.irs.gov/newsroom',                  'Deadlines, limits, reminders',                           'public-domain'),
  ('irs-bulletin',      'Internal Revenue Bulletin',          'https://www.irs.gov/irb',                       'Official IRS rulings and notices',                      'public-domain'),
  ('federal-register',  'Federal Register',                   'https://www.federalregister.gov',               'Full text of new tax rules',                            'public-domain'),
  ('treasury',          'U.S. Department of the Treasury',    'https://home.treasury.gov/news/press-releases', 'Tax treaties and FATCA',                                'public-domain'),
  ('congress',          'Congress.gov',                       'https://www.congress.gov',                      'Tax bills, reported as proposals until they become law', 'public-domain'),
  ('fincen',            'FinCEN',                             'https://www.fincen.gov',                        'Foreign account and company ownership reporting',        'public-domain'),
  ('ssa',               'Social Security Administration',     'https://www.ssa.gov',                           'Yearly limits for employees and the self-employed',     'public-domain'),
  ('ca-ftb',            'California Franchise Tax Board',     'https://www.ftb.ca.gov',                        'State tax news',                                         'summarize-and-link'),
  ('india-income-tax',  'Income Tax Department, India',       'https://www.incometax.gov.in',                  'India–US tax treaty, for NRIs',                          'summarize-and-link')
on conflict (key) do update set
  name = excluded.name, homepage = excluded.homepage, used_for = excluded.used_for, reuse = excluded.reuse;
