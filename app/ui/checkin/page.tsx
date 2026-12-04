"use client";
import Link from "next/link";
import { useState } from "react";
import { api, ApiError } from "../../lib/api";
import { Spinner } from "../../components/elements";

const MOODS = [
  { v: 1, e: "😞", l: "Very low" },
  { v: 2, e: "😕", l: "Low" },
  { v: 3, e: "😐", l: "Okay" },
  { v: 4, e: "🙂", l: "Good" },
  { v: 5, e: "😄", l: "Great" },
];

export default function CheckinPage() {
  const [mood, setMood] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ message: string; needsHelp: boolean } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!mood) return;
    setBusy(true);
    setError("");
    try {
      const r = await api.submitCheckin(mood, text.trim() || undefined);
      setResult({ message: r.support_message, needsHelp: mood <= 2 || !!r.analysis?.distress_flag });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  if (result) {
    return (
      <div className="card mx-auto max-w-lg space-y-4">
        <h1 className="text-xl font-bold">Thanks for checking in</h1>
        <p>{result.message}</p>
        {result.needsHelp && (
          <p className="text-sm">
            If things feel heavy, you don't have to carry it alone.{" "}
            <Link href="/crisis" className="font-semibold underline">Talk to someone now</Link>
          </p>
        )}
        <button className="btn" onClick={() => { setResult(null); setMood(null); setText(""); }}>
          Check in again
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="card mx-auto max-w-lg space-y-5">
      <h1 className="text-xl font-bold">How are you feeling?</h1>
      <div className="grid grid-cols-5 gap-2">
        {MOODS.map(m => (
          <button
            key={m.v} type="button" aria-pressed={mood === m.v} onClick={() => setMood(m.v)}
            className="rounded-xl border px-1 py-3 text-center text-sm"
            style={{
              borderColor: mood === m.v ? "var(--brand)" : "var(--border)",
              background: mood === m.v ? "color-mix(in srgb, var(--brand) 15%, transparent)" : "transparent",
            }}
          >
            <span className="block text-2xl">{m.e}</span>{m.l}
          </button>
        ))}
      </div>
      <div>
        <label htmlFor="note" className="mb-1 block text-sm font-medium">Anything you want to add? (optional)</label>
        <textarea id="note" className="input" rows={4} maxLength={1000} value={text}
          onChange={e => setText(e.target.value)} placeholder="Andika vile unahisi..." />
      </div>
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      <button className="btn w-full" disabled={!mood || busy}>
        {busy ? <Spinner size={16} /> : "Submit check-in"}
      </button>
    </form>
  );
}