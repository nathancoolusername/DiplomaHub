import Link from "next/link";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { getAdminBandNumbers } from "@/app/lib/admin-stats";
import { press, sm } from "@/components/design/kit";

/**
 * Admin's own strip at the top of Home: the numbers and a way into Admin.
 * Only rendered for the admin (app/dashboard/page.tsx), inside Suspense so
 * Home never waits for it. The numbers are cached for 5 minutes; any that
 * can't be read are left out, and the button still shows.
 */
export async function AdminHomeBand() {
  const n = await getAdminBandNumbers();
  const stat = (label: string, value: number | null | undefined, hint: string) => (value == null ? null : { label, value, hint });
  const stats = [
    stat("Users", n?.users, `${n?.newToday ?? 0} new today`),
    stat("Active this week", n?.active7d, `${n?.returning7d ?? 0} returning`),
    stat("Pro sign-ups", n?.proActive, `${n?.proNewToday ?? 0} new today`),
    stat("Subject requests", n?.requests, `${n?.requesters ?? 0} students`),
    stat("Running low", n?.runningLow, n?.runningLow === 1 ? "student near the end of a subject" : "students near the end of a subject"),
  ].filter((s): s is { label: string; value: number; hint: string } => !!s);

  const openAdmin = (className: string) => (
    <Link href="/admin" className={`${press} ${sm} ${className}`}>
      Open Admin <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );

  // Phones: a header row with the button, then the numbers as small tiles two to a row.
  return (
    <section aria-label="Admin" className="px-md md:px-xl pt-md md:pt-lg">
      <div className="max-w-[1200px] mx-auto w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-md md:p-lg flex flex-col md:flex-row md:flex-wrap md:items-center gap-md md:gap-lg">
        <div className="flex items-center gap-md">
          <span className="w-10 h-10 md:w-11 md:h-11 shrink-0 rounded-xl bg-primary text-on-primary flex items-center justify-center" aria-hidden="true">
            <ShieldCheck size={20} />
          </span>
          <div className="min-w-0">
            <p className="font-semibold text-body-lg text-on-surface">Admin</p>
            <p className="hidden sm:block text-label-md text-on-surface-variant">How DiplomaHub is doing</p>
          </div>
          <div className="ml-auto shrink-0 md:hidden">{openAdmin("")}</div>
        </div>
        {stats.length > 0 && (
          <dl className="grid grid-cols-2 gap-sm md:flex md:flex-wrap md:gap-x-xl md:gap-y-sm md:flex-1">
            {stats.map((s, i) => (
              <div
                key={s.label}
                className={`flex flex-col min-w-0 rounded-lg bg-surface-container-low px-sm py-xs md:p-0 md:bg-transparent ${
                  i === stats.length - 1 && stats.length % 2 === 1 ? "col-span-2" : ""
                }`}
              >
                <dt className="text-label-sm text-on-surface-variant truncate">{s.label}</dt>
                <dd className="font-semibold tracking-[-0.02em] text-body-lg md:text-headline-md text-on-surface tabular-nums leading-tight">{s.value.toLocaleString()}</dd>
                <dd className="text-label-sm text-on-surface-variant truncate md:whitespace-normal">{s.hint}</dd>
              </div>
            ))}
          </dl>
        )}
        <div className="hidden md:block ml-auto">{openAdmin("")}</div>
      </div>
    </section>
  );
}

/** Same size as the band, while its numbers load (no jump when they arrive). */
export function AdminHomeBandSkeleton() {
  return (
    <div aria-hidden="true" className="px-md md:px-xl pt-lg">
      <div className="max-w-[1200px] mx-auto w-full h-[90px] rounded-xl border border-outline-variant bg-surface-container-lowest animate-pulse" />
    </div>
  );
}
