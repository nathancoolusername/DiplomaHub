import type { Metadata } from "next";
import Link from "next/link";
import { SAMPLE_THIN, SAMPLE_WRAPPED } from "@/lib/wrapped-sample";
import { WrappedView } from "@/components/wrapped/WrappedView";

export const metadata: Metadata = {
  title: "DiplomaHub Wrapped: a sample year",
  description: "Your year of IB practice and games as story cards: marks won back, your comeback topic, study personality, squad and more.",
};

// A made-up year anyone can tap through (linked from the homepage).
// ?thin=1 shows a year with very little in it (for checking that case).
export default async function WrappedSamplePage({ searchParams }: { searchParams: Promise<{ thin?: string }> }) {
  const sample = (await searchParams).thin === "1" ? SAMPLE_THIN : SAMPLE_WRAPPED;
  return (
    <div className="min-h-full bg-[#0d0a26] text-white">
      <p className="text-center text-label-md text-white/70 pt-md px-md">
        A sample year with made-up numbers.{" "}
        <Link href="/wrapped" className="font-semibold text-[#c6ff3d] hover:underline">
          See your own
        </Link>
      </p>
      <WrappedView year={sample.year} sample={sample} />
    </div>
  );
}
