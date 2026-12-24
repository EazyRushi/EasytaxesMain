import { handle, json, type PagesContext } from "../../../../blog/server/env";
import { requireReviewer } from "../../../../blog/server/auth";
import { lastRuns, publishedToday, publishLimit } from "../../../../blog/server/queries";

// GET /api/blog/review/me — confirms the signed-in user is a reviewer, with the latest worker runs.
export const onRequestGet = ({ request, env }: PagesContext) =>
  handle(async () => {
    const email = await requireReviewer(request, env);
    return json({ email, runs: await lastRuns(env), publishedToday: await publishedToday(env), publishLimit: publishLimit(env) });
  });
