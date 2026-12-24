import { handle, json, HttpError, type PagesContext } from "../../../../../blog/server/env";
import { requireReviewer } from "../../../../../blog/server/auth";
import { addTopic, listTopics } from "../../../../../blog/server/queries";

const KINDS = ["term", "problem", "solution", "comparison"];
// Topics must be written from official pages, so only these hosts are accepted.
const OFFICIAL = /^https:\/\/(www\.)?(irs\.gov|fincen\.gov|ssa\.gov|treasury\.gov|home\.treasury\.gov|federalregister\.gov|congress\.gov|ftb\.ca\.gov|incometaxindia\.gov\.in|incometax\.gov\.in|law\.cornell\.edu\/uscode)\//;

// GET /api/blog/review/topics — the evergreen topic queue.
export const onRequestGet = ({ request, env }: PagesContext) =>
  handle(async () => {
    await requireReviewer(request, env);
    return json({ topics: await listTopics(env) });
  });

// POST /api/blog/review/topics  { kind, title, angle?, source_urls[], priority? }
export const onRequestPost = ({ request, env }: PagesContext) =>
  handle(async () => {
    const reviewer = await requireReviewer(request, env);
    const b = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!b) throw new HttpError(400, "Send the topic as JSON.");
    const kind = String(b.kind ?? "");
    const title = String(b.title ?? "").trim();
    const urls = Array.isArray(b.source_urls) ? b.source_urls.map((u) => String(u).trim()).filter(Boolean) : [];
    if (!KINDS.includes(kind)) throw new HttpError(400, "Choose term, problem, solution or comparison.");
    if (title.length < 8 || title.length > 160) throw new HttpError(400, "Give the topic a title of 8 to 160 characters.");
    if (urls.length < 1 || urls.length > 3) throw new HttpError(400, "Add 1 to 3 official source links.");
    const bad = urls.find((u) => !OFFICIAL.test(u));
    if (bad) throw new HttpError(400, `Only official government sources are allowed. Not accepted: ${bad}`);
    const host = new URL(urls[0]).hostname;
    const source_key = host.includes("fincen") ? "fincen" : host.includes("ftb.ca.gov") ? "ca-ftb" : host.includes("ssa.gov") ? "ssa"
      : host.includes("cornell") ? "us-code" : host.includes("incometax") ? "india-income-tax" : host.includes("treasury") ? "treasury"
      : host.includes("federalregister") ? "federal-register" : host.includes("congress") ? "congress" : "irs-guidance";
    const priority = Math.min(100, Math.max(1, Number(b.priority ?? 60) || 60));
    const angle = typeof b.angle === "string" && b.angle.trim() ? b.angle.trim().slice(0, 500) : null;
    return json({ topics: await addTopic(env, { kind: kind as never, title, angle, source_key, source_urls: urls, priority }, reviewer) });
  });
