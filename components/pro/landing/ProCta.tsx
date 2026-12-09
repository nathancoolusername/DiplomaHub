import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { SignupPlan } from "@/lib/campaign";

// One call to action for the whole /pro page: same size, colour and words
// everywhere it appears (hero, plans, final band, the sticky bar on phones),
// so a student never wonders whether two buttons do different things.

/** Where "join" goes: the checkout with the plan already picked, through sign-in if needed. */
export function joinHref(signedIn: boolean, plan?: SignupPlan): string {
  const path = plan ? `/pro/join?plan=${plan}` : "/pro/join";
  return signedIn ? path : `/login?next=${encodeURIComponent(path)}`;
}

export const ctaClass =
  "inline-flex items-center justify-center gap-sm text-center sm:whitespace-nowrap rounded-xl bg-primary text-on-primary px-lg sm:px-xl py-md text-body-lg font-bold shadow-lg shadow-primary/25 transition hover:opacity-95 hover:-translate-y-px active:translate-y-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export const ctaSecondaryClass =
  "inline-flex items-center justify-center gap-sm text-center sm:whitespace-nowrap rounded-xl border border-outline-variant bg-surface-container-lowest text-on-surface px-lg sm:px-xl py-md text-body-lg font-bold transition hover:bg-surface-container focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export function ProCta({
  href,
  label,
  secondary = false,
  className = "",
}: {
  href: string;
  label: string;
  secondary?: boolean;
  className?: string;
}) {
  return (
    <Link href={href} className={`${secondary ? ctaSecondaryClass : ctaClass} ${className}`}>
      {label}
      <ArrowRight size={18} aria-hidden="true" />
    </Link>
  );
}
