import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export function Spinner({ size = 20 }: { size?: number }) {
  return (
    <span
      role="status"
      aria-label="Loading"
      style={{ width: size, height: size }}
      className="inline-block animate-spin rounded-full border-2 border-current border-t-transparent"
    />
  );
}

export function LinkButton({
  href, variant = "primary", children, className = "",
}: {
  href: string;
  variant?: "primary" | "outline";
  children: React.ReactNode;
  className?: string;
}) {
  if (variant === "primary") {
    return <Link href={href} className={`btn ${className}`}>{children}</Link>;
  }
  return (
    <Link
      href={href}
      className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2 font-semibold ${className}`}
      style={{ borderColor: "var(--border)" }}
    >
      {children}
    </Link>
  );
}

export function FeatureCard({ icon: Icon, title, body }: { icon: LucideIcon; title: string; body: string }) {
  return (
    <div className="card">
      <span
        className="inline-flex h-11 w-11 items-center justify-center rounded-xl"
        style={{ background: "color-mix(in srgb, var(--brand) 15%, transparent)", color: "var(--brand)" }}
      >
        <Icon size={22} />
      </span>
      <h3 className="mt-3 font-semibold">{title}</h3>
      <p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>{body}</p>
    </div>
  );
}