import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ProNudge } from "@/components/pro/ProNudge";

export const metadata: Metadata = { title: "Pro prompts (demo)", robots: { index: false } };

// Dev-only: every in-app Pro prompt (components/pro/ProNudge.tsx) with its real
// wording, to check them without playing a game or finishing a set. Shown to
// visitors without Pro while the campaign runs; "Hide for now" hides one for 3 days.
// Not served in production.
export default function ProNudgeDemoPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="max-w-[1000px] mx-auto px-md py-xl flex flex-col gap-lg">
      <h1 className="font-serif font-bold text-headline-lg">Pro prompts</h1>
      <ProNudge spot="practice" title="7 marks dropped. Want to know exactly where?" body="With Pro, Bro takes you through each question you lost marks on, hints first, and plans a redo." />
      <ProNudge spot="fortyfive" title="Good brain warm-up. Now the marks that count." body="Pro adds Bro on every page and your IA, EE and TOK marked against the criteria." />
      <ProNudge spot="flags" title="Fast with flags. How fast are you with mark schemes?" body="Pro adds Bro on every page and your IA, EE and TOK marked against the criteria." />
      <ProNudge spot="deadline" title="Done racing deadlines? Get ahead of the real ones." body="Pro plans your study around your test dates and marks your IA against the criteria." />
      <ProNudge spot="home" title="DiplomaPro: your IA marked like a moderator would" body="Plus Bro on every page for hints, practice built for you and your weeks planned." />
      <ProNudge spot="hub" title="Let Bro plan these weeks for you" body="Pro turns your test dates into study sessions on this calendar, each one opening the right practice." />
    </div>
  );
}
