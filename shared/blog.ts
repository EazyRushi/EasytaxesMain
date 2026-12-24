// Blog types and rendering shared by the React pages, the Cloudflare functions and the worker.

import { Marked, type Tokens } from "marked";

/** A credited Unsplash photo. Unsplash's terms require hotlinking their URL and crediting the photographer. */
export interface PostImage {
  id: string;
  url: string;
  thumb: string;
  alt: string;
  author: string;
  author_url: string;
  page_url: string;
}

export const UNSPLASH_UTM = "utm_source=eazytaxes&utm_medium=referral";
export const withUtm = (url: string) => `${url}${url.includes("?") ? "&" : "?"}${UNSPLASH_UTM}`;
export const coverUrl = (slugOrId: string) => `/blog/cover/${slugOrId}.png`;

export type FactKind = "date" | "amount" | "form" | "percent" | "section" | "citation";

export type PostStatus = "draft" | "held" | "approved" | "published" | "rejected";

export interface PublicPost {
  slug: string;
  title: string;
  description: string;
  body_md: string;
  tags: string[];
  source_url: string;
  source_title: string;
  source_name: string;
  disclaimer: string;
  /** All official pages the article is based on (evergreen articles can cite several). */
  sources: { title: string; url: string }[];
  image: PostImage | null;
  meta?: { topic?: BlogTopic; glance?: Glance };
  published_at: string;
  updated_at: string;
}

export type TopicKind = "term" | "problem" | "solution" | "comparison";
export interface Topic {
  id: number;
  kind: TopicKind;
  title: string;
  angle: string | null;
  source_key: string;
  source_urls: string[];
  priority: number;
  status: "queued" | "drafted" | "failed" | "retired";
  note: string | null;
  created_by: string;
  created_at: string;
  used_at: string | null;
}

export interface PostListItem {
  meta?: { topic?: BlogTopic; glance?: Glance };
  /** Estimated reading time in minutes. */
  minutes?: number;
  slug: string;
  title: string;
  description: string;
  tags: string[];
  source_name: string;
  image: PostImage | null;
  published_at: string;
}

export interface BasicsMeta {
  category: string;
  topic?: BlogTopic;
  glance?: Glance;
  primary_keyword: string;
  related_keywords: string[];
  service_link: string;
  related: string[];
  facts_checked: string;
  reviewer_name: string | null;
}

export interface BasicsPage extends PublicPost {
  meta: BasicsMeta;
}

export interface BasicsListItem {
  slug: string;
  title: string;
  description: string;
  meta: BasicsMeta;
}

/** The five topics in the blog's side panel (theme A). */
export const BLOG_TOPICS = [
  { slug: "international-tax", label: "International tax" },
  { slug: "business-tax", label: "Business tax" },
  { slug: "payroll-sales-tax", label: "Payroll and sales tax" },
  { slug: "personal-tax", label: "Personal tax" },
  { slug: "audit-soc2", label: "Audit and SOC 2" },
] as const;
export type BlogTopic = (typeof BLOG_TOPICS)[number]["slug"];
export const topicLabel = (slug: string | undefined) => BLOG_TOPICS.find((t) => t.slug === slug)?.label;

/** "At a glance" facts for the side panel. News: who is affected, which returns, what changes.
 * Basics: who needs this, form or rule, deadline. Missing items are left out. */
export type Glance = { label: string; value: string }[];

/** Daily publishing slots (US Eastern). The scheduler publishes one approved post at each. */
export const PUBLISH_SLOTS_ET = ["08:00", "10:30", "13:00", "15:30", "18:00"] as const;

export const BASICS_CATEGORIES = ["International tax", "US business, individual tax and assurance"] as const;

export interface ReviewPost extends Omit<PublicPost, "published_at"> {
  id: string;
  kind: "blog" | "basics";
  meta: Partial<BasicsMeta>;
  topic_id: number | null;
  status: PostStatus;
  source_key: string;
  checks: CheckReport;
  checks_passed: boolean;
  model: string | null;
  created_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  review_note: string | null;
  published_at: string | null;
}

/** What the worker records about how a draft was checked. Shown on the approval screen. */
export interface CheckReport {
  ai?: { verdict: "pass" | "fail"; issues: { claim: string; problem: string }[]; summary: string };
  code?: {
    checked: number;
    missing: { kind: FactKind; value: string }[];
    /** Every fact in the draft with the source sentence it matched (null = no match, draft held). */
    facts?: { kind: FactKind; value: string; quote: string | null }[];
  };
  /** Wording that signals the writer didn't read the whole source, and missing essentials of a rule change. */
  quality?: { weak_phrases: string[]; missing_essentials: string[] };
  /** Basics pages are written and fact-checked by the editorial team. */
  basics?: { facts_checked: string };
  /** Facts a reviewer added while editing that aren't in the verified list. */
  unverified_edits?: { kind: FactKind; value: string }[];
  error?: string;
}

export const DEFAULT_DISCLAIMER =
  "This article is general information based on the official source linked above, not tax or legal advice for your situation. " +
  "Rules change and details depend on your facts. Talk to a qualified tax professional before acting on it.";

export function slugify(input: string, maxLength = 80): string {
  const slug = input
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug.slice(0, maxLength).replace(/-+$/g, "") || "post";
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

const SAFE_URL = /^(https?:|mailto:|\/(?!\/)|#)/i;

// Raw HTML in Markdown is shown as text, and links are limited to safe schemes,
// so drafts written by the AI or edited by a reviewer can't inject markup or scripts.
const marked = new Marked({
  gfm: true,
  renderer: {
    html({ text }: Tokens.HTML | Tokens.Tag) {
      return escapeHtml(text);
    },
    link({ href, title, tokens }: Tokens.Link) {
      const label = this.parser.parseInline(tokens);
      if (!SAFE_URL.test(href)) return label;
      const external = /^https?:/i.test(href) && !/^https?:\/\/(www\.)?eazytaxes\.com/i.test(href);
      const t = title ? ` title="${escapeHtml(title)}"` : "";
      const rel = external ? ` target="_blank" rel="noopener"` : "";
      return `<a href="${escapeHtml(href)}"${t}${rel}>${label}</a>`;
    },
    image({ text }: Tokens.Image) {
      // Posts don't embed remote images; show the alt text instead.
      return escapeHtml(text);
    },
  },
});

export function renderMarkdown(md: string): string {
  return marked.parse(md, { async: false }) as string;
}

export function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
}
