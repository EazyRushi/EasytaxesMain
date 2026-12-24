// Theme A ("blue side panel") as HTML strings. One fixed template for news articles, basics
// articles, the blog home and the basics index. The server functions send this HTML so crawlers
// read the full text; the React pages render the same strings, so both look identical.
// Styles: client/src/blog-theme.css. Empty parts are left out, never shown as empty boxes.

import { BLOG_TOPICS, formatDate, renderMarkdown, topicLabel, type BlogTopic, type Glance } from "../../../shared/blog";

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const SITE = "https://eazytaxes.com";

const slugId = (title: string) =>
  title
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "section";

// Markdown -> theme parts ----------------------------------------------------------------------

type SectionKind = "normal" | "example" | "mistake" | "questions";
interface Section {
  id: string;
  title: string;
  kind: SectionKind;
  html: string;
  questions?: { q: string; a: string }[];
}
interface Parsed {
  leadHtml: string;
  sections: Section[];
  readNext: { title: string; url: string }[];
  sources: { title: string; url: string }[];
}

const linksIn = (md: string) => Array.from(md.matchAll(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g)).map((m) => ({ title: m[1], url: m[2] }));

/** Questions written as "**Question?**" followed by the answer (same line or next lines). */
function parseQuestions(md: string): { q: string; a: string }[] {
  const out: { q: string; a: string }[] = [];
  const re = /\*\*([^*\n]+?)\*\*\s*\n?([\s\S]*?)(?=\n\s*\*\*[^*\n]+?\*\*|$(?![\s\S]))/g;
  for (const m of Array.from(md.matchAll(re))) {
    const q = m[1].trim();
    const a = m[2].trim();
    if (q && a) out.push({ q, a });
  }
  return out;
}

export function parseArticle(md: string): Parsed {
  const chunks = md.split(/^##\s+/m);
  const lead = chunks
    .shift()!
    .trim()
    // The theme's opening lines replace the "Short answer:" label; the sentence then starts with a capital.
    .replace(/^\*\*Short answer:?\*\*:?\s*(\S)/i, (_m, first: string) => first.toUpperCase());
  const sections: Section[] = [];
  const readNext: Parsed["readNext"] = [];
  const sources: Parsed["sources"] = [];
  const used = new Set<string>();

  for (const chunk of chunks) {
    const nl = chunk.indexOf("\n");
    const title = (nl < 0 ? chunk : chunk.slice(0, nl)).trim().replace(/^"|"$/g, (q) => q);
    const body = nl < 0 ? "" : chunk.slice(nl + 1).trim();
    if (/^read next$/i.test(title)) {
      readNext.push(...linksIn(body));
      continue;
    }
    if (/^official sources?$/i.test(title)) {
      sources.push(...linksIn(body));
      // Keep any note under the list (e.g. the closing disclaimer line) as part of the footer.
      continue;
    }
    if (!body) continue;
    let id = slugId(title);
    while (used.has(id)) id += "-2";
    used.add(id);
    const kind: SectionKind = /questions people ask|frequently asked/i.test(title)
      ? "questions"
      : /mistake|is wrong|myth/i.test(title)
        ? "mistake"
        : /^\s*\|.+\|\s*$/m.test(body)
          ? "example"
          : "normal";
    const questions = kind === "questions" ? parseQuestions(body) : undefined;
    sections.push({ id, title, kind, html: renderMarkdown(body).replace(/<table>/g, '<div class="ezb-table"><table>').replace(/<\/table>/g, "</table></div>"), questions });
  }
  return { leadHtml: lead ? renderMarkdown(lead) : "", sections, readNext, sources };
}

// Shared pieces -------------------------------------------------------------------------------

function mainNav(active: "blog" | "basics") {
  const a = (href: string, label: string, on = false) => `<a href="${href}"${on ? ' aria-current="page"' : ""}>${label}</a>`;
  return `<nav class="ezb-nav" aria-label="Main">${a("/ustax", "Services")}${a("/blog", "Blog", active === "blog")}${a("/basics", "Basics", active === "basics")}${a("/resources", "Resources")}${a("/contact", "Contact")}</nav>`;
}

function cta(heading: string, text: string, href: string, label: string) {
  return `<div class="ezb-cta"><h2>${esc(heading)}</h2><p>${esc(text)}</p><a class="ezb-btn" href="${href}">${esc(label)}</a></div>`;
}

// Article page --------------------------------------------------------------------------------

export interface ArticleView {
  kind: "news" | "basics";
  title: string;
  topic?: BlogTopic;
  topicFallback: string; // shown when there's no topic, e.g. the source name or basics category
  dateLine: string; // e.g. "December 24, 2026" or "Facts checked December 24, 2026"
  body_md: string;
  glance?: Glance;
  sources: { title: string; url: string }[];
  disclaimer: string;
  reviewerName?: string | null;
  cta: { heading: string; text: string; href: string; label: string };
}

export function articlePageHtml(v: ArticleView): string {
  const p = parseArticle(v.body_md);
  const sources = p.sources.length ? p.sources : v.sources.filter((s) => s.url);
  const glance = (v.glance ?? []).filter((g) => g.label && g.value);

  const glanceHtml = glance.length
    ? `<div class="ezb-glance"><h2>At a glance</h2><dl>${glance.map((g) => `<div><dt>${esc(g.label)}</dt><dd>${esc(g.value)}</dd></div>`).join("")}</dl></div>`
    : "";
  const tocHtml = p.sections.length
    ? `<nav class="ezb-toc" aria-label="In this article"><h2>In this article</h2>${p.sections
        .map((s, i) => `<a href="#${s.id}"${i === 0 ? ' aria-current="true"' : ""}>${esc(s.title.replace(/[*"]/g, ""))}</a>`)
        .join("")}</nav>`
    : "";

  const sectionHtml = p.sections
    .map((s) => {
      const title = renderMarkdown(s.title).replace(/^<p>|<\/p>\s*$/g, "");
      if (s.kind === "questions" && s.questions?.length) {
        return `<section id="${s.id}" class="ezb-section ezb-questions"><h2>${title}</h2>${s.questions
          .map((q, i) => `<details${i === 0 ? " open" : ""}><summary>${esc(q.q)}</summary>${renderMarkdown(q.a)}</details>`)
          .join("")}</section>`;
      }
      const cls = s.kind === "example" ? "ezb-section ezb-box" : s.kind === "mistake" ? "ezb-section ezb-mistake" : "ezb-section";
      return `<section id="${s.id}" class="${cls}"><h2>${title}</h2>${s.html}</section>`;
    })
    .join("");

  const sourceLinks = sources.map((s) => `<a href="${esc(s.url)}" rel="noopener">${esc(s.title)}</a>`);
  const readLinks = p.readNext.slice(0, 3).map((r) => `<a href="${esc(r.url.replace(SITE, ""))}">${esc(r.title)}</a>`);
  const joinAnd = (xs: string[]) => (xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
  const footer = [
    sourceLinks.length ? `<p><strong>${sourceLinks.length > 1 ? "Official sources" : "Official source"}:</strong> ${sourceLinks.join("; ")}</p>` : "",
    readLinks.length ? `<p><strong>Read next:</strong> ${joinAnd(readLinks)}</p>` : "",
    `<p class="ezb-quiet">${esc(v.disclaimer)}</p>`,
  ].join("");

  const topic = topicLabel(v.topic) ?? v.topicFallback;
  return `<div class="ezb">
<aside class="ezb-panel">
<a class="ezb-brand" href="/blog">Eazytaxes</a>
${glanceHtml}${tocHtml}${cta(v.cta.heading, v.cta.text, v.cta.href, v.cta.label)}
</aside>
<main class="ezb-main">
${mainNav(v.kind === "basics" ? "basics" : "blog")}
<article class="ezb-article">
<header class="ezb-header">
<h1>${esc(v.title)}</h1>
<p class="ezb-meta">${esc(topic)}. ${esc(v.dateLine)}.${v.reviewerName ? ` Reviewed by ${esc(v.reviewerName)}.` : ""}</p>
${p.leadHtml ? `<div class="ezb-lead">${p.leadHtml}</div>` : ""}
</header>
${sectionHtml}
<footer class="ezb-footer">${footer}</footer>
</article>
</main>
</div>`;
}

// Home and index pages ------------------------------------------------------------------------

export interface ListPost {
  slug: string;
  title: string;
  description: string;
  topic?: BlogTopic;
  fallbackTopic: string;
  date: string;
  minutes?: number;
  /** Article photo (Unsplash) if it has one; otherwise the branded cover is used. */
  image?: { thumb: string; url: string; alt: string };
}
export interface ListBasics {
  slug: string;
  title: string;
  topic?: BlogTopic;
  fallbackTopic: string;
}

function topicsNav(base: "/blog" | "/basics", active?: BlogTopic) {
  const link = (href: string, label: string, on: boolean) => `<a href="${href}"${on ? ' aria-current="page"' : ""}>${label}</a>`;
  return `<nav class="ezb-toc" aria-label="Topics"><h2>Topics</h2>${link(base, base === "/blog" ? "All articles" : "All basics", !active)}${BLOG_TOPICS.map((t) =>
    link(`${base}?topic=${t.slug}`, t.label, active === t.slug),
  ).join("")}</nav>`;
}

const basicsRow = (b: ListBasics) =>
  `<a class="ezb-row" href="/basics/${esc(b.slug)}"><span class="ezb-row-title">${esc(b.title)}</span><span class="ezb-row-topic">${esc(topicLabel(b.topic) ?? b.fallbackTopic)}</span></a>`;

const matches = (q: string, ...fields: string[]) => {
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const hay = fields.join(" ").toLowerCase();
  return words.every((w) => hay.includes(w));
};

function topicChips(base: "/blog" | "/basics", counts: Map<string, number>, total: number, active?: BlogTopic, q?: string) {
  const qs = (topic?: string) => {
    const p = new URLSearchParams();
    if (topic) p.set("topic", topic);
    if (q) p.set("q", q);
    const str = p.toString();
    return str ? `${base}?${str}` : base;
  };
  const chip = (href: string, label: string, n: number, on: boolean) =>
    `<a class="ezb-chip" href="${href}"${on ? ' aria-current="page"' : ""}>${esc(label)}<span>${n}</span></a>`;
  return `<nav class="ezb-chips" aria-label="Filter by topic">${chip(qs(), "All", total, !active)}${BLOG_TOPICS.map((t) =>
    chip(qs(t.slug), t.label, counts.get(t.slug) ?? 0, active === t.slug),
  ).join("")}</nav>`;
}

function searchForm(action: "/blog" | "/basics", q: string | undefined, active: BlogTopic | undefined, placeholder: string) {
  return `<form class="ezb-search" role="search" action="${action}" method="get">
<label for="ezb-q" class="ezb-sr">Search</label>
<svg aria-hidden="true" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
<input id="ezb-q" name="q" type="search" value="${esc(q ?? "")}" placeholder="${esc(placeholder)}" autocomplete="off" />
${active ? `<input type="hidden" name="topic" value="${active}" />` : ""}
<button type="submit">Search</button>
</form>`;
}

const postMeta = (p: ListPost) =>
  `<span class="ezb-tile-meta"><span class="ezb-pill">${esc(topicLabel(p.topic) ?? p.fallbackTopic)}</span><span>${esc(formatDate(p.date))}${p.minutes ? ` · ${p.minutes} min read` : ""}</span></span>`;

function featureCard(p: ListPost) {
  return `<a class="ezb-feature" href="/blog/${esc(p.slug)}">
<span class="ezb-feature-media${p.image ? " ezb-feature-media--photo" : ""}"><img src="${esc(p.image?.url ?? `/blog/cover/${p.slug}.png`)}" alt="${esc(p.image?.alt ?? "")}" width="1200" height="630" /></span>
<span class="ezb-feature-body">
<span class="ezb-eyebrow">Latest</span>
<span class="ezb-feature-title">${esc(p.title)}</span>
<span class="ezb-feature-desc">${esc(p.description)}</span>
${postMeta(p)}
<span class="ezb-read">Read the article <span aria-hidden="true">→</span></span>
</span>
</a>`;
}

function tileCard(p: ListPost) {
  return `<a class="ezb-tile" href="/blog/${esc(p.slug)}">
<img src="${esc(p.image?.thumb ?? `/blog/cover/${p.slug}.png`)}" alt="${esc(p.image?.alt ?? "")}" width="1200" height="630" loading="lazy" />
<span class="ezb-tile-body">
${postMeta(p)}
<span class="ezb-tile-title">${esc(p.title)}</span>
<span class="ezb-tile-desc">${esc(p.description)}</span>
</span>
</a>`;
}

export function blogHomeHtml(posts: ListPost[], basics: ListBasics[], active?: BlogTopic, q?: string): string {
  const query = q?.trim().slice(0, 80) || undefined;
  const searched = query ? posts.filter((p) => matches(query, p.title, p.description, topicLabel(p.topic) ?? p.fallbackTopic)) : posts;
  const counts = new Map<string, number>();
  for (const p of searched) if (p.topic) counts.set(p.topic, (counts.get(p.topic) ?? 0) + 1);
  const shown = active ? searched.filter((p) => p.topic === active) : searched;
  const basicsShown = (active ? basics.filter((b) => b.topic === active) : basics)
    .filter((b) => !query || matches(query, b.title, topicLabel(b.topic) ?? b.fallbackTopic))
    .slice(0, 10);

  const label = active ? topicLabel(active) : undefined;
  const summary = query
    ? `${shown.length} ${shown.length === 1 ? "article" : "articles"} for “${esc(query)}”${label ? ` in ${esc(label)}` : ""}`
    : label
      ? `${shown.length} ${shown.length === 1 ? "article" : "articles"} in ${esc(label)}`
      : `${shown.length} ${shown.length === 1 ? "article" : "articles"}`;
  const clear = query || active ? ` <a class="ezb-clear" href="/blog">Clear</a>` : "";

  const [first, ...rest] = shown;
  const listHtml = !shown.length
    ? `<div class="ezb-emptybox"><p><strong>No articles match yet.</strong></p><p>Try another word or topic, or browse the basics guides below.</p></div>`
    : !query && !active
      ? `${featureCard(first)}${rest.length ? `<h2 class="ezb-h2">More articles</h2><div class="ezb-grid">${rest.map(tileCard).join("")}</div>` : ""}`
      : `<div class="ezb-grid">${shown.map(tileCard).join("")}</div>`;

  return `<div class="ezb ezb--home">
<aside class="ezb-panel">
<a class="ezb-brand" href="/blog">Eazytaxes</a>
${topicsNav("/blog", active)}
${cta("Have a question?", "Tell us your situation and we will point you to the right service.", "/contact", "Book a consultation")}
</aside>
<main class="ezb-main">
${mainNav("blog")}
<div class="ezb-intro"><h1>Tax news, in plain words</h1><p>What changed, who it affects and what to do next. Every article links to its official source.</p></div>
<div class="ezb-browse">
${searchForm("/blog", query, active, "Search articles, e.g. FBAR, Form 5472, H-1B")}
${topicChips("/blog", counts, searched.length, active, query)}
<p class="ezb-results" role="status">${summary}${clear}</p>
</div>
<section class="ezb-posts" aria-label="Articles">${listHtml}</section>
${basicsShown.length ? `<section class="ezb-rows"><h2>Start with the basics</h2><p class="ezb-rows-intro">Plain-English guides to the questions our clients ask most.</p><div class="ezb-rows-grid">${basicsShown.map(basicsRow).join("")}</div><a class="ezb-more" href="/basics${active ? `?topic=${active}` : ""}">See all basics guides <span aria-hidden="true">→</span></a></section>` : ""}
</main>
</div>`;
}

export function basicsIndexPageHtml(basics: ListBasics[], active?: BlogTopic, q?: string): string {
  const query = q?.trim().slice(0, 80) || undefined;
  const searched = query ? basics.filter((b) => matches(query, b.title, topicLabel(b.topic) ?? b.fallbackTopic)) : basics;
  const counts = new Map<string, number>();
  for (const b of searched) if (b.topic) counts.set(b.topic, (counts.get(b.topic) ?? 0) + 1);
  const shown = active ? searched.filter((b) => b.topic === active) : searched;
  const label = active ? topicLabel(active) : undefined;
  const summary = `${shown.length} ${shown.length === 1 ? "guide" : "guides"}${query ? ` for “${esc(query)}”` : ""}${label ? ` in ${esc(label)}` : ""}`;
  const clear = query || active ? ` <a class="ezb-clear" href="/basics">Clear</a>` : "";
  return `<div class="ezb ezb--home">
<aside class="ezb-panel">
<a class="ezb-brand" href="/blog">Eazytaxes</a>
${topicsNav("/basics", active)}
${cta("Have a question?", "Tell us your situation and we will point you to the right service.", "/contact", "Book a consultation")}
</aside>
<main class="ezb-main">
${mainNav("basics")}
<div class="ezb-intro"><h1>Tax basics, explained</h1><p>Plain-English guides to the questions our clients ask most, with the official sources.</p></div>
<div class="ezb-browse">
${searchForm("/basics", query, active, "Search guides, e.g. ITIN, S corp, PFIC")}
${topicChips("/basics", counts, searched.length, active, query)}
<p class="ezb-results" role="status">${summary}${clear}</p>
</div>
<section class="ezb-rows">${shown.length ? `<div class="ezb-rows-grid">${shown.map(basicsRow).join("")}</div>` : `<div class="ezb-emptybox"><p><strong>No guides match yet.</strong></p><p>Try another word or topic.</p></div>`}</section>
</main>
</div>`;
}
