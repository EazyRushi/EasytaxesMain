// Shared helpers for the blog's Cloudflare Pages functions.

import { neon } from "@neondatabase/serverless";

export interface Env {
  /** Connection string for the blog_web role (Cloudflare Pages secret). */
  BLOG_DB_URL: string;
  /** Neon Auth base URL, e.g. https://ep-xxx.neonauth.<region>.aws.neon.tech/neondb/auth */
  NEON_AUTH_URL: string;
  /** Comma-separated emails allowed to use the approval screen. */
  REVIEWER_EMAILS: string;
  /** Optional: most posts that may be published per day (default 2). */
  MAX_PUBLISH_PER_DAY?: string;
  /** Optional: Unsplash access key, for changing an article's photo on the approval screen. */
  UNSPLASH_ACCESS_KEY?: string;
  ASSETS: { fetch: (input: Request | string | URL) => Promise<Response> };
}

export type PagesContext<P extends string = never> = {
  request: Request;
  env: Env;
  params: Record<P, string>;
};

export const db = (env: Env) => {
  if (!env.BLOG_DB_URL) throw new HttpError(503, "The blog database is not configured.");
  return neon(env.BLOG_DB_URL);
};

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function json(data: unknown, init: ResponseInit & { cache?: string } = {}) {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", init.cache ?? "no-store");
  return new Response(JSON.stringify(data), { ...init, headers });
}

/** Runs a handler and turns thrown errors into JSON error responses. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, { status: err.status });
    console.error(err);
    return json({ error: "Something went wrong. Please try again." }, { status: 500 });
  }
}

export const SITE_URL = "https://eazytaxes.com";
