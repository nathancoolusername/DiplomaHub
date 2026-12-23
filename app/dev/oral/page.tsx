import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { OralRoom } from "@/components/oral/OralRoom";
import { OralsStats } from "@/components/admin/OralsStats";
import { FeedbackView } from "@/components/oral/FeedbackView";
import { MarkSheet } from "@/components/oral/MarkSheet";
import "@/components/oral/oral.css";
import { OralPage } from "@/components/oral/pages";
import { NewOral } from "@/components/oral/NewOral";
import { SetupForm } from "@/components/oral/SetupForm";
import { pageTitle } from "@/components/design/kit";
import { marksOf, type OralReport } from "@/lib/oral/report";
import type { OralWords } from "@/lib/oral/types";
import { FullOralOffer, WarmupNotes } from "@/components/oral/WarmupEnd";
import type { OralOffer } from "@/lib/oral/offer";
import { OralPanel } from "@/components/oral/OralPanel";
import { OralList, ReadyMade, SignedOut } from "@/app/oral/parts";
import { PRACTICE_SETS } from "@/lib/oral/practice-sets";
import { PICTURE, PICTURE_SRC, SAMPLE, SAMPLE_B, SAMPLE_ORAL } from "./sample-oral";
import sample from "./sample.json";

export const metadata: Metadata = { title: "Mock oral (dev)", robots: { index: false } };

const NOTES = {
  strong: { quote: "he makes them old and poor, like nobody wants them", note: "You say what the word does to the soldiers, not just that it's there." },
  further: { quote: "it makes him feel left out", note: "Good instinct. Which words in the leaflet turn being left out into a duty?" },
};
const OFFER: OralOffer = { endDate: "4 January", price: "€9.99", perMonth: 4, whileFree: 1, payUrl: "https://example.test/pay" };

// Dev-only: a mock individual oral with a talking examiner. Saves nothing.
//   /dev/oral                          the real length: 10 minutes + 5
//   ?talk=60&questions=120             shorter, in seconds
//   ?kind=warmup                       2 minutes + 2
//   ?view=warmup                      what a warm-up leaves behind, with the offer (&after=1: once the launch is over)
//   ?view=feedback, form, new, home, out, marks         the other pages, with sample content (feedback: &course=b)
//   ?set=fr-b-parure                   any ready-made set (lib/oral/practice-sets*)
//   ?picture=1                         French B SL, with a drawn picture
//   ?consent=1                         a first time: asks about the microphone
//   ?name=Maya                         what the examiner calls you
export default async function OralDevPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = await searchParams;
  if (p.view === "feedback")
    return (
      <OralPage back={{ href: "/dev/oral", label: SAMPLE.issue }}>
        <h1 className={pageTitle}>Full oral, 23 Dec</h1>
        {p.course === "b" ? <FeedbackView {...SAMPLE_B} course="b_sl" lang="fr" /> : <FeedbackView report={sample.report as OralReport} words={sample.words as OralWords} course="langlit" lang="en" />}
      </OralPage>
    );
  if (p.view === "marks")
    return (
      <OralPage>
        <div className="oral-table p-xl flex flex-col gap-lg">
        <MarkSheet marks={marksOf(sample.report as OralReport)} />
        <MarkSheet marks={marksOf(SAMPLE_B.report)} course="b_sl" />
        <MarkSheet marks={null} />
        </div>
      </OralPage>
    );
  if (p.view === "warmup")
    return (
      <OralPage back={{ href: "/dev/oral", label: SAMPLE.issue }}>
        <h1 className={pageTitle}>Warm-up, 23 Dec</h1>
        <div className="oral-table p-lg md:p-xl flex flex-col items-center gap-xl">
          <WarmupNotes notes={NOTES} />
          <FullOralOffer offer={p.after ? { ...OFFER, endDate: null } : OFFER} course={p.course === "b" ? "b_sl" : "langlit"} />
        </div>
      </OralPage>
    );
  if (p.view === "admin") {
    const day = (n: number) => Array.from({ length: 30 }, (_, i) => ({ date: new Date(Date.UTC(2026, 11, i + 1)).toISOString().slice(0, 10), count: (i * n) % 7 }));
    return (
      <div className="p-lg flex flex-col gap-lg">
        <OralsStats
          range={30}
          stats={{
            orals: { full: 42, warmups: 131, students: 118, done: 39, failed: 1, stuck: 0, cost: 21.4, perFull: 0.41, perWarmup: 0.03, talkSeconds: 512, byLanguage: [{ label: "English A", value: 120 }, { label: "French B", value: 31 }, { label: "Spanish B", value: 22 }] },
            photos: { sets: 27, pages: 61, students: 19, failed: 2, stuck: 0, cost: 2.9, perSet: 0.11 },
            voice: { calls: 64, students: 23, minutes: 212, cost: 4.1, perMinute: 0.019 },
            costMonth: 28.4,
            series: { full: day(2), warmups: day(3), photos: day(5), calls: day(4) },
          }}
        />
      </div>
    );
  }
  if (p.view === "out") return <SignedOut />;
  if (p.view === "home")
    return (
      <OralPage>
        <h1 className={pageTitle}>Mock orals</h1>
        <OralPanel oral={SAMPLE_ORAL} name="Maya" consented allowance={{ isPro: true, full: { cap: 4, left: 3 }, warmup: { cap: 4, left: 4 }, resetsAt: "2027-01-01T00:00:00Z" }} plans="/pro" offer={null} pictures={[[], []]} open="/dev/oral" />
        <OralList orals={[SAMPLE_ORAL, { ...SAMPLE_ORAL, id: "b", issue: "How advertising sells belonging", sittings: [] }]} />
        <ReadyMade canUse />
      </OralPage>
    );
  if (p.view === "new")
    return (
      <OralPage back={{ href: "/dev/oral", label: "Mock orals" }}>
        <h1 className={pageTitle}>Put your oral on the table</h1>
        <NewOral likely={{ lang: "en", course: "langlit" }} />
      </OralPage>
    );
  if (p.view === "form")
    return (
      <OralPage back={{ href: "/dev/oral", label: "Mock orals" }}>
        <h1 className={pageTitle}>Set up your oral</h1>
        <SetupForm start={p.filled ? SAMPLE : undefined} readUrl="/api/dev/oral/read" />
      </OralPage>
    );
  const set = PRACTICE_SETS.find((x) => x.id === p.set);
  if (set || p.picture)
    return (
      <OralRoom
        key={JSON.stringify(p)}
        kind={p.kind === "warmup" ? "warmup" : "full"}
        setup={set ? { ...set, outline: [], name: p.name ?? "Maya" } : { ...PICTURE, name: p.name ?? "Maya" }}
        pictures={set ? (set.picture ? [[set.picture]] : undefined) : [[PICTURE_SRC]]}
        talkSeconds={Number(p.talk) || undefined}
        questionSeconds={Number(p.questions) || undefined}
      />
    );
  return <OralRoom askConsent={!!p.consent} key={JSON.stringify(p)} kind={p.kind === "warmup" ? "warmup" : "full"} pretend={{ marks: marksOf(sample.report as OralReport), notes: NOTES }} offer={p.pro ? null : OFFER} setup={{ ...SAMPLE, name: p.name ?? "Maya" }} talkSeconds={Number(p.talk) || undefined} questionSeconds={Number(p.questions) || undefined} />;
}
