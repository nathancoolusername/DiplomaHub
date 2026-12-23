import Link from "next/link";
import { eyebrow, h2, lede, md, press } from "@/components/design/kit";
import { RoomScene } from "./RoomScene";

/** Mock orals, shown rather than described: on the homepage and on /pro. */
export function OralShowcase({ perMonth, className = "" }: { perMonth: number; className?: string }) {
  return (
    <section className={`grid grid-cols-1 lg:grid-cols-[1fr_1.05fr] gap-x-16 gap-y-xl items-center ${className}`} aria-labelledby="oral-heading">
      <div className="flex flex-col gap-md">
        <p className={eyebrow}>New · Mock orals for Language A and B</p>
        <h2 id="oral-heading" className={`${h2} text-balance`}>
          Sit your oral before it counts
        </h2>
        <p className={lede}>
          It&apos;s 20 to 30% of your language grade, and you only get one go. Put your texts or your picture on the table and talk. An examiner asks about what you actually said, then every criterion gets a mark. In English, French, Spanish and German.
        </p>
        <Link href="/oral" className={`${press} ${md} self-start mt-xs`}>
          Try a free 2-minute warm-up
        </Link>
        <p className="text-label-md text-on-surface-variant">Free account, no card. Full orals, marked on every criterion, come with DiplomaPro: {perMonth} a month.</p>
      </div>
      <RoomScene />
    </section>
  );
}
