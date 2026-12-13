import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { FinalCta, Hero, LibrarySection, Loop, MarkedFan, ProSection } from "@/components/home/system/sections";
import { WrappedSection } from "@/components/home/system/WrappedSection";

export const metadata: Metadata = { title: "Homepage preview (dev)", robots: { index: false } };

// Dev-only: the live homepage plus the sections for features still being
// built (Sunday Reset, Squads, Wrapped), in the order they'll sit once shipped.
export default function HomePreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <main className="bg-surface">
      <Hero />
      <MarkedFan />
      <Loop />
      <LibrarySection />
      <WrappedSection />
      <ProSection />
      <FinalCta />
    </main>
  );
}
