// Unsplash photo search, shared by the worker (Node) and the approval screen API (Cloudflare).
// API guidelines: hotlink the returned image URLs, credit the photographer and Unsplash with links,
// and call the photo's download_location when a photo is chosen for use.

import type { PostImage } from "../../shared/blog";

interface UnsplashPhoto {
  id: string;
  alt_description: string | null;
  description: string | null;
  urls: { raw: string; regular: string; small: string };
  links: { html: string; download_location: string };
  user: { name: string; links: { html: string } };
}

export interface PhotoChoice extends PostImage {
  download_location: string;
}

const toChoice = (p: UnsplashPhoto): PhotoChoice => ({
  id: p.id,
  // Cropped to the article's 16:9 hero size by Unsplash's image service.
  url: `${p.urls.raw}&w=1600&h=900&fit=crop&auto=format&q=75`,
  thumb: `${p.urls.raw}&w=640&h=360&fit=crop&auto=format&q=70`,
  alt: (p.alt_description || p.description || "").slice(0, 200),
  author: p.user.name,
  author_url: p.user.links.html,
  page_url: p.links.html,
  download_location: p.links.download_location,
});

export async function searchPhotos(query: string, accessKey: string, perPage = 12): Promise<PhotoChoice[]> {
  const url = `https://api.unsplash.com/search/photos?query=${encodeURIComponent(query)}&orientation=landscape&content_filter=high&per_page=${perPage}`;
  const res = await fetch(url, { headers: { Authorization: `Client-ID ${accessKey}`, "Accept-Version": "v1" } });
  if (!res.ok) throw new Error(`Unsplash search failed (${res.status})`);
  const data = (await res.json()) as { results?: UnsplashPhoto[] };
  return (data.results ?? []).map(toChoice);
}

/** Tells Unsplash the photo was used, as their API guidelines require. */
export async function registerDownload(downloadLocation: string, accessKey: string): Promise<void> {
  if (!/^https:\/\/api\.unsplash\.com\//.test(downloadLocation)) return;
  await fetch(downloadLocation, { headers: { Authorization: `Client-ID ${accessKey}` } }).catch(() => undefined);
}

export function stripDownload({ download_location: _dl, ...image }: PhotoChoice): PostImage {
  return image;
}

/** Validates an image object sent by the approval screen; only Unsplash URLs are accepted. */
export function isValidImage(v: unknown): v is PostImage {
  if (!v || typeof v !== "object") return false;
  const i = v as Record<string, unknown>;
  const str = (k: string, max = 600) => typeof i[k] === "string" && (i[k] as string).length <= max;
  return (
    str("id", 64) && str("url") && str("thumb") && str("alt", 200) && str("author", 120) && str("author_url") && str("page_url") &&
    /^https:\/\/images\.unsplash\.com\//.test(i.url as string) &&
    /^https:\/\/images\.unsplash\.com\//.test(i.thumb as string) &&
    /^https:\/\/unsplash\.com\//.test(i.author_url as string) &&
    /^https:\/\/unsplash\.com\//.test(i.page_url as string)
  );
}
