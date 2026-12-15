import Link from "next/link";
import { Phone } from "lucide-react";
import { HELPLINES } from "../../lib/helplines";

const TIPS = [
  { title: "Tell someone you trust", body: "A friend, relative, teacher or leader. You don't need the perfect words, saying \"I'm not okay\" is enough." },
  { title: "Look after the basics", body: "Regular meals, water, sleep and a bit of movement make hard days easier to carry." },
  { title: "Write it out", body: "Use the journal to get thoughts out of your head. You can write in any language." },
  { title: "See a professional", body: "A counsellor or clinic can help with feelings that stay heavy for weeks. Ask at your nearest health facility or school counselling office." },
];

export default function ResourcesPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <h1 className="text-2xl font-bold">Resources</h1>

      <section className="space-y-3">
        <h2 className="font-semibold">Helplines (free to contact)</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {HELPLINES.map(h => (
            <a key={h.name} href={`tel:${h.tel}`} className="card space-y-1">
              <span className="block font-semibold">{h.name}</span>
              <span className="flex items-center gap-2 font-semibold" style={{ color: "var(--brand)" }}>
                <Phone size={14} /> {h.number}
              </span>
              <span className="block text-sm" style={{ color: "var(--muted)" }}>{h.note}</span>
            </a>
          ))}
        </div>
        <p className="text-sm">In danger right now? <Link href="/ui/crisis" className="font-semibold underline">Go to urgent help</Link></p>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Things that can help</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {TIPS.map(t => (
            <div key={t.title} className="card">
              <h3 className="font-semibold">{t.title}</h3>
              <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>{t.body}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}