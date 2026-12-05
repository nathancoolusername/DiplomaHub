import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getViewer } from "@/lib/data";
import { getDraftFileUrl, getReviewAllowance, getReviewProject, getReviewProjects, ReviewsNotReadyError } from "@/lib/data/supabase/reviews";
import { getUserSubjects } from "@/lib/data";
import { canUseFree, getInviteUrl } from "@/lib/review/free";
import { FreeReviewNext } from "@/components/review/FreeReviewNext";
import { NotReady } from "@/components/review/NotReady";
import { subjectById } from "@/lib/catalog";
import { criteriaView } from "@/lib/review/view";
import { reviewContext } from "@/lib/review/context";
import { ProjectView } from "@/components/review/ProjectView";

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
  const subjectName = project.subjectId ? (subjectById(project.subjectId as Parameters<typeof subjectById>[0])?.name ?? null) : null;

  return (
    <div className="max-w-[1320px] mx-auto px-md py-xl">
      <ProjectView project={project} criteria={view} allowance={allowance} canStart={canStart} isPro={viewer.isPro} subjectName={subjectName} selectedId={d ?? null} fileUrl={fileUrl} level={ctx.level ?? "SL"} />
      {showNext && (
        <FreeReviewNext
          free={allowance.free}
          inviteUrl={inviteUrl}
          started={others.map((p) => ({ kind: p.kind, subjectId: p.subjectId }))}
          subjects={subjects.map((s) => ({ id: s.subject.id as string, name: s.subject.shortName }))}
        />
      )}
    </div>
  );
}
