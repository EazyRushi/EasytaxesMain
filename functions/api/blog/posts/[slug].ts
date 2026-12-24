import { handle, json, HttpError, type PagesContext } from "../../../../blog/server/env";
import { getPublished } from "../../../../blog/server/queries";

// GET /api/blog/posts/:slug — one published post.
export const onRequestGet = ({ env, params }: PagesContext<"slug">) =>
  handle(async () => {
    const post = await getPublished(env, params.slug);
    if (!post) throw new HttpError(404, "Post not found.");
    return json({ post }, { cache: "public, max-age=60" });
  });
