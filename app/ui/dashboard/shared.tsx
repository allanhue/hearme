
"use client";
import { useEffect, useState } from "react";
import { ApiError } from "../../lib/api";
import { Spinner } from "../../components/elements";
import { DisclaimerBanner } from "../../components/banners";

export const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

export function useApi<T>(load: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let live = true;
    load()
      .then(d => live && setData(d))
      .catch(e => live && setError(e instanceof ApiError ? e.message : "Could not load data"))
      .finally(() => live && setLoading(false));
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return { data, error, loading };
}

export function Shell({ title, subtitle, loading, error, children }: {
  title: string; subtitle?: string; loading: boolean; error: string; children: React.ReactNode;
}) {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{title}</h1>
        {subtitle && <p className="text-sm" style={{ color: "var(--muted)" }}>{subtitle}</p>}
      </div>
      <DisclaimerBanner />
      {loading ? <Spinner /> : error ? (
        <div className="card text-sm" style={{ color: "var(--muted)" }}>
          No data yet. {error}
        </div>
      ) : children}
    </div>
  );
}

export function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card">
      <p className="text-sm" style={{ color: "var(--muted)" }}>{label}</p>
      <p className="mt-1 text-2xl font-bold">{value}</p>
    </div>
  );
}

export function Bars({ data }: { data: Record<string, number> }) {
  const max = Math.max(1, ...Object.values(data));
  return (
    <div className="space-y-2">
      {Object.entries(data).map(([k, v]) => (
        <div key={k} className="flex items-center gap-3 text-sm">
          <span className="w-24 shrink-0 capitalize">{k}</span>
          <div className="h-3 flex-1 rounded-full" style={{ background: "var(--border)" }}>
            <div className="h-3 rounded-full" style={{ width: `${(v / max) * 100}%`, background: "var(--brand)" }} />
          </div>
          <span className="w-12 text-right" style={{ color: "var(--muted)" }}>{v}</span>
        </div>
      ))}
    </div>
  );
}
