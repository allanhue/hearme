"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { ArrowRight, BookOpen, HeartPulse, LifeBuoy, LockKeyhole, Sparkles } from "lucide-react";
import { api, Me } from "../../lib/api";

const ACTIONS = [
  { href: "/checkin", icon: HeartPulse, title: "Check in", subtitle: "Notice how you feel" },
  { href: "/journal", icon: BookOpen, title: "Journal", subtitle: "Write it out privately" },
  { href: "/resources", icon: LifeBuoy, title: "Resources", subtitle: "Find support" },
];

export default function HomePage() {
  const [me, setMe] = useState<Me | null>(null);
  useEffect(() => { api.me().then(setMe).catch(() => {}); }, []);

  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <main className="mx-auto w-full max-w-2xl space-y-5">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold" style={{ color: "var(--brand)" }}>YOUR SPACE</p>
            <h1 className="mt-1 text-2xl font-bold">Hi{me ? `, ${me.username}` : ""}.</h1>
            <p className="mt-1" style={{ color: "var(--muted)" }}>How are you arriving today?</p>
          </div>
          <Link href="/checkin" className="btn"><HeartPulse size={17} /> Check in</Link>
        </header>

        <section className="card space-y-4">
          <div>
            <h2 className="font-semibold">Your next small step</h2>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>Pick what feels right. No pressure, no perfect words needed.</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {ACTIONS.map(({ href, icon: Icon, title, subtitle }) => (
              <Link key={href} href={href} className="group flex min-w-0 flex-col items-center gap-2 text-center">
                <span className="rounded-full p-[3px] transition-transform group-hover:scale-105" style={{ background: "linear-gradient(135deg, var(--brand), #a855f7, #fb7185)" }}>
                  <span className="flex h-14 w-14 items-center justify-center rounded-full" style={{ background: "var(--surface)" }}>
                    <Icon size={22} style={{ color: "var(--brand)" }} />
                  </span>
                </span>
                <span className="text-sm font-semibold">{title}</span>
                <span className="hidden text-xs sm:block" style={{ color: "var(--muted)" }}>{subtitle}</span>
              </Link>
            ))}
          </div>
        </section>

        <article className="card space-y-4" style={{ background: "radial-gradient(circle at 92% 8%, color-mix(in srgb, var(--brand) 20%, transparent), transparent 36%), var(--surface)" }}>
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: "color-mix(in srgb, var(--brand) 15%, transparent)", color: "var(--brand)" }}>
              <Sparkles size={19} />
            </span>
            <div>
              <h2 className="font-semibold">A moment for you</h2>
              <p className="text-xs" style={{ color: "var(--muted)" }}>Take it one step at a time</p>
            </div>
          </div>
          <p className="text-lg leading-7">What’s one thing you wish someone understood about today?</p>
          <Link href="/journal" className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--brand)" }}>
            Put it into words <ArrowRight size={16} />
          </Link>
        </article>
      </main>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <section className="card space-y-3">
          <div className="flex items-center gap-2">
            <LockKeyhole size={19} style={{ color: "var(--brand)" }} />
            <h2 className="font-semibold">Private by design</h2>
          </div>
          <p className="text-sm leading-6" style={{ color: "var(--muted)" }}>
            Your journal is yours. Your username is the only name shown, and you choose what to do next.
          </p>
        </section>
        <section className="card space-y-3">
          <div className="flex items-center gap-2">
            <LifeBuoy size={19} style={{ color: "var(--brand)" }} />
            <h2 className="font-semibold">Support is close</h2>
          </div>
          <p className="text-sm" style={{ color: "var(--muted)" }}>Helplines and urgent options are always one tap away.</p>
          <Link href="/resources" className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--brand)" }}>
            Open resources <ArrowRight size={16} />
          </Link>
        </section>
      </aside>
    </div>
  );
}