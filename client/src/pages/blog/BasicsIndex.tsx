import { useEffect } from "react";
import { Link } from "wouter";
import { useQuery } from "@tanstack/react-query";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { getJson } from "@/lib/blog-api";
import { BASICS_CATEGORIES, type BasicsListItem } from "@shared/blog";

export default function BasicsIndex() {
  const { data: pages, isLoading, isError } = useQuery({
    queryKey: ["basics"],
    queryFn: () => getJson<{ pages: BasicsListItem[] }>("/api/basics").then((d) => d.pages),
  });

  useEffect(() => {
    document.title = "US Tax Basics, Explained | Eazytaxes";
  }, []);

  return (
    <div className="min-h-screen bg-white">
      <Navbar />
      <section className="py-12 px-4 sm:px-6 lg:px-8 bg-gradient-to-br from-slate-50 via-white to-cyan-50/30">
        <div className="max-w-4xl mx-auto text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-cyan-600">Eazytaxes basics</p>
          <h1 className="text-4xl md:text-6xl font-black text-slate-900 mt-3 mb-6 tracking-tight">US tax basics, explained</h1>
          <p className="text-lg md:text-xl text-slate-600 max-w-2xl mx-auto font-light">
            Plain-English guides to the US tax questions our clients ask most, with links to the official sources.
          </p>
        </div>
      </section>
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {isLoading && <p className="text-slate-500 text-center py-12">Loading guides…</p>}
        {isError && <p className="text-slate-500 text-center py-12">Guides couldn't load right now. Please refresh in a moment.</p>}
        {BASICS_CATEGORIES.map((cat) => {
          const items = pages?.filter((p) => p.meta.category === cat) ?? [];
          if (!items.length) return null;
          return (
            <section key={cat} className="mt-10">
              <h2 className="text-2xl md:text-3xl font-black text-slate-900 tracking-tight">{cat}</h2>
              <ul className="mt-5 grid gap-4 sm:grid-cols-2">
                {items.map((p) => (
                  <li key={p.slug}>
                    <Link href={`/basics/${p.slug}`} className="group block h-full rounded-2xl border border-slate-100 p-6 shadow-sm hover:shadow-xl hover:border-cyan-200 transition">
                      <h3 className="font-bold text-slate-900 group-hover:text-cyan-600 transition-colors">{p.title}</h3>
                      <p className="text-sm text-slate-600 mt-2 leading-relaxed">{p.description}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          );
        })}
      </main>
      <Footer />
    </div>
  );
}
