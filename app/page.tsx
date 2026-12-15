import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Heart,
  HeartPulse,
  Languages,
  LifeBuoy,
  LockKeyhole,
  ShieldCheck,
  Users,
} from "lucide-react";
import { DisclaimerBanner } from "./components/banners";

const START_POINTS = [
  { href: "/ui/home", label: "Community", detail: "Read, post and support", icon: Users },
  { href: "/ui/journal", label: "Write it out", detail: "Private journal", icon: BookOpen },
  { href: "/ui/resources", label: "Find support", detail: "Help, when you need it", icon: LifeBuoy },
];

const FEATURES = [
  { icon: ShieldCheck, title: "Private by design", body: "Your username is what others see. Your email is only for managing your account." },
  { icon: Languages, title: "Speak your way", body: "Write in English, Kiswahili, Sheng, or all three in one sentence." },
  { icon: HeartPulse, title: "Small check-ins", body: "Log a mood in seconds and get a supportive response." },
];

export default function LandingPage() {
  return (
    <div className="mx-auto grid max-w-6xl gap-6 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <main className="mx-auto w-full max-w-2xl space-y-5">
        <section
          className="card relative overflow-hidden"
          style={{
            background:
              "radial-gradient(circle at 90% 10%, color-mix(in srgb, var(--brand) 22%, transparent), transparent 38%), var(--surface)",
          }}
        >
          <div className="relative space-y-5">
            <div className="space-y-3">
              <h1 className="max-w-xl text-4xl font-bold tracking-tight sm:text-5xl">
                You don’t have to have it all figured out.
              </h1>
              <p className="max-w-xl leading-7" style={{ color: "var(--muted)" }}>
                Check in, write it out, or find someone to talk to. Your pace, your words, your space.
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <Link href="/auth/register" className="btn">
                Create your space <ArrowRight size={17} />
              </Link>
              <Link href="/auth/login" className="inline-flex items-center rounded-xl border px-4 py-2 font-semibold" style={{ borderColor: "var(--border)" }}>
                Log in
              </Link>
            </div>
          </div>
        </section>

        <section className="card space-y-4">
          <div>
            <h2 className="font-semibold">Start where you are</h2>
            <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>Choose a small next step. You can change your mind anytime.</p>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {START_POINTS.map(({ href, label, detail, icon: Icon }) => (
              <Link key={href} href={href} className="group flex min-w-0 flex-col items-center gap-2 text-center">
                <span
                  className="rounded-full p-[3px] transition-transform group-hover:scale-105"
                  style={{ background: "linear-gradient(135deg, var(--brand), #a855f7, #fb7185)" }}
                >
                  <span className="flex h-14 w-14 items-center justify-center rounded-full" style={{ background: "var(--surface)" }}>
                    <Icon size={22} style={{ color: "var(--brand)" }} />
                  </span>
                </span>
                <span className="text-sm font-semibold">{label}</span>
                <span className="hidden text-xs sm:block" style={{ color: "var(--muted)" }}>{detail}</span>
              </Link>
            ))}
          </div>
        </section>

        <article className="card space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: "color-mix(in srgb, var(--brand) 15%, transparent)", color: "var(--brand)" }}>
              <Heart size={19} />
            </span>
            <div>
              <p className="font-semibold">A reminder for today</p>
              <p className="text-xs" style={{ color: "var(--muted)" }}>A note from Hear Me</p>
            </div>
          </div>
          <p className="text-lg leading-7">
            You’re allowed to take things one feeling at a time.
          </p>
          <Link href="/ui/checkin" className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--brand)" }}>
            Take a moment to check in <ArrowRight size={16} />
          </Link>
        </article>

        <section className="grid gap-3 sm:grid-cols-3">
          {FEATURES.map(({ icon: Icon, title, body }) => (
            <article key={title} className="card !p-4">
              <Icon size={20} style={{ color: "var(--brand)" }} />
              <h2 className="mt-3 text-sm font-semibold">{title}</h2>
              <p className="mt-1 text-xs leading-5" style={{ color: "var(--muted)" }}>{body}</p>
            </article>
          ))}
        </section>
        <DisclaimerBanner />
      </main>

      <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
        <section className="card space-y-4">
          <div className="flex items-center gap-3">
            <LockKeyhole size={20} style={{ color: "var(--brand)" }} />
            <h2 className="font-semibold">Your space stays yours</h2>
          </div>
          <p className="text-sm leading-6" style={{ color: "var(--muted)" }}>
            Your account uses a username, and your journal is for you. There’s no pressure to share more than you want.
          </p>
          <div className="h-px" style={{ background: "var(--border)" }} />
          <p className="text-sm leading-6" style={{ color: "var(--muted)" }}>
            Made for Kenyan youth, with room for English, Kiswahili, and Sheng.
          </p>
        </section>
        <section className="card space-y-3">
          <div className="flex items-center gap-2">
            <LifeBuoy size={19} style={{ color: "var(--brand)" }} />
            <h2 className="font-semibold">Need support now?</h2>
          </div>
          <p className="text-sm" style={{ color: "var(--muted)" }}>Find trusted helplines and urgent support options.</p>
          <Link href="/ui/resources" className="inline-flex items-center gap-2 text-sm font-semibold" style={{ color: "var(--brand)" }}>
            Explore resources <ArrowRight size={16} />
          </Link>
        </section>
      </aside>
    </div>
  );
}