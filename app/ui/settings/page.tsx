"use client";
import { useState } from "react";
import { api, ApiError } from "../../lib/api";
import { Spinner } from "../../components/elements";

export default function SettingsPage() {
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState<"" | "deactivate" | "delete">("");
  const [error, setError] = useState("");

  async function run(kind: "deactivate" | "delete") {
    setBusy(kind);
    setError("");
    try {
      await (kind === "deactivate" ? api.deactivate(pw) : api.deleteAccount(pw));
      window.location.assign("/");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setBusy("");
    }
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>

      <div className="card space-y-3">
        <label htmlFor="pw" className="block text-sm font-medium">Confirm your password to change your account</label>
        <input id="pw" type="password" className="input" value={pw} autoComplete="current-password"
          onChange={e => setPw(e.target.value)} />
        {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      </div>

      <div className="card space-y-3">
        <h2 className="font-semibold">Deactivate account</h2>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Hides your account and pauses analysis. Log in again any time to bring it back.
        </p>
        <button className="btn" disabled={!pw || !!busy} onClick={() => run("deactivate")}>
          {busy === "deactivate" ? <Spinner size={16} /> : "Deactivate"}
        </button>
      </div>

      <div className="card space-y-3 border-rose-400">
        <h2 className="font-semibold text-rose-600">Delete account</h2>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Permanently deletes your account, check-ins and journal entries. This cannot be undone.
        </p>
        <input className="input" placeholder="Type DELETE to confirm" value={confirm}
          onChange={e => setConfirm(e.target.value)} aria-label="Type DELETE to confirm" />
        <button className="btn" style={{ background: "#e11d48" }}
          disabled={!pw || confirm !== "DELETE" || !!busy} onClick={() => run("delete")}>
          {busy === "delete" ? <Spinner size={16} /> : "Delete my account"}
        </button>
      </div>
    </div>
  );
}