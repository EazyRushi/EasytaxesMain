import { useEffect, useMemo } from "react";
import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import NotFound from "@/pages/not-found";
import { getJson } from "@/lib/blog-api";
import { articlePageHtml } from "@/lib/blog-theme";
import { basicsView } from "@/lib/blog-views";
import { useTocSpy } from "@/lib/use-toc-spy";
import type { BasicsPage } from "@shared/blog";

export default function BasicsArticle() {
  const { slug = "" } = useParams<{ slug: string }>();
  const { data: page, error } = useQuery({
    queryKey: ["basics", slug],
    queryFn: () => getJson<{ page: BasicsPage }>(`/api/basics/${encodeURIComponent(slug)}`).then((d) => d.page),
    retry: (count, err) => (err as { status?: number }).status !== 404 && count < 2,
  });

  useEffect(() => {
    if (page) document.title = `${page.title} | Eazytaxes`;
  }, [page]);

  const html = useMemo(() => (page ? articlePageHtml(basicsView(page)) : ""), [page]);
  useTocSpy([html]);

  if ((error as { status?: number } | null)?.status === 404) return <NotFound />;
  if (!page) return <div className="ezb"><main className="ezb-main"><p className="ezb-meta">{error ? "This guide couldn't load. Please refresh in a moment." : "Loading…"}</p></main></div>;
  return <div dangerouslySetInnerHTML={{ __html: html }} />;
}
