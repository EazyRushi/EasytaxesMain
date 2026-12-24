import type { PagesContext } from "../../blog/server/env";
import { SITE_URL } from "../../blog/server/env";
import { getPublished } from "../../blog/server/queries";
import { renderPage, ORG_REF } from "../../blog/server/page";
import { articlePageHtml } from "../../client/src/lib/blog-theme";
import { newsView } from "../../client/src/lib/blog-views";

// Retired articles that now live elsewhere. Permanent (301) so search engines move to the new page.
const MOVED: Record<string, string> = {
  "what-is-form-5472-and-who-must-file-it": "/basics/form-5472-foreign-owned-llc",
};

// GET /blog/:slug — server-rendered article with its own metadata and Article schema.
export async function onRequestGet({ request, env, params }: PagesContext<"slug">) {
  const moved = MOVED[params.slug];
  if (moved) return Response.redirect(new URL(moved, request.url).toString(), 301);
  let post: Awaited<ReturnType<typeof getPublished>> = null;
  try {
    post = /^[a-z0-9-]{1,100}$/.test(params.slug) ? await getPublished(env, params.slug) : null;
  } catch (err) {
    // Database unreachable: serve the app so the page can retry from the browser, and tell crawlers to come back.
    console.error("blog post load failed", err);
    const shell = await env.ASSETS.fetch(new URL("/app", request.url));
    return new Response(shell.body, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "300" } });
  }
  if (!post) {
    const notFound = await env.ASSETS.fetch(new URL("/404", request.url));
    return new Response(notFound.body, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
  const url = `${SITE_URL}/blog/${post.slug}`;
  return renderPage(
    request,
    env,
    {
      title: `${post.title} | Eazytaxes`,
      description: post.description,
      path: `/blog/${post.slug}`,
      type: "article",
      publishedAt: post.published_at,
      modifiedAt: post.updated_at,
      image: `${SITE_URL}/blog/cover/${post.slug}.png`,
      schemas: [
        {
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: post.title,
          description: post.description,
          url,
          mainEntityOfPage: url,
          datePublished: post.published_at,
          dateModified: post.updated_at,
          author: ORG_REF,
          publisher: { ...ORG_REF, logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.jpg` } },
          image: [`${SITE_URL}/blog/cover/${post.slug}.png`, ...(post.image ? [post.image.url] : [])],
          isBasedOn: post.source_url,
          citation: { "@type": "CreativeWork", name: post.source_title, url: post.source_url },
          keywords: post.tags.join(", "),
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
            { "@type": "ListItem", position: 2, name: "Blog", item: `${SITE_URL}/blog` },
            { "@type": "ListItem", position: 3, name: post.title, item: url },
          ],
        },
      ],
    },
    articlePageHtml(newsView(post)),
  );
}
