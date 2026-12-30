import { useEffect, useMemo } from "react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import NotFound from "@/pages/not-found";
import { fetchPost } from "@/lib/blog-api";
import { articlePageHtml } from "@/lib/blog-theme";
import { newsView } from "@/lib/blog-views";
import { useTocSpy } from "@/lib/use-toc-spy";

export default function BlogPost() {
  const { slug = "" } = useParams<{ slug: string }>();
  const { data: post, error } = useQuery({
    queryKey: ["blog-post", slug],
    queryFn: () => fetchPost(slug),
    retry: (count, err) => (err as { status?: number }).status !== 404 && count < 2,
  });

  useEffect(() => {
    if (post) document.title = `${post.title} | Eazytaxes`;
  }, [post]);

  const html = useMemo(() => (post ? articlePageHtml(newsView(post)) : ""), [post]);
  useTocSpy([html]);

  if ((error as { status?: number } | null)?.status === 404) return <NotFound />;
  if (!post) return <><Navbar /><div className="ezb"><div className="ezb-wrap ezb-body"><p className="ezb-meta">{error ? "This article couldn't load. Please refresh in a moment." : "Loading…"}</p></div></div><Footer /></>;
  return (
    <>
      <Navbar />
      <div dangerouslySetInnerHTML={{ __html: html }} />
      <Footer />
    </>
  );
}
