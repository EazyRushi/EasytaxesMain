import { handle, json, HttpError, type PagesContext } from "../../../../../../blog/server/env";
import { requireReviewer } from "../../../../../../blog/server/auth";
import { editPost, getForReview, postHistory, type PostEdit } from "../../../../../../blog/server/queries";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

// GET /api/blog/review/posts/:id
export const onRequestGet = ({ request, env, params }: PagesContext<"id">) =>
  handle(async () => {
    await requireReviewer(request, env);
    if (!UUID.test(params.id)) throw new HttpError(404, "Post not found.");
    return json({ post: await getForReview(env, params.id), history: await postHistory(env, params.id) });
  });

// PATCH /api/blog/review/posts/:id  { title?, description?, body_md?, slug?, tags? }
export const onRequestPatch = ({ request, env, params }: PagesContext<"id">) =>
  handle(async () => {
    const reviewer = await requireReviewer(request, env);
    if (!UUID.test(params.id)) throw new HttpError(404, "Post not found.");
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) throw new HttpError(400, "Send the changes as JSON.");

    const edit: PostEdit = {};
    const text = (key: "title" | "description" | "body_md", max: number) => {
      const v = body[key];
      if (v === undefined) return;
      if (typeof v !== "string" || !v.trim()) throw new HttpError(400, `${key} can't be empty.`);
      if (v.length > max) throw new HttpError(400, `${key} is too long (max ${max} characters).`);
      edit[key] = v.trim();
    };
    text("title", 200);
    text("description", 320);
    text("body_md", 40000);
    if (body.slug !== undefined) {
      if (typeof body.slug !== "string" || !SLUG.test(body.slug) || body.slug.length > 100) {
        throw new HttpError(400, "The address can only use lowercase letters, numbers and single hyphens.");
      }
      edit.slug = body.slug;
    }
    if (body.tags !== undefined) {
      if (!Array.isArray(body.tags) || body.tags.some((t) => typeof t !== "string" || t.length > 40)) {
        throw new HttpError(400, "Tags must be a list of short words.");
      }
      edit.tags = (body.tags as string[]).map((t) => t.trim()).filter(Boolean).slice(0, 8);
    }
    try {
      return json({ post: await editPost(env, params.id, edit, reviewer) });
    } catch (err) {
      if (err instanceof Error && /posts_slug_key/.test(err.message)) {
        throw new HttpError(409, "Another post already uses that address.");
      }
      throw err;
    }
  });
