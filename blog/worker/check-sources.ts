// Manual check: lists recent items from every source and fetches the full text of the newest one.
//   pnpm tsx blog/worker/check-sources.ts
import { SOURCES } from "./sources";

for (const s of SOURCES) {
  try {
    const items = await s.list();
    const first = items[0];
    let textInfo = "no items";
    if (first) {
      const text = s.fullText ? await s.fullText(first) : "";
      textInfo = `${text.length} chars: "${text.slice(0, 140).replace(/\s+/g, " ")}…"`;
    }
    console.log(`\n[${s.key}] ${items.length} items`);
    for (const i of items.slice(0, 3)) console.log(`  ${i.publishedAt?.toISOString().slice(0, 10) ?? "no date   "} ${i.title.slice(0, 90)}\n             ${i.url}`);
    console.log(`  full text of newest: ${textInfo}`);
  } catch (err) {
    console.log(`\n[${s.key}] FAILED: ${(err as Error).message}`);
  }
}
