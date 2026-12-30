import { useEffect, useMemo } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { fetchPosts, getJson } from "@/lib/blog-api";
import { blogHomeHtml } from "@/lib/blog-theme";
import { listBasics, listPost } from "@/lib/blog-views";
import { BLOG_TOPICS, type BasicsListItem, type BlogTopic } from "@shared/blog";

export default function BlogIndex() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const t = params.get("topic");
  const q = params.get("q") ?? undefined;
  const topic = BLOG_TOPICS.some((x) => x.slug === t) ? (t as BlogTopic) : undefined;
  const posts = useQuery({ queryKey: ["blog-posts"], queryFn: () => fetchPosts(50) });
  const basics = useQuery({ queryKey: ["basics"], queryFn: () => getJson<{ pages: BasicsListItem[] }>("/api/basics").then((d) => d.pages) });

  useEffect(() => {
    document.title = "Tax News, in Plain Words | Eazytaxes Blog";
  }, []);

  const html = useMemo(
    () => blogHomeHtml((posts.data ?? []).map(listPost), (basics.data ?? []).map(listBasics), topic, q),
    [posts.data, basics.data, topic, q],
  );
  return (
    <>
      <Navbar />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <Footer />
    </>
  );
}
