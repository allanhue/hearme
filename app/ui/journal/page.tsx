"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError, Group, JournalEntry } from "../../lib/api";
import { Spinner } from "../../components/elements";

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });

export default function JournalPage() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [showHelp, setShowHelp] = useState(false);

  const [publishing, setPublishing] = useState<string | null>(null);
  const [pTitle, setPTitle] = useState("");
  const [pBody, setPBody] = useState("");
  const [pGroup, setPGroup] = useState("general");
  const [pError, setPError] = useState("");

  useEffect(() => {
    Promise.all([api.listJournal(), api.listGroups()])
      .then(([e, g]) => { setEntries(e); setGroups(g); })
      .catch(e => setError(e instanceof ApiError ? e.message : "Could not load your journal"))
      .finally(() => setLoading(false));
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    setBusy(true);
    setError("");
    try {
      const created = await api.createJournal(text.trim());
      setEntries(list => [created, ...list]);
      setShowHelp(!!created.analysis?.distress_flag);
      setText("");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not save your entry");
    } finally {
      setBusy(false);
    }
  }

  function openPublish(en: JournalEntry) {
    setPublishing(en.id);
    setPTitle("");
    setPBody(en.text);
    setPError("");
  }

  async function publish(en: JournalEntry) {
    setPError("");
    try {
      const post = await api.publishJournal(en.id, { title: pTitle.trim(), group: pGroup, body: pBody.trim() });
      setEntries(list => list.map(x => (x.id === en.id ? { ...x, posted_post_id: post.id } : x)));
      setPublishing(null);
      setShowHelp(post.needs_support);
    } catch (err) {
      setPError(err instanceof ApiError ? err.message : "Could not post this entry");
    }
  }

  async function remove(en: JournalEntry) {
    if (!confirm("Delete this entry? This cannot be undone.")) return;
    try {
      await api.deleteJournal(en.id);
      setEntries(list => list.filter(x => x.id !== en.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not delete");
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Journal</h1>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Private by default. Write freely, then share an entry with the community only if you want to.
        </p>
      </div>

      <form onSubmit={save} className="card space-y-3">
        <label htmlFor="entry" className="sr-only">New entry</label>
        <textarea id="entry" className="input" rows={5} maxLength={5000} value={text}
          onChange={e => setText(e.target.value)} placeholder="Write whatever is on your mind..." />
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        <button className="btn" disabled={busy || !text.trim()}>
          {busy ? <Spinner size={16} /> : "Save as draft"}
        </button>
      </form>

      {showHelp && (
        <p className="card text-sm">
          Thank you for writing that down. If it's feeling heavy, you can{" "}
          <Link href="/ui/crisis" className="font-semibold underline">talk to someone now</Link>.
        </p>
      )}

      {loading ? <Spinner /> : entries.length === 0 ? (
        <p style={{ color: "var(--muted)" }}>No entries yet. Your first one is just above.</p>
      ) : (
        <ul className="space-y-3">
          {entries.map(en => (
            <li key={en.id} className="card space-y-3">
              <div className="flex items-center justify-between text-xs" style={{ color: "var(--muted)" }}>
                <span>{fmt(en.created_at)}</span>
                <span className="rounded-full border px-2 py-0.5" style={{ borderColor: "var(--border)" }}>
                  {en.posted_post_id ? "Posted" : "Private draft"}
                </span>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-6">{en.text}</p>

              {publishing === en.id ? (
                <div className="space-y-2 border-t pt-3" style={{ borderColor: "var(--border)" }}>
                  <p className="text-xs" style={{ color: "var(--muted)" }}>
                    Edit as you like. Others in your age group will see this under your username.
                  </p>
                  <input className="input" placeholder="Give it a title" maxLength={140} value={pTitle}
                    onChange={e => setPTitle(e.target.value)} aria-label="Post title" />
                  <textarea className="input" rows={4} maxLength={5000} value={pBody}
                    onChange={e => setPBody(e.target.value)} aria-label="Post text" />
                  <select className="input" value={pGroup} onChange={e => setPGroup(e.target.value)} aria-label="Group">
                    {groups.map(g => <option key={g.slug} value={g.slug}>{g.name}</option>)}
                  </select>
                  {pError && <p role="alert" className="text-sm text-rose-600">{pError}</p>}
                  <div className="flex gap-2">
                    <button className="btn" disabled={!pTitle.trim()} onClick={() => publish(en)}>Post to community</button>
                    <button className="rounded-xl border px-4 py-2 font-semibold" style={{ borderColor: "var(--border)" }}
                      onClick={() => setPublishing(null)}>Cancel</button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-4 text-sm">
                  {en.posted_post_id ? (
                    <Link href={`/ui/home/${en.posted_post_id}`} className="font-semibold underline" style={{ color: "var(--brand)" }}>View post</Link>
                  ) : (
                    <button className="font-semibold underline" style={{ color: "var(--brand)" }} onClick={() => openPublish(en)}>
                      Post to community
                    </button>
                  )}
                  <button className="ml-auto text-xs" style={{ color: "var(--muted)" }} onClick={() => remove(en)}>Delete</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}