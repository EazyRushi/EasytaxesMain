import type { PagesContext } from "../../blog/server/env";
import { SITE_URL } from "../../blog/server/env";
import { listBasics } from "../../blog/server/queries";
import { renderPage, ORG_REF } from "../../blog/server/page";
import { basicsIndexHtml } from "../../client/src/lib/blog-html";

// GET /basics — all basics guides, grouped by category.
export async function onRequestGet({ request, env }: PagesContext) {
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
      path: "/basics",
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
    basicsIndexHtml(pages),
  );
}
