import { handle, json, type PagesContext } from "../../../../blog/server/env";
import { listPublished } from "../../../../blog/server/queries";

// GET /api/blog/posts?limit=20&before=<ISO date>  — newest published posts.
export const onRequestGet = ({ request, env }: PagesContext) =>
  handle(async () => {
    const url = new URL(request.url);
    const limit = Number(url.searchParams.get("limit") ?? 20) || 20;
    const before = url.searchParams.get("before") ?? undefined;
    const posts = await listPublished(env, limit, before);
    return json({ posts }, { cache: "public, max-age=60" });
  });
