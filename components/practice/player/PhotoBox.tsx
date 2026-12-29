"use client";

import "@/components/oral/oral.css";
import { X } from "lucide-react";
import { PageTray } from "@/components/oral/AddPages";
import { tableLink } from "@/components/oral/ui";
import { useDrop, usePages } from "@/components/oral/usePages";
import { QUESTION_PAGES } from "@/lib/practice/photo-marks";

/** A question whose photos are being marked, or whose marking failed. Kept by the player, so moving to another question doesn't lose it. */
export type PhotoJob = { /** None: the typed answer is being marked. */ shots: string[]; error?: string };

/** Photos of one answer: dropped or picked on a computer, the camera or their photos on a phone. Bro marks it right here. */
export function PhotoBox({ job, left, onMark, onClose }: { job: PhotoJob | undefined; /** Sets left this month; null: don't say. */ left: number | null; onMark: (shots: string[]) => void; onClose: () => void }) {
  const pages = usePages("marks", "", () => {}, QUESTION_PAGES, job?.shots);
  const marking = !!job && !job.error;
  const { over, drop } = useDrop((f) => void (marking || left === 0 || pages.add(f)));
  const title = "text-body-lg font-semibold tracking-[-0.01em]";
  return (
    <section className="oral-table p-sm" aria-label="Photo of your answer">
      <div className={`oral-well oral-well-empty relative px-md py-lg flex flex-col items-center justify-center gap-md text-center min-h-56 ${over ? "oral-well-over" : ""}`} {...drop}>
        {marking ? (
          <div className="flex flex-col items-center gap-md" role="status">
            <span className="flex flex-wrap justify-center gap-sm">
              {job.shots.map((s, i) => (
                <span key={i} className="oral-scan block rounded-[3px] border border-white/15">
                  {/* eslint-disable-next-line @next/next/no-img-element -- made in this browser */}
                  <img src={s} alt={`Page ${i + 1}`} className="h-32 w-auto" />
                </span>
              ))}
            </span>
            <span>
              <span className={`${title} block`}>Bro is marking it</span>
              <span className="text-label-md text-[#a7adbd]">Carry on with the next question if you like.</span>
            </span>
          </div>
        ) : (
          <>
            <button type="button" onClick={onClose} aria-label="Close" className="absolute top-2 right-2 p-2 text-[#a7adbd] hover:text-white cursor-pointer">
              <X size={18} aria-hidden="true" />
            </button>
            {left === 0 ? (
              <>
                <p className={title}>That&apos;s all your photo markings for this month</p>
                <button type="button" className={tableLink} onClick={onClose}>
                  Mark it yourself
                </button>
              </>
            ) : (
              <>
                {over ? (
                  <p className={title}>Drop it here</p>
                ) : (
                  <p className={`${title} px-lg`}>
                    <span className="pointer-coarse:hidden">Drop a photo of your answer here</span>
                    <span className="pointer-fine:hidden">Photograph your answer</span>
                  </p>
                )}
                <PageTray pages={{ ...pages, error: pages.error || job?.error || "", read: async () => onMark(pages.shots) }} what="page" go="Mark it" gallery />
                <p className="text-label-md text-[#a7adbd]">
                  {left !== null && `${left} set${left === 1 ? "" : "s"} left this month. `}Your photos aren&apos;t kept.
                </p>
              </>
            )}
          </>
        )}
      </div>
    </section>
  );
}
