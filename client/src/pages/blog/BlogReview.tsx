// Private approval screen ("Editorial desk"): a signed-in reviewer reads, edits, publishes, holds or
// rejects drafts, manages basics pages and evergreen topics.

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  CalendarClock,
  Clock,
  ExternalLink,
  FileText,
  History as HistoryIcon,
  Image as ImageIcon,
  Inbox,
  ListTodo,
  LogOut,
  Quote,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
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
import { PUBLISH_SLOTS_ET, coverUrl, formatDate, renderMarkdown, withUtm, type PostImage, type PostStatus, type ReviewPost, type Topic, type TopicKind } from "@shared/blog";

type PostTab = "waiting" | "scheduled" | "published" | "rejected";
type Tab = PostTab | "topics" | "basics";
const TAB_STATUSES: Record<PostTab, PostStatus[]> = {
  waiting: ["draft", "held"],
  scheduled: ["approved"],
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

type Counts = Record<"waiting" | "held" | "scheduled" | "published" | "rejected" | "basics_waiting" | "basics_total" | "topics_queued", number>;

async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getToken();
  if (!token) throw Object.assign(new Error("Please sign in."), { status: 401 });
  return getJson<T>(path, {
    ...init,
    headers: { ...(init.headers ?? {}), Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
}

const STATUS_STYLE: Record<PostStatus, string> = {
  draft: "bg-cyan-50 text-cyan-700 ring-1 ring-cyan-200",
  held: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  approved: "bg-violet-50 text-violet-700 ring-1 ring-violet-200",
  published: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  rejected: "bg-slate-100 text-slate-600 ring-1 ring-slate-200",
};
const STATUS_LABEL: Record<PostStatus, string> = { draft: "Ready", held: "Held", approved: "Scheduled", published: "Live", rejected: "Rejected" };

function StatusPill({ status }: { status: PostStatus }) {
  return <span className={`inline-flex items-center text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>;
}

/** Number of things a reviewer should look at before approving. */
function issueCount(p: ReviewPost) {
  const c = p.checks;
  return (
    (c.ai?.issues.length ?? 0) +
    (c.code?.missing.length ?? 0) +
    (c.quality?.weak_phrases.length ?? 0) +
    (c.quality?.missing_essentials.length ?? 0) +
    (c.unverified_edits?.length ?? 0) +
    (c.error ? 1 : 0)
  );
}

function CheckBadge({ post }: { post: ReviewPost }) {
  if (post.kind === "basics") return <span className="inline-flex items-center gap-1 text-xs text-slate-500"><ShieldCheck className="w-3.5 h-3.5" /> Editorial</span>;
  const n = issueCount(post);
  return post.checks_passed ? (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap"><CheckCircle2 className="w-3.5 h-3.5" /> Checks passed</span>
  ) : (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700"><AlertTriangle className="w-3.5 h-3.5" /> {n || 1} to check</span>
  );
}

function PostCard({ post, selected, onSelect }: { post: ReviewPost; selected: boolean; onSelect: () => void }) {
  const kind = post.kind === "basics" ? post.meta.category ?? "Basics" : post.topic_id ? "Evergreen" : "News";
  return (
    <button
      onClick={onSelect}
      aria-current={selected}
      className={`group w-full min-w-0 overflow-hidden text-left flex gap-3 rounded-xl border bg-white p-3 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
        selected ? "border-cyan-400 shadow-md shadow-cyan-500/10" : "border-slate-200 hover:border-slate-300 hover:shadow-sm"
      }`}
    >
      <img src={post.image?.thumb ?? coverUrl(post.id)} alt="" width={96} height={54} loading="lazy" className="w-24 h-[54px] shrink-0 rounded-md object-cover bg-slate-100" />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 min-w-0">
          <StatusPill status={post.status} />
          <span className="min-w-0 text-[11px] font-semibold uppercase tracking-wider text-slate-400 truncate">{kind === "US business, individual tax and assurance" ? "US business & individual" : kind}</span>
        </span>
        <span className="block font-semibold text-slate-900 mt-1 leading-snug text-sm line-clamp-2">{post.title}</span>
        <span className="mt-1 flex items-center justify-between gap-2">
          <CheckBadge post={post} />
          <span className="text-[11px] text-slate-400 shrink-0">{formatDate(post.created_at)}</span>
        </span>
      </span>
    </button>
  );
}

const NAV: { tab: Tab; label: string; icon: typeof Inbox; count: (c: Counts) => number | null }[] = [
  { tab: "waiting", label: "Waiting for review", icon: Inbox, count: (c) => c.waiting },
  { tab: "scheduled", label: "Scheduled", icon: CalendarClock, count: (c) => c.scheduled },
  { tab: "published", label: "Published", icon: CheckCircle2, count: (c) => c.published },
  { tab: "rejected", label: "Rejected", icon: XCircle, count: (c) => c.rejected },
  { tab: "basics", label: "Basics pages", icon: BookOpen, count: (c) => (c.basics_waiting ? c.basics_waiting : null) },
  { tab: "topics", label: "Topics", icon: ListTodo, count: (c) => c.topics_queued },
];

export default function BlogReview() {
  const { toast } = useToast();
  const [phase, setPhase] = useState<"loading" | "signed-out" | "not-reviewer" | "ready">("loading");
  const [reviewer, setReviewer] = useState("");
  const [runs, setRuns] = useState<Run[]>([]);
  const [counts, setCounts] = useState<Counts | null>(null);
  const [quota, setQuota] = useState<{ used: number; limit: number }>({ used: 0, limit: 5 });
  const [tab, setTab] = useState<Tab>("waiting");
  const [posts, setPosts] = useState<ReviewPost[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "news" | "evergreen" | "held">("all");

  useEffect(() => {
    document.title = "Editorial desk | Eazytaxes";
  }, []);

  const refreshMe = useCallback(async () => {
    const me = await api<{ email: string; runs: Run[]; publishedToday: number; publishLimit: number; counts: Counts }>("/api/blog/review/me");
    setQuota({ used: me.publishedToday, limit: me.publishLimit });
    setReviewer(me.email);
    setRuns(me.runs);
    setCounts(me.counts);
  }, []);

  const checkAccess = useCallback(async () => {
    if (!authConfigured()) return setPhase("signed-out");
    try {
      await refreshMe();
      setPhase("ready");
    } catch (err) {
      const status = (err as { status?: number }).status;
      setPhase(status === 403 ? "not-reviewer" : "signed-out");
    }
  }, [refreshMe]);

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

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => {
      if (filter === "news" && p.topic_id) return false;
      if (filter === "evergreen" && !p.topic_id) return false;
      if (filter === "held" && p.status !== "held") return false;
      return !q || p.title.toLowerCase().includes(q) || p.source_name.toLowerCase().includes(q);
    });
  }, [posts, query, filter]);

  const selected = posts.find((p) => p.id === selectedId) ?? null;

  const onUpdated = (post: ReviewPost) => {
    setPosts((list) => {
      const stillInTab = tab !== "topics" && tab !== "basics" && TAB_STATUSES[tab].includes(post.status);
      return stillInTab ? list.map((p) => (p.id === post.id ? post : p)) : list.filter((p) => p.id !== post.id);
    });
    if (tab === "topics" || tab === "basics" || !TAB_STATUSES[tab].includes(post.status)) setSelectedId(null);
    refreshMe().catch(() => undefined);
  };

  const doSignOut = () => signOut().then(() => setPhase("signed-out"));

  if (phase === "loading") return <CenteredShell><p className="text-slate-500">Checking your sign-in…</p></CenteredShell>;
  if (phase === "signed-out") return <CenteredShell><SignIn onSignedIn={checkAccess} /></CenteredShell>;
  if (phase === "not-reviewer") {
    return (
      <CenteredShell>
        <div className="max-w-md">
          <h1 className="text-2xl font-black text-slate-900">This account can't review posts</h1>
          <p className="text-slate-600 mt-2">Ask an admin to add your email to the reviewer list, then sign in again.</p>
          <Button className="mt-6" variant="outline" onClick={doSignOut}>Sign out</Button>
        </div>
      </CenteredShell>
    );
  }

  const lastRun = runs[0];
  const pct = Math.min(100, Math.round((quota.used / Math.max(1, quota.limit)) * 100));

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-slate-950 text-white">
        <div className="px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <a href="/" className="flex items-baseline gap-2 font-bold">
            <span>eazy<span className="text-[#3FB9CB]">taxes</span></span>
            <span className="text-slate-400 font-medium text-sm">Editorial desk</span>
          </a>
          <div className="flex items-center gap-3 text-sm">
            <span className="hidden sm:inline text-slate-300">{reviewer}</span>
            <button onClick={doSignOut} className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-slate-300 hover:text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400">
              <LogOut className="w-4 h-4" /> <span className="hidden sm:inline">Sign out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        {/* Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col gap-6 border-r border-slate-200 bg-white px-3 py-5 sticky top-14 h-[calc(100vh-3.5rem)]">
          <nav className="grid gap-1" aria-label="Sections">
            {NAV.map(({ tab: t, label, icon: Icon, count }) => {
              const n = counts ? count(counts) : null;
              const active = tab === t;
              return (
                <button
                  key={t}
                  onClick={() => { setTab(t); setSelectedId(null); }}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-500 ${
                    active ? "bg-cyan-50 text-cyan-800" : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
                  }`}
                >
                  <Icon className={`w-4 h-4 ${active ? "text-cyan-600" : "text-slate-400"}`} />
                  <span className="flex-1 text-left">{label}</span>
                  {n !== null && (
                    <span className={`min-w-6 text-center text-xs font-semibold tabular-nums rounded-full px-1.5 py-0.5 ${active ? "bg-cyan-600 text-white" : "bg-slate-100 text-slate-600"}`}>{n}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="rounded-xl border border-slate-200 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Published today</p>
            <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{quota.used}<span className="text-base font-semibold text-slate-400"> / {quota.limit}</span></p>
            <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden" role="progressbar" aria-valuenow={quota.used} aria-valuemin={0} aria-valuemax={quota.limit}>
              <div className={`h-full rounded-full ${quota.used >= quota.limit ? "bg-amber-500" : "bg-emerald-500"}`} style={{ width: `${pct}%` }} />
            </div>
            <p className="mt-2 text-xs text-slate-500">News and evergreen posts. Basics pages don't count.</p>
          </div>

          {lastRun && (
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Last worker run</p>
              <p className="mt-1 flex items-center gap-1.5 text-sm font-semibold text-slate-900">
                <span className={`w-2 h-2 rounded-full ${lastRun.status === "failed" ? "bg-red-500" : lastRun.status === "running" ? "bg-amber-400" : "bg-emerald-500"}`} />
                {lastRun.status === "failed" ? "Failed" : lastRun.status === "running" ? "Running" : "Completed"}
              </p>
              <p className="mt-1 text-xs text-slate-500 flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(lastRun.started_at).toLocaleString()}</p>
              <p className="mt-2 text-xs text-slate-600">
                {lastRun.status === "failed" ? `${lastRun.error ?? "Unknown error"}. Nothing was published.` : `${lastRun.items_found} news items · ${lastRun.drafts_created} drafts · ${lastRun.held} held`}
              </p>
            </div>
          )}
        </aside>

        {/* Main */}
        <main className="flex-1 min-w-0 px-4 sm:px-6 py-5">
          {/* Small screens: section tabs */}
          <nav className="lg:hidden -mx-4 px-4 mb-4 flex gap-2 overflow-x-auto" aria-label="Sections">
            {NAV.map(({ tab: t, label, count }) => (
              <button key={t} onClick={() => { setTab(t); setSelectedId(null); }} className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${tab === t ? "bg-slate-900 text-white" : "bg-white text-slate-600 border border-slate-200"}`}>
                {label}{counts && count(counts) !== null ? ` · ${count(counts)}` : ""}
              </button>
            ))}
          </nav>

          {tab === "topics" ? (
            <TopicsPanel />
          ) : tab === "basics" ? (
            <BasicsPanel onChanged={() => refreshMe().catch(() => undefined)} />
          ) : (
            <div className="grid lg:grid-cols-[340px_minmax(0,1fr)] gap-5 items-start">
              <section className="grid grid-cols-1 gap-3 min-w-0 lg:sticky lg:top-[4.75rem]" aria-label="Drafts">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <Input aria-label="Search drafts" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search titles or sources" className="pl-9 bg-white" />
                </div>
                {tab === "waiting" && (
                  <div className="flex gap-1.5 flex-wrap">
                    {(["all", "news", "evergreen", "held"] as const).map((f) => (
                      <button key={f} onClick={() => setFilter(f)} className={`rounded-full px-3 py-1 text-xs font-semibold capitalize transition ${filter === f ? "bg-slate-900 text-white" : "bg-white text-slate-600 border border-slate-200 hover:border-slate-300"}`}>
                        {f === "held" ? `Held${counts ? ` · ${counts.held}` : ""}` : f}
                      </button>
                    ))}
                  </div>
                )}
                {tab === "scheduled" && (
                  <p className="rounded-lg bg-violet-50 px-3 py-2 text-xs text-violet-900">
                    Approved posts publish on their own at {PUBLISH_SLOTS_ET.map((t) => t.replace(/^0/, "")).join(", ")} (US Eastern), one at a time,
                    oldest approval first, up to {quota.limit} a day. Use <b>Publish now</b> to skip the queue, or <b>Unschedule</b> to take one back.
                  </p>
                )}
                <ul className="grid grid-cols-1 gap-2 min-w-0 lg:max-h-[calc(100vh-14rem)] lg:overflow-y-auto lg:pr-1">
                  {visible.length === 0 && (
                    <li className="rounded-xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-500">
                      {posts.length === 0
                        ? tab === "waiting" ? "No drafts waiting. New drafts arrive after the daily run at 13:30 UTC." : tab === "scheduled" ? "Nothing scheduled. Approved drafts wait here until their slot." : "Nothing here yet."
                        : "No drafts match this search."}
                    </li>
                  )}
                  {visible.map((p) => (
                    <li key={p.id}><PostCard post={p} selected={p.id === selectedId} onSelect={() => setSelectedId(p.id)} /></li>
                  ))}
                </ul>
              </section>

              {selected ? (
                <Editor key={selected.id + selected.updated_at} post={selected} onUpdated={onUpdated} limitReached={quota.used >= quota.limit} />
              ) : (
                <div className="hidden lg:flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-24 text-slate-500">
                  <FileText className="w-8 h-8 text-slate-300" />
                  <p className="mt-3">{posts.length ? "Choose a draft to review." : "Nothing to review right now."}</p>
                </div>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

function CenteredShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-950 text-white">
        <div className="px-4 sm:px-6 h-14 flex items-center">
          <a href="/" className="flex items-baseline gap-2 font-bold">
            <span>eazy<span className="text-[#3FB9CB]">taxes</span></span>
            <span className="text-slate-400 font-medium text-sm">Editorial desk</span>
          </a>
        </div>
      </header>
      <main className="flex-1 flex items-start justify-center px-4 py-16">
        <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">{children}</div>
      </main>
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

  const decide = (decision: "publish" | "publish_now" | "unschedule" | "hold" | "reject" | "unpublish", label: string) =>
    run(label, () => api(`/api/blog/review/posts/${post.id}/decision`, { method: "POST", body: JSON.stringify({ decision, note }) }));

  const ai = post.checks.ai;
  const facts = post.checks.code?.facts ?? [];
  const missing = post.checks.code?.missing ?? [];
  const unverified = post.checks.unverified_edits ?? [];
  const canPublish = post.status === "draft" || post.status === "held";
  const needsNote = !post.checks_passed;

  const issues = issueCount(post);
  const [panel, setPanel] = useState<"checks" | "quotes" | "images" | "history">(post.checks_passed || post.kind === "basics" ? "quotes" : "checks");
  const matched = facts.length - missing.length;
  const sources = postSources(post).filter((s) => s.url);
  const publicUrl = post.kind === "basics" ? `/basics/${post.slug}` : `/blog/${post.slug}`;

  const PANELS: { id: typeof panel; label: string; icon: typeof Quote; badge?: string }[] = [
    { id: "checks", label: "Checks", icon: ShieldCheck, badge: post.kind === "basics" ? undefined : issues ? String(issues) : "✓" },
    { id: "quotes", label: "Sources", icon: Quote, badge: facts.length ? `${matched}/${facts.length}` : undefined },
    { id: "images", label: "Images", icon: ImageIcon },
    { id: "history", label: "History", icon: HistoryIcon, badge: history.length ? String(history.length) : undefined },
  ];

  return (
    <div className="grid gap-4 min-w-0">
      {/* Action bar: always visible while reading */}
      <div className="sticky top-14 z-20 -mx-4 sm:mx-0 px-4 sm:px-4 py-3 bg-white/95 backdrop-blur border-y sm:border sm:rounded-xl border-slate-200 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <StatusPill status={post.status} />
            <CheckBadge post={post} />
            {post.status === "published" && (
              <a href={publicUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 hover:underline">
                View live <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canPublish && post.kind === "basics" && (
              <Button
                disabled={busy || dirty}
                title={dirty ? "Save your edits first" : undefined}
                className="bg-emerald-600 hover:bg-emerald-700"
                onClick={() => decide("publish", "Approved and published")}
              >
                <CheckCircle2 className="w-4 h-4 mr-1.5" /> Approve
              </Button>
            )}
            {canPublish && post.kind !== "basics" && (
              <Button
                disabled={busy || dirty || (needsNote && !note.trim())}
                title={dirty ? "Save your edits first" : needsNote && !note.trim() ? "Add a note confirming you checked the flagged items" : "Approve it; it publishes by itself at the next free slot"}
                className="bg-emerald-600 hover:bg-emerald-700"
                onClick={() => decide("publish", "Approved and scheduled")}
              >
                <CalendarClock className="w-4 h-4 mr-1.5" /> Approve and schedule
              </Button>
            )}
            {(canPublish || post.status === "approved") && post.kind !== "basics" && (
              <Button
                variant="outline"
                disabled={busy || dirty || limitReached || (canPublish && needsNote && !note.trim())}
                title={limitReached ? "Today's publishing limit is reached" : "Publish straight away, skipping the queue"}
                onClick={() => decide("publish_now", "Published")}
              >
                Publish now
              </Button>
            )}
            {post.status === "approved" && (
              <Button variant="ghost" disabled={busy} onClick={() => decide("unschedule", "Unscheduled")}>Unschedule</Button>
            )}
            {post.status !== "rejected" && (
              <Button variant="outline" disabled={busy} onClick={() => setEditing((e) => !e)}>{editing ? "Preview" : "Edit"}</Button>
            )}
            {post.status !== "rejected" && post.status !== "published" && (
              <Button variant="outline" disabled={busy || !note.trim()} title={!note.trim() ? "Add a note saying why" : undefined} className="text-red-700 hover:text-red-800" onClick={() => decide("reject", "Rejected")}>
                Reject
              </Button>
            )}
            {post.status === "draft" && (
              <Button variant="ghost" disabled={busy || !note.trim()} title={!note.trim() ? "Add a note saying why" : undefined} onClick={() => decide("hold", "Held")}>Hold</Button>
            )}
            {post.status === "published" && (
              <Button variant="outline" disabled={busy} onClick={() => decide("unpublish", "Unpublished")}>Unpublish</Button>
            )}
          </div>
        </div>
        {post.status !== "rejected" && (
          <div className="mt-2.5 flex items-center gap-2">
            <Label htmlFor="post-note" className="sr-only">Note</Label>
            <Input
              id="post-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="h-9 text-sm"
              placeholder={needsNote ? "Note (required to approve): confirm you checked the flagged items" : "Note (required to reject or hold)"}
            />
          </div>
        )}
        {limitReached && canPublish && <p className="mt-2 text-xs text-amber-700">Today's limit of posts is reached. Approve this one tomorrow, or hold it.</p>}
      </div>

      <div className="grid xl:grid-cols-[minmax(0,1fr)_380px] gap-5 items-start">
        {/* The draft */}
        <section className="min-w-0">
          {editing ? (
            <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
              <div className="grid gap-1.5">
                <Label htmlFor="post-title">Title</Label>
                <Input id="post-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="post-description">
                  Description <span className={`font-normal ${description.length > 160 ? "text-amber-600" : "text-slate-400"}`}>({description.length}/160 shown in Google)</span>
                </Label>
                <Textarea id="post-description" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={320} />
              </div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div className="grid gap-1.5">
                  <Label htmlFor="post-slug">Address</Label>
                  <div className="flex items-center gap-1 text-sm text-slate-500 min-w-0">
                    <span className="shrink-0">/{post.kind === "basics" ? "basics" : "blog"}/</span>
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
                <Textarea id="post-body" rows={26} className="font-mono text-sm leading-relaxed" value={body} onChange={(e) => setBody(e.target.value)} />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button disabled={busy || !dirty} onClick={save}>Save edits</Button>
                <Button variant="outline" disabled={busy} onClick={() => { setTitle(post.title); setDescription(post.description); setSlug(post.slug); setTags(post.tags.join(", ")); setBody(post.body_md); setEditing(false); }}>
                  Discard
                </Button>
                <p className="text-xs text-slate-500">New dates, amounts, forms or sections you add are flagged until checked against the source.</p>
              </div>
            </div>
          ) : (
            <article className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
              <img src={post.image?.url ?? coverUrl(post.id)} alt={post.image?.alt ?? ""} width={1600} height={900} className="w-full aspect-[16/8] object-cover bg-slate-100" />
              <div className="p-5 sm:p-8">
                <p className="text-xs font-semibold uppercase tracking-widest text-cyan-700">
                  {post.kind === "basics" ? post.meta.category : `${post.topic_id ? "Evergreen" : "News"} · ${post.source_name}`}
                </p>
                <h2 className="mt-2 text-2xl sm:text-3xl font-black text-slate-900 leading-tight tracking-tight">{title}</h2>
                <p className="mt-3 text-slate-600 leading-relaxed">{description}</p>
                <div className="prose prose-slate max-w-none mt-6 prose-a:text-cyan-700 prose-headings:tracking-tight" dangerouslySetInnerHTML={{ __html: previewHtml }} />
                <p className="text-xs text-slate-500 mt-8 border-t border-slate-100 pt-4">{post.disclaimer}</p>
              </div>
            </article>
          )}
        </section>

        {/* Inspector */}
        <aside className="min-w-0 rounded-2xl border border-slate-200 bg-white xl:sticky xl:top-[11.5rem] overflow-hidden">
          <div className="grid grid-cols-4 border-b border-slate-200" role="tablist" aria-label="Review details">
            {PANELS.map(({ id, label, icon: Icon, badge }) => (
              <button
                key={id}
                role="tab"
                aria-selected={panel === id}
                onClick={() => setPanel(id)}
                className={`flex flex-col items-center gap-1 py-2.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-cyan-500 ${
                  panel === id ? "text-cyan-800 bg-cyan-50/60 shadow-[inset_0_-2px_0_#0891b2]" : "text-slate-500 hover:text-slate-800 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span className="flex items-center gap-1">
                  {label}
                  {badge && <span className={`rounded-full px-1.5 text-[10px] tabular-nums ${id === "checks" && issues ? "bg-amber-100 text-amber-800" : "bg-slate-100 text-slate-600"}`}>{badge}</span>}
                </span>
              </button>
            ))}
          </div>

          <div className="p-4 xl:max-h-[calc(100vh-16rem)] xl:overflow-y-auto">
            {panel === "checks" && (
              <div className="grid gap-3 text-sm">
                <div className={`rounded-xl p-3 ${post.checks_passed ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}>
                  <p className="font-semibold flex items-center gap-2">
                    {post.checks_passed ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
                    {post.kind === "basics" ? "Editorial guide" : post.checks_passed ? "Every check passed" : "Held: check these before approving"}
                  </p>
                  {post.kind === "basics" && post.checks.basics && <p className="mt-1">Written and fact-checked by the editorial team on {post.checks.basics.facts_checked}.</p>}
                </div>
                {post.checks.error && <p className="text-red-700">Check error: {post.checks.error}</p>}
                {ai && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">AI fact check · {ai.verdict}</p>
                    <p className="mt-1 text-slate-700">{ai.summary}</p>
                    {ai.issues.length > 0 && (
                      <ul className="mt-2 grid gap-2">
                        {ai.issues.map((i, n) => (
                          <li key={n} className="flex gap-2 rounded-lg border border-amber-200 bg-amber-50/50 p-2">
                            <XCircle className="w-4 h-4 text-amber-600 mt-0.5 shrink-0" />
                            <span><b>{i.claim}</b> — {i.problem}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
                {(post.checks.quality?.weak_phrases.length ?? 0) > 0 && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Wording that suggests the full source wasn't used</p>
                    <ul className="mt-1 grid gap-1">{post.checks.quality!.weak_phrases.map((w, n) => <li key={n} className="rounded-lg bg-amber-50/60 p-2 text-amber-900">“{w}”</li>)}</ul>
                  </div>
                )}
                {(post.checks.quality?.missing_essentials.length ?? 0) > 0 && (
                  <p className="rounded-lg bg-amber-50/60 p-2 text-amber-900">This rule change doesn't say: <b>{post.checks.quality!.missing_essentials.join(", ")}</b>.</p>
                )}
                {missing.length > 0 && (
                  <p className="rounded-lg bg-red-50 p-2 text-red-800">Not found in the source: <b>{missing.map((m) => m.value).join(", ")}</b>. See the Sources tab.</p>
                )}
                {unverified.length > 0 && (
                  <p className="rounded-lg bg-amber-50/60 p-2 text-amber-900">Added in edits, not verified: <b>{unverified.map((f) => f.value).join(", ")}</b></p>
                )}
                {post.checks_passed && post.kind !== "basics" && !ai?.issues.length && <p className="text-slate-500">No issues. Every date, amount, form and section matches a quoted source line.</p>}
              </div>
            )}

            {panel === "quotes" && (
              <div className="grid gap-4 text-sm">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">{sources.length > 1 ? "Official sources" : "Official source"}</p>
                  {sources.length === 0 && <p className="mt-1 text-slate-500">No official source listed.</p>}
                  <ul className="mt-1 grid gap-1">
                    {sources.map((src) => (
                      <li key={src.url}>
                        <a href={src.url} target="_blank" rel="noopener" className="text-cyan-700 font-semibold hover:underline inline-flex items-start gap-1 break-words">
                          {src.title} <ExternalLink className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
                {post.kind !== "basics" && (
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Facts and quotes · {matched}/{facts.length} matched</p>
                    {facts.length === 0 && <p className="mt-1 text-slate-500">No dates, amounts, forms or code sections in this draft.</p>}
                    <ul className="mt-2 grid gap-2.5">
                      {facts.map((f, n) => (
                        <li key={n} className={`rounded-lg border p-2.5 ${f.quote ? "border-slate-200" : "border-red-200 bg-red-50/50"}`}>
                          <p className="flex items-center gap-2">
                            {f.quote ? <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" /> : <XCircle className="w-4 h-4 text-red-600 shrink-0" />}
                            <span className="text-xs text-slate-500">{KIND_LABEL[f.kind] ?? f.kind}</span>
                            <b className="text-slate-900">{f.value}</b>
                          </p>
                          {f.quote ? (
                            <blockquote className="mt-1.5 border-l-2 border-cyan-200 pl-2.5 text-slate-600 italic break-words">“{f.quote}”</blockquote>
                          ) : (
                            <p className="mt-1.5 text-red-700">Not found in the source. Check it before approving.</p>
                          )}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {panel === "images" && (
              <PhotoCard
                post={post}
                busy={busy}
                onSave={(image, downloadLocation) =>
                  run(image ? "Photo updated" : "Photo removed", () =>
                    api(`/api/blog/review/posts/${post.id}`, { method: "PATCH", body: JSON.stringify({ image, download_location: downloadLocation }) }),
                  )
                }
              />
            )}

            {panel === "history" && (
              <ol className="relative grid gap-4 border-l border-slate-200 ml-1.5 text-sm">
                {history.map((h, n) => (
                  <li key={n} className="pl-4">
                    <span className="absolute -left-[5px] mt-1.5 w-2.5 h-2.5 rounded-full bg-cyan-500 ring-2 ring-white" />
                    <p><b className="text-slate-900 capitalize">{h.action}</b> <span className="text-slate-600">by {h.actor}</span></p>
                    <p className="text-xs text-slate-500">{new Date(h.at).toLocaleString()}</p>
                    {h.note && <p className="mt-1 text-slate-600">“{h.note}”</p>}
                  </li>
                ))}
                {history.length === 0 && <li className="pl-4 text-slate-500">No actions yet.</li>}
              </ol>
            )}
          </div>
        </aside>
      </div>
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
    <div className="grid gap-3">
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
function BasicsPanel({ onChanged }: { onChanged: () => void }) {
  const { toast } = useToast();
  const [posts, setPosts] = useState<ReviewPost[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [group, setGroup] = useState<"all" | "International tax" | "US business, individual tax and assurance">("all");

  const load = useCallback(() => {
    api<{ posts: ReviewPost[] }>("/api/blog/review/basics")
      .then((d) => setPosts(d.posts))
      .catch((e) => toast({ title: "Couldn't load basics pages", description: e.message, variant: "destructive" }));
  }, [toast]);
  useEffect(load, [load]);

  const waiting = posts.filter((p) => p.status === "draft" || p.status === "held");
  const live = posts.length - waiting.length;
  const shown = posts.filter((p) => group === "all" || p.meta.category === group);
  const selected = posts.find((p) => p.id === selectedId) ?? null;

  const approveAll = async () => {
    setBusy(true);
    try {
      const d = await api<{ published: number; posts: ReviewPost[] }>("/api/blog/review/basics", { method: "POST", body: JSON.stringify({}) });
      setPosts(d.posts);
      onChanged();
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
      <div className="rounded-2xl border border-slate-200 bg-white p-5 flex flex-wrap items-center gap-5">
        <div className="flex-1 min-w-[220px]">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Basics pages live</p>
          <p className="mt-1 text-2xl font-black text-slate-900 tabular-nums">{live}<span className="text-base font-semibold text-slate-400"> / {posts.length}</span></p>
          <div className="mt-2 h-2 rounded-full bg-slate-100 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-500" style={{ width: `${posts.length ? Math.round((live / posts.length) * 100) : 0}%` }} />
          </div>
          <p className="mt-2 text-xs text-slate-500">Permanent guides under /basics/. They don't count towards the daily limit.</p>
        </div>
        {waiting.length > 0 &&
          (confirming ? (
            <div className="flex flex-wrap items-center gap-2 rounded-xl bg-emerald-50 p-3">
              <span className="text-sm text-emerald-900">Publish all {waiting.length}, with your approval recorded on each?</span>
              <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" disabled={busy} onClick={approveAll}>{busy ? "Publishing…" : "Yes, publish all"}</Button>
              <Button size="sm" variant="ghost" disabled={busy} onClick={() => setConfirming(false)}>Cancel</Button>
            </div>
          ) : (
            <Button className="bg-emerald-600 hover:bg-emerald-700" onClick={() => setConfirming(true)}>
              <CheckCircle2 className="w-4 h-4 mr-1.5" /> Approve all {waiting.length} waiting
            </Button>
          ))}
      </div>

      <div className="grid lg:grid-cols-[340px_minmax(0,1fr)] gap-5 items-start">
        <section className="grid grid-cols-1 gap-3 min-w-0 lg:sticky lg:top-[4.75rem]">
          <div className="flex gap-1.5 flex-wrap">
            {(["all", "International tax", "US business, individual tax and assurance"] as const).map((g) => (
              <button key={g} onClick={() => setGroup(g)} className={`rounded-full px-3 py-1 text-xs font-semibold transition ${group === g ? "bg-slate-900 text-white" : "bg-white text-slate-600 border border-slate-200 hover:border-slate-300"}`}>
                {g === "all" ? `All · ${posts.length}` : g === "International tax" ? "International" : "US business & individual"}
              </button>
            ))}
          </div>
          <ul className="grid grid-cols-1 gap-2 min-w-0 lg:max-h-[calc(100vh-18rem)] lg:overflow-y-auto lg:pr-1">
            {shown.map((p) => (
              <li key={p.id}><PostCard post={p} selected={p.id === selectedId} onSelect={() => setSelectedId(p.id)} /></li>
            ))}
          </ul>
        </section>
        {selected ? (
          <Editor
            key={selected.id + selected.updated_at}
            post={selected}
            limitReached={false}
            onUpdated={(u) => { setPosts((list) => list.map((p) => (p.id === u.id ? u : p))); onChanged(); }}
          />
        ) : (
          <div className="hidden lg:flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white py-24 text-slate-500">
            <BookOpen className="w-8 h-8 text-slate-300" />
            <p className="mt-3">Choose a page to read or edit it, or approve all waiting pages at once.</p>
          </div>
        )}
      </div>
    </div>
  );
}
