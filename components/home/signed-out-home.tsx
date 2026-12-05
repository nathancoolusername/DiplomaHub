import DeadlineTeaser from "./signed-out/DeadlineTeaser";
import { FinalCta, Hero, LibrarySection, Loop, ProSection, Stats, StayOnTrack, TryIt } from "./system/sections";
import { freeReviewsOpen } from "@/lib/review/free";

// The signed-out homepage, led by practice (what students use most). Everything here is
// the same for every visitor (ISR, see app/page.tsx), so nothing reads
// per-user data. Wrapped (still being built) is in ./system/upcoming.tsx
// (preview at /dev/home); add it here when it ships.
export default async function SignedOutHome() {
  // Free coursework reviews, while the budget lasts (cached with the page, hourly).
  const freeReview = await freeReviewsOpen().catch(() => false);
  return (
    <div className="flex flex-col">
      <Hero freeReview={freeReview} />
      <Stats />
      <TryIt />
      <ProSection freeReview={freeReview} />
      <Loop />
      <LibrarySection />
      <StayOnTrack />
      <DeadlineTeaser />
      <FinalCta />
    </div>
  );
}
