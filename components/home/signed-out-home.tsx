import { FinalCta, Hero, LibrarySection, Loop, MarkedFan, ProSection } from "./system/sections";
import { OralShowcase } from "@/components/oral/OralShowcase";
import { PRO_ORALS_PER_MONTH } from "@/lib/plans";
import { AmbassadorsSection } from "./system/AmbassadorsSection";
import { LeaderboardSection } from "./system/LeaderboardSection";
import { RoomsSection } from "./system/RoomsSection";
import { freeReviewsOpen } from "@/lib/review/free";

// The signed-out homepage, led by practice (what students use most), then mock orals, with live
// rooms after Pro. Everything here is the same for every visitor (ISR, see
// app/page.tsx), so nothing reads per-user data (the leaderboard is the public
// board, read signed out and cached hourly).
export default async function SignedOutHome() {
  // Free coursework reviews, while the budget lasts (cached with the page, hourly).
  const freeReview = await freeReviewsOpen().catch(() => false);
  return (
    <div className="flex flex-col">
      <Hero freeReview={freeReview} />
      <MarkedFan />
      <div className="px-md py-20">
        <OralShowcase perMonth={PRO_ORALS_PER_MONTH} className="max-w-[1120px] mx-auto" />
      </div>
      <ProSection freeReview={freeReview} />
      <RoomsSection />
      <AmbassadorsSection />
      <Loop />
      <LeaderboardSection />
      <LibrarySection />
      <FinalCta />
    </div>
  );
}
