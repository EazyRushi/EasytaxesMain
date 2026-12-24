// Readers for the nine official sources. Endpoints and markup were verified on 2026-12-24;
// agency sites change, so each reader fails on its own without stopping the run.

import { clip, decodeEntities, fetchArticleText, fetchJson, fetchPdfText, fetchResponse, fetchText, htmlToText, parseDate } from "../text";
import type { FoundItem, SourceAdapter } from "./types";

const LOOKBACK_DAYS = Number(process.env.LOOKBACK_DAYS ?? 7);
const sinceDate = () => new Date(Date.now() - LOOKBACK_DAYS * 86400_000).toISOString().slice(0, 10);
const abs = (base: string, href: string) => new URL(decodeEntities(href), base).toString();
const clean = (s: string) => decodeEntities(s.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();

// Federal Register --------------------------------------------------------------------------

interface FrDoc {
  title: string;
  html_url: string;
  publication_date: string;
  abstract: string | null;
  type: string;
  raw_text_url: string | null;
}

async function federalRegister(agency: string, extra = ""): Promise<FoundItem[]> {
  const fields = ["title", "html_url", "publication_date", "abstract", "type", "raw_text_url"].map((f) => `fields[]=${f}`).join("&");
  const url =
    `https://www.federalregister.gov/api/v1/documents.json?conditions[agencies][]=${agency}` +
    `&conditions[type][]=RULE&conditions[type][]=PRORULE&conditions[type][]=NOTICE` +
    `&conditions[publication_date][gte]=${sinceDate()}&order=newest&per_page=100&${fields}${extra}`;
  const data = await fetchJson<{ results?: FrDoc[] }>(url);
  return (data.results ?? [])
    // Paperwork Reduction Act notices are boilerplate.
    .filter((d) => !/^(Agency Information Collection Activities|Proposed Collection)/i.test(d.title))
    .map((d) => ({
      url: d.html_url,
      title: `${d.title} (${d.type})`,
      publishedAt: parseDate(d.publication_date),
      summary: d.abstract,
    }));
}

async function federalRegisterText(item: FoundItem): Promise<string> {
  // html_url .../documents/2026/12/23/2026-26208/slug -> .../documents/full_text/text/2026/12/23/2026-26208.txt
  const m = item.url.match(/\/documents\/(\d{4}\/\d{2}\/\d{2})\/([^/]+)\//);
  if (!m) return fetchArticleText(item.url);
  const raw = await fetchText(`https://www.federalregister.gov/documents/full_text/text/${m[1]}/${m[2]}.txt`);
  return clip(`${item.summary ? `Summary: ${item.summary}\n\n` : ""}${htmlToText(raw)}`);
}

// 1. IRS newsroom ---------------------------------------------------------------------------

function parseIrsTeasers(html: string): FoundItem[] {
  const items: FoundItem[] = [];
  const re =
    /<h2>\s*<a href="(\/newsroom\/[^"]+)"[^>]*>\s*(?:<span[^>]*>)?([\s\S]*?)(?:<\/span>)?\s*<\/a>\s*<\/h2>[\s\S]{0,600}?field--name-field-pup-description-abstract[^>]*>([\s\S]*?)<\/div>/g;
  for (const m of html.matchAll(re)) {
    const abstract = clean(m[3]);
    const head = abstract.match(/^(IR-\d{4}-\d+|Tax Tip \d{4}-\d+),\s*([A-Za-z]+\.? \d{1,2}, \d{4})\s*[—–-]\s*(.*)$/);
    items.push({
      url: abs("https://www.irs.gov", m[1]),
      title: clean(m[2]),
      publishedAt: parseDate(head?.[2]),
      summary: head?.[3] ?? abstract,
    });
  }
  return items;
}

const irsNewsroom: SourceAdapter = {
  key: "irs-newsroom",
  async list() {
    const pages = ["https://www.irs.gov/newsroom/news-releases-for-current-month", "https://www.irs.gov/newsroom/irs-tax-tips"];
    const items: FoundItem[] = [];
    for (const page of pages) {
      items.push(...parseIrsTeasers(await fetchText(page)));
      await new Promise((r) => setTimeout(r, 1500)); // IRS rate-limits bursts
    }
    const seen = new Set<string>();
    // The listing pages also link to their own archive pages, which aren't news.
    return items.filter((i) => !/\barchive\b/i.test(i.title) && !seen.has(i.url) && seen.add(i.url));
  },
  fullText: (item) => fetchArticleText(item.url, "field--name-body"),
};

// 2. Internal Revenue Bulletin --------------------------------------------------------------
// Each weekly issue holds several notices, revenue rulings and procedures. Each one becomes an item.

const irsBulletin: SourceAdapter = {
  key: "irs-bulletin",
  async list() {
    const index = await fetchText("https://www.irs.gov/irb");
    const issues = [...new Set([...index.matchAll(/https:\/\/www\.irs\.gov\/irb\/(\d{4}-\d+)_irb/g)].map((m) => m[1]))].slice(0, 2);
    const items: FoundItem[] = [];
    for (const issue of issues) {
      const url = `https://www.irs.gov/irb/${issue}_irb`;
      const html = await fetchText(url, { timeoutMs: 60000 });
      const date = parseDate(htmlToText(html.slice(0, 400000)).match(/Internal Revenue Bulletin:\s*\d{4}-\d+\s+([A-Z][a-z]+ \d{1,2}, \d{4})/)?.[1]);
      const anchors = new Map<string, string>();
      for (const m of html.matchAll(/<a href="#((?:NOT|RR|RP|REV|TD|ANN|REG)-\d{4}-\d+)"[^>]*>([^<]+)<\/a>/g)) {
        if (!anchors.has(m[1])) anchors.set(m[1], clean(m[2]));
      }
      for (const [id, label] of anchors) {
        const section = irbSection(html, id);
        items.push({
          url: `${url}#${id}`,
          title: `${label} (Internal Revenue Bulletin ${issue})`,
          publishedAt: date,
          summary: section ? htmlToText(section).slice(0, 400) : null,
        });
      }
      await new Promise((r) => setTimeout(r, 1500));
    }
    return items;
  },
  async fullText(item) {
    const [url, id] = item.url.split("#");
    const section = irbSection(await fetchText(url, { timeoutMs: 60000 }), id);
    if (!section) throw new Error(`section ${id} not found in ${url}`);
    return clip(htmlToText(section));
  },
};

function irbSection(html: string, id: string): string | null {
  // Article bodies start at <a name="NOT-2026-68"></a> (the contents list links to them with href="#…").
  const marker = new RegExp(`<a (?:name|id)="${id}"`);
  const start = html.search(marker);
  if (start < 0) return null;
  const rest = html.slice(start + 20);
  const next = rest.search(/<a (?:name|id)="(?:NOT|RR|RP|REV|TD|ANN|REG)-\d{4}-\d+"/);
  return html.slice(start, start + 20 + (next < 0 ? 150000 : next));
}

// 3. Federal Register: IRS rules ------------------------------------------------------------

const federalRegisterIrs: SourceAdapter = {
  key: "federal-register",
  list: () => federalRegister("internal-revenue-service"),
  fullText: federalRegisterText,
};

// 4. Treasury press releases ----------------------------------------------------------------

const TREASURY_KEYWORDS = /\b(tax|irs|treaty|fatca|withholding|credit|deduction|beneficial ownership|fincen|tariff)\b/i;

const treasury: SourceAdapter = {
  key: "treasury",
  async list() {
    let rows: { title: string; url: string; date?: string; datetime?: string }[] = [];
    try {
      // Undocumented JSON behind the press-release page; the manifest names the current year's file.
      const manifest = await fetchJson<{ searchShards?: { path: string }[] }>("https://home.treasury.gov/news-data/press-releases/manifest.json");
      const shard = manifest.searchShards?.[0]?.path;
      if (!shard) throw new Error("no shard in manifest");
      const data = await fetchJson<unknown>(abs("https://home.treasury.gov", shard));
      rows = (Array.isArray(data) ? data : ((data as { items?: unknown[] }).items ?? [])) as typeof rows;
    } catch (err) {
      console.warn(`[treasury] JSON feed unavailable (${(err as Error).message}); reading the HTML list`);
      const html = await fetchText("https://home.treasury.gov/news/press-releases");
      for (const m of html.matchAll(/<time datetime=["']?([^\s"'>]+)[^>]*>[\s\S]*?<a href=["']?(\/news\/press-releases\/[a-z]+\d+\/?)["']?[^>]*>([^<]+)<\/a>/g)) {
        rows.push({ datetime: m[1], url: m[2], title: m[3] });
      }
    }
    return rows
      .filter((r) => r.title && r.url && TREASURY_KEYWORDS.test(r.title))
      .slice(0, 40)
      .map((r) => ({
        url: abs("https://home.treasury.gov", r.url),
        title: clean(r.title),
        publishedAt: parseDate(r.datetime?.slice(0, 10) ?? r.date),
        summary: null,
      }));
  },
  fullText: (item) => fetchArticleText(item.url, "field--name-field-news-body"),
};

// 5. Congress.gov: tax bills (needs a free api.data.gov key) --------------------------------

const congress: SourceAdapter = {
  key: "congress",
  isBill: true,
  async list() {
    const key = process.env.CONGRESS_API_KEY;
    if (!key) throw new Error("CONGRESS_API_KEY not set; skipping");
    const from = `${sinceDate()}T00:00:00Z`;
    const refs = new Map<string, { congress: number; type: string; number: string }>();
    for (const committee of ["house/hswm00", "senate/ssfi00"]) {
      const data = await fetchJson<{ "committee-bills"?: { bills?: { congress: number; type: string; number: string }[] } }>(
        `https://api.congress.gov/v3/committee/${committee}/bills?format=json&limit=100&fromDateTime=${from}&api_key=${key}`,
      );
      for (const b of data["committee-bills"]?.bills ?? []) refs.set(`${b.congress}-${b.type}-${b.number}`, b);
    }
    const items: FoundItem[] = [];
    for (const b of [...refs.values()].slice(0, 40)) {
      const { bill } = await fetchJson<{ bill: { title: string; introducedDate?: string; policyArea?: { name?: string }; latestAction?: { text?: string; actionDate?: string } } }>(
        `https://api.congress.gov/v3/bill/${b.congress}/${b.type.toLowerCase()}/${b.number}?format=json&api_key=${key}`,
      );
      if (bill.policyArea?.name !== "Taxation") continue;
      const chamber = b.type.toLowerCase().startsWith("s") ? "senate-bill" : "house-bill";
      items.push({
        url: `https://www.congress.gov/bill/${b.congress}th-congress/${chamber}/${b.number}`,
        title: `${b.type.toUpperCase()} ${b.number}: ${bill.title}`,
        publishedAt: parseDate(bill.latestAction?.actionDate ?? bill.introducedDate),
        summary: bill.latestAction?.text ? `Latest action: ${bill.latestAction.text}` : null,
      });
    }
    return items;
  },
  async fullText(item) {
    const key = process.env.CONGRESS_API_KEY!;
    const m = item.url.match(/bill\/(\d+)th-congress\/(house|senate)-bill\/(\d+)/)!;
    const type = item.title.split(" ")[0].toLowerCase();
    const data = await fetchJson<{ textVersions?: { formats?: { type: string; url: string }[] }[] }>(
      `https://api.congress.gov/v3/bill/${m[1]}/${type}/${m[3]}/text?format=json&api_key=${key}`,
    );
    const htm = data.textVersions?.[0]?.formats?.find((f) => f.type === "Formatted Text")?.url;
    if (!htm) throw new Error("no bill text published yet");
    return clip(`${item.title}\n${item.summary ?? ""}\n\n${htmlToText(await fetchText(htm))}`);
  },
};

// 6. FinCEN ---------------------------------------------------------------------------------

const fincen: SourceAdapter = {
  key: "fincen",
  async list() {
    const html = await fetchText("https://www.fincen.gov/news/press-releases");
    const items: FoundItem[] = [];
    for (const m of html.matchAll(/<time datetime=["']?([^\s"'>]+)[^>]*>[^<]*<\/time>[\s\S]{0,200}?fincen-news-article__title[^>]*>\s*<a href=["']?([^\s"'>]+)["']?[^>]*>([^<]+)<\/a>/g)) {
      items.push({ url: abs("https://www.fincen.gov", m[2]), title: clean(m[3]), publishedAt: parseDate(m[1].slice(0, 10)), summary: null });
    }
    // Beneficial ownership and FBAR rules also appear in the Federal Register.
    items.push(...(await federalRegister("financial-crimes-enforcement-network").catch(() => [])));
    return items;
  },
  async fullText(item) {
    if (item.url.includes("federalregister.gov")) return federalRegisterText(item);
    const html = await fetchText(item.url);
    const pdf = html.match(/href=["']?([^"'\s>]+\.pdf)/i)?.[1];
    const text = htmlToText(html.match(/<article\b[\s\S]*?<\/article>/i)?.[0] ?? html);
    // Some releases are just a link to a PDF.
    return clip(text.length < 600 && pdf ? await fetchPdfText(abs(item.url, pdf)) : text);
  },
};

// 7. Social Security Administration ---------------------------------------------------------

const ssa: SourceAdapter = {
  key: "ssa",
  async list() {
    const html = await fetchText("https://www.ssa.gov/news/en/press/releases/");
    const items: FoundItem[] = [];
    for (const m of html.matchAll(/<a href=["']?(\/news\/en\/press\/releases\/[^\s"'>]+\.html)["']?[^>]*>\s*<div[^>]*>([^<]+)<\/div>\s*<div[^>]*>([^<]+)<\/div>/g)) {
      items.push({ url: abs("https://www.ssa.gov", m[1]), title: clean(m[3]), publishedAt: parseDate(m[2]), summary: null });
    }
    // The yearly cost-of-living notice (wage base, earnings limits) is published in the Federal Register.
    items.push(...(await federalRegister("social-security-administration", `&conditions[term]=${encodeURIComponent('"cost-of-living increase"')}`).catch(() => [])));
    return items;
  },
  fullText: (item) => (item.url.includes("federalregister.gov") ? federalRegisterText(item) : fetchArticleText(item.url)),
};

// 8. California Franchise Tax Board ---------------------------------------------------------

function parseFtb(html: string, base: string): FoundItem[] {
  const items: FoundItem[] = [];
  const featured = html.match(/<h2 class="h4[^"]*">\s*<a href="([^"]+)">([^<]+)<\/a>\s*<\/h2>\s*<p>([^<]+)<\/p>/);
  if (featured) items.push({ url: abs(base, featured[1]), title: clean(featured[2]), publishedAt: parseDate(featured[3]), summary: null });
  for (const m of html.matchAll(/<h3 class="lead[^"]*">\s*<a href="([^"]+)">([^<]+)<\/a>\s*<\/h3>\s*<p>([^<]+)<\/p>(?:\s*<p>([\s\S]*?)<\/p>)?/g)) {
    items.push({ url: abs(base, m[1]), title: clean(m[2]), publishedAt: parseDate(m[3]), summary: m[4] ? clean(m[4]) : null });
  }
  return items.filter((i) => i.url.startsWith("https://www.ftb.ca.gov/"));
}

const caFtb: SourceAdapter = {
  key: "ca-ftb",
  async list() {
    const pages = ["https://www.ftb.ca.gov/about-ftb/newsroom/index.html", "https://www.ftb.ca.gov/about-ftb/newsroom/tax-news/flash/index.html"];
    const items: FoundItem[] = [];
    for (const page of pages) items.push(...parseFtb(await fetchText(page), page));
    return items;
  },
  fullText: (item) => fetchArticleText(item.url),
};

// 9. India Income Tax Department ------------------------------------------------------------

interface ItIndiaItem {
  title: string;
  dateCreated?: string;
  embedded?: { contentFields?: { name: string; contentFieldValue?: { data?: string; document?: { contentUrl?: string } } }[] };
}

async function itIndiaSearch(structure: string, searchText?: string): Promise<FoundItem[]> {
  const res = await fetchResponse("https://www.incometaxindia.gov.in/o/search/v1.0/search?nestedFields=embedded&page=1&pageSize=20", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      attributes: {
        "search.empty.search": true,
        "search.experiences.blueprint.external.reference.code": "MISCELLANEOUS_BP_ERC",
        "search.experiences.structure_key": structure,
        ...(searchText ? { "search.experiences.search_text": searchText } : {}),
      },
    }),
  });
  const data = (await res.json()) as { items?: ItIndiaItem[] };
  return (data.items ?? []).flatMap((it) => {
    const fields = it.embedded?.contentFields ?? [];
    const pdf = fields.find((f) => f.name === "reportFile")?.contentFieldValue?.document?.contentUrl;
    if (!pdf) return [];
    const date = fields.find((f) => f.name === "uploadDate" || f.name === "circularNotificationDate")?.contentFieldValue?.data ?? it.dateCreated;
    return [{ url: abs("https://www.incometaxindia.gov.in", pdf), title: clean(it.title), publishedAt: parseDate(date?.slice(0, 10)), summary: null }];
  });
}

const indiaIncomeTax: SourceAdapter = {
  key: "india-income-tax",
  async list() {
    const items = await itIndiaSearch("PRESS_RELEASE");
    // Treaty-related notifications only; most notifications are domestic.
    for (const term of ["United States", "DTAA"]) items.push(...(await itIndiaSearch("NOTIFICATION_KEY", term).catch(() => [])));
    const seen = new Set<string>();
    return items.filter((i) => !seen.has(i.url) && seen.add(i.url));
  },
  fullText: async (item) => clip(await fetchPdfText(item.url)),
};

export const SOURCES: SourceAdapter[] = [
  irsNewsroom,
  irsBulletin,
  federalRegisterIrs,
  treasury,
  congress,
  fincen,
  ssa,
  caFtb,
  indiaIncomeTax,
];
