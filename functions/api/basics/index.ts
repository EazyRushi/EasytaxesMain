import { handle, json, type PagesContext } from "../../../blog/server/env";
import { listBasics } from "../../../blog/server/queries";

// GET /api/basics — published basics guides.
export const onRequestGet = ({ env }: PagesContext) =>
  handle(async () => json({ pages: await listBasics(env) }, { cache: "public, max-age=300" }));
