import { useEffect } from "react";
import { Link, useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { Button } from "@/components/ui/button";
import NotFound from "@/pages/not-found";
import { fetchPost } from "@/lib/blog-api";
import { BLOG_CLASSES, postSources } from "@/lib/blog-html";
import { formatDate, renderMarkdown, withUtm } from "@shared/blog";

export default function BlogPost() {
  const { slug = "" } = useParams<{ slug: string }>();
  const { data: post, isLoading, error } = useQuery({
    queryKey: ["blog-post", slug],
    queryFn: () => fetchPost(slug),
    retry: (count, err) => (err as { status?: number }).status !== 404 && count < 2,
  });

  useEffect(() => {
    if (post) document.title = `${post.title} | Eazytaxes`;
  }, [post]);

  if ((error as { status?: number } | null)?.status === 404) return <NotFound />;

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <main className="max-w-3xl mx-auto px-5 sm:px-6 py-12 sm:py-16">
        <nav className="text-sm text-slate-500 mb-6">
          <Link href="/" className="hover:text-cyan-600">Home</Link> /{" "}
          <Link href="/blog" className="hover:text-cyan-600">Blog</Link>
        </nav>

        {isLoading && <p className="text-slate-500 py-12">Loading article…</p>}
        {error && (error as { status?: number }).status !== 404 && (
          <p className="text-slate-500 py-12">This article couldn't load right now. Please refresh the page in a moment.</p>
        )}

        {post && (
          <article>
            <p className={BLOG_CLASSES.eyebrow}>{post.source_name}</p>
            <h1 className={`${BLOG_CLASSES.title} mt-3`}>{post.title}</h1>
            <p className={`${BLOG_CLASSES.meta} mt-4`}>
              Published <time dateTime={post.published_at}>{formatDate(post.published_at)}</time> · Eazytaxes editorial team
            </p>

            {post.image && (
              <figure className="mt-8">
                <img src={post.image.url} alt={post.image.alt || post.title} width={1600} height={900} className="w-full rounded-2xl aspect-video object-cover" />
                <figcaption className="text-xs text-slate-500 mt-2">
                  Photo by{" "}
                  <a href={withUtm(post.image.author_url)} target="_blank" rel="noopener" className="underline">{post.image.author}</a> on{" "}
                  <a href={withUtm("https://unsplash.com/")} target="_blank" rel="noopener" className="underline">Unsplash</a>
                </figcaption>
              </figure>
            )}

            <div className={`${BLOG_CLASSES.prose} mt-10`} dangerouslySetInnerHTML={{ __html: renderMarkdown(post.body_md) }} />

            <aside className={`${BLOG_CLASSES.sourceBox} mt-12`}>
              <p className="font-semibold text-slate-900">{postSources(post).length > 1 ? "Official sources" : "Official source"}</p>
              <ul className="mt-1 grid gap-1">
                {postSources(post).map((src) => (
                  <li key={src.url}>
                    <a href={src.url} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-cyan-700 font-semibold underline underline-offset-2">
                      {src.title} <ExternalLink className="w-4 h-4" />
                    </a>
                  </li>
                ))}
              </ul>
              <p className="text-sm text-slate-500 mt-1">{post.source_name}</p>
              <p className={`${BLOG_CLASSES.disclaimer} mt-4`}>{post.disclaimer}</p>
            </aside>

            <div className="mt-12 rounded-2xl bg-gradient-to-br from-slate-900 to-slate-800 p-8 sm:p-10 text-center">
              <p className="text-2xl font-black text-white">Have a question about how this affects you?</p>
              <p className="text-slate-300 mt-2">Our team can look at your situation and tell you what to do next.</p>
              <Link href="/contact">
                <Button className="mt-6 bg-gradient-to-r from-cyan-500 to-blue-500 hover:from-cyan-600 hover:to-blue-600 text-white font-bold px-8 py-5 rounded-full">
                  Book a consultation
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
