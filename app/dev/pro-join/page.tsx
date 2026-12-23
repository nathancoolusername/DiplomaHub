import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { JoinCheckout, ParentDone, PaymentOnItsWay } from "@/components/pro/JoinCheckout";
import { MypParentGate } from "@/components/pro/MypParentGate";
import { ParentPitch } from "@/components/pro/ParentPitch";
import { PlanCards } from "@/components/pro/landing/PlanCards";
import { ProFaq } from "@/components/pro/landing/ProFaq";
import { FreeReviewNext } from "@/components/review/FreeReviewNext";
import { euros, examOptions, freeUntilLabel, joinPrice } from "@/lib/campaign";

export const metadata: Metadata = { title: "Joining Pro (demo)", robots: { index: false } };

// Dev-only: everything a student or parent sees on the way to joining Pro,
// with sample data. It follows the campaign's date like the real pages: set
// NEXT_PUBLIC_DEV_CAMPAIGN_ENDS_AT to a past date to see it after the launch.
// The card form is Stripe's own; its button needs a real session, so it stops
// at "Sign in to join DiplomaPro". Not served in production.
export default function ProJoinDemoPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const endDate = freeUntilLabel();
  const price = joinPrice(0);
  const sessions = examOptions([
    { id: "may-2027", label: "May 2027", firstExamDate: "2027-04-23" },
    { id: "nov-2027", label: "November 2027", firstExamDate: "2027-10-20" },
    { id: "may-2028", label: "May 2028", firstExamDate: "2028-04-24" },
    { id: "nov-2028", label: "November 2028", firstExamDate: "2028-10-18" },
  ]);
  const payUrl = "http://localhost:3000/pro/pay/demo";
  return (
    <div className="w-full max-w-[1400px] mx-auto px-md md:px-lg py-xl flex flex-col gap-xl">
      <PlanCards price={price} sessions={sessions} mySessionId="may-2027" endDate={endDate} checkoutOpen signedIn payUrl={payUrl} ask="until_exams" />
      <JoinCheckout price={price} endDate={endDate} sessions={sessions} mySessionId="may-2027" email="student@example.com" />
      <ParentPitch price={euros(price)} lowestPrice="€6.99" endDate={endDate} reviewsPerMonth={6} checkoutOpen payUrl={payUrl} />
      <MypParentGate payUrl={payUrl} endDate={endDate} price={euros(price)}>
        <p>The card form</p>
      </MypParentGate>
      <FreeReviewNext
        free={null}
        inviteUrl={null}
        started={[]}
        subjects={[]}
        offer={{ endDate, price: euros(price), reviewsPerMonth: 6, mark: "13–14", max: 20, toWin: 6, priorities: 3, payUrl }}
      />
      <ProFaq endDate={endDate} price={euros(price)} lowestPrice="€6.99" reviewsPerMonth={6} broPerDay={150} broPerMonth={300} trialBroPerDay={40} trialReviews={1} checkoutOpen />
      <ParentDone name="Sam" endDate={endDate} />
      <PaymentOnItsWay name="Sam" />
    </div>
  );
}
