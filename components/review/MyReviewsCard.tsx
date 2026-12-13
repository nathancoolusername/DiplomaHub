import Link from "next/link";
import { ChevronRight, FileCheck2 } from "lucide-react";
import type { ReviewProject } from "@/lib/data/supabase/reviews";
import { KIND_LABELS } from "@/lib/review/labels";

/**
 * On /pro for students without Pro who already have reviews (their free
 * one, or from a trial): their projects stay one tap away.
 */
export function MyReviewsCard({ projects }: { projects: ReviewProject[] }) {
  return (
    <section className="rounded-xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-sm" aria-labelledby="my-reviews">
      <div className="flex items-center gap-md">
        <span className="w-10 h-10 shrink-0 rounded-xl bg-primary-fixed text-on-primary-fixed flex items-center justify-center" aria-hidden="true">
          <FileCheck2 size={18} />
        </span>
        <div className="flex-1 min-w-0">
          <h2 id="my-reviews" className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">
            Your coursework reviews
          </h2>
          <p className="text-label-md text-on-surface-variant">Your reviews stay here to read, whenever you want.</p>
        </div>
      </div>
      <ul className="flex flex-col">
        {projects.slice(0, 4).map((p) => {
          const done = p.drafts.filter((d) => d.status === "done").length;
          const marking = p.drafts.some((d) => d.status === "marking");
          return (
            <li key={p.id}>
              <Link href={`/review/${p.id}`} className="flex items-center gap-sm rounded-lg px-sm py-xs hover:bg-surface-container-low">
                <span className="flex-1 min-w-0 truncate text-body-md text-on-surface">{p.title}</span>
                <span className="text-label-sm text-on-surface-variant shrink-0">
                  {KIND_LABELS[p.kind]} · {marking ? "being reviewed" : done ? `${done} review${done === 1 ? "" : "s"}` : "not reviewed yet"}
                </span>
                <ChevronRight size={14} className="text-on-surface-variant shrink-0" aria-hidden="true" />
              </Link>
            </li>
          );
        })}
      </ul>
      <Link href="/review" className="self-start inline-flex items-center gap-xs rounded-lg border border-outline-variant px-md py-xs text-label-md font-semibold text-on-surface hover:border-primary">
        All projects <ChevronRight size={14} aria-hidden="true" />
      </Link>
    </section>
  );
}
