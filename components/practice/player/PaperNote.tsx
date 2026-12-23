"use client";

import Link from "next/link";
import { Camera } from "lucide-react";

/**
 * Under a question answered by hand: what happens next. Bro marks the whole set
 * from photos after "Finish set" (MarkingStep). Untimed short answers have PhotoBox instead.
 */
export function PaperNote({ isPro }: { isPro: boolean }) {
  return (
    <div className="rounded-xl bg-primary-fixed text-on-primary-fixed px-md py-sm flex flex-wrap items-center gap-x-md gap-y-sm">
      <Camera size={18} className="shrink-0" aria-hidden="true" />
      <p className="flex-1 min-w-48 text-body-md">
        {isPro ? (
          "Write it by hand and carry on. When you finish the set, take a photo of your pages and Bro marks them all."
        ) : (
          <>
            Write it by hand, then mark it yourself. With{" "}
            <Link href="/pro?ref=photo" className="font-semibold underline underline-offset-2">
              DiplomaPro
            </Link>
            , Bro marks the whole set from a photo.
          </>
        )}
      </p>
    </div>
  );
}
