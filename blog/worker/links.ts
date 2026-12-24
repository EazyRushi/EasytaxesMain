// Keeps only links the article may contain: its official sources, live basics guides and service
// pages. Other links are turned back into plain text. Adds a "Read next" list for the chosen guides.

export interface AllowedLinks {
  sourceUrls: string[];
  basics: Map<string, string>; // slug -> title
  servicePaths: string[];
}

const SITE = "https://eazytaxes.com";
const normal = (u: string) => u.replace(/[#?].*$/, "").replace(/\/$/, "");

export function sanitizeLinks(markdown: string, allowed: AllowedLinks): { markdown: string; removed: string[]; basicsLinked: string[] } {
  const sources = new Set(allowed.sourceUrls.map(normal));
  const sourceHosts = new Set(allowed.sourceUrls.map((u) => new URL(u).host));
  const removed: string[] = [];
  const basicsLinked = new Set<string>();
  const out = markdown.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (whole, text: string, url: string) => {
    let ok = false;
    try {
      const u = new URL(url, SITE);
      const n = normal(u.href);
      if (u.origin === SITE && n.startsWith(`${SITE}/basics/`)) {
        const slug = n.slice(`${SITE}/basics/`.length);
        ok = allowed.basics.has(slug);
        if (ok) basicsLinked.add(slug);
      } else if (u.origin === SITE) {
        ok = allowed.servicePaths.includes(u.pathname.replace(/\/$/, "")) || u.pathname === "/contact";
      } else {
        // Official sources: the exact pages given, or other pages on the same official site (e.g. the same rule's sections).
        ok = sources.has(n) || (sourceHosts.has(u.host) && u.protocol === "https:");
      }
    } catch {
      ok = false;
    }
    if (!ok) removed.push(url);
    return ok ? whole : text;
  });
  return { markdown: out, removed, basicsLinked: [...basicsLinked] };
}

/** Appends "Read next" with the linked guides (1-2), unless the body already has one. */
export function addReadNext(markdown: string, slugs: string[], basics: Map<string, string>): string {
  const picks = [...new Set(slugs)].filter((s) => basics.has(s)).slice(0, 2);
  if (!picks.length || /^##\s+Read next/im.test(markdown)) return markdown;
  return `${markdown.trimEnd()}\n\n## Read next\n\n${picks.map((s) => `- [${basics.get(s)}](${SITE}/basics/${s})`).join("\n")}\n`;
}
