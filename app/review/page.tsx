import type { Metadata } from "next";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getViewer } from "@/lib/data";
import { getReviewAllowance, getReviewProjects, ReviewsNotReadyError } from "@/lib/data/supabase/reviews";
import { NotReady } from "@/components/review/NotReady";
import { subjectById } from "@/lib/catalog";
import { criteriaView } from "@/lib/review/view";
import { reviewContext } from "@/lib/review/context";
import { OralCard } from "@/components/oral/OralCard";
import { CourseworkDesk, type DeskItem } from "@/components/review/CourseworkDesk";
import { InviteCard } from "@/components/review/InviteCard";
import { InviteCodeBox } from "@/components/review/InviteCodeBox";
import { SyncNavFreeReviews } from "@/components/nav-free-reviews";
import { canClaimInvite, canUseFree, freeReviewsOpen, getInviteUrl } from "@/lib/review/free";
import { FreeReviewLanding } from "@/components/review/FreeReviewLanding";

export const metadata: Metadata = {
  title: "Free IA, EE and TOK review",
  description: "Upload a draft of your IB IA, extended essay or TOK essay and get it marked against the official criteria. Your first review is free.",
  alternates: { canonical: "/review" },
};

// /review: the student's IA, EE and TOK projects, each with its drafts and
// reviews, and what they can still use: Pro's 6 a month, or a free review
// (one each, plus one per friend who signs up with their invite link).
// With neither, it stays open (it's in the menu) and says how to get more.
// Signed out, it's the page that sells the free review.
export default async function ReviewHomePage() {
  const uid = await getCurrentUserId();
  if (!uid) return <FreeReviewLanding open={await freeReviewsOpen()} />;
  let projects, allowance, viewer, inviteUrl, claimInvite;
  try {
    [projects, allowance, viewer, inviteUrl, claimInvite] = await Promise.all([getReviewProjects(), getReviewAllowance(), getViewer(), getInviteUrl(uid), canClaimInvite(uid)]);
  } catch (e) {
    if (e instanceof ReviewsNotReadyError) return <NotReady />;
    throw e;
  }
  const canStart = viewer.isPro || canUseFree(allowance.free);
  const free = allowance.free;
  const noMore = !!free && !free.open ? "Free reviews have all been given out for now." : "You've used your free review.";

  const contexts = Object.fromEntries(await Promise.all(projects.map(async (p) => [p.id, await reviewContext(uid, p.subjectId, p.level)] as const)));

  const items: DeskItem[] = projects.map((p) => ({
    project: p,
    view: criteriaView(p.kind, p.subjectId, contexts[p.id]),
    subject: p.subjectId ? (subjectById(p.subjectId as Parameters<typeof subjectById>[0])?.shortName ?? null) : null,
  }));

  return (
    <>
      {free && <SyncNavFreeReviews uid={uid} left={canUseFree(free) ? free.left : 0} />}
      <CourseworkDesk
        items={items}
        allowance={allowance}
        canStart={canStart}
        emptyTitle={canStart ? "Put your first draft on the desk" : noMore}
        emptyText={
          canStart
            ? "Start a project for each piece: your Maths IA, your EE, your TOK essay. Every draft stays with it, so you can watch the marks move."
            : free?.open && free.friends < free.inviteMax
              ? "Invite a friend with your link below for another one, or join DiplomaPro for 6 a month."
              : "DiplomaPro gives you 6 a month, for any mix of IAs, your EE and TOK."
        }
      >
        <OralCard isPro={viewer.isPro} />
        {free?.open && claimInvite && <InviteCodeBox />}
        {free?.open && inviteUrl && <InviteCard url={inviteUrl} friends={free.friends} max={free.inviteMax} />}
      </CourseworkDesk>
    </>
  );
}
