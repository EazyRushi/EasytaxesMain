// Builds full HTML pages for /blog and /blog/:slug from the site's blog shell (written at build
// time by script/prerender.ts), so each article has its own title, description and content.

import { SITE_URL, type Env } from "./env";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export interface PageHead {
  title: string;
  description: string;
  path: string;
  type: "website" | "article";
  schemas: object[];
  publishedAt?: string;
  modifiedAt?: string;
  /** Absolute URL of the social preview image (defaults to the logo). */
  image?: string;
}

function headHtml(h: PageHead) {
  const url = `${SITE_URL}${h.path}`;
  const tags = [
    `<title>${esc(h.title)}</title>`,
    `<meta name="description" content="${esc(h.description)}" />`,
    `<link rel="canonical" href="${url}" />`,
    `<meta property="og:type" content="${h.type}" />`,
    `<meta property="og:site_name" content="Eazytaxes" />`,
    `<meta property="og:url" content="${url}" />`,
    `<meta property="og:title" content="${esc(h.title)}" />`,
    `<meta property="og:description" content="${esc(h.description)}" />`,
    `<meta property="og:image" content="${h.image ?? `${SITE_URL}/logo.jpg`}" />`,
    ...(h.image ? [`<meta property="og:image:width" content="1200" />`, `<meta property="og:image:height" content="630" />`] : []),
    `<meta name="twitter:card" content="${h.image ? "summary_large_image" : "summary"}" />`,
  ];
  if (h.publishedAt) tags.push(`<meta property="article:published_time" content="${esc(h.publishedAt)}" />`);
  if (h.modifiedAt) tags.push(`<meta property="article:modified_time" content="${esc(h.modifiedAt)}" />`);
  for (const s of h.schemas) {
    tags.push(`<script type="application/ld+json">${JSON.stringify(s).replace(/</g, "\\u003c")}</script>`);
  }
  return tags.join("\n  ");
}

export async function renderPage(request: Request, env: Env, head: PageHead, body: string, status = 200) {
  const shellRes = await env.ASSETS.fetch(new URL("/blog-shell", request.url));
  if (!shellRes.ok) throw new Error(`blog shell missing (${shellRes.status})`);
  const shell = await shellRes.text();
  const html = shell
    .replace(/<!--BLOG_HEAD_START-->[\s\S]*?<!--BLOG_HEAD_END-->/, headHtml(head))
    // The shell holds the site's navbar and footer around <!--BLOG_BODY-->.
    // data-replace tells main.tsx to render the app fresh instead of hydrating this markup.
    .replace('<div id="root">', '<div id="root" data-replace>')
    .replace("<!--BLOG_BODY-->", () => body);
  return new Response(html, {
    status,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, s-maxage=300" },
  });
}

export const ORG_REF = { "@type": "Organization", "@id": `${SITE_URL}/#organization`, name: "Eazytaxes Inc.", url: `${SITE_URL}/` };
