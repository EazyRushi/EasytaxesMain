// Private approval screen: a signed-in reviewer reads, edits, publishes, holds or rejects drafts.

import { useCallback, useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ExternalLink, LogOut, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { getJson } from "@/lib/blog-api";
import { postSources } from "@/lib/blog-html";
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
import { coverUrl, formatDate, renderMarkdown, withUtm, type PostImage, type PostStatus, type ReviewPost, type Topic, type TopicKind } from "@shared/blog";

type PostTab = "waiting" | "published" | "rejected";
type Tab = PostTab | "topics" | "basics";
const TAB_STATUSES: Record<PostTab, PostStatus[]> = {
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
  const [quota, setQuota] = useState<{ used: number; limit: number }>({ used: 0, limit: 2 });
  const [tab, setTab] = useState<Tab>("waiting");
  const [posts, setPosts] = useState<ReviewPost[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Blog review | Eazytaxes";
  }, []);

  const checkAccess = useCallback(async () => {
    if (!authConfigured()) return setPhase("signed-out");
    try {
      const me = await api<{ email: string; runs: Run[]; publishedToday: number; publishLimit: number }>("/api/blog/review/me");
      setQuota({ used: me.publishedToday, limit: me.publishLimit });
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
    if (tab === "topics" || tab === "basics") return;
    const { posts } = await api<{ posts: ReviewPost[] }>(`/api/blog/review/posts?status=${TAB_STATUSES[tab].join(",")}`);
    setPosts(posts);
    setSelectedId((id) => (id && posts.some((p) => p.id === id) ? id : posts[0]?.id ?? null));
  }, [tab]);

  useEffect(() => {
    if (phase === "ready") loadPosts().catch((e) => toast({ title: "Couldn't load posts", description: e.message, variant: "destructive" }));
  }, [phase, loadPosts, toast]);

  const selected = posts.find((p) => p.id === selectedId) ?? null;

  const onUpdated = (post: ReviewPost) => {
    if (post.status === "published") setQuota((q) => ({ ...q, used: q.used + 1 }));
    setPosts((list) => {
      const stillInTab = tab !== "topics" && tab !== "basics" && TAB_STATUSES[tab].includes(post.status);
      return stillInTab ? list.map((p) => (p.id === post.id ? post : p)) : list.filter((p) => p.id !== post.id);
    });
    if (tab === "topics" || tab === "basics" || !TAB_STATUSES[tab].includes(post.status)) setSelectedId(null);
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
        {(["waiting", "published", "rejected", "basics", "topics"] as Tab[]).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-full text-sm font-semibold transition ${
              tab === t ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
            }`}
          >
            {{ waiting: "Waiting for review", published: "Published", rejected: "Rejected", basics: "Basics", topics: "Topics" }[t]}
          </button>
        ))}
      </div>

      <p className="text-sm text-slate-600 mb-5">
        Published today: <b>{quota.used} of {quota.limit}</b>. The worker writes up to 8 drafts a day, news first and then evergreen
        topics from the Topics list; approve the best, up to {quota.limit} a day.
      </p>

      {tab === "topics" ? (
        <TopicsPanel />
      ) : tab === "basics" ? (
        <BasicsPanel />
      ) : (
      <div className="grid lg:grid-cols-[260px_minmax(0,1fr)] gap-6 items-start">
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
                <span className="ml-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">{p.topic_id ? "Evergreen" : "News"}</span>
                <span className="block font-semibold text-slate-900 mt-2 leading-snug">{p.title}</span>
                <span className="block text-xs text-slate-500 mt-1">
                  {p.source_name} · {formatDate(p.created_at)}
                </span>
              </button>
            </li>
          ))}
        </ul>

        {selected ? (
          <Editor key={selected.id + selected.updated_at} post={selected} onUpdated={onUpdated} limitReached={quota.used >= quota.limit} />
        ) : (
          posts.length > 0 && <p className="text-slate-500">Choose a post to review.</p>
        )}
      </div>
      )}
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

const KIND_LABEL: Record<string, string> = {
  date: "Date",
  amount: "Amount",
  percent: "Percent",
  form: "Form",
  section: "Code section",
  citation: "IRS citation",
};

interface HistoryEntry {
  action: string;
  actor: string;
  note: string | null;
  at: string;
}

function Editor({ post, onUpdated, limitReached }: { post: ReviewPost; onUpdated: (p: ReviewPost) => void; limitReached: boolean }) {
  const { toast } = useToast();
  const [title, setTitle] = useState(post.title);
  const [description, setDescription] = useState(post.description);
  const [slug, setSlug] = useState(post.slug);
  const [tags, setTags] = useState(post.tags.join(", "));
  const [body, setBody] = useState(post.body_md);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [history, setHistory] = useState<HistoryEntry[]>([]);

  useEffect(() => {
    api<{ history: HistoryEntry[] }>(`/api/blog/review/posts/${post.id}`)
      .then((d) => setHistory(d.history))
      .catch(() => setHistory([]));
  }, [post.id, post.updated_at]);

  const dirty =
    title !== post.title || description !== post.description || slug !== post.slug || body !== post.body_md || tags !== post.tags.join(", ");
  const previewHtml = useMemo(() => renderMarkdown(body), [body]);

  const run = async (label: string, fn: () => Promise<{ post: ReviewPost }>) => {
    setBusy(true);
    try {
      const { post: updated } = await fn();
      onUpdated(updated);
      setNote("");
      toast({ title: label });
    } catch (err) {
      toast({ title: "That didn't work", description: (err as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run("Edits saved", () =>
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
    ).then(() => setEditing(false));

  const decide = (decision: "publish" | "hold" | "reject" | "unpublish", label: string) =>
    run(label, () => api(`/api/blog/review/posts/${post.id}/decision`, { method: "POST", body: JSON.stringify({ decision, note }) }));

  const ai = post.checks.ai;
  const facts = post.checks.code?.facts ?? [];
  const missing = post.checks.code?.missing ?? [];
  const unverified = post.checks.unverified_edits ?? [];
  const canPublish = post.status === "draft" || post.status === "held";
  const needsNote = !post.checks_passed;

  return (
    <div className="grid xl:grid-cols-[minmax(0,1fr)_400px] gap-6 items-start">
      {/* Left: the draft */}
      <section className="grid gap-4 min-w-0">
        <div className="flex items-center justify-between gap-3">
          <span className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${STATUS_STYLE[post.status]}`}>{post.status}</span>
          <button type="button" className="text-sm font-semibold text-cyan-700" onClick={() => setEditing((e) => !e)}>
            {editing ? "Show preview" : "Edit"}
          </button>
        </div>

        {editing ? (
          <div className="grid gap-4">
            <div className="grid gap-1.5">
              <Label htmlFor="post-title">Title</Label>
              <Input id="post-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="post-description">
                Description <span className="text-slate-400 font-normal">({description.length}/160 shown in Google)</span>
              </Label>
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
              <Label htmlFor="post-body">Article (Markdown)</Label>
              <Textarea id="post-body" rows={24} className="font-mono text-sm" value={body} onChange={(e) => setBody(e.target.value)} />
            </div>
            <div className="flex gap-3">
              <Button disabled={busy || !dirty} onClick={save}>Save edits</Button>
              <Button variant="outline" disabled={busy} onClick={() => { setTitle(post.title); setDescription(post.description); setSlug(post.slug); setTags(post.tags.join(", ")); setBody(post.body_md); setEditing(false); }}>
                Discard
              </Button>
            </div>
            <p className="text-xs text-slate-500">New dates, amounts, forms or sections you add are flagged as unverified until checked against the source.</p>
          </div>
        ) : (
          <article className="border border-slate-200 rounded-xl p-6">
            <h2 className="text-2xl font-black text-slate-900 leading-tight">{title}</h2>
            <p className="text-slate-600 mt-2">{description}</p>
            <div className="prose prose-slate max-w-none mt-6" dangerouslySetInnerHTML={{ __html: previewHtml }} />
            <p className="text-xs text-slate-500 mt-6 border-t border-slate-100 pt-4">{post.disclaimer}</p>
          </article>
        )}
      </section>

      {/* Right: source, quotes, checks and decision */}
      <aside className="grid gap-4 xl:sticky xl:top-6 min-w-0">
        <PhotoCard post={post} busy={busy} onSave={(image, downloadLocation) =>
          run(image ? "Photo updated" : "Photo removed", () =>
            api(`/api/blog/review/posts/${post.id}`, { method: "PATCH", body: JSON.stringify({ image, download_location: downloadLocation }) }),
          )
        } />
        <div className="rounded-xl border border-slate-200 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {postSources(post).length > 1 ? "Official sources" : "Official source"}
          </p>
          {postSources(post).map((src) => (
            <a key={src.url} href={src.url} target="_blank" rel="noopener" className="mt-1 text-cyan-700 font-semibold underline flex items-start gap-1 break-words">
              {src.title} <ExternalLink className="w-3.5 h-3.5 mt-1 shrink-0" />
            </a>
          ))}
          <p className="text-sm text-slate-500">{post.source_name}</p>
        </div>

        <div className={`rounded-xl border p-4 ${post.checks_passed ? "border-emerald-200 bg-emerald-50/50" : "border-amber-200 bg-amber-50/60"}`}>
          <p className="font-semibold flex items-center gap-2 text-slate-900">
            {post.checks_passed ? <CheckCircle2 className="w-5 h-5 text-emerald-600" /> : <AlertTriangle className="w-5 h-5 text-amber-600" />}
            {post.checks_passed ? "Every fact matches a source quote" : "Held: some facts need checking"}
          </p>
          {post.checks.error && <p className="text-sm text-red-700 mt-2">Check error: {post.checks.error}</p>}
          {ai && <p className="text-sm text-slate-700 mt-2">AI check ({ai.verdict}): {ai.summary}</p>}
          {ai && ai.issues.length > 0 && (
            <ul className="mt-2 grid gap-1 text-sm">
              {ai.issues.map((i, n) => (
                <li key={n} className="flex gap-2">
                  <XCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                  <span><b>{i.claim}</b> — {i.problem}</span>
                </li>
              ))}
            </ul>
          )}
          {(post.checks.quality?.weak_phrases.length ?? 0) > 0 && (
            <div className="text-sm text-amber-800 mt-2">
              <p className="font-semibold">Wording that suggests the full source wasn't used:</p>
              <ul className="list-disc ml-5">{post.checks.quality!.weak_phrases.map((w, n) => <li key={n}>“{w}”</li>)}</ul>
            </div>
          )}
          {(post.checks.quality?.missing_essentials.length ?? 0) > 0 && (
            <p className="text-sm text-amber-800 mt-2">This rule change doesn't say: {post.checks.quality!.missing_essentials.join(", ")}.</p>
          )}
          {post.kind === "basics" && post.checks.basics && (
            <p className="text-sm text-slate-700 mt-2">Written and fact-checked by the editorial team on {post.checks.basics.facts_checked}.</p>
          )}
          {unverified.length > 0 && (
            <p className="text-sm text-amber-800 mt-2">Added in edits, not verified: {unverified.map((f) => f.value).join(", ")}</p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <p className="font-semibold text-slate-900">
            Facts and source quotes <span className="text-slate-500 font-normal">({facts.length - missing.length}/{facts.length} matched)</span>
          </p>
          {facts.length === 0 && <p className="text-sm text-slate-500 mt-2">No dates, amounts, forms or code sections in this draft.</p>}
          <ul className="mt-3 grid gap-3 max-h-[28rem] overflow-y-auto pr-1">
            {facts.map((f, n) => (
              <li key={n} className="text-sm">
                <p className="flex items-center gap-2">
                  {f.quote ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <XCircle className="w-4 h-4 text-red-600 shrink-0" />}
                  <span className="text-slate-500">{KIND_LABEL[f.kind] ?? f.kind}</span>
                  <b className="text-slate-900">{f.value}</b>
                </p>
                {f.quote ? (
                  <blockquote className="mt-1 ml-6 border-l-2 border-slate-200 pl-3 text-slate-600 italic break-words">“{f.quote}”</blockquote>
                ) : (
                  <p className="mt-1 ml-6 text-red-700">Not found in the source. Check it before approving.</p>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 p-4 grid gap-3">
          <div className="grid gap-1.5">
            <Label htmlFor="post-note">
              Note {needsNote ? "(required: confirm you checked the flagged facts)" : "(required to reject)"}
            </Label>
            <Input id="post-note" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Deadline checked against the FinCEN order" />
          </div>
          <div className="flex flex-wrap gap-2">
            {canPublish && (
              <Button
                disabled={busy || dirty || limitReached || (needsNote && !note.trim())}
                title={dirty ? "Save your edits first" : limitReached ? "Today's publishing limit is reached" : undefined}
                className="bg-emerald-600 hover:bg-emerald-700"
                onClick={() => decide("publish", "Approved and published")}
              >
                Approve
              </Button>
            )}
            {!editing && post.status !== "rejected" && (
              <Button variant="outline" disabled={busy} onClick={() => setEditing(true)}>Edit</Button>
            )}
            {post.status !== "rejected" && post.status !== "published" && (
              <Button variant="outline" disabled={busy || !note.trim()} className="text-red-700" onClick={() => decide("reject", "Rejected")}>
                Reject
              </Button>
            )}
            {post.status === "draft" && (
              <Button variant="ghost" disabled={busy || !note.trim()} onClick={() => decide("hold", "Held")}>Hold</Button>
            )}
            {post.status === "published" && (
              <Button variant="outline" disabled={busy} onClick={() => decide("unpublish", "Unpublished")}>Unpublish</Button>
            )}
          </div>
          {limitReached && canPublish && <p className="text-xs text-slate-500">Today's limit is reached. This draft can be approved tomorrow.</p>}
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <p className="font-semibold text-slate-900">History</p>
          <ul className="mt-2 grid gap-1.5 text-sm text-slate-600">
            {history.map((h, n) => (
              <li key={n}>
                <b className="text-slate-800 capitalize">{h.action}</b> by {h.actor} · {new Date(h.at).toLocaleString()}
                {h.note && <span className="block text-slate-500">“{h.note}”</span>}
              </li>
            ))}
            {history.length === 0 && <li>No actions yet.</li>}
          </ul>
        </div>
      </aside>
    </div>
  );
}

const KIND_HELP: Record<TopicKind, string> = {
  term: "Explain a term (e.g. What is a disregarded entity?)",
  problem: "A reader's problem (e.g. Got a CP2000 notice?)",
  solution: "A how-to (e.g. How to get an EIN as a non-resident)",
  comparison: "Compare options (e.g. LLC vs C-corp)",
};

/** Evergreen topic queue: the worker writes the highest-priority queued topics when news doesn't fill the day. */
function TopicsPanel() {
  const { toast } = useToast();
  const [topics, setTopics] = useState<Topic[]>([]);
  const [kind, setKind] = useState<TopicKind>("term");
  const [title, setTitle] = useState("");
  const [angle, setAngle] = useState("");
  const [urls, setUrls] = useState("");
  const [priority, setPriority] = useState(60);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api<{ topics: Topic[] }>("/api/blog/review/topics")
      .then((d) => setTopics(d.topics))
      .catch((e) => toast({ title: "Couldn't load topics", description: e.message, variant: "destructive" }));
  }, [toast]);

  const call = async (label: string, fn: () => Promise<{ topics: Topic[] }>) => {
    setBusy(true);
    try {
      setTopics((await fn()).topics);
      toast({ title: label });
      return true;
    } catch (err) {
      toast({ title: "That didn't work", description: (err as Error).message, variant: "destructive" });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await call("Topic added", () =>
      api("/api/blog/review/topics", {
        method: "POST",
        body: JSON.stringify({ kind, title, angle, priority, source_urls: urls.split(/\s+/).filter(Boolean) }),
      }),
    );
    if (ok) {
      setTitle("");
      setAngle("");
      setUrls("");
    }
  };

  const queued = topics.filter((t) => t.status === "queued").length;

  return (
    <div className="grid lg:grid-cols-[minmax(0,1fr)_380px] gap-6 items-start">
      <section className="min-w-0">
        <p className="text-sm text-slate-600 mb-3">
          <b>{queued}</b> topics queued. Each day the worker writes the highest-priority ones to fill the slots news leaves empty.
        </p>
        <div className="border border-slate-200 rounded-xl overflow-x-auto">
          <table className="w-full text-sm min-w-[640px]">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="p-3">Topic</th>
                <th className="p-3">Type</th>
                <th className="p-3">Priority</th>
                <th className="p-3">Status</th>
                <th className="p-3"></th>
              </tr>
            </thead>
            <tbody>
              {topics.map((t) => (
                <tr key={t.id} className="border-t border-slate-100 align-top">
                  <td className="p-3">
                    <p className="font-semibold text-slate-900">{t.title}</p>
                    <p className="text-xs text-slate-500 mt-0.5 break-all">{t.source_urls.join(" · ")}</p>
                    {t.note && <p className="text-xs text-amber-700 mt-0.5">{t.note}</p>}
                  </td>
                  <td className="p-3 capitalize">{t.kind}</td>
                  <td className="p-3 tabular-nums">{t.priority}</td>
                  <td className="p-3 capitalize">{t.status}</td>
                  <td className="p-3 text-right whitespace-nowrap">
                    {t.status === "queued" ? (
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => call("Topic retired", () => api(`/api/blog/review/topics/${t.id}`, { method: "PATCH", body: JSON.stringify({ status: "retired" }) }))}>
                        Retire
                      </Button>
                    ) : (
                      <Button size="sm" variant="ghost" disabled={busy} onClick={() => call("Topic queued again", () => api(`/api/blog/review/topics/${t.id}`, { method: "PATCH", body: JSON.stringify({ status: "queued" }) }))}>
                        Queue again
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {topics.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-5 text-slate-500">No topics yet. Add the first one with the form.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <form onSubmit={add} className="rounded-xl border border-slate-200 p-4 grid gap-3 lg:sticky lg:top-6 min-w-0 [&>*]:min-w-0">
        <p className="font-semibold text-slate-900">Add a topic</p>
        <div className="grid gap-1.5">
          <Label htmlFor="topic-kind">Type</Label>
          <select id="topic-kind" value={kind} onChange={(e) => setKind(e.target.value as TopicKind)} className="h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm">
            {(Object.keys(KIND_HELP) as TopicKind[]).map((k) => (
              <option key={k} value={k}>{KIND_HELP[k]}</option>
            ))}
          </select>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="topic-title">Title</Label>
          <Input id="topic-title" required minLength={8} maxLength={160} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="What is Form 5472 and who must file it?" />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="topic-angle">What it should cover (optional)</Label>
          <Textarea id="topic-angle" rows={2} value={angle} onChange={(e) => setAngle(e.target.value)} />
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="topic-urls">Official source links (1–3, one per line)</Label>
          <Textarea id="topic-urls" rows={3} required value={urls} onChange={(e) => setUrls(e.target.value)} placeholder="https://www.irs.gov/instructions/i5472" />
          <p className="text-xs text-slate-500">Only government sources (irs.gov, fincen.gov, ssa.gov, ftb.ca.gov, …) or Cornell's U.S. Code.</p>
        </div>
        <div className="grid gap-1.5">
          <Label htmlFor="topic-priority">Priority (1–100, higher is written sooner)</Label>
          <Input id="topic-priority" type="number" min={1} max={100} value={priority} onChange={(e) => setPriority(Number(e.target.value))} />
        </div>
        <Button type="submit" disabled={busy}>Add topic</Button>
      </form>
    </div>
  );
}

interface PhotoResult extends PostImage {
  download_location: string;
}

/** Cover preview plus the article photo, with an Unsplash search to change it. */
function PhotoCard({ post, busy, onSave }: { post: ReviewPost; busy: boolean; onSave: (image: PostImage | null, downloadLocation?: string) => void }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState(() => post.title.replace(/[^\w\s]/g, " ").split(/\s+/).filter((w) => w.length > 3).slice(0, 3).join(" "));
  const [results, setResults] = useState<PhotoResult[]>([]);
  const [error, setError] = useState("");
  const [searching, setSearching] = useState(false);

  const search = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSearching(true);
    setError("");
    try {
      setResults((await api<{ photos: PhotoResult[] }>(`/api/blog/review/photos?q=${encodeURIComponent(query)}`)).photos);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="rounded-xl border border-slate-200 p-4 grid gap-3">
      <p className="font-semibold text-slate-900">Images</p>
      <div>
        <p className="text-xs text-slate-500 mb-1">Cover (social preview, made automatically)</p>
        <img src={coverUrl(post.id)} alt="" width={1200} height={630} className="w-full rounded-lg border border-slate-100" />
      </div>
      <div>
        <p className="text-xs text-slate-500 mb-1">Photo in the article</p>
        {post.image ? (
          <>
            <img src={post.image.thumb} alt={post.image.alt} width={640} height={360} className="w-full rounded-lg aspect-video object-cover" />
            <p className="text-xs text-slate-500 mt-1">
              Photo by <a href={withUtm(post.image.author_url)} target="_blank" rel="noopener" className="underline">{post.image.author}</a> on Unsplash
            </p>
          </>
        ) : (
          <p className="text-sm text-slate-500">No photo. The article shows the cover only.</p>
        )}
        <div className="flex gap-2 mt-2">
          <Button size="sm" variant="outline" disabled={busy} onClick={() => setOpen((o) => !o)}>{open ? "Close" : "Change photo"}</Button>
          {post.image && <Button size="sm" variant="ghost" disabled={busy} onClick={() => onSave(null)}>Remove photo</Button>}
        </div>
      </div>
      {open && (
        <div className="grid gap-2">
          <form onSubmit={search} className="flex gap-2">
            <Input aria-label="Photo search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="e.g. tax documents desk" />
            <Button type="submit" size="sm" disabled={searching}>{searching ? "…" : "Search"}</Button>
          </form>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="grid grid-cols-2 gap-2 max-h-80 overflow-y-auto">
            {results.map((p) => (
              <button
                key={p.id}
                type="button"
                disabled={busy}
                title={`Use this photo by ${p.author}`}
                onClick={() => { onSave({ id: p.id, url: p.url, thumb: p.thumb, alt: p.alt, author: p.author, author_url: p.author_url, page_url: p.page_url }, p.download_location); setOpen(false); }}
                className="rounded-md overflow-hidden border border-slate-200 hover:ring-2 hover:ring-cyan-400 focus-visible:ring-2 focus-visible:ring-cyan-500"
              >
                <img src={p.thumb} alt={p.alt} width={320} height={180} loading="lazy" className="w-full aspect-video object-cover" />
              </button>
            ))}
          </div>
          {results.length > 0 && <p className="text-xs text-slate-500">Photos from Unsplash. The photographer is credited under the photo automatically.</p>}
        </div>
      )}
    </div>
  );
}

/** Basics pages: permanent guides from the editorial team. Approve one at a time or all at once. */
function BasicsPanel() {
  const { toast } = useToast();
  const [posts, setPosts] = useState<ReviewPost[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    api<{ posts: ReviewPost[] }>("/api/blog/review/basics")
      .then((d) => setPosts(d.posts))
      .catch((e) => toast({ title: "Couldn't load basics pages", description: e.message, variant: "destructive" }));
  }, [toast]);
  useEffect(load, [load]);

  const waiting = posts.filter((p) => p.status === "draft" || p.status === "held");
  const selected = posts.find((p) => p.id === selectedId) ?? null;

  const approveAll = async () => {
    setBusy(true);
    try {
      const d = await api<{ published: number; posts: ReviewPost[] }>("/api/blog/review/basics", { method: "POST", body: JSON.stringify({}) });
      setPosts(d.posts);
      toast({ title: `${d.published} basics pages published`, description: "An approval with your name and the time was recorded for each page." });
    } catch (err) {
      toast({ title: "That didn't work", description: (err as Error).message, variant: "destructive" });
    } finally {
      setBusy(false);
      setConfirming(false);
    }
  };

  return (
    <div className="grid gap-5">
      <div className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-700">
          <b>{posts.length - waiting.length}</b> of {posts.length} basics pages are live. Basics pages don't count towards the daily limit.
        </p>
        {waiting.length > 0 &&
          (confirming ? (
            <div className="flex items-center gap-2">
              <span className="text-sm text-slate-700">Publish all {waiting.length} with your approval recorded on each?</span>
              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" disabled={busy} onClick={approveAll}>Yes, publish all</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>Cancel</Button>
            </div>
          ) : (
            <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setConfirming(true)}>Approve all {waiting.length} waiting</Button>
          ))}
      </div>
      <div className="grid lg:grid-cols-[260px_minmax(0,1fr)] gap-6 items-start">
        <ul className="grid gap-2 max-h-[80vh] overflow-y-auto pr-1">
          {posts.map((p) => (
            <li key={p.id}>
              <button
                onClick={() => setSelectedId(p.id)}
                className={`w-full text-left rounded-xl border p-3 transition ${p.id === selectedId ? "border-cyan-400 bg-cyan-50/40" : "border-slate-200 hover:border-slate-300"}`}
              >
                <span className={`inline-block text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${STATUS_STYLE[p.status]}`}>{p.status}</span>
                <span className="block font-semibold text-slate-900 mt-1.5 leading-snug text-sm">{p.title}</span>
                <span className="block text-xs text-slate-500 mt-0.5">{p.meta.category}</span>
              </button>
            </li>
          ))}
        </ul>
        {selected ? (
          <Editor
            key={selected.id + selected.updated_at}
            post={selected}
            limitReached={false}
            onUpdated={(u) => setPosts((list) => list.map((p) => (p.id === u.id ? u : p)))}
          />
        ) : (
          <p className="text-slate-500">Choose a page to read or edit it, or approve all waiting pages at once.</p>
        )}
      </div>
    </div>
  );
}
