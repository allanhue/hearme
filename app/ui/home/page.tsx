"use client";
import Link from "next/link";
import { Check, ChevronDown, Tag } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { api, ApiError, Group, Post } from "../../lib/api";
import { Spinner } from "../../components/elements";
import { FollowButton, PostCard } from "../../components/community";

const MOODS = [
  { value: 1, emoji: "😣", label: "Very low" },
  { value: 2, emoji: "😔", label: "Low" },
  { value: 3, emoji: "😐", label: "Okay" },
  { value: 4, emoji: "😊", label: "Good" },
  { value: 5, emoji: "🤩", label: "Great" },
];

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
  const [groupMenuOpen, setGroupMenuOpen] = useState(false);
  const [mood, setMood] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [needsSupport, setNeedsSupport] = useState(false);
  const groupPickerRef = useRef<HTMLDivElement>(null);
  const groupTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => { api.listGroups().then(setGroups).catch(() => {}); }, []);

  useEffect(() => {
    if (!groupMenuOpen) return;

    function onPointerDown(event: PointerEvent) {
      if (event.target instanceof Node && !groupPickerRef.current?.contains(event.target)) {
        setGroupMenuOpen(false);
      }
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setGroupMenuOpen(false);
        groupTriggerRef.current?.focus();
      }
    }

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [groupMenuOpen]);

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

  const selectedGroup = groups.find(g => g.slug === postGroup);

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[minmax(0,1fr)_16rem]">
      <div className="space-y-5">
        <form onSubmit={submit} className="card space-y-3">
          <input className="input" placeholder="Share something with the community" maxLength={140}
            value={title} onChange={e => setTitle(e.target.value)} aria-label="Post title" required />
          <textarea className="input" rows={3} maxLength={5000} placeholder="Say more (optional)."
            value={body} onChange={e => setBody(e.target.value)} aria-label="Post body" />
          <div className="flex flex-wrap items-center gap-3">
            <div ref={groupPickerRef} className="relative w-full sm:w-60">
              <button ref={groupTriggerRef} type="button" aria-expanded={groupMenuOpen}
                aria-controls="post-group-menu" aria-label={`Post to group: ${selectedGroup?.name ?? "General"}`}
                onClick={() => setGroupMenuOpen(open => !open)}
                className="flex w-full items-center gap-3 rounded-xl border px-3 py-2 text-left shadow-sm transition-colors"
                style={{
                  background: "var(--surface)",
                  borderColor: groupMenuOpen ? "var(--brand)" : "var(--border)",
                }}>
                <Tag size={17} aria-hidden="true" style={{ color: "var(--brand)" }} />
                <span className="min-w-0 flex-1">
                  <span className="block text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--muted)" }}>
                    Post to
                  </span>
                  <span className="block truncate text-sm font-semibold">
                    {selectedGroup?.name ?? "General"}
                  </span>
                </span>
                <ChevronDown size={16} aria-hidden="true"
                  className={`shrink-0 transition-transform ${groupMenuOpen ? "rotate-180" : ""}`}
                  style={{ color: "var(--muted)" }} />
              </button>
              {groupMenuOpen && (
                <div id="post-group-menu" role="group" aria-label="Choose a group"
                  className="absolute left-0 top-full z-30 mt-2 max-h-72 w-full overflow-y-auto rounded-xl border p-1.5 shadow-xl"
                  style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
                  {groups.map(g => {
                    const selected = postGroup === g.slug;
                    return (
                      <button key={g.slug} type="button" aria-pressed={selected}
                        onClick={() => {
                          setPostGroup(g.slug);
                          setGroupMenuOpen(false);
                          groupTriggerRef.current?.focus();
                        }}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left transition-colors"
                        style={{
                          background: selected ? "color-mix(in srgb, var(--brand) 12%, var(--surface))" : "transparent",
                          color: selected ? "var(--brand)" : "var(--text)",
                        }}>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold">{g.name}</span>
                          <span className="block truncate text-xs" style={{ color: "var(--muted)" }}>{g.description}</span>
                        </span>
                        {selected && <Check size={16} aria-hidden="true" />}
                      </button>
                    );
                  })}
                  {groups.length === 0 && (
                    <p className="px-2.5 py-2 text-sm" style={{ color: "var(--muted)" }}>Loading groups…</p>
                  )}
                </div>
              )}
            </div>
            <span className="flex flex-wrap gap-1.5" role="group" aria-label="Mood (optional)">
              {MOODS.map(m => {
                const selected = mood === m.value;
                return (
                  <button key={m.value} type="button" aria-label={`${m.label} mood`}
                    aria-pressed={selected} onClick={() => setMood(selected ? null : m.value)}
                    className="flex h-12 w-12 items-center justify-center rounded-xl border text-2xl transition-transform hover:-translate-y-0.5"
                    style={{
                      borderColor: selected ? "var(--brand)" : "var(--border)",
                      background: selected ? "color-mix(in srgb, var(--brand) 12%, var(--surface))" : "var(--surface)",
                      color: selected ? "var(--brand)" : "var(--muted)",
                    }}>
                    {m.emoji}
                  </button>
                );
              })}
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
       
      </aside>
    </div>
  );
}