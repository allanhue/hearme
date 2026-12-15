"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError, Group, Post } from "../../lib/api";
import { Spinner } from "../../components/elements";
import { FollowButton, PostCard } from "../../components/community";

const MOODS = ["😞", "😕", "😐", "🙂", "😄"];

export default function CommunityPage() {
  const [tab, setTab] = useState<"all" | "following">("all");
  const [group, setGroup] = useState("");
  const [groups, setGroups] = useState<Group[]>([]);
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [postGroup, setPostGroup] = useState("general");
  const [mood, setMood] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [needsSupport, setNeedsSupport] = useState(false);

  useEffect(() => { api.listGroups().then(setGroups).catch(() => {}); }, []);

  useEffect(() => {
    let live = true;
    setLoading(true);
    setError("");
    api.listPosts({ feed: tab, group: group || undefined })
      .then(d => live && setPosts(d))
      .catch(e => live && setError(e instanceof ApiError ? e.message : "Could not load posts"))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
  }, [tab, group, reload]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setFormError("");
    try {
      const created = await api.createPost({
        title: title.trim(), body: body.trim(), group: postGroup, mood: mood ?? undefined,
      });
      setNeedsSupport(created.needs_support);
      setTitle(""); setBody(""); setMood(null);
      setReload(r => r + 1);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not post. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="space-y-5">
        <form onSubmit={submit} className="card space-y-3">
          <input className="input" placeholder="Share something with the community" maxLength={140}
            value={title} onChange={e => setTitle(e.target.value)} aria-label="Post title" required />
          <textarea className="input" rows={3} maxLength={5000} placeholder="Say more (optional). Any language you like."
            value={body} onChange={e => setBody(e.target.value)} aria-label="Post body" />
          <div className="flex flex-wrap items-center gap-3">
            <select className="input !w-auto" value={postGroup} onChange={e => setPostGroup(e.target.value)} aria-label="Group">
              {groups.map(g => <option key={g.slug} value={g.slug}>{g.name}</option>)}
            </select>
            <span className="flex items-center gap-1" role="group" aria-label="Mood (optional)">
              {MOODS.map((m, i) => (
                <button key={m} type="button" aria-pressed={mood === i + 1} onClick={() => setMood(mood === i + 1 ? null : i + 1)}
                  className="rounded-lg px-1.5 py-0.5 text-xl" style={{ opacity: mood === null || mood === i + 1 ? 1 : 0.35 }}>
                  {m}
                </button>
              ))}
            </span>
            <button className="btn ml-auto" disabled={busy || !title.trim()}>
              {busy ? <Spinner size={16} /> : "Post"}
            </button>
          </div>
          {formError && <p role="alert" className="text-sm text-rose-600">{formError}</p>}
        </form>

        {needsSupport && (
          <p className="card text-sm">
            Thank you for sharing that. If it's feeling heavy, you can{" "}
            <Link href="/ui/crisis" className="font-semibold underline">talk to someone now</Link>.
          </p>
        )}

        <div className="flex gap-2">
          {(["all", "following"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} aria-pressed={tab === t}
              className="rounded-full border px-4 py-1.5 text-sm font-semibold capitalize"
              style={tab === t ? { background: "var(--brand)", color: "#fff", borderColor: "var(--brand)" } : { borderColor: "var(--border)" }}>
              {t}
            </button>
          ))}
        </div>

        {loading ? <Spinner /> : error ? (
          <p className="card text-sm" style={{ color: "var(--muted)" }}>{error}</p>
        ) : posts.length === 0 ? (
          <p className="card text-sm" style={{ color: "var(--muted)" }}>
            {tab === "following" ? "Follow groups or people to see their posts here." : "No posts yet. Be the first to share."}
          </p>
        ) : (
          <div className="space-y-4">
            {posts.map(p => (
              <PostCard key={p.id} post={p} onDeleted={id => setPosts(list => list.filter(x => x.id !== id))} />
            ))}
          </div>
        )}
      </div>

      <aside className="space-y-3 lg:sticky lg:top-24 lg:self-start">
        <div className="card space-y-3">
          <h2 className="font-semibold">Groups</h2>
          <button onClick={() => setGroup("")} className="block w-full text-left text-sm font-medium"
            style={{ color: group === "" ? "var(--brand)" : "var(--text)" }}>All groups</button>
          {groups.map(g => (
            <div key={g.slug} className="flex items-center justify-between gap-2">
              <button onClick={() => setGroup(g.slug)} className="min-w-0 text-left text-sm"
                style={{ color: group === g.slug ? "var(--brand)" : "var(--text)" }} title={g.description}>
                {g.name}
              </button>
              <FollowButton kind="group" id={g.slug} initial={g.following} />
            </div>
          ))}
        </div>
        <p className="text-xs" style={{ color: "var(--muted)" }}>
          You only see members in your own age group. Never share phone numbers or personal details.
        </p>
      </aside>
    </div>
  );
}