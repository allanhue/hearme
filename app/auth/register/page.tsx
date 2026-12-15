"use client";
import Link from "next/link";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { api, ApiError } from "../../lib/api";
import { Spinner } from "../../components/elements";

const AGE_BANDS = ["13-17", "18-24", "25-35"];

export default function RegisterPage() {
  const [f, setF] = useState({
    username: "", email: "", password: "", age_band: "18-24",
    consent: false, guardian_consent: false,
  });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF(s => ({ ...s, [k]: v }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await api.register(f);
      window.location.assign("/ui/home");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="card mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold">Create your account</h1>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="username">Username</label>
        <input id="username" className="input" value={f.username} autoComplete="username"
          onChange={e => set("username", e.target.value)} required />
      
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="email">Email</label>
        <input id="email" type="email" className="input" value={f.email} autoComplete="email"
          onChange={e => set("email", e.target.value)} required />
        <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>
          Only used to recover, deactivate or delete your account
        </p>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="password">Password</label>
        <div className="relative">
          <input id="password" type={showPassword ? "text" : "password"} className="input pr-12" value={f.password}
            autoComplete="new-password" minLength={8} onChange={e => set("password", e.target.value)} required />
          <button type="button" className="absolute right-3 top-1/2 -translate-y-1/2"
            onClick={() => setShowPassword(show => !show)} aria-label={showPassword ? "Hide password" : "Show password"}
            aria-pressed={showPassword}>
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
      </div>
      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="age">Age band</label>
        <select id="age" className="input" value={f.age_band} onChange={e => set("age_band", e.target.value)}>
          {AGE_BANDS.map(a => <option key={a}>{a}</option>)}
        </select>
      </div>
      {f.age_band === "13-17" && (
        <label className="flex gap-2 text-sm">
          <input type="checkbox" checked={f.guardian_consent}
            onChange={e => set("guardian_consent", e.target.checked)} />
          My parent or guardian agrees to me using Hear Me.
        </label>
      )}
      <label className="flex gap-2 text-sm">
        <input type="checkbox" checked={f.consent} onChange={e => set("consent", e.target.checked)} />
        I agree that my posts, comments and journal entries may be analysed to identify potential
        distress patterns for research and support. Posts and comments are visible to other members in
        my age group under my username. This is not a diagnosis.
      </label>
      {error && <p role="alert" className="text-sm text-rose-600">{error}</p>}
      <button className="btn w-full" disabled={busy}>
        {busy ? <Spinner size={16} /> : "Create account"}
      </button>
      <p className="text-center text-sm" style={{ color: "var(--muted)" }}>
        Already have an account? <Link href="/auth/login" className="underline">Log in</Link>
      </p>
    </form>
  );
}