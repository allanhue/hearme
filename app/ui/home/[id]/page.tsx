"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { api, ApiError, CommentItem, Post } from "../../../lib/api";
import { Spinner } from "../../../components/elements";
import { PostCard, ReportButton, UpvoteButton, timeAgo } from "../../../components/community";

type Handlers = {
  byParent: Map<string, CommentItem[]>;
  replyTo: string | null;
  setReplyTo: (id: string | null) => void;
  vote: (c: CommentItem) => void;
  remove: (c: CommentItem) => void;
  reply: (parentId: string, text: string) => Promise<void>;
};

function Thread({ c, h, depth }: { c: CommentItem; h: Handlers; depth: number }) {
  const [text, setText] = useState("");
  const kids = h.byParent.get(c.id) ?? [];

  return (
    <li className="space-y-2">
      <div className="space-y-1">
        <p className="text-xs" style={{ color: "var(--muted)" }}>
          <Link href={`/ui/profile/${c.author}`} className="font-semibold" style={{ color: "var(--text)" }}>{c.author}</Link>
          {" "}· {timeAgo(c.created_at)}
        </p>
        <p className="whitespace-pre-wrap text-sm leading-6">{c.body}</p>
        <div className="flex items-center gap-4">
          <UpvoteButton count={c.upvotes} active={c.upvoted} disabled={c.is_mine} onClick={() => h.vote(c)} />
          <button className="text-xs" style={{ color: "var(--muted)" }}
            onClick={() => h.setReplyTo(h.replyTo === c.id ? null : c.id)}>Reply</button>
          {c.is_mine
            ? <button className="text-xs" style={{ color: "var(--muted)" }} onClick={() => h.remove(c)}>Delete</button>
            : <ReportButton kind="comments" id={c.id} />}
        </div>
        {h.replyTo === c.id && (
          <form className="space-y-2 pt-1" onSubmit={async e => {
            e.preventDefault();
            if (!text.trim()) return;
            await h.reply(c.id, text.trim());
            setText("");
          }}>
            <textarea className="input" rows={2} maxLength={2000} value={text} onChange={e => setText(e.target.value)}
              placeholder={`Reply to ${c.author}`} aria-label="Reply" />
            <button className="btn" disabled={!text.trim()}>Reply</button>
          </form>
        )}
      </div>
      {kids.length > 0 && (
        <ul className={`space-y-3 ${depth < 4 ? "border-l pl-3" : ""}`} style={{ borderColor: "var(--border)" }}>
          {kids.map(k => <Thread key={k.id} c={k} h={h} depth={depth + 1} />)}
        </ul>
      )}
    </li>
  );
}

export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const [post, setPost] = useState<Post | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [text, setText] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    Promise.all([api.getPost(id), api.listComments(id)])
      .then(([p, c]) => { setPost(p); setComments(c); })
      .catch(e => setError(e instanceof ApiError ? e.message : "Could not load this post"))
      .finally(() => setLoading(false));
  }, [id]);

  const byParent = useMemo(() => {
    const known = new Set(comments.map(c => c.id));
    const m = new Map<string, CommentItem[]>();
    for (const c of comments) {
      const key = c.parent_id && known.has(c.parent_id) ? c.parent_id : "root";
      m.set(key, [...(m.get(key) ?? []), c]);
    }
    return m;
  }, [comments]);

  async function add(body: string, parentId?: string) {
    setFormError("");
    try {
      const created = await api.createComment(id, body, parentId);
      setComments(list => [...list, created]);
      setReplyTo(null);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Could not post your comment");
      throw err;
    }
  }

  const handlers: Handlers = {
    byParent, replyTo, setReplyTo,
    vote: async c => {
      try {
        const r = await api.upvoteComment(c.id);
        setComments(list => list.map(x => (x.id === c.id ? { ...x, upvoted: r.upvoted, upvotes: r.upvotes } : x)));
      } catch {}
    },
    remove: async c => {
      if (!confirm("Delete this comment?")) return;
      try { await api.deleteComment(c.id); setComments(await api.listComments(id)); } catch {}
    },
    reply: (parentId, body) => add(body, parentId).catch(() => {}),
  };

  if (loading) return <Spinner />;
  if (error || !post) return <p className="card text-sm" style={{ color: "var(--muted)" }}>{error || "Post not found"}</p>;

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <Link href="/ui/home" className="text-sm font-semibold" style={{ color: "var(--brand)" }}>← Back to community</Link>
      <PostCard post={post} full />

      <form className="card space-y-3" onSubmit={async e => {
        e.preventDefault();
        if (!text.trim()) return;
        try { await add(text.trim()); setText(""); } catch {}
      }}>
        <label htmlFor="comment" className="text-sm font-semibold">Add a comment</label>
        <textarea id="comment" className="input" rows={3} maxLength={2000} value={text}
          onChange={e => setText(e.target.value)} placeholder="Be kind. A few supportive words can mean a lot." />
        {formError && <p role="alert" className="text-sm text-rose-600">{formError}</p>}
        <button className="btn" disabled={!text.trim()}>Comment</button>
      </form>

      <section className="space-y-3">
        <h2 className="font-semibold">{comments.length} {comments.length === 1 ? "comment" : "comments"}</h2>
        <ul className="space-y-4">
          {(byParent.get("root") ?? []).map(c => <Thread key={c.id} c={c} h={handlers} depth={0} />)}
        </ul>
      </section>
    </div>
  );
}