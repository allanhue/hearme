"use client";
import { useEffect, useState } from "react";
import { api, ApiError, SentimentSummary } from "../../../lib/api";
import { Spinner } from "../../../components/elements";
import { DisclaimerBanner } from "../../../components/banners";

function Bars({ data }: { data: Record<string, number> }) {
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

export default function SentimentPage() {
  const [data, setData] = useState<SentimentSummary | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.sentimentSummary()
      .then(setData)
      .catch(e => setError(e instanceof ApiError ? e.message : "Could not load data"))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Sentiment</h1>
        <p className="text-sm" style={{ color: "var(--muted)" }}>
          Emotional tone and language mix across analysed posts.
        </p>
      </div>
      <DisclaimerBanner />

      {loading ? <Spinner /> : error ? (
        <div className="card text-sm" style={{ color: "var(--muted)" }}>No data yet. {error}</div>
      ) : data && (
        <>
          <div className="card">
            <p className="text-sm" style={{ color: "var(--muted)" }}>Posts analysed</p>
            <p className="mt-1 text-2xl font-bold">{data.total}</p>
          </div>
          {data.model && (
            <p className="text-xs" style={{ color: "var(--muted)" }}>
              {data.model.scored} entries were also scored by the trained model, which flagged {data.model.negative} as
              negative. The model was trained on Swahili tweets and is a research prototype, not a diagnostic tool.
            </p>
          )}

          <div className="grid gap-4 md:grid-cols-3">
            <div className="card space-y-3"><h2 className="font-semibold">Sentiment</h2><Bars data={data.by_sentiment} /></div>
            <div className="card space-y-3"><h2 className="font-semibold">Language</h2><Bars data={data.by_lang} /></div>
            <div className="card space-y-3">
              <h2 className="font-semibold">Self-reported mood</h2>
              <Bars data={data.by_mood} />
            </div>
          </div>

          <div className="card overflow-x-auto">
            <h2 className="mb-3 font-semibold">Weekly trend</h2>
            <table className="w-full text-left text-sm">
              <thead style={{ color: "var(--muted)" }}>
                <tr><th className="py-1">Week</th><th>Positive</th><th>Neutral</th><th>Negative</th></tr>
              </thead>
              <tbody>
                {data.weekly.map(w => (
                  <tr key={w.week} className="border-t" style={{ borderColor: "var(--border)" }}>
                    <td className="py-1">{w.week}</td><td>{w.positive}</td><td>{w.neutral}</td><td>{w.negative}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
