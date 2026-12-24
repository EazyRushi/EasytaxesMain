// Turns an official web page into plain text for the writer and checker. No dependencies:
// keeps the main content area, drops navigation and scripts, and decodes entities.

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", hellip: "…", sect: "§" };

export function decodeEntities(s: string): string {
  return s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENTITIES[code.toLowerCase()] ?? m;
  });
}

export function htmlToText(html: string): string {
  let body = html.replace(/<!--[\s\S]*?-->/g, "");
  const main = body.match(/<main\b[\s\S]*?<\/main>/i) ?? body.match(/<article\b[\s\S]*?<\/article>/i);
  if (main) body = main[0];
  body = body
    .replace(/<(script|style|noscript|svg|nav|header|footer|form|aside|button)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|li|tr|h[1-6]|section|table|ul|ol|blockquote|dd|dt)>/gi, "\n")
    .replace(/<li\b[^>]*>/gi, "\n- ")
    .replace(/<t[dh]\b[^>]*>/gi, " | ")
    .replace(/<[^>]+>/g, " ");
  return decodeEntities(body)
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// Some government sites (SSA, CA FTB, India IT) block user agents containing "bot" or a URL,
// so the worker identifies itself with a plain token and puts contact details in From.
export const USER_AGENT = "EazytaxesBlogWorker/1.0";
const FROM = "contact@eazytaxes.com";

export async function fetchResponse(url: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      "User-Agent": USER_AGENT,
      From: FROM,
      Accept: "text/html,application/xhtml+xml,application/xml,application/json;q=0.9,*/*;q=0.8",
      ...(init.headers as Record<string, string> | undefined),
    },
    signal: AbortSignal.timeout(init.timeoutMs ?? 30000),
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res;
}

export async function fetchText(url: string, init: RequestInit & { timeoutMs?: number } = {}): Promise<string> {
  return (await fetchResponse(url, init)).text();
}

export async function fetchJson<T>(url: string, init: RequestInit = {}): Promise<T> {
  return JSON.parse(await fetchText(url, { ...init, headers: { Accept: "application/json", ...(init.headers as Record<string, string>) } })) as T;
}

/** Text of a PDF (some agencies publish releases only as PDFs). */
export async function fetchPdfText(url: string): Promise<string> {
  const { extractText, getDocumentProxy } = await import("unpdf");
  const buf = new Uint8Array(await (await fetchResponse(url, { headers: { Accept: "application/pdf" } })).arrayBuffer());
  const { text } = await extractText(await getDocumentProxy(buf), { mergePages: true });
  return text.replace(/[ \t]+/g, " ").trim();
}

// 300,000 characters (~75k tokens) covers full Federal Register rules; the old 60,000 cut off applicability sections.
export const clip = (text: string, maxChars = 300000) =>
  text.length > maxChars ? `${text.slice(0, maxChars)}\n\n[Source text truncated for length.]` : text;

/** Inner HTML of the first element whose opening tag matches classOrId (e.g. 'field--name-body'). */
export function sectionByClass(html: string, needle: string): string | null {
  const start = html.search(new RegExp(`<(div|article|section|main)\\b[^>]*${needle}[^>]*>`, "i"));
  if (start < 0) return null;
  // Good enough for agency pages: take a generous slice and let htmlToText drop the chrome.
  return html.slice(start, start + 200000);
}

/** Parses dates like "Dec. 23, 2026", "December 8, 2026", "16-Dec-2026", "2026-12-23". */
export function parseDate(s: string | null | undefined): Date | null {
  if (!s) return null;
  const cleaned = s.trim().replace(/\./g, "").replace(/^(\d{1,2})-([A-Za-z]{3})-(\d{4})$/, "$2 $1, $3").replace(/\bSept\b/, "Sep");
  // Noon UTC keeps the calendar date the same in every time zone.
  const iso = /^\d{4}-\d{2}-\d{2}$/.test(cleaned) ? `${cleaned}T12:00:00Z` : `${cleaned} 12:00 UTC`;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d;
}

/** Page title and main text, for evergreen sources cited by name on the article. */
export async function fetchPage(url: string, contentClass?: string): Promise<{ title: string; text: string }> {
  if (/\.pdf($|\?)/i.test(url)) {
    const text = clip(await fetchPdfText(url));
    const form = url.match(/\/f(\w+)\.pdf/i)?.[1];
    return { title: form ? `Form ${form.toUpperCase()} (PDF)` : "IRS document (PDF)", text };
  }
  const raw = await fetchText(url);
  const title = decodeEntities(raw.match(/<title>([^<]*)<\/title>/i)?.[1] ?? url)
    .replace(/\s*\|\s*(Internal Revenue Service|LII.*|FinCEN.*|FTB.*)$/i, "")
    .trim();
  const section = contentClass ? sectionByClass(raw, contentClass) : null;
  return { title, text: clip(htmlToText(section ?? raw), 200000) };
}

/** Full text of one item page, trimmed to a size the model handles comfortably. */
export async function fetchArticleText(url: string, contentClass?: string): Promise<string> {
  if (/\.pdf($|\?)/i.test(url)) return clip(await fetchPdfText(url));
  const raw = await fetchText(url);
  const section = contentClass ? sectionByClass(raw, contentClass) : null;
  return clip(htmlToText(section ?? raw));
}
