// Private approval screen: a signed-in reviewer reads, edits, publishes, holds or rejects drafts.

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, LogOut, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { getJson } from "@/lib/blog-api";
import {
  authConfigured,
  getToken,
  resendEmailCode,
  signInWithEmail,
  signInWithGoogle,
  signOut,
  signUpWithEmail,
  verifyEmailCode,
} from "@/lib/reviewer-auth";
import { formatDate, renderMarkdown, type PostStatus, type ReviewPost } from "@shared/blog";

type Tab = "waiting" | "published" | "rejected";
const TAB_STATUSES: Record<Tab, PostStatus[]> = {
  waiting: ["draft", "held"],
  published: ["published"],
  rejected: ["rejected"],
};

interface Run {
  id: number;
  started_at: string;
  status: "running" | "ok" | "failed";
  items_found: number;
  drafts_created: number;
  held: number;
  error: string | null;
}

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getToken();
  if (!token) throw Object.assign(new Error("Please sign in."), { status: 401 });
  return getJson<T>(path, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
}

const STATUS_STYLE: Record<PostStatus, string> = {
  draft: "bg-cyan-50 text-cyan-700",
  held: "bg-amber-50 text-amber-700",
  published: "bg-emerald-50 text-emerald-700",
  rejected: "bg-slate-100 text-slate-600",
};

export default function BlogReview() {
  const { toast } = useToast();
  const [phase, setPhase] = useState<"loading" | "signed-out" | "not-reviewer" | "ready">("loading");
  const [reviewer, setReviewer] = useState("");
  const [runs, setRuns] = useState<Run[]>([]);
  const [tab, setTab] = useState<Tab>("waiting");
  const [posts, setPosts] = useState<ReviewPost[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Blog review | Eazytaxes";
  }, []);

  const checkAccess = useCallback(async () => {
    if (!authConfigured()) return setPhase("signed-out");
    try {
      const me = await api<{ email: string; runs: Run[] }>("/api/blog/review/me");
      setReviewer(me.email);
      setRuns(me.runs);
      setPhase("ready");
    } catch (err) {
      const status = (err as { status?: number }).status;
      setPhase(status === 403 ? "not-reviewer" : "signed-out");
    }
  }, []);

  useEffect(() => {
    checkAccess();
  }, [checkAccess]);

  const loadPosts = useCallback(async () => {
    const { posts } = await api<{ posts: ReviewPost[] }>(`/api/blog/review/posts?status=${TAB_STATUSES[tab].join(",")}`);
    setPosts(posts);
    setSelectedId((id) => (id && posts.some((p) => p.id === id) ? id : posts[0]?.id ?? null));
  }, [tab]);

  useEffect(() => {
    if (phase === "ready") loadPosts().catch((e) => toast({ title: "Couldn't load posts", description: e.message, variant: "destructive" }));
  }, [phase, loadPosts, toast]);

  const selected = posts.find((p) => p.id === selectedId) ?? null;

  const onUpdated = (post: ReviewPost) => {
    setPosts((list) => {
      const stillInTab = TAB_STATUSES[tab].includes(post.status);
      return stillInTab ? list.map((p) => (p.id === post.id ? post : p)) : list.filter((p) => p.id !== post.id);
    });
    if (!TAB_STATUSES[tab].includes(post.status)) setSelectedId(null);
  };

  if (phase === "loading") return <Shell><p className="text-slate-500">Checking your sign-in…</p></Shell>;
  if (phase === "signed-out") return <Shell><SignIn onSignedIn={checkAccess} /></Shell>;
  if (phase === "not-reviewer") {
    return (
      <Shell>
        <div className="max-w-md">
          <h1 className="text-2xl font-black text-slate-900">This account can't review posts</h1>
          <p className="text-slate-600 mt-2">Ask an admin to add your email to the reviewer list, then sign in again.</p>
          <Button className="mt-6" variant="outline" onClick={() => signOut().then(() => setPhase("signed-out"))}>
            Sign out
          </Button>
        </div>
      </Shell>
    );
  }

  const lastRun = runs[0];

  return (
    <Shell
      right={
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <span className="hidden sm:inline">{reviewer}</span>
          <Button size="sm" variant="outline" onClick={() => signOut().then(() => setPhase("signed-out"))}>
            <LogOut className="w-4 h-4 mr-1" /> Sign out
          </Button>
        </div>
      }
    >
      {lastRun && (
        <p className={`text-sm mb-5 ${lastRun.status === "failed" ? "text-red-600" : "text-slate-500"}`}>
          Last worker run {formatDate(lastRun.started_at)}:{" "}
          {lastRun.status === "failed"
            ? `failed (${lastRun.error ?? "unknown error"}). Nothing was published.`
            : lastRun.status === "running"
              ? "still running."
              : `${lastRun.items_found} new items, ${lastRun.drafts_created} drafts, ${lastRun.held} held.`}
        </p>
      )}

      <div className="flex gap-2 mb-5" role="tablist">
        {(["waiting", "published", "rejected"] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition ${
              tab === t ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {t === "waiting" ? "Waiting for review" : t === "published" ? "Published" : "Rejected"}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-[320px_1fr] gap-6 items-start">
        <ul className="grid gap-2">
          {posts.length === 0 && (
            <li className="text-sm text-slate-500 border border-dashed border-slate-200 rounded-xl p-5">
              {tab === "waiting" ? "No drafts waiting. The worker emails you when a new one is ready." : "Nothing here yet."}
            </li>
          )}
          {posts.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => setSelectedId(p.id)}
                className={`w-full text-left rounded-xl border p-4 transition ${
                  p.id === selectedId ? "border-cyan-400 bg-cyan-50/40" : "border-slate-200 hover:border-slate-300"
                }`}
              >
                <span className={`inline-block text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${STATUS_STYLE[p.status]}`}>
                  {p.status}
                </span>
                <span className="block font-semibold text-slate-900 mt-2 leading-snug">{p.title}</span>
                <span className="block text-xs text-slate-500 mt-1">
                  {p.source_name} · {formatDate(p.created_at)}
                </span>
              </button>
            </li>
          ))}
        </ul>

        {selected ? (
          <Editor key={selected.id + selected.updated_at} post={selected} onUpdated={onUpdated} />
        ) : (
          posts.length > 0 && <p className="text-slate-500">Choose a post to review.</p>
        )}
      </div>
    </Shell>
  );
}

function Shell({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-white">
      <header className="border-b border-slate-100">
        <div className="max-w-7xl mx-auto px-5 py-4 flex items-center justify-between gap-4">
          <a href="/" className="font-bold text-slate-900">
            eazytaxes <span className="text-slate-400 font-medium">· Blog review</span>
          </a>
          {right}
        </div>
      </header>
      <main className="max-w-7xl mx-auto px-5 py-8">{children}</main>
    </div>
  );
}

function SignIn({ onSignedIn }: { onSignedIn: () => void }) {
  const [mode, setMode] = useState<"sign-in" | "sign-up" | "verify">("sign-in");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);

  if (!authConfigured()) {
    return (
      <div className="max-w-md">
        <h1 className="text-2xl font-black text-slate-900">Sign-in isn't set up yet</h1>
        <p className="text-slate-600 mt-2">Add VITE_NEON_AUTH_URL to the site's build settings, then redeploy.</p>
      </div>
    );
  }

  const attempt = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError("");
    setInfo("");
    try {
      await fn();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "sign-up") {
      return attempt(async () => {
        await signUpWithEmail(name, email, password);
        setMode("verify");
        setInfo(`We emailed a code to ${email}. Enter it below to confirm your address.`);
      });
    }
    if (mode === "verify") {
      return attempt(async () => {
        await verifyEmailCode(email, code.trim());
        await signInWithEmail(email, password);
        onSignedIn();
      });
    }
    return attempt(async () => {
      try {
        await signInWithEmail(email, password);
        onSignedIn();
      } catch (err) {
        // Unverified accounts get a fresh code by email on sign-in.
        if (/verif/i.test((err as Error).message)) {
          setMode("verify");
          setInfo(`Confirm your email first. We sent a code to ${email}.`);
          return;
        }
        throw err;
      }
    });
  };

  const heading = { "sign-in": "Sign in to review posts", "sign-up": "Create a reviewer account", verify: "Check your email" }[mode];

  return (
    <form onSubmit={submit} className="max-w-sm grid gap-4">
      <div>
        <h1 className="text-2xl font-black text-slate-900">{heading}</h1>
        <p className="text-slate-600 mt-1 text-sm">
          {mode === "verify" ? info : "Only people on the reviewer list can open drafts."}
        </p>
      </div>
      {mode === "sign-up" && (
        <div className="grid gap-1.5">
          <Label htmlFor="review-name">Name</Label>
          <Input id="review-name" autoComplete="name" required value={name} onChange={(e) => setName(e.target.value)} />
        </div>
      )}
      {mode !== "verify" && (
        <>
          <div className="grid gap-1.5">
            <Label htmlFor="review-email">Email</Label>
            <Input id="review-email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="review-password">Password</Label>
            <Input
              id="review-password"
              type="password"
              autoComplete={mode === "sign-up" ? "new-password" : "current-password"}
              minLength={mode === "sign-up" ? 10 : undefined}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
        </>
      )}
      {mode === "verify" && (
        <div className="grid gap-1.5">
          <Label htmlFor="review-code">Code from the email</Label>
          <Input id="review-code" inputMode="numeric" autoComplete="one-time-code" required value={code} onChange={(e) => setCode(e.target.value)} />
        </div>
      )}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {info && mode !== "verify" && <p className="text-sm text-slate-600">{info}</p>}
      <Button type="submit" disabled={busy}>
        {busy ? "Please wait…" : mode === "sign-in" ? "Sign in" : mode === "sign-up" ? "Create account" : "Confirm and sign in"}
      </Button>
      {mode === "sign-in" && (
        <Button type="button" variant="outline" onClick={() => signInWithGoogle().catch((e) => setError(e.message))}>
          Sign in with Google
        </Button>
      )}
      <p className="text-sm text-slate-600">
        {mode === "sign-in" && (
          <button type="button" className="font-semibold text-cyan-700" onClick={() => setMode("sign-up")}>
            First time? Create an account
          </button>
        )}
        {mode === "sign-up" && (
          <button type="button" className="font-semibold text-cyan-700" onClick={() => setMode("sign-in")}>
            Already have an account? Sign in
          </button>
        )}
        {mode === "verify" && (
          <button
            type="button"
            className="font-semibold text-cyan-700"
            onClick={() => attempt(async () => { await resendEmailCode(email); setInfo(`We sent a new code to ${email}.`); })}
          >
            Send a new code
          </button>
        )}
      </p>
    </form>
  );
}

function Editor({ post, onUpdated }: { post: ReviewPost; onUpdated: (p: ReviewPost) => void }) {
  const { toast } = useToast();
  const [title, setTitle] = useState(post.title);
  const [description, setDescription] = useState(post.description);
  const [slug, setSlug] = useState(post.slug);
  const [tags, setTags] = useState(post.tags.join(", "));
  const [body, setBody] = useState(post.body_md);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState(false);

  const dirty =
    title !== post.title || description !== post.description || slug !== post.slug || body !== post.body_md || tags !== post.tags.join(", ");
  const previewHtml = useMemo(() => (preview ? renderMarkdown(body) : ""), [preview, body]);

  const run = async (label: string, fn: () => Promise<{ post: ReviewPost }>) => {
    setBusy(true);
    try {
      const { post: updated } = await fn();
      onUpdated(updated);
      toast({ title: label });
    } catch (err) {
      toast({ title: "That didn't work", description: (err as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run("Changes saved", () =>
      api(`/api/blog/review/posts/${post.id}`, {
        method: "PATCH",
        body: JSON.stringify({
          title,
          description,
          slug,
          body_md: body,
          tags: tags.split(",").map((t) => t.trim()).filter(Boolean),
        }),
      }),
    );

  const decide = (decision: "publish" | "hold" | "reject" | "unpublish", label: string) =>
    run(label, () => api(`/api/blog/review/posts/${post.id}/decision`, { method: "POST", body: JSON.stringify({ decision, note }) }));

  const ai = post.checks.ai;
  const code = post.checks.code;
  const canPublish = post.status === "draft" || post.status === "held";

  return (
    <div className="grid gap-6 min-w-0">
      <section className={`rounded-xl border p-4 ${post.checks_passed ? "border-emerald-200 bg-emerald-50/50" : "border-amber-200 bg-amber-50/60"}`}>
        <p className="font-semibold flex items-center gap-2 text-slate-900">
          {post.checks_passed ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <AlertTriangle className="w-5 h-5 text-amber-600" />}
          {post.checks_passed ? "Checks passed" : "Checks found something to look at"}
        </p>
        {post.checks.error && <p className="text-sm text-red-700 mt-2">Check error: {post.checks.error}</p>}
        {ai && (
          <div className="mt-2 text-sm text-slate-700">
            <p>AI check: {ai.summary}</p>
            {ai.issues.length > 0 && (
              <ul className="mt-2 grid gap-1">
                {ai.issues.map((i, n) => (
                  <li key={n} className="flex gap-2">
                    <XCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                    <span><b>{i.claim}</b> — {i.problem}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
        {code && (
          <p className="text-sm text-slate-700 mt-2">
            Dates, amounts and form numbers compared with the source: {code.checked} checked
            {code.missing.length > 0 ? `, not found in the source: ${code.missing.map((m) => m.value).join(", ")}` : ", all found."}
          </p>
        )}
        <p className="text-sm mt-3">
          Source:{" "}
          <a href={post.source_url} target="_blank" rel="noopener" className="text-cyan-700 font-semibold underline inline-flex items-center gap-1">
            {post.source_title} <ExternalLink className="w-3.5 h-3.5" />
          </a>{" "}
          <span className="text-slate-500">({post.source_name})</span>
        </p>
        {post.review_note && <p className="text-sm text-slate-600 mt-2">Last note from {post.reviewed_by}: {post.review_note}</p>}
      </section>

      <div className="grid gap-4">
        <div className="grid gap-1.5">
          <Label htmlFor="post-title">Title</Label>
          <Input id="post-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="post-description">Description <span className="text-slate-400 font-normal">({description.length}/160 shown in Google)</span></Label>
          <Textarea id="post-description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={320} />
        </div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div className="grid gap-1.5">
            <Label htmlFor="post-slug">Address</Label>
            <div className="flex items-center gap-1 text-sm text-slate-500 min-w-0">
              <span className="shrink-0">/blog/</span>
              <Input id="post-slug" value={slug} onChange={(e) => setSlug(e.target.value)} disabled={post.status === "published"} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="post-tags">Tags (comma separated)</Label>
            <Input id="post-tags" value={tags} onChange={(e) => setTags(e.target.value)} />
          </div>
        </div>
        <div className="grid gap-1.5">
          <div className="flex items-center justify-between">
            <Label htmlFor="post-body">Article (Markdown)</Label>
            <button type="button" className="text-sm font-semibold text-cyan-700" onClick={() => setPreview((p) => !p)}>
              {preview ? "Edit" : "Preview"}
            </button>
          </div>
          {preview ? (
            <div className="prose prose-slate max-w-none border border-slate-200 rounded-md p-5" dangerouslySetInnerHTML={{ __html: previewHtml }} />
          ) : (
            <Textarea id="post-body" rows={22} className="font-mono text-sm" value={body} onChange={(e) => setBody(e.target.value)} />
          )}
        </div>
        <p className="text-xs text-slate-500">Disclaimer shown under the post: {post.disclaimer}</p>
      </div>

      <div className="grid gap-3 border-t border-slate-100 pt-5">
        <div className="grid gap-1.5">
          <Label htmlFor="post-note">Note (required to hold or reject)</Label>
          <Input id="post-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Check the deadline against the IRS page" />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="outline" disabled={busy || !dirty} onClick={save}>Save changes</Button>
          {canPublish && (
            <Button
              disabled={busy || dirty}
              title={dirty ? "Save your changes first" : undefined}
              className="bg-emerald-600 hover:bg-emerald-700"
              onClick={() => decide("publish", "Published")}
            >
              Approve and publish
            </Button>
          )}
          {post.status !== "held" && post.status !== "rejected" && (
            <Button variant="outline" disabled={busy} onClick={() => decide(post.status === "published" ? "unpublish" : "hold", post.status === "published" ? "Unpublished" : "Held")}>
              {post.status === "published" ? "Unpublish" : "Hold"}
            </Button>
          )}
          {post.status !== "rejected" && post.status !== "published" && (
            <Button variant="outline" disabled={busy} className="text-red-700" onClick={() => decide("reject", "Rejected")}>
              Reject
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
