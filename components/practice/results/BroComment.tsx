import { hand } from "@/components/home/marked/pen";
import type { PhotoPart } from "@/lib/practice/photo-marks";

/** What Bro wrote next to an answer it marked from a photo. */
export function BroComment({ part, open = true }: { part?: PhotoPart; /** Still being marked: say what to check. */ open?: boolean }) {
  if (!part || (!part.comment && !(open && part.check))) return null;
  return (
    <div className="px-sm flex flex-col gap-xs">
      {part.comment && <p className={`${hand} text-pen text-[1.35rem] leading-snug max-w-[40rem]`}>{part.comment}</p>}
      {open && part.check && <p className="text-label-md font-semibold text-on-surface">Bro couldn&apos;t read part of this. Tick what you got.</p>}
    </div>
  );
}

/** On the results page: what they wrote for a part, as Bro read it, and its comment. */
export function PhotoWork({ part }: { part?: PhotoPart }) {
  if (!part) return null;
  return (
    <div className="flex flex-col gap-xs">
      <p className="rounded-lg bg-surface-container-low px-md py-sm text-body-md text-on-surface whitespace-pre-wrap max-h-80 overflow-y-auto">{part.work}</p>
      <BroComment part={part} open={false} />
    </div>
  );
}
