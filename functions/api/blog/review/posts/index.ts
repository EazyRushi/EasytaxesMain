import { handle, json, type PagesContext } from "../../../../../blog/server/env";
import { requireReviewer } from "../../../../../blog/server/auth";
import { listForReview } from "../../../../../blog/server/queries";
import type { PostStatus } from "../../../../../shared/blog";

const STATUSES: PostStatus[] = ["draft", "held", "approved", "published", "rejected"];

// GET /api/blog/review/posts?status=draft,held — posts for the approval screen.
export const onRequestGet = ({ request, env }: PagesContext) =>
  handle(async () => {
    await requireReviewer(request, env);
    const requested = (new URL(request.url).searchParams.get("status") ?? "draft,held").split(",");
    const statuses = STATUSES.filter((s) => requested.includes(s));
    return json({ posts: await listForReview(env, statuses.length ? statuses : ["draft", "held"]) });
  });
