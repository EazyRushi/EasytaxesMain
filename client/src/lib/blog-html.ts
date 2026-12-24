// HTML strings for the server-rendered blog pages (functions/blog/*). Crawlers and the first paint
// get this markup; the React app then replaces it with the full page. Lives under client/src so
// Tailwind keeps these class names in the CSS build.

import { BASICS_CATEGORIES, coverUrl, formatDate, renderMarkdown, withUtm, type BasicsListItem, type BasicsPage, type PostImage, type PostListItem, type PublicPost } from "../../../shared/blog";
import { servicePage } from "../../../blog/basics/services";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const BLOG_CLASSES = {
  page: "min-h-screen bg-white text-slate-900",
  container: "max-w-3xl mx-auto px-5 sm:px-6",
  eyebrow: "text-xs font-semibold uppercase tracking-widest text-[#3FB9CB]",
  title: "text-3xl sm:text-4xl md:text-5xl font-black tracking-tight leading-tight text-slate-900",
  meta: "text-sm text-slate-500",
  prose:
    "prose prose-slate max-w-none prose-headings:font-bold prose-headings:tracking-tight prose-a:text-[#2a9fb0] prose-a:font-semibold prose-li:my-1",
  sourceBox: "rounded-2xl border border-slate-200 bg-slate-50 p-5 sm:p-6",
  disclaimer: "text-xs leading-relaxed text-slate-500",
  cta: "inline-flex items-center justify-center rounded-full bg-[#3FB9CB] px-7 py-3 text-sm font-bold uppercase tracking-wider text-white shadow-lg shadow-cyan-500/20 hover:bg-[#35a6b7]",
  card: "block rounded-2xl border border-slate-200 p-6 hover:border-[#3FB9CB] hover:shadow-lg transition",
};

const header = `<header class="border-b border-slate-100"><div class="${BLOG_CLASSES.container} flex items-center justify-between py-5">
<a href="/" class="font-bold text-lg">eazytaxes Inc.</a>
<nav class="flex gap-5 text-sm font-semibold"><a href="/blog">Blog</a><a href="/resources">Resources</a><a href="/contact">Contact</a></nav></div></header>`;

/** Photo credit required by Unsplash: photographer and Unsplash, both linked with referral tags. */
export function photoCreditHtml(img: PostImage) {
  return `Photo by <a href="${esc(withUtm(img.author_url))}" rel="noopener">${esc(img.author)}</a> on <a href="${esc(withUtm("https://unsplash.com/"))}" rel="noopener">Unsplash</a>`;
}

/** The article's official sources; older posts only have the single source_url. */
export function postSources(post: Pick<PublicPost, "sources" | "source_url" | "source_title">) {
  return post.sources?.length ? post.sources : [{ title: post.source_title, url: post.source_url }];
}

export function articleHtml(post: PublicPost): string {
  const c = BLOG_CLASSES;
  return `<div class="${c.page}">${header}
<main class="${c.container} py-12 sm:py-16">
<nav class="${c.meta} mb-6"><a href="/">Home</a> / <a href="/blog">Blog</a></nav>
<article>
<p class="${c.eyebrow}">${esc(post.source_name)}</p>
<h1 class="${c.title} mt-3">${esc(post.title)}</h1>
<p class="${c.meta} mt-4">Published <time datetime="${esc(post.published_at)}">${formatDate(post.published_at)}</time> · Eazytaxes editorial team</p>
${
  post.image
    ? `<figure class="mt-8"><img src="${esc(post.image.url)}" alt="${esc(post.image.alt || post.title)}" width="1600" height="900" class="w-full rounded-2xl aspect-video object-cover" /><figcaption class="text-xs text-slate-500 mt-2">${photoCreditHtml(post.image)}</figcaption></figure>`
    : ""
}
<div class="${c.prose} mt-10">${renderMarkdown(post.body_md)}</div>
<aside class="${c.sourceBox} mt-12"><p class="font-semibold">${postSources(post).length > 1 ? "Official sources" : "Official source"}</p>
<ul class="mt-1 grid gap-1">${postSources(post)
    .map((src) => `<li><a href="${esc(src.url)}" rel="noopener" class="text-[#2a9fb0] font-semibold underline">${esc(src.title)}</a></li>`)
    .join("")}</ul><p class="text-sm text-slate-500 mt-1">${esc(post.source_name)}</p>
<p class="${c.disclaimer} mt-4">${esc(post.disclaimer)}</p></aside>
<div class="mt-12 text-center"><p class="text-lg font-bold">Have a question about how this affects you?</p>
<a href="/contact" class="${c.cta} mt-4">Book a consultation</a></div>
</article></main></div>`;
}

export function listHtml(posts: PostListItem[]): string {
  const c = BLOG_CLASSES;
  const items = posts.length
    ? posts
        .map(
          (p) => `<li><a href="/blog/${esc(p.slug)}" class="${c.card}">
<img src="${esc(p.image?.thumb ?? coverUrl(p.slug))}" alt="" width="640" height="360" loading="lazy" class="w-full rounded-xl aspect-video object-cover mb-4" />
<p class="${c.eyebrow}">${esc(p.source_name)} · ${formatDate(p.published_at)}</p>
<h2 class="text-xl font-bold mt-2">${esc(p.title)}</h2>
<p class="text-slate-600 mt-2">${esc(p.description)}</p></a></li>`,
        )
        .join("\n")
    : `<li class="text-slate-500">New articles are on the way.</li>`;
  return `<div class="${c.page}">${header}
<main class="${c.container} py-12 sm:py-16">
<p class="${c.eyebrow}">Eazytaxes blog</p>
<h1 class="${c.title} mt-3">US tax updates, explained</h1>
<p class="text-lg text-slate-600 mt-4">Plain-English summaries of new IRS, Treasury and state tax guidance, each linked to its official source and reviewed by our team.</p>
<ul class="mt-10 grid gap-5">${items}</ul></main></div>`;
}

// Basics pages -----------------------------------------------------------------------------------

export function basicsArticleHtml(page: BasicsPage): string {
  const c = BLOG_CLASSES;
  const m = page.meta;
  return `<div class="${c.page}">${header}
<main class="${c.container} py-12 sm:py-16">
<nav class="${c.meta} mb-6"><a href="/">Home</a> / <a href="/basics">Basics</a></nav>
<article>
<p class="${c.eyebrow}">${esc(m.category)}</p>
<h1 class="${c.title} mt-3">${esc(page.title)}</h1>
<p class="${c.meta} mt-4">Facts checked ${formatDate(m.facts_checked)}${m.reviewer_name ? ` · Reviewed by ${esc(m.reviewer_name)}` : ""}</p>
<div class="${c.prose} mt-10">${renderMarkdown(page.body_md)}</div>
<div class="mt-12 text-center"><p class="text-lg font-bold">Need help with this?</p>
<a href="${servicePage(m.service_link)}" class="${c.cta} mt-4">${esc(m.service_link)}</a></div>
</article></main></div>`;
}

export function basicsIndexHtml(pages: BasicsListItem[]): string {
  const c = BLOG_CLASSES;
  const groups = BASICS_CATEGORIES.map((cat) => {
    const items = pages.filter((p) => p.meta.category === cat);
    if (!items.length) return "";
    return `<section class="mt-12"><h2 class="text-2xl font-black">${esc(cat)}</h2><ul class="mt-5 grid gap-4 sm:grid-cols-2">${items
      .map((p) => `<li><a href="/basics/${esc(p.slug)}" class="${c.card}"><h3 class="font-bold">${esc(p.title)}</h3><p class="text-sm text-slate-600 mt-2">${esc(p.description)}</p></a></li>`)
      .join("")}</ul></section>`;
  }).join("");
  return `<div class="${c.page}">${header}
<main class="max-w-5xl mx-auto px-5 sm:px-6 py-12 sm:py-16">
<p class="${c.eyebrow}">Eazytaxes basics</p>
<h1 class="${c.title} mt-3">US tax basics, explained</h1>
<p class="text-lg text-slate-600 mt-4">Plain-English guides to the US tax questions our clients ask most, with links to the official sources.</p>
${groups}</main></div>`;
}
