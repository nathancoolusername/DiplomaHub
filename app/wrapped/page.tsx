import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { WRAPPED_ON, wrappedYear } from "@/lib/wrapped";
import { WrappedView } from "@/components/wrapped/WrappedView";

export const metadata: Metadata = { title: "DiplomaHub Wrapped", robots: { index: false } };

// DiplomaHub Wrapped: every December, the year comes back as story cards.
// Other years open with ?year=2026. The year is loaded in the browser, which
// knows the student's time zone.
export default async function WrappedPage({ searchParams }: { searchParams: Promise<{ year?: string }> }) {
  if (!WRAPPED_ON) notFound();
  const { year } = await searchParams;
  const y = year && /^\d{4}$/.test(year) ? Number(year) : wrappedYear();
  if (!(await getCurrentUserId())) redirect(`/login?next=${encodeURIComponent(`/wrapped?year=${y}`)}`);
  return (
    <div className="min-h-full bg-[#0d0a26] text-white">
      <WrappedView year={y} />
    </div>
  );
}
