// Email alerts to the reviewers: a draft is waiting, or a run failed.

import { Resend } from "resend";

const SITE_URL = process.env.SITE_URL ?? "https://eazytaxes.com";

function recipients() {
  return (process.env.REVIEWER_EMAILS ?? "").split(",").map((e) => e.trim()).filter(Boolean);
}

async function send(subject: string, text: string) {
  const to = recipients();
  if (!process.env.RESEND_API_KEY || to.length === 0) {
    console.warn(`[notify] email not configured; would have sent: ${subject}`);
    return;
  }
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { error } = await resend.emails.send({
    from: process.env.ALERT_FROM ?? "Eazytaxes Blog <blog@eazytaxes.com>",
    to,
    subject,
    text,
  });
  if (error) console.error("[notify] email failed:", error.message);
}

export async function notifyDrafts(drafts: { title: string; held: boolean }[]) {
  if (drafts.length === 0) return;
  const lines = drafts.map((d) => `- ${d.title}${d.held ? " (held: a check flagged something)" : ""}`).join("\n");
  await send(
    drafts.length === 1 ? "A blog draft is ready for review" : `${drafts.length} blog drafts are ready for review`,
    `New drafts are waiting on the approval screen:\n\n${lines}\n\nReview them at ${SITE_URL}/blog-review\n\nNothing is published until you approve it.`,
  );
}

export async function notifyFailure(error: string) {
  await send(
    "Blog worker run failed",
    `Today's blog worker run failed, and nothing was published.\n\nError: ${error}\n\nThe run log is in GitHub Actions. The approval screen at ${SITE_URL}/blog-review shows recent runs.`,
  );
}
