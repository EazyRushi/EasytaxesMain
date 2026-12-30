import { useEffect, useMemo } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useSearch } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { getJson } from "@/lib/blog-api";
import { basicsIndexPageHtml } from "@/lib/blog-theme";
import { listBasics } from "@/lib/blog-views";
import { BLOG_TOPICS, type BasicsListItem, type BlogTopic } from "@shared/blog";

export default function BasicsIndex() {
  const search = useSearch();
  const params = new URLSearchParams(search);
  const t = params.get("topic");
  const q = params.get("q") ?? undefined;
  const topic = BLOG_TOPICS.some((x) => x.slug === t) ? (t as BlogTopic) : undefined;
  const { data } = useQuery({ queryKey: ["basics"], queryFn: () => getJson<{ pages: BasicsListItem[] }>("/api/basics").then((d) => d.pages) });

  useEffect(() => {
    document.title = "US Tax Basics, Explained | Eazytaxes";
  }, []);

  const html = useMemo(() => basicsIndexPageHtml((data ?? []).map(listBasics), topic, q), [data, topic, q]);
  return (
    <>
      <Navbar />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <Footer />
    </>
  );
}
