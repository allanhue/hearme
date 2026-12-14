"use client";
import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { homeFor } from "../../lib/auth";
import { Spinner } from "../../components/elements";

export default function LoginPage() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const me = await api.login(identifier, password);
      const next = new URLSearchParams(window.location.search).get("next");
      const safe = next && next.startsWith("/") && !next.startsWith("//") ? next : homeFor(me.role);
      window.location.assign(safe); // full load so the navbar picks up the new session
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">Welcome back</h1>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="identifier">Username</label>
        <input id="identifier" className="input" value={identifier} autoComplete="username"
          onChange={e => setIdentifier(e.target.value)} required />
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="password">Password</label>
        <div className="relative">
          <input id="password" type={showPassword ? "text" : "password"} className="input pr-12" value={password}
            autoComplete="current-password" onChange={e => setPassword(e.target.value)} required />
          <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2"
            onClick={() => setShowPassword(show => !show)} aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}>
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      <button className="btn w-full" disabled={busy}>
        {busy ? <Spinner size={16} /> : "Log in"}
      </button>
      <p className="text-center text-sm" style={{ color: "var(--muted)" }}>
        New here? <Link href="/auth/register" className="underline">Create an account</Link>
      </p>
    </form>
  );
}