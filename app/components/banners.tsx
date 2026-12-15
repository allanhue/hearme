import Link from "next/link";
import { LifeBuoy } from "lucide-react";

export function CrisisBanner() {
  return (
    <div className="flex w-full items-center justify-center gap-2 bg-rose-600 px-4 py-1.5 text-sm text-white">
      <LifeBuoy size={16} />
      <span>Need help right now?</span>
      <Link href="/ui/crisis" className="font-semibold underline">Get support</Link>
    </div>
  );
}

export function DisclaimerBanner() {
  // return (
  //   <div
  //     role="note"
  //     className="rounded-xl border px-4 py-3 text-sm"
  //     style={{ borderColor: "var(--border)", background: "var(--surface)", color: "var(--muted)" }}
  //   >
  //     Hear Me is a university research project exploring how language and activity patterns relate
  //     to wellbeing. It is not a clinical diagnosis or a replacement for professional care.
  //   </div>
  // );
}