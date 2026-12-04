"use client";
import { api } from "../../lib/api";
import { Bars, Shell, Stat, useApi } from "../dashboard/shared";

export default function SentimentPage() {
  const { data, loading, error } = useApi(api.sentimentSummary);

  return (
    <Shell title="Sentiment" subtitle="Emotional tone and language mix across analysed posts." loading={loading} error={error}>
      {data && (
        <>
          <Stat label="Posts analysed" value={data.total} />
          <div className="grid gap-4 md:grid-cols-3">
            <div className="card space-y-3"><h2 className="font-semibold">Sentiment</h2><Bars data={data.by_sentiment} /></div>
            <div className="card space-y-3"><h2 className="font-semibold">Language</h2><Bars data={data.by_lang} /></div>
            <div className="card space-y-3"><h2 className="font-semibold">Emotion</h2><Bars data={data.by_emotion} /></div>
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
    </Shell>
  );
}