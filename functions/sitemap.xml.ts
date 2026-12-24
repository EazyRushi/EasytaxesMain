import type { PagesContext } from "../blog/server/env";
import { listBasics, listPublished } from "../blog/server/queries";
import { PUBLIC_PAGES, canonicalUrl, SITE_URL } from "../client/src/lib/seo";

// GET /sitemap.xml — every public page plus every published article, generated per request so a
// post appears here the moment a reviewer approves it. Listed in robots.txt.
export async function onRequestGet({ env }: PagesContext) {
  const today = new Date().toISOString().slice(0, 10);
  const urls = PUBLIC_PAGES.map(
    (p) =>
      `  <url><loc>${canonicalUrl(p.path)}</loc><lastmod>${today}</lastmod><changefreq>${p.changefreq ?? "monthly"}</changefreq><priority>${(p.priority ?? 0.5).toFixed(1)}</priority></url>`,
  );
  urls.push(`  <url><loc>${SITE_URL}/blog</loc><changefreq>daily</changefreq><priority>0.8</priority></url>`);
  try {
    for (const post of await listPublished(env, 50)) {
      urls.push(`  <url><loc>${SITE_URL}/blog/${post.slug}</loc><lastmod>${post.published_at.slice(0, 10)}</lastmod><priority>0.7</priority></url>`);
    }
    urls.push(`  <url><loc>${SITE_URL}/basics</loc><changefreq>monthly</changefreq><priority>0.8</priority></url>`);
    for (const page of await listBasics(env)) {
      urls.push(`  <url><loc>${SITE_URL}/basics/${page.slug}</loc><lastmod>${page.meta.facts_checked}</lastmod><priority>0.8</priority></url>`);
    }
  } catch (err) {
    // If the blog database is unreachable, still serve the site pages.
    console.error("sitemap: blog posts unavailable", err);
  }
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300" } },
  );
}
