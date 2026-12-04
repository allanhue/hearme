import { Phone } from "lucide-react";
import { EMERGENCY, HELPLINES } from "../../lib/helplines";

export default function CrisisPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold">You're not alone</h1>
        <p style={{ color: "var(--muted)" }}>
          If you are thinking about hurting yourself or feel unsafe, please reach out to a real person now.
          Tap a number to call.
        </p>
      </div>

      <section className="rounded-xl border border-rose-300 bg-rose-50 p-4 text-rose-900 dark:border-rose-800 dark:bg-rose-950 dark:text-rose-100">
        <h2 className="font-semibold">In immediate danger?</h2>
        <div className="mt-2 flex flex-wrap gap-3">
          {EMERGENCY.map(e => (
            <a key={e.number} href={`tel:${e.number}`} className="btn" style={{ background: "#e11d48" }}>
              <Phone size={16} /> {e.number} <span className="font-normal">{e.label}</span>
            </a>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Talk to someone</h2>
        {HELPLINES.map(h => (
          <a key={h.name} href={`tel:${h.tel}`} className="card flex items-center justify-between gap-4">
            <span>
              <span className="block font-semibold">{h.name}</span>
              <span className="text-sm" style={{ color: "var(--muted)" }}>{h.note}</span>
            </span>
            <span className="flex items-center gap-2 whitespace-nowrap font-semibold" style={{ color: "var(--brand)" }}>
              <Phone size={16} /> {h.number}
            </span>
          </a>
        ))}
      </section>

      <p className="text-sm" style={{ color: "var(--muted)" }}>
        You can also tell someone near you, such as a friend, relative, teacher or elder, and ask them
        to stay with you. Hear Me is a research tool and cannot respond to emergencies.
      </p>
    </div>
  );
}