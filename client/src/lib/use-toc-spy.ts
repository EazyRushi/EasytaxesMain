import { useEffect } from "react";

/** Highlights the "In this article" link for the section being read (theme A side panel). */
export function useTocSpy(deps: unknown[]) {
  useEffect(() => {
    const links = Array.from(document.querySelectorAll<HTMLAnchorElement>(".ezb-toc a[href^='#']"));
    if (!links.length || typeof IntersectionObserver === "undefined") return;
    const byId = new Map(links.map((a) => [a.hash.slice(1), a]));
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (!visible) return;
        links.forEach((a) => a.removeAttribute("aria-current"));
        byId.get(visible.target.id)?.setAttribute("aria-current", "true");
      },
      { rootMargin: "0px 0px -65% 0px" },
    );
    byId.forEach((_, id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
}
