"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowBigUp, Flag, MessageCircle, Repeat2, Trash2 } from "lucide-react";
import { api, ApiError, Post } from "../lib/api";

export function timeAgo(iso: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
}

const LEVELS = [
  { min: 0, name: "Seed" },
  { min: 10, name: "Sprout" },
  { min: 50, name: "Bloom" },
  { min: 200, name: "Baobab" },
];

export function levelFor(hearts: number) {
  const current = [...LEVELS].reverse().find(l => hearts >= l.min)!;
  const next = LEVELS.find(l => l.min > hearts);
  const progress = next ? (hearts - current.min) / (next.min - current.min) : 1;
  return { name: current.name, next: next ? { name: next.name, need: next.min - hearts } : null, progress };
}

export function UpvoteButton({ count, active, disabled, onClick }: {
  count: number; active: boolean; disabled?: boolean; onClick: () => void;
}) {
  return (
    <button onClick={onClick} disabled={disabled} aria-pressed={active} aria-label="Upvote"
      className="inline-flex items-center gap-1 text-sm font-semibold disabled:opacity-50"
      style={{ color: active ? "var(--brand)" : "var(--muted)" }}>
      <ArrowBigUp size={20} fill={active ? "currentColor" : "none"} /> {count}
    </button>
  );
}

const REASONS = ["Self-harm or crisis", "Bullying or harassment", "Personal information", "Spam or ads"];

export function ReportButton({ kind, id }: { kind: "posts" | "comments"; id: string }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);

  async function send(reason: string) {
    try { await api.report(kind, id, reason); } catch {}
    setDone(true);
    setOpen(false);
  }

  if (done) return <span className="text-xs" style={{ color: "var(--muted)" }}>Reported. Thank you.</span>;
  return (
    <span className="relative">
      <button onClick={() => setOpen(o => !o)} className="inline-flex items-center gap-1 text-xs" style={{ color: "var(--muted)" }}>
        <Flag size={14} /> Report
      </button>
      {open && (
        <span className="absolute right-0 z-10 mt-1 w-52 rounded-xl border p-1 text-sm shadow"
          style={{ background: "var(--surface)", borderColor: "var(--border)" }}>
          {REASONS.map(r => (
            <button key={r} className="block w-full rounded-lg px-3 py-1.5 text-left hover:opacity-80" onClick={() => send(r)}>{r}</button>
          ))}
        </span>
      )}
    </span>
  );
}

export function FollowButton({ kind, id, initial, onChange }: {
  kind: "user" | "group"; id: string; initial: boolean; onChange?: (following: boolean) => void;
}) {
  const [following, setFollowing] = useState(initial);
  const [busy, setBusy] = useState(false);

  async function toggle() {
    setBusy(true);
    try {
      const r = await (kind === "user" ? api.followUser(id) : api.followGroup(id));
      setFollowing(r.following);
      onChange?.(r.following);
    } catch {} finally { setBusy(false); }
  }

  return (
    <button onClick={toggle} disabled={busy} className="rounded-full border px-3 py-1 text-sm font-semibold"
      style={following
        ? { borderColor: "var(--border)" }
        : { background: "var(--brand)", color: "#fff", borderColor: "var(--brand)" }}>
      {following ? "Following" : "Follow"}
    </button>
  );
}

export function PostCard({ post, full = false, onDeleted }: {
  post: Post; full?: boolean; onDeleted?: (id: string) => void;
}) {
  const [p, setP] = useState(post);
  const [reposting, setReposting] = useState(false);
  const [note, setNote] = useState("");
  const [msg, setMsg] = useState("");
  const fail = (e: unknown) => setMsg(e instanceof ApiError ? e.message : "Something went wrong");

  async function upvote() {
    try {
      const r = await api.upvotePost(p.id);
      setP(x => ({ ...x, upvoted: r.upvoted, upvotes: r.upvotes }));
    } catch (e) { fail(e); }
  }
  async function repost() {
    try {
      await api.repost(p.id, note.trim());
      setReposting(false);
      setNote("");
      setMsg("Reposted to your profile.");
    } catch (e) { fail(e); }
  }
  async function remove() {
    if (!confirm("Delete this post?")) return;
    try { await api.deletePost(p.id); onDeleted?.(p.id); } catch (e) { fail(e); }
  }

  const body = full || p.body.length <= 400 ? p.body : `${p.body.slice(0, 400)}…`;

  return (
    <article className="card space-y-3">
      <div className="flex flex-wrap items-center gap-x-2 text-xs" style={{ color: "var(--muted)" }}>
        <Link href={`/ui/profile/${p.author}`} className="font-semibold" style={{ color: "var(--text)" }}>{p.author}</Link>
        <span>in {p.group_name}</span>
        <span>· {timeAgo(p.created_at)}</span>
        {p.is_repost && <span className="inline-flex items-center gap-1"><Repeat2 size={12} /> reposted</span>}
      </div>

      {p.title && (
        <Link href={`/ui/home/${p.id}`}><h2 className="text-lg font-semibold">{p.title}</h2></Link>
      )}
      {body && <p className="whitespace-pre-wrap text-sm leading-6">{body}</p>}

      {p.is_repost && (p.repost_of ? (
        <Link href={`/ui/home/${p.repost_of.id}`} className="block space-y-1 rounded-xl border p-3 text-sm"
          style={{ borderColor: "var(--border)" }}>
          <span className="text-xs" style={{ color: "var(--muted)" }}>{p.repost_of.author} · {p.repost_of.group_slug}</span>
          <span className="block font-semibold">{p.repost_of.title}</span>
          <span className="block" style={{ color: "var(--muted)" }}>{p.repost_of.body}</span>
        </Link>
      ) : (
        <p className="text-sm" style={{ color: "var(--muted)" }}>The original post is no longer available.</p>
      ))}

      <footer className="flex flex-wrap items-center gap-4">
        <UpvoteButton count={p.upvotes} active={p.upvoted} disabled={p.is_mine} onClick={upvote} />
        {!full && (
          <Link href={`/ui/home/${p.id}`} className="inline-flex items-center gap-1 text-sm" style={{ color: "var(--muted)" }}>
            <MessageCircle size={16} /> {p.comments}
          </Link>
        )}
        {!p.is_mine && !p.is_repost && (
          <button onClick={() => setReposting(r => !r)} className="inline-flex items-center gap-1 text-sm" style={{ color: "var(--muted)" }}>
            <Repeat2 size={16} /> Repost
          </button>
        )}
        <span className="ml-auto flex items-center gap-3">
          {p.is_mine ? (
            <button onClick={remove} className="inline-flex items-center gap-1 text-xs" style={{ color: "var(--muted)" }}>
              <Trash2 size={14} /> Delete
            </button>
          ) : <ReportButton kind="posts" id={p.id} />}
        </span>
      </footer>

      {reposting && (
        <div className="space-y-2">
          <input className="input" maxLength={1000} placeholder="Add a thought (optional)" value={note}
            onChange={e => setNote(e.target.value)} />
          <button className="btn" onClick={repost}>Repost</button>
        </div>
      )}
      {msg && <p role="status" className="text-xs" style={{ color: "var(--muted)" }}>{msg}</p>}
    </article>
  );
}