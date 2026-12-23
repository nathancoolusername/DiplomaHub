import Link from "next/link";
import "@/components/design/desk.css";
import { ArrowLeft } from "lucide-react";
import type { OralAllowance, Sitting } from "@/lib/data/supabase/orals";
import { oralTotal, range } from "@/lib/oral/report";

// Small pieces the mock oral pages share.

export function OralPage({ back, children }: { back?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <div className="paper-desk min-h-[calc(100vh-4rem)]">
      <div className="max-w-[1080px] mx-auto px-md md:px-xl py-12 md:py-14 flex flex-col gap-lg">
        {back && (
          <Link href={back.href} className="self-start inline-flex items-center gap-xs text-label-md text-on-surface-variant hover:text-on-surface">
            <ArrowLeft size={15} aria-hidden="true" /> {back.label}
          </Link>
        )}
        {children}
      </div>
    </div>
  );
}

export function NotOn() {
  return (
    <OralPage>
      <h1 className="text-headline-lg font-semibold text-on-surface">Mock orals are almost here</h1>
      <p className="text-body-lg text-on-surface-variant">They aren&apos;t switched on yet. Check back soon.</p>
    </OralPage>
  );
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

export function allowanceText(a: OralAllowance): string {
  if (a.full.cap === null) return "Unlimited orals";
  const warm = `${a.warmup.left} warm-up${a.warmup.left === 1 ? "" : "s"}`;
  if (!a.isPro) return a.warmup.left ? "1 free warm-up left" : "You've used your free warm-up";
  return `${a.full.left} full oral${a.full.left === 1 ? "" : "s"} and ${warm} left until ${day(a.resetsAt)}`;
}

export const sittingName = (s: Sitting) => `${s.kind === "full" ? "Full oral" : "Warm-up"}, ${day(s.startedAt)}`;

export function sittingState(s: Sitting): string {
  if (s.report) {
    const t = oralTotal(s.report);
    return `${range(t.low, t.high)}/${t.max}`;
  }
  if (s.status === "marking") return "Feedback being written";
  if (s.status === "failed") return "Feedback didn't finish";
  if (s.status === "running") return "Cut off";
  return s.kind === "full" ? "Too short to mark" : "Done";
}
