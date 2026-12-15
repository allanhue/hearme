"use client";
import { useEffect, useState } from "react";
import { api, ApiError, ClusterSummary } from "../../../lib/api";
import { Spinner } from "../../../components/elements";
import { DisclaimerBanner } from "../../../components/banners";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

export default function ClustersPage() {
  const [data, setData] = useState<ClusterSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.clusterSummary()
      .then(setData)
      .catch(e => setError(e instanceof ApiError ? e.message : "Could not load data"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Behaviour clusters</h1>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          K-Means groups of similar activity patterns, not individuals.
        </p>
      </div>
      <DisclaimerBanner />

      {loading ? <Spinner /> : error ? (
        <div className="card text-sm" style={{ color: "var(--muted)" }}>No data yet. {error}</div>
      ) : data && (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              ["Clusters (k)", data.k],
              ["Silhouette score", data.silhouette.toFixed(3)],
              ["Davies-Bouldin", data.davies_bouldin.toFixed(3)],
            ].map(([label, value]) => (
              <div key={label} className="card">
                <p className="text-sm" style={{ color: "var(--muted)" }}>{label}</p>
                <p className="mt-1 text-2xl font-bold">{value}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {data.clusters.map(cl => (
              <div key={cl.id} className="card space-y-3">
                <h2 className="font-semibold">Cluster {cl.id + 1} · {cl.size} posts</h2>
                <dl className="grid grid-cols-3 gap-2 text-sm">
                  <div><dt style={{ color: "var(--muted)" }}>Posts/week</dt><dd className="font-semibold">{cl.avg_posts_per_week.toFixed(1)}</dd></div>
                  <div><dt style={{ color: "var(--muted)" }}>Late-night</dt><dd className="font-semibold">{pct(cl.late_night_ratio)}</dd></div>
                  <div><dt style={{ color: "var(--muted)" }}>Negative</dt><dd className="font-semibold">{pct(cl.avg_negative)}</dd></div>
                </dl>
                {cl.sample_texts.length > 0 && (
                  <ul className="space-y-1 text-sm italic" style={{ color: "var(--muted)" }}>
                    {cl.sample_texts.map((t, i) => <li key={i}>“{t}”</li>)}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}