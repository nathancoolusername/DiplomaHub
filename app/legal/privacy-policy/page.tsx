import type { Metadata } from "next";
import { PRO_COMING_SOON } from "@/lib/plans";
import { PrivacySeptember2026 } from "./previous";
import { PrivacyDecember2026 } from "./current";

export const metadata: Metadata = {
  title: "Privacy Policy",
  alternates: { canonical: "/legal/privacy-policy" },
};

// The December 2026 policy (DiplomaPro, payments, AI processing) takes effect
// with the launch: it shows once NEXT_PUBLIC_PRO_COMING_SOON is false. After
// launch, delete previous.tsx and this switch.
export default function PrivacyPolicy() {
  return PRO_COMING_SOON ? <PrivacySeptember2026 /> : <PrivacyDecember2026 />;
}
