import type { Metadata } from "next";
import { getCurrentUserId, getCurrentUserProfile } from "@/app/lib/get-current-user";
import { isAdmin } from "@/app/lib/admin";
import { MypHome } from "@/components/myp/MypHome";
import { MypLanding } from "@/components/myp/MypLanding";
import "@/components/design/desk.css";

export const metadata: Metadata = {
  title: "DiplomaHub for the MYP: Personal Project, resources and reviews",
  description:
    "A countdown to your Personal Project report, MYP resources shared by students, and Personal Project and ePortfolio reviews with DiplomaPro.",
  alternates: { canonical: "/myp" },
};

// MYP students get their page (on the desk, like Home); everyone else the
// landing page ambassadors share. Admins see the student page; ?view=landing
// shows them the other one.
export default async function MypPage({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const userId = await getCurrentUserId();
  const profile = userId ? await getCurrentUserProfile() : null;
  const { view } = await searchParams;
  const student = !!userId && (profile?.ib_year === "MYP" || (isAdmin(userId) && view !== "landing"));

  if (student) {
    return (
      <div className="paper-desk">
        <MypHome />
      </div>
    );
  }
  return <MypLanding signedIn={!!userId} />;
}
