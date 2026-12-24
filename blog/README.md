# Eazytaxes blog

A daily worker turns new official tax announcements into draft posts. A signed-in reviewer
edits and approves each one before it appears on eazytaxes.com/blog.

```
GitHub Actions (daily)            Neon (blog database)          Cloudflare Pages (eazytaxes.com)
blog/worker/run.ts  ──drafts──▶  posts, sources, runs  ◀──────  functions/api/blog/*   (API)
  9 official sources              role blog_worker:              functions/blog/*       (article HTML for Google)
  Claude writes + checks            insert drafts only           /blog, /blog/:slug     (React pages)
  code compares numbers           role blog_web:                 /blog-review           (approval screen, Neon Auth)
  emails reviewers (Resend)         read + reviewer updates
```

## Safety rules, and where they're enforced

| Rule | Enforced by |
|---|---|
| The worker can create drafts but can't publish | `blog/db/roles.sql`: `blog_worker` may only insert rows with status `draft`/`held` (row-level security), has no update/delete on posts |
| A published post always records who approved it and when | `published_has_review` check constraint in `schema.sql` |
| Only listed reviewers can approve | `blog/server/auth.ts` verifies the Neon Auth JWT and checks `REVIEWER_EMAILS` |
| Every post keeps its source, check results, reviewer and time | `posts` columns + append-only `post_events` (shown as History on the approval screen) |
| Every date, amount, percentage, form number, code section and IRS citation matches a quoted source line, or the draft is held | `blog/worker/facts.ts` stores each fact with its source sentence; edits that add unverified facts are flagged; publishing a held draft needs a reviewer note |
| 8 drafts a day, up to 5 published | Worker drafts up to `MAX_POSTS_PER_RUN` (8): news first, then evergreen topics; the API refuses a 6th publish per US Eastern day (`MAX_PUBLISH_PER_DAY`, default 5) |
| Not only news: terms, problems, solutions, comparisons | `topics` table (migration 002), seeded from `blog/topics/seed.ts`; reviewers add or retire topics on the Topics tab; every topic is written only from 1-3 official pages, with the same quoted-fact checks |
| Sitemap updates on publish; AI search crawlers allowed | `functions/sitemap.xml.ts` lists pages + published posts live; robots.txt names OAI-SearchBot and Claude-SearchBot |
| No duplicate articles | Claude scores items against titles of the last 60 days of articles; `blog/worker/similar.ts` also skips near-identical titles (news and topics) |
| Images on every article | `functions/blog/cover/[file].ts` draws a branded 1200x630 cover per article (social preview, card image); the worker adds a matching Unsplash photo (credited, hotlinked, download registered) when `UNSPLASH_ACCESS_KEY` is set; reviewers change or remove it on the approval screen |
| Full source read; no hedging; rule changes complete | Sources are read up to 300,000 characters; drafts containing "excerpt", "not stated", "does not address" (and similar) are held; the checker holds rule changes that don't say who is affected, which tax years and from what date |
| House style and internal links | Writer follows the basics articles' style; links key terms to 1-2 live basics guides (`blog/basics/link-map.json`), official sources and one service page; `blog/worker/links.ts` removes any other link and adds "Read next" |
| Basics pages | 41 permanent guides under /basics/ (`blog/basics/articles`), imported with `blog/basics/import.ts`, approved on the Basics tab (approval recorded per page), in the sitemap, outside the daily limit |
| No automated backlinks | The worker only writes drafts on eazytaxes.com; it never posts or links anywhere else |
| Blog data stays apart from client records | Separate Neon project/database; the worker role has no access to anything else |
| A failed run publishes nothing and sends an alert | `run.ts` records the failure in `runs` and emails reviewers |
| Keys never live in code | GitHub Actions secrets and Cloudflare Pages environment variables only |

## One-time setup

1. **Neon project.** Create a new project (for example `eazytaxes-blog`). Keep it separate from client data.
2. **Schema.** With the owner connection string:
   `psql "$OWNER_URL" -f blog/db/schema.sql`
3. **Roles.** Create `blog_worker` and `blog_web` **in SQL** with the statements at the top of `blog/db/roles.sql`
   (roles made in the Neon console or with `neonctl roles create` join `neon_superuser` and can bypass row-level
   security), then `psql "$OWNER_URL" -f blog/db/roles.sql`.
4. **Neon Auth.** Enable Auth on the project. Create an account for each reviewer, then **turn off open sign-up**
   (or require email verification) so nobody else can register a reviewer's address. Enable Google sign-in if wanted.
5. **Cloudflare Pages** → Settings → Environment variables (Production):
   - `BLOG_DB_URL` = blog_web connection string (encrypt)
   - `NEON_AUTH_URL` = the Neon Auth URL
   - `REVIEWER_EMAILS` = comma-separated reviewer emails
   - `VITE_NEON_AUTH_URL` = same Neon Auth URL (used at build time by the approval screen)
6. **GitHub** → repository Settings → Secrets and variables → Actions:
   - Secrets: `BLOG_DB_URL_WORKER`, `ANTHROPIC_API_KEY`, `RESEND_API_KEY`, `REVIEWER_EMAILS`, optional `CONGRESS_API_KEY` (free from api.data.gov) and `UNSPLASH_ACCESS_KEY`
   - Variables (optional): `ALERT_FROM` (a sender on a domain verified in Resend), `MAX_POSTS_PER_RUN`
7. **Evergreen topics.** `psql "$OWNER_URL" -f blog/db/migrations/002_evergreen_topics.sql`, then
   `BLOG_DB_URL=<blog_web url> pnpm tsx blog/topics/seed.ts --write` (checks every source URL first).
8. **Duplicate check.** `psql "$OWNER_URL" -f blog/db/migrations/003_worker_reads_titles.sql` (worker may read titles, not article text).
9. **Images.** `psql "$OWNER_URL" -f blog/db/migrations/004_post_images.sql`. For photos, create a free app at
   unsplash.com/developers and add its Access Key as `UNSPLASH_ACCESS_KEY` in GitHub secrets and Cloudflare Pages (Secret).
   Covers work without it.
10. **Basics pages.** `psql "$OWNER_URL" -f blog/db/migrations/005_basics_pages.sql`, then
    `BLOG_DB_URL=<owner url> pnpm tsx blog/basics/import.ts --write`, then approve them on the approval screen's Basics tab.
11. **First run.** Actions → Blog worker → Run workflow with "dry run" ticked to see what it finds, then run it normally.

## Running locally

```bash
pnpm blog:test                  # fact-check unit tests
pnpm blog:worker --dry-run      # list new items from all sources; no AI calls, no writes
pnpm tsx blog/worker/check-sources.ts   # test every source reader, including full-text fetch
BLOG_DB_URL=... pnpm tsx blog/worker/requote.ts [--write]   # re-run the quote check on existing drafts
BLOG_DB_URL_WORKER=... ANTHROPIC_API_KEY=... pnpm blog:worker
```

## Costs

Each drafted post makes two Claude calls (write + check) plus one scoring call per run. With the default
`MAX_POSTS_PER_RUN=8` this is roughly $1 per draft, about $8 a day. The blog fits Neon's free plan and GitHub
Actions' free minutes. Move to a paid Neon plan before client data joins this project: the free plan keeps
only 6 hours of restore history.

## Model

The worker uses `claude-opus-5-5`, the current Opus model. The architecture document named "Claude Opus 5.6",
which doesn't exist yet; change `MODEL` in `blog/worker/ai.ts` when a newer model is released.
