"use client";
import Link from "next/link";
import { api } from "../../lib/api";
import { Shell, Stat, pct, useApi } from "./shared";

const ok = <T,>(r?: PromiseSettledResult<T>) => (r?.status === "fulfilled" ? r.value : null);

export default function DashboardPage() {
  const { data, loading } = useApi(() =>
    Promise.allSettled([api.sentimentSummary(), api.clusterSummary(), api.modelComparison()])
  );
  const s = ok(data?.[0]);
  const c = ok(data?.[1]);
  const m = ok(data?.[2]);
  const best = m && m.models.length ? m.models.reduce((a, b) => (b.f1 > a.f1 ? b : a)) : null;

  return (
    <Shell title="Overview" subtitle="Grouped results only. No emails or individual entries." loading={loading} error="">
      {!s && !c && !m ? (
        <div className="card text-sm" style={{ color: "var(--muted)" }}>
          No results yet. They appear here once the analysis pipeline has run.
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Posts analysed" value={s?.total ?? "-"} />
            <Stat label="Behaviour clusters" value={c?.k ?? "-"} />
            <Stat label={best ? `Best model: ${best.name}` : "Best model"} value={best ? `F1 ${pct(best.f1)}` : "-"} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {[["/ui/dashboard/sentiment", "Sentiment"]].map(([href, label]) => (
              <Link key={href} href={href} className="card font-semibold hover:opacity-90">{label} →</Link>
            ))}
          </div>
        </>
      )}
    </Shell>
  );
}
