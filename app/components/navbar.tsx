"use client";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Moon, Sun } from "lucide-react";
import { api, Me } from "../lib/api";
import { getTheme, toggleTheme, Theme } from "../lib/theme";

const LINKS: Record<string, { href: string; label: string }[]> = {
  youth: [
    { href: "/ui/home", label: "Community" },
    { href: "/ui/journal", label: "Journal" },
    { href: "/ui/resources", label: "Resources" },
  ],
  staff: [
    { href: "/ui/dashboard", label: "Overview" },
    { href: "/ui/dashboard/sentiment", label: "Sentiment" },
  ],
};

export default function Navbar() {
  const [me, setMe] = useState<Me | null>(null);
  const [theme, setThemeState] = useState<Theme>("light");
  const router = useRouter();

  useEffect(() => {
    setThemeState(getTheme());
    api.me().then(setMe).catch(() => setMe(null));
  }, []);

  const links = me
    ? me.role === "youth"
      ? [...LINKS.youth, { href: `/ui/profile/${me.username}`, label: "Profile" }]
      : LINKS.staff
    : [];

  async function logout() {
    await api.logout().catch(() => {});
    setMe(null);
    router.push("/auth/login");
  }

  return (
    <nav
      className="sticky top-0 z-40 border-b backdrop-blur-md"
      style={{ background: "color-mix(in srgb, var(--surface) 94%, transparent)", borderColor: "var(--border)" }}
    >
      <div className="mx-auto max-w-6xl px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/" className="flex items-center gap-2 text-lg font-bold">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl text-sm text-white">
              <Image src="/brand-icon.svg" alt="" width={24} height={24} />
            </span>
            <span>Hear Me</span>
          </Link>
          <div className="hidden flex-1 gap-2 text-sm md:flex">
            {links.map(l => (
              <Link key={l.href} href={l.href} className="rounded-full px-3 py-2 transition hover:bg-black/5 dark:hover:bg-white/5">
                {l.label}
              </Link>
            ))}
          </div>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <button
              onClick={() => setThemeState(toggleTheme())}
              aria-label="Toggle theme"
              aria-pressed={theme === "dark"}
              className="rounded-full border p-2"
              style={{ borderColor: "var(--border)" }}
            >
              {theme === "dark" ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            {me ? (
              <>
                <span className="hidden sm:inline" style={{ color: "var(--muted)" }}>{me.username}</span>
                <button onClick={logout} className="inline-flex items-center gap-1 underline">
                  <LogOut size={14} /> <span className="hidden sm:inline">Log out</span>
                </button>
              </>
            ) : (
              <Link href="/auth/login" className="btn">Log in</Link>
            )}
          </div>
        </div>
        {links.length > 0 && (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1 text-sm md:hidden">
            {links.map(l => (
              <Link key={l.href} href={l.href} className="shrink-0 rounded-full border px-3 py-1.5" style={{ borderColor: "var(--border)" }}>
                {l.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}