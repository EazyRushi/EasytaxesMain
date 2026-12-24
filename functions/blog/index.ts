import type { PagesContext } from "../../blog/server/env";
import { SITE_URL } from "../../blog/server/env";
import { listBasics, listPublished } from "../../blog/server/queries";
import { renderPage, ORG_REF } from "../../blog/server/page";
import { blogHomeHtml } from "../../client/src/lib/blog-theme";
import { listBasics as basicsItem, listPost } from "../../client/src/lib/blog-views";
import { BLOG_TOPICS, type BlogTopic } from "../../shared/blog";

// GET /blog?topic=international-tax — blog home (theme A): latest articles and basics guides.
export async function onRequestGet({ request, env }: PagesContext) {
  const params = new URL(request.url).searchParams;
  const t = params.get("topic");
  const q = params.get("q") ?? undefined;
  const topic = BLOG_TOPICS.some((x) => x.slug === t) ? (t as BlogTopic) : undefined;
  const [posts, basics] = await Promise.all([
    listPublished(env, 50).catch((err) => (console.error("blog list failed", err), [])),
    listBasics(env).catch(() => []),
  ]);
  return renderPage(
    request,
    env,
    {
      title: "Tax News, in Plain Words | Eazytaxes Blog",
      description: "What changed in US tax, who it affects and what to do next: plain-English news for founders, NRIs and businesses, each linked to its official source.",
      path: topic ? `/blog?topic=${topic}` : "/blog",
      type: "website",
      schemas: [
        {
          "@context": "https://schema.org",
          "@type": "Blog",
          name: "Eazytaxes Blog",
          url: `${SITE_URL}/blog`,
          publisher: ORG_REF,
          blogPost: posts.map((p) => ({ "@type": "BlogPosting", headline: p.title, url: `${SITE_URL}/blog/${p.slug}`, datePublished: p.published_at })),
        },
      ],
    },
    blogHomeHtml(posts.map(listPost), basics.map(basicsItem), topic, q),
  );
}
