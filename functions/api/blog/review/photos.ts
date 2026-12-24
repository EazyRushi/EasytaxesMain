import { handle, json, HttpError, type PagesContext } from "../../../../blog/server/env";
import { requireReviewer } from "../../../../blog/server/auth";
import { searchPhotos } from "../../../../blog/server/unsplash";

// GET /api/blog/review/photos?q=tax+documents — Unsplash search for the approval screen's photo picker.
export const onRequestGet = ({ request, env }: PagesContext) =>
  handle(async () => {
    await requireReviewer(request, env);
    if (!env.UNSPLASH_ACCESS_KEY) throw new HttpError(503, "Photo search isn't set up yet (UNSPLASH_ACCESS_KEY is missing).");
    const q = (new URL(request.url).searchParams.get("q") ?? "").trim().slice(0, 80);
    if (q.length < 2) throw new HttpError(400, "Type a few words to search for.");
    return json({ photos: await searchPhotos(q, env.UNSPLASH_ACCESS_KEY, 12) });
  });
