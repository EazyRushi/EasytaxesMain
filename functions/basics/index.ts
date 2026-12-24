import type { PagesContext } from "../../blog/server/env";
import { SITE_URL } from "../../blog/server/env";
import { listBasics } from "../../blog/server/queries";
import { renderPage, ORG_REF } from "../../blog/server/page";
import { basicsIndexPageHtml } from "../../client/src/lib/blog-theme";
import { listBasics as basicsItem } from "../../client/src/lib/blog-views";
import { BLOG_TOPICS, type BlogTopic } from "../../shared/blog";

// GET /basics — all basics guides, grouped by category.
export async function onRequestGet({ request, env }: PagesContext) {
  const params = new URL(request.url).searchParams;
  const t = params.get("topic");
  const q = params.get("q") ?? undefined;
  const topic = BLOG_TOPICS.some((x) => x.slug === t) ? (t as BlogTopic) : undefined;
  const pages = await listBasics(env).catch((err) => {
    console.error("basics list failed", err);
    return [];
  });
  return renderPage(
    request,
    env,
    {
      title: "US Tax Basics, Explained | Eazytaxes",
      description: "Plain-English guides to US tax for NRIs, founders and businesses: residency, FBAR, Form 5472, LLCs, deductions, payroll and more, with official sources.",
      path: topic ? `/basics?topic=${topic}` : "/basics",
      type: "website",
      schemas: [
        {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: "Eazytaxes basics",
          url: `${SITE_URL}/basics`,
          publisher: ORG_REF,
          hasPart: pages.map((p) => ({ "@type": "Article", headline: p.title, url: `${SITE_URL}/basics/${p.slug}` })),
        },
      ],
    },
    basicsIndexPageHtml(pages.map(basicsItem), topic, q),
  );
}
