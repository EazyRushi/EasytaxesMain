// One-off: extracts the theme's "At a glance" facts for each basics guide from the guide's own
// text (Who needs this, Form or rule, Deadline). Nothing new is added: every value must appear in
// the guide, checked in code. Writes blog/basics/glance.json for import.ts.
//   ANTHROPIC_API_KEY=... pnpm tsx blog/basics/glance.ts
import { writeFileSync } from "fs";
import path from "path";
import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import * as z from "zod/v4";
import { loadBasics } from "./import";
import { matchFacts, normalize } from "../worker/facts";
import { MODEL } from "../worker/ai";

const client = new Anthropic();
const Schema = z.object({
  who_needs_this: z.string().nullable().describe("Under 15 words, wording taken from the guide; null if the guide doesn't say"),
  form_or_rule: z.string().nullable().describe("The main form or rule, under 10 words, from the guide; null if none"),
  deadline: z.string().nullable().describe("The main deadline as the guide states it, under 12 words; null if the guide gives none"),
});

const out: Record<string, { label: string; value: string }[]> = {};
for (const doc of loadBasics()) {
  const r = await client.beta.messages.parse({
    model: MODEL,
    max_tokens: 4000,
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
    output_config: { effort: "low", format: betaZodOutputFormat(Schema) },
    system: "You extract three short facts from a tax guide for a side panel. Use only what the guide says, in its own words where possible. Never add facts. Return null when the guide doesn't state something.",
    messages: [{ role: "user", content: `<guide title="${doc.title}">\n${doc.body}\n</guide>` }],
  });
  const g = r.parsed_output;
  if (!g) { console.warn(`${doc.slug}: no answer`); continue; }
  const items = [
    { label: "Who needs this", value: g.who_needs_this },
    { label: "Form or rule", value: g.form_or_rule },
    { label: "Deadline", value: g.deadline },
  ].filter((i): i is { label: string; value: string } => Boolean(i.value?.trim()));
  // Every date, amount, form and section in a value must be in the guide itself.
  const kept = items.filter((i) => matchFacts(i.value, doc.body).missing.length === 0 && normalize(i.value).length > 2);
  out[doc.slug] = kept;
  console.log(`${doc.slug}: ${kept.map((k) => `${k.label}=${k.value}`).join(" | ")}${kept.length < items.length ? "  (dropped unverified)" : ""}`);
}
writeFileSync(path.join(import.meta.dirname, "glance.json"), JSON.stringify(out, null, 2) + "\n");
console.log("GLANCE_JSON_START");
console.log(JSON.stringify(out));
console.log("GLANCE_JSON_END");
