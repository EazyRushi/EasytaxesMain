import { handle, json, HttpError, type PagesContext } from "../../../blog/server/env";
import { getBasics } from "../../../blog/server/queries";

// GET /api/basics/:slug — one published basics guide.
export const onRequestGet = ({ env, params }: PagesContext<"slug">) =>
  handle(async () => {
    const page = await getBasics(env, params.slug);
    if (!page) throw new HttpError(404, "Page not found.");
    return json({ page }, { cache: "public, max-age=300" });
  });
