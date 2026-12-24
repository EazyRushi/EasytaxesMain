import { useEffect } from "react";
import { useLocation } from "wouter";
import { findPage, canonicalUrl } from "@/lib/seo";

function setMeta(selector: string, attr: string, value: string) {
  const el = document.head.querySelector(selector);
  if (el) el.setAttribute(attr, value);
}

// Prerendered pages already carry the right <head>. This keeps it correct
// when visitors move between pages without a full reload.
export default function RouteMeta() {
  const [pathname] = useLocation();

  useEffect(() => {
    const page = findPage(pathname);
    if (!page) return;
    document.title = page.title;
    setMeta('meta[name="description"]', "content", page.description);
    setMeta('link[rel="canonical"]', "href", canonicalUrl(page.path));
    setMeta('meta[property="og:url"]', "content", canonicalUrl(page.path));
    setMeta('meta[property="og:title"]', "content", page.title);
    setMeta('meta[property="og:description"]', "content", page.description);
  }, [pathname]);

  return null;
}
