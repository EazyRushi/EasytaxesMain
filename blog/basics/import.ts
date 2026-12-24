// Imports the basics articles (blog/basics/articles/*.md) as drafts awaiting approval.
// Existing pages are updated in place (content only); their approval trail is kept.
//   BLOG_DB_URL=<database owner url> pnpm tsx blog/basics/import.ts [--write]   (the web and worker logins can't create basics pages)

import { readdirSync, readFileSync } from "fs";
import path from "path";
import { existsSync } from "fs";
import { DEFAULT_DISCLAIMER, type BlogTopic, type Glance } from "../../shared/blog";
import { BASICS_TOPICS } from "./topics";

const DIR = path.join(import.meta.dirname, "articles");

export interface BasicsDoc {
  slug: string;
  title: string;
  description: string;
  body: string;
  meta: {
    category: string;
    primary_keyword: string;
    related_keywords: string[];
    service_link: string;
    related: string[];
    facts_checked: string;
    reviewer_name: string | null;
    topic?: BlogTopic;
    glance?: Glance;
  };
  sources: { title: string; url: string }[];
}

function parseFrontMatter(text: string): { fm: Record<string, unknown>; body: string } {
  const m = text.match(/^---\n([\s\S]*?)\n---\n?([\s\S]*)$/);
  if (!m) throw new Error("missing front matter");
  const fm: Record<string, unknown> = {};
  for (const line of m[1].split("\n")) {
    const kv = line.match(/^(\w+):\s*(.*)$/);
    if (!kv) continue;
    const raw = kv[2].trim();
    fm[kv[1]] = raw.startsWith("[") || raw.startsWith('"') ? JSON.parse(raw) : raw;
  }
  return { fm, body: m[2] };
}

export function loadBasics(): BasicsDoc[] {
  const glancePath = path.join(import.meta.dirname, "glance.json");
  const glance: Record<string, Glance> = existsSync(glancePath) ? JSON.parse(readFileSync(glancePath, "utf8")) : {};
  return readdirSync(DIR)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((file) => {
      const { fm, body } = parseFrontMatter(readFileSync(path.join(DIR, file), "utf8"));
      const slug = String(fm.slug).replace(/^\/basics\//, "");
      if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug)) throw new Error(`${file}: bad slug ${fm.slug}`);
      // The page renders the title as its H1, so drop the H1 from the body.
      let content = body.replace(/^\s*#\s+[^\n]+\n+/, "").trim();
      const sourcesBlock = (content.split(/^## Official sources\s*$/m)[1] ?? "").split(/^## /m)[0];
      const sources = [...sourcesBlock.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)].map((m) => ({ title: m[1], url: m[2] }));
      // An empty "Official sources" heading (no links under it) isn't shown.
      if (!sources.length) {
        content = content.replace(/^## Official sources\s*\n(?=\s*(\*|$))/m, "");
        console.warn(`  note: ${file} lists no official sources`);
      }
      return {
        slug,
        title: String(fm.title),
        description: String(fm.description),
        body: content,
        meta: {
          category: String(fm.category),
          primary_keyword: String(fm.primary_keyword),
          related_keywords: (fm.related_keywords as string[]) ?? [],
          service_link: String(fm.service_link),
          related: ((fm.related as string[]) ?? []).map((r) => r.replace(/^\/basics\//, "")),
          facts_checked: String(fm.facts_checked),
          reviewer_name: fm.reviewed_by ? String(fm.reviewed_by) : null,
          topic: BASICS_TOPICS[slug],
          glance: glance[slug],
        },
        sources,
      };
    });
}

async function main() {
  const docs = loadBasics();
  console.log(`${docs.length} basics articles parsed`);
  for (const d of docs) console.log(`  ${d.meta.category.padEnd(42)} /basics/${d.slug} (${d.sources.length} sources)`);
  if (!process.argv.includes("--write")) return;

  const { neon } = await import("@neondatabase/serverless");
  const sql = neon(process.env.BLOG_DB_URL!);
  let created = 0;
  let updated = 0;
  for (const d of docs) {
    const existing = await sql`select id from posts where slug = ${d.slug}`;
    if (existing[0]) {
      await sql`update posts set title = ${d.title}, description = ${d.description}, body_md = ${d.body}, sources = ${JSON.stringify(d.sources)}::jsonb,
                meta = ${JSON.stringify(d.meta)}::jsonb, source_url = ${d.sources[0]?.url ?? ""}, source_title = ${d.sources[0]?.title ?? ""}
                where id = ${existing[0].id} and kind = 'basics'`;
      await sql`insert into post_events (post_id, action, actor, note) values (${existing[0].id}, 'edited', 'import', 'Content updated from blog/basics/articles')`;
      updated++;
    } else {
      const [p] = await sql`
        insert into posts (slug, kind, title, description, body_md, tags, status, source_key, source_url, source_title, sources, disclaimer, checks, checks_passed, model, meta)
        values (${d.slug}, 'basics', ${d.title}, ${d.description}, ${d.body}, ${[d.meta.category]}, 'draft', 'irs-guidance', ${d.sources[0]?.url ?? ""}, ${d.sources[0]?.title ?? ""},
                ${JSON.stringify(d.sources)}::jsonb, ${DEFAULT_DISCLAIMER}, ${JSON.stringify({ basics: { facts_checked: d.meta.facts_checked } })}::jsonb, true, null,
                ${JSON.stringify(d.meta)}::jsonb)
        returning id`;
      await sql`insert into post_events (post_id, action, actor, note) values (${p.id}, 'created', 'import', 'Basics article from the editorial team, awaiting approval')`;
      created++;
    }
  }
  console.log(`created ${created}, updated ${updated}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
