import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { SignupPlan } from "@/lib/campaign";
import { press, pressQuiet } from "@/components/design/kit";

// One call to action for the whole /pro page: same size, colour and words
// everywhere it appears (hero, plans, final band, the sticky bar on phones),
// so a student never wonders whether two buttons do different things.

/**
 * Where "join" goes: the checkout with the plan and exam session already
 * picked. Signed out, through sign-up (most visitors here are new; it links to
 * log-in and keeps where they were going).
 */
export function joinHref(signedIn: boolean, plan?: SignupPlan, sessionId?: string | null): string {
  const q = new URLSearchParams();
  if (plan) q.set("plan", plan);
  if (sessionId) q.set("session", sessionId);
  const path = q.size ? `/pro/join?${q}` : "/pro/join";
  return signedIn ? path : `/signup?next=${encodeURIComponent(path)}`;
}

/** The kit's navy press button, at the page's one big size. */
export const ctaClass = `${press} gap-sm text-center sm:whitespace-nowrap px-lg sm:px-xl py-3 text-body-lg`;

export const ctaSecondaryClass = `${pressQuiet} gap-sm text-center sm:whitespace-nowrap px-lg sm:px-xl py-3 text-body-lg`;

export function ProCta({
  href,
  label,
  secondary = false,
  className = "",
  onClick,
}: {
  href: string;
  label: string;
  secondary?: boolean;
  className?: string;
  /** From client components only (counting the tap). */
  onClick?: () => void;
}) {
  return (
    <Link href={href} onClick={onClick} className={`${secondary ? ctaSecondaryClass : ctaClass} ${className}`}>
      {label}
      <ArrowRight size={18} aria-hidden="true" />
    </Link>
  );
}
