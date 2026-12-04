"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError, JournalEntry } from "../../lib/api";
import { Spinner } from "../../components/elements";

const fmt = (iso: string) =>
  new Date(iso).toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });

export default function JournalPage() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);
  const [showHelp, setShowHelp] = useState(false);

  useEffect(() => {
    api.listJournal()
      .then(setEntries)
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

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-2xl font-bold">Journal</h1>

      <form onSubmit={save} className="card space-y-3">
        <label htmlFor="entry" className="sr-only">New entry</label>
        <textarea id="entry" className="input" rows={5} maxLength={5000} value={text}
          onChange={e => setText(e.target.value)} placeholder="Write whatever is on your mind..." />
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
        <button className="btn" disabled={busy || !text.trim()}>
          {busy ? <Spinner size={16} /> : "Save entry"}
        </button>
      </form>

      {showHelp && (
        <p className="card text-sm">
          Thank you for writing that down. If it's feeling heavy, you can{" "}
          <Link href="/crisis" className="font-semibold underline">talk to someone now</Link>.
        </p>
      )}

      {loading ? <Spinner /> : entries.length === 0 ? (
        <p style={{ color: "var(--muted)" }}>No entries yet. Your first one is just above.</p>
      ) : (
        <ul className="space-y-3">
          {entries.map(en => (
            <li key={en.id} className="card">
              <button className="w-full text-left" onClick={() => setOpenId(openId === en.id ? null : en.id)}>
                <p className="text-xs" style={{ color: "var(--muted)" }}>{fmt(en.created_at)}</p>
                <p className="mt-1 whitespace-pre-wrap">
                  {openId === en.id || en.text.length <= 140 ? en.text : `${en.text.slice(0, 140)}…`}
                </p>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}