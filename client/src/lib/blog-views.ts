// Maps stored posts and basics guides onto the theme template (blog-theme.ts).
import { formatDate, type BasicsListItem, type BasicsPage, type PostListItem, type PublicPost } from "../../../shared/blog";
import { BASICS_TOPICS } from "../../../blog/basics/topics";
import { servicePage } from "../../../blog/basics/services";
import { postSources } from "./blog-html";
import type { ArticleView, ListBasics, ListPost } from "./blog-theme";

export function newsView(post: PublicPost): ArticleView {
  return {
    kind: "news",
    title: post.title,
    topic: post.meta?.topic,
    topicFallback: post.source_name,
    dateLine: formatDate(post.published_at),
    body_md: post.body_md,
    glance: post.meta?.glance,
    sources: postSources(post),
    disclaimer: "General information, not tax advice for your situation.",
    cta: { heading: "Not sure if this affects you?", text: "Tell us your situation. We will check it with you.", href: "/contact", label: "Book a consultation" },
  };
}

export function basicsView(page: BasicsPage): ArticleView {
  const service = page.meta.service_link;
  return {
    kind: "basics",
    title: page.title,
    topic: page.meta.topic ?? BASICS_TOPICS[page.slug],
    topicFallback: page.meta.category,
    dateLine: `Facts checked ${formatDate(page.meta.facts_checked)}`,
    body_md: page.body_md,
    glance: page.meta.glance,
    sources: page.sources ?? [],
    disclaimer: "General information, not tax advice for your situation.",
    // "Reviewed by" only when a real person's name has been filled in.
    reviewerName: page.meta.reviewer_name,
    cta: { heading: "Need help with this?", text: `Our team handles ${service.toLowerCase()} for clients in the US, India and worldwide.`, href: servicePage(service), label: service },
  };
}

export const listPost = (p: PostListItem): ListPost => ({
  slug: p.slug,
  title: p.title,
  description: p.description,
  topic: p.meta?.topic,
  fallbackTopic: p.source_name,
  date: p.published_at,
  minutes: p.minutes,
  image: p.image ? { thumb: p.image.thumb, url: p.image.url, alt: p.image.alt } : undefined,
});

export const listBasics = (b: BasicsListItem): ListBasics => ({
  slug: b.slug,
  title: b.title,
  topic: b.meta.topic ?? BASICS_TOPICS[b.slug],
  fallbackTopic: b.meta.category,
});
