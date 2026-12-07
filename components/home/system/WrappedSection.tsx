import Link from "next/link";
import { Gamepad2, Share2, Sparkles } from "lucide-react";
import { wrappedCards } from "@/lib/wrapped";
import { SAMPLE_WRAPPED } from "@/lib/wrapped-sample";
import { ScaledStory } from "@/components/wrapped/WrappedStories";
import { eyebrow, h2 } from "./sections";

// Homepage: DiplomaHub Wrapped, drawn with the real card designs and a
// made-up year (lib/wrapped-sample.ts), so it's the same for every visitor.
const SHOWN = ["won", "months", "comeback", "personality", "games", "squad"];

export function WrappedSection() {
  const cards = wrappedCards(SAMPLE_WRAPPED).filter((c) => SHOWN.includes(c.id));
  return (
    <section className="px-md py-20 overflow-hidden">
      <div className="max-w-[1300px] mx-auto flex flex-col gap-xl">
        <div className="text-center flex flex-col gap-sm max-w-180 mx-auto">
          <p className={eyebrow}>DiplomaHub Wrapped, every December</p>
          <h2 className={h2}>Your year, made for your story.</h2>
          <p className="text-body-lg text-on-surface-variant">
            Every December, your year comes back as a set of cards: marks won back, your biggest month, your comeback topic, your study personality,
            your Forty-Five, Flags and Deadline stats, and where you finished in your squad. Tap through, then post them to your story.
          </p>
        </div>
        <div className="flex gap-md justify-start lg:justify-center overflow-x-auto pb-md snap-x -mx-md px-md">
          {cards.map((c) => (
            <div key={c.id} className="shrink-0 snap-center w-60 rounded-[28px] overflow-hidden shadow-2xl">
              <ScaledStory card={c} />
            </div>
          ))}
        </div>
        <div className="flex flex-col items-center gap-sm">
          <Link href="/wrapped/sample" className="inline-flex items-center gap-sm rounded-full bg-primary text-on-primary px-lg py-sm font-semibold hover:bg-primary/90">
            <Sparkles size={18} aria-hidden="true" /> Play a sample Wrapped
          </Link>
          <p className="text-center text-label-md text-on-surface-variant inline-flex flex-wrap items-center gap-xs justify-center">
            <Share2 size={14} aria-hidden="true" /> Every card is 9:16, ready for a story. <Gamepad2 size={14} aria-hidden="true" /> Games count too. Sample numbers shown;
            grades never appear.
          </p>
        </div>
      </div>
    </section>
  );
}
