import { handle, json, HttpError, type PagesContext } from "../../../../../blog/server/env";
import { requireReviewer } from "../../../../../blog/server/auth";
import { setTopicStatus } from "../../../../../blog/server/queries";

// PATCH /api/blog/review/topics/:id  { status: "queued" | "retired", priority? }
export const onRequestPatch = ({ request, env, params }: PagesContext<"id">) =>
  handle(async () => {
    await requireReviewer(request, env);
    const id = Number(params.id);
    if (!Number.isInteger(id) || id < 1) throw new HttpError(404, "Topic not found.");
    const b = (await request.json().catch(() => null)) as { status?: string; priority?: number } | null;
    if (b?.status !== "queued" && b?.status !== "retired") throw new HttpError(400, "Status must be queued or retired.");
    const priority = b.priority === undefined ? undefined : Math.min(100, Math.max(1, Number(b.priority) || 50));
    return json({ topics: await setTopicStatus(env, id, b.status, priority) });
  });
