"use client";
import { useEffect, useState } from "react";
import { api, ApiError, ModelComparison } from "../../../lib/api";
import { Spinner } from "../../../components/elements";
import { DisclaimerBanner } from "../../../components/banners";

const pct = (n: number) => `${(n * 100).toFixed(1)}%`;

export default function ModelsPage() {
  const [data, setData] = useState<ModelComparison | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.modelComparison()
      .then(setData)
      .catch(e => setError(e instanceof ApiError ? e.message : "Could not load data"))
      .finally(() => setLoading(false));
  }, []);

  const bestF1 = data ? Math.max(...data.models.map(m => m.f1)) : 0;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Model comparison</h1>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Text-only vs behaviour-only vs combined (capstone objective iv).
        </p>
      </div>
      <DisclaimerBanner />

      {loading ? <Spinner /> : error ? (
        <div className="card text-sm" style={{ color: "var(--muted)" }}>No data yet. {error}</div>
      ) : data && (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead style={{ color: "var(--muted)" }}>
              <tr><th className="py-1">Model</th><th>Accuracy</th><th>Precision</th><th>Recall</th><th>F1</th></tr>
            </thead>
            <tbody>
              {data.models.map(m => (
                <tr key={m.name} className="border-t" style={{ borderColor: "var(--border)" }}>
                  <td className="py-2 font-medium">{m.name}</td>
                  <td>{pct(m.accuracy)}</td><td>{pct(m.precision)}</td><td>{pct(m.recall)}</td>
                  <td className={m.f1 === bestF1 ? "font-bold" : ""} style={m.f1 === bestF1 ? { color: "var(--brand)" } : undefined}>
                    {pct(m.f1)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}