import { useEffect } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Calendar } from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { fetchPosts } from "@/lib/blog-api";
import { coverUrl, formatDate } from "@shared/blog";

export default function BlogIndex() {
  const { data: posts, isLoading, isError } = useQuery({ queryKey: ["blog-posts"], queryFn: () => fetchPosts(30) });

  useEffect(() => {
    document.title = "US Tax Updates, Explained | Eazytaxes Blog";
  }, []);

  return (
    <div className="min-h-screen bg-white">
      <Navbar />

      <section className="relative py-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-slate-50 via-white to-cyan-50/30 overflow-hidden">
        <div className="relative max-w-4xl mx-auto text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-cyan-600">Eazytaxes blog</p>
          <h1 className="text-4xl md:text-6xl font-black text-slate-900 mt-3 mb-6 tracking-tight">US tax updates, explained</h1>
          <p className="text-lg md:text-xl text-slate-600 max-w-2xl mx-auto font-light">
            Plain-English summaries of new IRS, Treasury and state tax guidance. Every article links to its official
            source and is reviewed by our team before it's published.
          </p>
        </div>
      </section>

      <section className="py-10 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          {isLoading && <p className="text-slate-500 text-center py-12">Loading articles…</p>}
          {isError && (
            <p className="text-slate-500 text-center py-12">
              Articles couldn't load right now. Please refresh the page in a moment.
            </p>
          )}
          {posts && posts.length === 0 && (
            <p className="text-slate-500 text-center py-12">
              New articles are on the way. Meanwhile, see our{" "}
              <Link href="/resources" className="text-cyan-600 font-semibold hover:underline">resources</Link>.
            </p>
          )}
          <ul className="grid gap-6">
            {posts?.map((post) => (
              <li key={post.slug}>
                <Link
                  href={`/blog/${post.slug}`}
                  className="group block bg-white rounded-2xl p-6 sm:p-8 shadow-lg hover:shadow-2xl transition-all border border-slate-100 hover:border-cyan-200"
                >
                  <img
                    src={post.image?.thumb ?? coverUrl(post.slug)}
                    alt=""
                    width={640}
                    height={360}
                    loading="lazy"
                    className="w-full rounded-xl aspect-video object-cover mb-5"
                  />
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold uppercase tracking-wider text-cyan-600">
                    <span>{post.source_name}</span>
                    <span className="flex items-center gap-1 text-slate-500 normal-case tracking-normal font-normal text-sm">
                      <Calendar className="w-4 h-4" />
                      {formatDate(post.published_at)}
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 mt-3 group-hover:text-cyan-600 transition-colors">
                    {post.title}
                  </h2>
                  <p className="text-slate-600 mt-3 leading-relaxed">{post.description}</p>
                  <span className="inline-flex items-center gap-1 text-cyan-600 font-semibold text-sm mt-4 group-hover:gap-2 transition-all">
                    Read article <ArrowRight className="w-4 h-4" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <Footer />
    </div>
  );
}
