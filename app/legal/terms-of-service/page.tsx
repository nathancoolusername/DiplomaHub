import type { Metadata } from "next";
import { PRO_COMING_SOON } from "@/lib/plans";
import { TermsSeptember2026 } from "./previous";
import { TermsDecember2026 } from "./current";

export const metadata: Metadata = {
  title: "Terms of Service",
  alternates: { canonical: "/legal/terms-of-service" },
};

// The December 2026 terms (DiplomaPro, payments, AI features) take effect with
// the launch: they show once NEXT_PUBLIC_PRO_COMING_SOON is false. After
// launch, delete previous.tsx and this switch.
export default function TermsOfService() {
  return PRO_COMING_SOON ? <TermsSeptember2026 /> : <TermsDecember2026 />;
}
