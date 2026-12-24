import { handle, json, type PagesContext } from "../../../../blog/server/env";
import { requireReviewer } from "../../../../blog/server/auth";
import { approveAllBasics, listForReview } from "../../../../blog/server/queries";

// GET /api/blog/review/basics — all basics pages (waiting and published) for the Basics tab.
export const onRequestGet = ({ request, env }: PagesContext) =>
  handle(async () => {
    await requireReviewer(request, env);
    return json({ posts: await listForReview(env, ["draft", "held", "published"], "basics") });
  });

// POST /api/blog/review/basics  { note? } — approve and publish every waiting basics page.
// Records the signed-in reviewer and the time for each page separately.
export const onRequestPost = ({ request, env }: PagesContext) =>
  handle(async () => {
    const reviewer = await requireReviewer(request, env);
    const body = (await request.json().catch(() => ({}))) as { note?: string };
    const note = typeof body.note === "string" && body.note.trim() ? body.note.trim().slice(0, 500) : "Approved as part of the basics set";
    const published = await approveAllBasics(env, reviewer, note);
    return json({ published, posts: await listForReview(env, ["draft", "held", "published"], "basics") });
  });
