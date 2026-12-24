// Keeps only links the article may contain: its official sources, live basics guides and service
// pages. Other links are turned back into plain text. Adds a "Read next" list for the chosen guides.

export interface AllowedLinks {
  sourceUrls: string[];
  basics: Map<string, string>; // slug -> title
  servicePaths: string[];
}

const SITE = "https://eazytaxes.com";

/** Trusted explainer sites for terms none of our guides cover. Government first, then Wikipedia.
 * (Investopedia blocks automated link checks, so its links can't be verified and aren't used.) */
export const REFERENCE_HOSTS = [
  "www.irs.gov", "irs.gov", "www.ssa.gov", "www.fincen.gov", "www.uscis.gov", "www.sba.gov", "www.consumerfinance.gov",
  "www.law.cornell.edu", "home.treasury.gov", "www.federalregister.gov", "en.wikipedia.org",
];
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
        // Official sources, other pages on the same official site, or a trusted explainer site.
        ok = u.protocol === "https:" && (sources.has(n) || sourceHosts.has(u.host) || REFERENCE_HOSTS.includes(u.host));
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

/** Text for the fact check: drops the Read next list and the wording of links to our own pages,
 * which refer to other guides rather than state facts from this article's source. */
export function factCheckText(markdown: string): string {
  return markdown
    .replace(/^##\s+Read next[\s\S]*?(?=^##\s|$(?![\s\S]))/im, "")
    .replace(/\[([^\]]+)\]\((?:https:\/\/eazytaxes\.com)?\/[^)\s]*\)/g, " ");
}

/** Opens every outside link that isn't one of the article's own sources and removes any that
 * don't load, so a guessed address never reaches readers. */
export async function verifyExternalLinks(
  markdown: string,
  sourceUrls: string[],
  fetcher: (url: string) => Promise<number> = defaultStatus,
): Promise<{ markdown: string; broken: string[] }> {
  const known = new Set(sourceUrls.map(normal));
  const urls = [...new Set([...markdown.matchAll(/\]\((https:\/\/[^)\s]+)\)/g)].map((m) => m[1]))].filter(
    (u) => !u.startsWith(SITE) && !known.has(normal(u)),
  );
  const broken: string[] = [];
  for (const url of urls) {
    const status = await fetcher(url).catch(() => 0);
    if (status < 200 || status >= 400) broken.push(url);
  }
  if (!broken.length) return { markdown, broken };
  const bad = new Set(broken);
  return { markdown: markdown.replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, (whole, text: string, url: string) => (bad.has(url) ? text : whole)), broken };
}

async function defaultStatus(url: string): Promise<number> {
  const init = { redirect: "follow" as const, headers: { "User-Agent": "EazytaxesBlogWorker/1.0", From: "contact@eazytaxes.com" }, signal: AbortSignal.timeout(10000) };
  const head = await fetch(url, { ...init, method: "HEAD" }).catch(() => null);
  if (head && head.status < 400) return head.status;
  const get = await fetch(url, { ...init, method: "GET" });
  return get.status;
}
