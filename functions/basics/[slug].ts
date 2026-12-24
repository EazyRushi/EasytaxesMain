import type { PagesContext } from "../../blog/server/env";
import { SITE_URL } from "../../blog/server/env";
import { getBasics } from "../../blog/server/queries";
import { renderPage, ORG_REF } from "../../blog/server/page";
import { articlePageHtml } from "../../client/src/lib/blog-theme";
import { basicsView } from "../../client/src/lib/blog-views";

// GET /basics/:slug — a permanent basics guide with Article and BreadcrumbList data.
export async function onRequestGet({ request, env, params }: PagesContext<"slug">) {
  let page: Awaited<ReturnType<typeof getBasics>> = null;
  try {
    page = /^[a-z0-9-]{1,100}$/.test(params.slug) ? await getBasics(env, params.slug) : null;
  } catch (err) {
    console.error("basics page load failed", err);
    const shell = await env.ASSETS.fetch(new URL("/app", request.url));
    return new Response(shell.body, { status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Retry-After": "300" } });
  }
  if (!page) {
    const notFound = await env.ASSETS.fetch(new URL("/404", request.url));
    return new Response(notFound.body, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8" } });
  }
  const url = `${SITE_URL}/basics/${page.slug}`;
  const cover = `${SITE_URL}/blog/cover/${page.slug}.png`;
  return renderPage(
    request,
    env,
    {
      title: `${page.title} | Eazytaxes`,
      description: page.description,
      path: `/basics/${page.slug}`,
      type: "article",
      publishedAt: page.published_at,
      modifiedAt: page.updated_at,
      image: cover,
      schemas: [
        {
          "@context": "https://schema.org",
          "@type": "Article",
          headline: page.title,
          description: page.description,
          url,
          mainEntityOfPage: url,
          image: cover,
          datePublished: page.published_at,
          dateModified: page.meta.facts_checked || page.updated_at,
          author: ORG_REF,
          publisher: { ...ORG_REF, logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.jpg` } },
          keywords: [page.meta.primary_keyword, ...page.meta.related_keywords].join(", "),
          citation: page.sources.map((s) => ({ "@type": "CreativeWork", name: s.title, url: s.url })),
        },
        {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
            { "@type": "ListItem", position: 2, name: "Basics", item: `${SITE_URL}/basics` },
            { "@type": "ListItem", position: 3, name: page.title, item: url },
          ],
        },
      ],
    },
    articlePageHtml(basicsView(page)),
  );
}
