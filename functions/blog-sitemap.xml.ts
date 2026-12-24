import type { PagesContext } from "../blog/server/env";
import { SITE_URL } from "../blog/server/env";
import { listPublished } from "../blog/server/queries";

// GET /blog-sitemap.xml — every published post, for search engines. Listed in robots.txt.
export async function onRequestGet({ env }: PagesContext) {
  const posts = await listPublished(env, 50).catch(() => []);
  const urls = [
    `  <url><loc>${SITE_URL}/blog</loc></url>`,
    ...posts.map((p) => `  <url><loc>${SITE_URL}/blog/${p.slug}</loc><lastmod>${new Date(p.published_at).toISOString()}</lastmod></url>`),
  ];
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>\n`,
    { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } },
  );
}
