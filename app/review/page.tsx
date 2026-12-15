import type { Metadata } from "next";
import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getViewer } from "@/lib/data";
import { getReviewAllowance, getReviewProjects, ReviewsNotReadyError } from "@/lib/data/supabase/reviews";
import { NotReady } from "@/components/review/NotReady";
import { subjectById } from "@/lib/catalog";
import { KIND_LABELS } from "@/lib/review/labels";
import { reportTotal } from "@/lib/review/report";
import { criteriaView } from "@/lib/review/view";
import { reviewContext } from "@/lib/review/context";
import { links } from "@/lib/practice/links";
import { AllowancePill } from "@/components/review/AllowancePill";
import { InviteCard } from "@/components/review/InviteCard";
import { InviteCodeBox } from "@/components/review/InviteCodeBox";
import { SyncNavFreeReviews } from "@/components/nav-free-reviews";
import { canClaimInvite, canUseFree, freeReviewsOpen, getInviteUrl } from "@/lib/review/free";
import { FreeReviewLanding } from "@/components/review/FreeReviewLanding";
import { h2, press, sm } from "@/components/design/kit";

export const metadata: Metadata = {
  title: "Free IA, EE and TOK review",
  description: "Upload a draft of your IB IA, extended essay or TOK essay and get it marked against the official criteria. Your first review is free.",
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

  return (
    <div className="dh-page-bg bg-surface-container-low min-h-[calc(100vh-4rem)]">
      {free && <SyncNavFreeReviews uid={uid} left={canUseFree(free) ? free.left : 0} />}
    <div className="max-w-[1100px] mx-auto px-md md:px-xl py-12 md:py-14 flex flex-col gap-lg">
      <header className="flex flex-col gap-sm">
        <h1 className={`${h2} md:text-[2.75rem] md:leading-[1.1]`}>Coursework review</h1>
        <p className="text-body-lg text-on-surface-variant max-w-[720px]">
          Upload a draft of your IA, extended essay or TOK work. Bro marks it against the official criteria like a moderator would, pins comments to your
          pages, and tracks what changes from draft to draft.
        </p>
        <div className="flex flex-wrap items-center gap-sm">
          {canStart ? (
            <Link href="/review/new" className={`${press} ${sm}`}>
              <Plus size={16} aria-hidden="true" /> New project
            </Link>
          ) : (
            <Link href={links.plans()} className={`${press} ${sm}`}>
              Join DiplomaPro for 6 a month
            </Link>
          )}
          <AllowancePill allowance={allowance} />
        </div>
      </header>

      {free?.open && claimInvite && <InviteCodeBox />}

      {free?.open && inviteUrl && <InviteCard url={inviteUrl} friends={free.friends} max={free.inviteMax} />}

      {projects.length === 0 ? (
        <section className="rounded-lg border border-dashed border-outline-variant p-xl flex flex-col items-center text-center gap-sm">
          <FileText size={28} className="text-primary" aria-hidden="true" />
          <p className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">{canStart ? "Nothing here yet" : noMore}</p>
          <p className="text-body-md text-on-surface-variant max-w-[480px]">
            {canStart
              ? "Start a project for each piece of coursework: your Maths IA, your EE, your TOK essay. Every draft you upload stays with it, so you can see your marks move."
              : free?.open && free.friends < free.inviteMax
                ? "Invite a friend with your link above for another one, or join DiplomaPro for 6 a month."
                : "DiplomaPro gives you 6 a month, for any mix of IAs, your EE and TOK."}
          </p>
        </section>
      ) : (
        <ul className="grid gap-md sm:grid-cols-2">
          {projects.map((p) => {
            const latest = p.drafts[0];
            const done = p.drafts.find((d) => d.status === "done" && d.report);
            const view = criteriaView(p.kind, p.subjectId, contexts[p.id]);
            const total = done?.report && view ? reportTotal(done.report, Object.fromEntries(view.criteria.map((c) => [c.id, c.max]))) : null;
            const subject = p.subjectId ? subjectById(p.subjectId as Parameters<typeof subjectById>[0])?.shortName : null;
            return (
              <li key={p.id}>
                <Link
                  href={`/review/${p.id}`}
                  className="h-full rounded-lg bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-xs hover:border-on-surface-variant transition-colors"
                >
                  <span className="text-label-sm text-on-surface-variant">
                    {KIND_LABELS[p.kind]}
                    {subject ? ` · ${subject}` : ""}
                  </span>
                  <span className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">{p.title}</span>
                  {p.question && <span className="text-label-md text-on-surface-variant line-clamp-2">{p.question}</span>}
                  <span className="mt-auto pt-sm text-label-md text-on-surface-variant">
                    {!latest
                      ? "No drafts yet"
                      : latest.status === "marking"
                        ? `Draft ${latest.version} is being reviewed. It'll be ready in a few minutes.`
                        : total && view
                          ? `Latest review: ${total.low === total.high ? total.low : `${total.low}–${total.high}`} / ${total.max ?? view.total} · ${p.drafts.length} draft${p.drafts.length === 1 ? "" : "s"}`
                          : `Draft ${latest.version} uploaded`}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
    </div>
  );
}
