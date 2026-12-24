import type { PagesContext } from "../../blog/server/env";
import { SITE_URL } from "../../blog/server/env";
import { listPublished } from "../../blog/server/queries";
import { renderPage, ORG_REF } from "../../blog/server/page";
import { listHtml } from "../../client/src/lib/blog-html";

// GET /blog — server-rendered list of published posts.
export async function onRequestGet({ request, env }: PagesContext) {
  let posts: Awaited<ReturnType<typeof listPublished>> = [];
  try {
    posts = await listPublished(env, 30);
  } catch (err) {
    console.error("blog list failed", err);
  }
  return renderPage(
    request,
    env,
    {
      title: "US Tax Updates, Explained | Eazytaxes Blog",
      description:
        "Plain-English summaries of new IRS, Treasury and state tax guidance, each linked to its official source and reviewed by the Eazytaxes team.",
      path: "/blog",
      type: "website",
      schemas: [
        {
          "@context": "https://schema.org",
          "@type": "Blog",
          name: "Eazytaxes Blog",
          url: `${SITE_URL}/blog`,
          publisher: ORG_REF,
          blogPost: posts.map((p) => ({
            "@type": "BlogPosting",
            headline: p.title,
            url: `${SITE_URL}/blog/${p.slug}`,
            datePublished: p.published_at,
          })),
        },
      ],
    },
    listHtml(posts),
  );
}
