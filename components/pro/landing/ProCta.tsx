import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { SignupPlan } from "@/lib/campaign";
import { press, pressQuiet } from "@/components/design/kit";

// One call to action for the whole /pro page: same size, colour and words
// everywhere it appears (hero, plans, final band, the sticky bar on phones),
// so a student never wonders whether two buttons do different things.

/** Where "join" goes: the checkout with the plan already picked, through sign-in if needed. */
export function joinHref(signedIn: boolean, plan?: SignupPlan): string {
  const path = plan ? `/pro/join?plan=${plan}` : "/pro/join";
  return signedIn ? path : `/login?next=${encodeURIComponent(path)}`;
}

/** The kit's navy press button, at the page's one big size. */
export const ctaClass = `${press} gap-sm text-center sm:whitespace-nowrap px-lg sm:px-xl py-3 text-body-lg`;

export const ctaSecondaryClass = `${pressQuiet} gap-sm text-center sm:whitespace-nowrap px-lg sm:px-xl py-3 text-body-lg`;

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
