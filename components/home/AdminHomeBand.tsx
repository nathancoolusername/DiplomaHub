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

  return (
    <section aria-label="Admin" className="px-md md:px-xl pt-lg">
      <div className="max-w-[1200px] mx-auto w-full rounded-xl border border-outline-variant bg-surface-container-lowest p-lg flex flex-wrap items-center gap-lg">
        <div className="flex items-center gap-md">
          <span className="w-11 h-11 rounded-xl bg-primary text-on-primary flex items-center justify-center" aria-hidden="true">
            <ShieldCheck size={22} />
          </span>
          <div>
            <p className="font-semibold text-body-lg text-on-surface">Admin</p>
            <p className="text-label-md text-on-surface-variant">How DiplomaHub is doing</p>
          </div>
        </div>
        {stats.length > 0 && (
          <dl className="flex flex-wrap gap-x-xl gap-y-sm flex-1">
            {stats.map((s) => (
              <div key={s.label} className="flex flex-col">
                <dt className="text-label-sm text-on-surface-variant">{s.label}</dt>
                <dd className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface tabular-nums leading-tight">{s.value.toLocaleString()}</dd>
                <dd className="text-label-sm text-on-surface-variant">{s.hint}</dd>
              </div>
            ))}
          </dl>
        )}
        <Link
          href="/admin"
          className={`${press} ${sm} ml-auto`}
        >
          Open Admin <ArrowRight size={16} aria-hidden="true" />
        </Link>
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
