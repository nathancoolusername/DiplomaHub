import "@/components/design/desk.css";
import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getViewer } from "@/lib/data";
import { getDraftFileUrl, getReviewAllowance, getReviewProject, getReviewProjects, ReviewsNotReadyError } from "@/lib/data/supabase/reviews";
import { getUserSubjects } from "@/lib/data";
import { canUseFree, getInviteUrl } from "@/lib/review/free";
import { FreeReviewNext, type ProOffer } from "@/components/review/FreeReviewNext";
import { euros, freeUntilLabel, joinPrice } from "@/lib/campaign";
import { PRO_COMING_SOON, REVIEW_CAPS } from "@/lib/plans";
import { getCampaignJoined } from "@/lib/data/supabase/campaign";
import { parentPayUrl } from "@/lib/stripe/parent-link";
import { hasSignedUp } from "@/lib/stripe/signup";
import { NotReady } from "@/components/review/NotReady";
import { subjectById } from "@/lib/catalog";
import { criteriaView } from "@/lib/review/view";
import { reviewContext } from "@/lib/review/context";
import { ProjectView } from "@/components/review/ProjectView";
import type { Report } from "@/lib/review/report";
import { SyncNavFreeReviews } from "@/components/nav-free-reviews";

export const metadata: Metadata = { title: "Coursework review", robots: { index: false } };

export default async function ReviewProjectPage({ params, searchParams }: { params: Promise<{ projectId: string }>; searchParams: Promise<{ d?: string }> }) {
  const { projectId } = await params;
  const { d } = await searchParams;
  const uid = await getCurrentUserId();
  if (!uid) redirect(`/login?next=/review/${projectId}`);
  if (!/^[0-9a-f-]{36}$/i.test(projectId)) notFound();
  // Your own project is always yours to read (RLS); starting new work needs Pro or a free review.
  let project, allowance, viewer;
  try {
    [project, allowance, viewer] = await Promise.all([getReviewProject(projectId), getReviewAllowance(), getViewer()]);
  } catch (e) {
    if (e instanceof ReviewsNotReadyError) return <NotReady />;
    throw e;
  }
  if (!project) notFound();
  const canStart = viewer.isPro || canUseFree(allowance.free);
  // After a free review: what else they could get reviewed, and how.
  const showNext = !viewer.isPro && project.drafts.some((x) => x.status === "done");
  const [inviteUrl, others, subjects] = showNext
    ? await Promise.all([getInviteUrl(uid), getReviewProjects().catch(() => []), getUserSubjects().catch(() => [])])
    : [null, [], []];
  // The PDF for the draft on show, so its review can be read on the page itself.
  const shown = project.drafts.find((x) => x.id === d) ?? project.drafts[0];
  const fileUrl = shown?.status === "done" ? await getDraftFileUrl(shown.id) : null;
  const ctx = await reviewContext(uid, project.subjectId, project.level);
  const view = criteriaView(project.kind, project.subjectId, ctx);
  if (!view) notFound();
  const offer = showNext && !PRO_COMING_SOON ? await proOffer(uid, project.drafts, view.criteria).catch(() => null) : null;
  const subjectName = project.subjectId ? (subjectById(project.subjectId as Parameters<typeof subjectById>[0])?.name ?? null) : null;

  return (
    <div className="paper-desk min-h-[calc(100vh-4rem)]">
      {allowance.free && <SyncNavFreeReviews uid={uid} left={canUseFree(allowance.free) ? allowance.free.left : 0} />}
    <div className="max-w-[1320px] mx-auto px-md md:px-xl py-12 md:py-14">
      {offer && (
        <a
          href="#pro-offer"
          className="mb-md rounded-lg bg-primary-fixed text-on-primary-fixed px-lg py-sm flex flex-wrap items-center justify-between gap-sm hover:opacity-95 print:hidden"
        >
          <span className="font-semibold">Fix it, upload the redraft, see your marks move{offer.endDate ? `: DiplomaPro is free until ${offer.endDate}` : " with DiplomaPro"}</span>
          <span className="text-label-md font-bold">See how ↓</span>
        </a>
      )}
      <ProjectView project={project} criteria={view} allowance={allowance} canStart={canStart} isPro={viewer.isPro} subjectName={subjectName} selectedId={d ?? null} fileUrl={fileUrl} level={ctx.level ?? "SL"} />
      {showNext && (
        <FreeReviewNext
          free={allowance.free}
          inviteUrl={inviteUrl}
          started={others.map((p) => ({ kind: p.kind, subjectId: p.subjectId }))}
          subjects={subjects.map((s) => ({ id: s.subject.id as string, name: s.subject.shortName }))}
          offer={offer}
        />
      )}
    </div>
    </div>
  );
}

/**
 * The Pro card under a free review, from the latest finished draft: its mark
 * range, the marks above the top of that range, and how many priorities it
 * gave. Null once they've saved a card (they're on a trial then anyway).
 */
async function proOffer(
  uid: string,
  drafts: { status: string; report: Report | null }[],
  criteria: { id: string; max: number }[],
): Promise<ProOffer | null> {
  const [signedUp, joined, payUrl] = await Promise.all([hasSignedUp(uid), getCampaignJoined().catch(() => 0), parentPayUrl(uid).catch(() => null)]);
  if (signedUp) return null;
  const report = drafts.find((d) => d.status === "done" && d.report)?.report ?? null;
  const maxOf = new Map(criteria.map((c) => [c.id, c.max]));
  const marked = (report?.criteria ?? []).filter((c) => !c.not_assessed && maxOf.has(c.id));
  const low = marked.reduce((n, c) => n + c.mark_low, 0);
  const high = marked.reduce((n, c) => n + c.mark_high, 0);
  const max = marked.reduce((n, c) => n + maxOf.get(c.id)!, 0);
  return {
    endDate: freeUntilLabel(),
    price: euros(joinPrice(joined)),
    reviewsPerMonth: REVIEW_CAPS.pro,
    mark: marked.length ? (low === high ? `${high}` : `${low}–${high}`) : null,
    max,
    toWin: Math.max(0, max - high),
    priorities: report?.priorities.length ?? 0,
    payUrl,
  };
}
