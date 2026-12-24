import { useEffect } from "react";
import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import NotFound from "@/pages/not-found";
import { getJson } from "@/lib/blog-api";
import { BLOG_CLASSES } from "@/lib/blog-html";
import { servicePage } from "../../../../blog/basics/services";
import { formatDate, renderMarkdown, type BasicsPage } from "@shared/blog";

export default function BasicsArticle() {
  const { slug = "" } = useParams<{ slug: string }>();
  const { data: page, isLoading, error } = useQuery({
    queryKey: ["basics", slug],
    queryFn: () => getJson<{ page: BasicsPage }>(`/api/basics/${encodeURIComponent(slug)}`).then((d) => d.page),
    retry: (count, err) => (err as { status?: number }).status !== 404 && count < 2,
  });

  useEffect(() => {
    if (page) document.title = `${page.title} | Eazytaxes`;
  }, [page]);

  if ((error as { status?: number } | null)?.status === 404) return <NotFound />;

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main className="max-w-3xl mx-auto px-5 sm:px-6 py-12 sm:py-16">
        <nav className="text-sm text-slate-500 mb-6">
          <Link href="/" className="hover:text-cyan-600">Home</Link> /{" "}
          <Link href="/basics" className="hover:text-cyan-600">Basics</Link>
        </nav>
        {isLoading && <p className="text-slate-500 py-12">Loading…</p>}
        {page && (
          <article>
            <p className={BLOG_CLASSES.eyebrow}>{page.meta.category}</p>
            <h1 className={`${BLOG_CLASSES.title} mt-3`}>{page.title}</h1>
            <p className={`${BLOG_CLASSES.meta} mt-4`}>
              Facts checked {formatDate(page.meta.facts_checked)}
              {page.meta.reviewer_name && ` · Reviewed by ${page.meta.reviewer_name}`}
            </p>
            <div className={`${BLOG_CLASSES.prose} mt-10`} dangerouslySetInnerHTML={{ __html: renderMarkdown(page.body_md) }} />
            <div className="mt-12 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-8 sm:p-10 text-center">
              <p className="text-2xl font-black text-white">Need help with this?</p>
              <p className="text-slate-300 mt-2">Our team handles {page.meta.service_link.toLowerCase()} for clients in the US, India and worldwide.</p>
              <Link href={servicePage(page.meta.service_link)}>
                <Button className="mt-6 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white font-bold px-8 py-5 rounded-full">
                  {page.meta.service_link}
                </Button>
              </Link>
            </div>
          </article>
        )}
      </main>
      <Footer />
    </div>
  );
}
