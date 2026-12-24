import type { Env } from "../../../blog/server/env";
import { db } from "../../../blog/server/env";
import { coverResponse } from "../../../blog/server/cover";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KIND_LABEL: Record<string, string> = { term: "Term explained", problem: "Tax problem", solution: "How to", comparison: "Comparison" };

// GET /blog/cover/<slug>.png — published articles by address.
// GET /blog/cover/<post id>.png — any post by its private id (approval screen previews of drafts).
export async function onRequestGet({ env, params, waitUntil }: { env: Env; params: { file: string }; waitUntil(p: Promise<unknown>): void }) {
  const key = params.file.replace(/\.png$/i, "");
  const sql = db(env);
  const rows = UUID.test(key)
    ? await sql`select p.title, p.topic_id, t.kind, s.name as source_name, p.kind as post_kind, p.meta->>'category' as category from posts p join sources s on s.key = p.source_key left join topics t on t.id = p.topic_id where p.id = ${key}`
    : /^[a-z0-9-]{1,100}$/.test(key)
      ? await sql`select p.title, p.topic_id, t.kind, s.name as source_name, p.kind as post_kind, p.meta->>'category' as category from posts p join sources s on s.key = p.source_key left join topics t on t.id = p.topic_id where p.slug = ${key} and p.status = 'published'`
      : [];
  const post = rows[0];
  if (!post) return new Response("Not found", { status: 404 });
  const label =
    post.post_kind === "basics"
      ? post.category === "International tax" ? "International tax basics" : "Tax basics"
      : post.kind ? KIND_LABEL[post.kind as string] ?? "Guide" : (post.source_name as string);
  return coverResponse(post.title as string, label, { waitUntil });
}
