import { handle, json, HttpError, type PagesContext } from "../../../../../../blog/server/env";
import { requireReviewer } from "../../../../../../blog/server/auth";
import { decide, type Decision } from "../../../../../../blog/server/queries";

const DECISIONS: Decision[] = ["publish", "publish_now", "unschedule", "hold", "reject", "unpublish"];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// POST /api/blog/review/posts/:id/decision  { decision: "publish" | "hold" | "reject" | "unpublish", note? }
export const onRequestPost = ({ request, env, params }: PagesContext<"id">) =>
  handle(async () => {
    const reviewer = await requireReviewer(request, env);
    if (!UUID.test(params.id)) throw new HttpError(404, "Post not found.");
    const body = (await request.json().catch(() => null)) as { decision?: string; note?: string } | null;
    const decision = body?.decision as Decision;
    if (!DECISIONS.includes(decision)) throw new HttpError(400, "Choose approve, publish now, unschedule, hold, reject or unpublish.");
    const note = typeof body?.note === "string" && body.note.trim() ? body.note.trim().slice(0, 1000) : null;
    if ((decision === "hold" || decision === "reject") && !note) {
      throw new HttpError(400, "Add a short note saying why, so the team knows what to fix.");
    }
    return json({ post: await decide(env, params.id, decision, reviewer, note) });
  });
