import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { card, h3, pageLede, pageTitle } from "@/components/design/kit";
import { DeleteSitting, GetFeedback, LookAgain } from "@/components/oral/buttons";
import { FeedbackView } from "@/components/oral/FeedbackView";
import "@/components/oral/oral.css";
import { FullOralOffer, WarmupNotes } from "@/components/oral/WarmupEnd";
import { NotOn, OralPage, sittingName } from "@/components/oral/pages";
import { requireSignedIn } from "@/components/oral/signed-in";
import { getSitting, OralsNotReadyError } from "@/lib/data/supabase/orals";
import { getProStatus } from "@/lib/data/supabase/pro";
import { getOralOffer } from "@/lib/oral/offer";
import { limitTier } from "@/lib/plans";
import { getCurrentUserId } from "@/app/lib/get-current-user";

export const metadata: Metadata = { title: "Oral feedback", robots: { index: false } };

const isOlderThan = (iso: string, minutes: number) => Date.now() - Date.parse(iso) > minutes * 60_000;

export default async function OralFeedbackPage({ params }: { params: Promise<{ session: string }> }) {
  const { session } = await params;
  await requireSignedIn(`/oral/feedback/${session}`);
  const s = await getSitting(session).catch((e) => {
    if (e instanceof OralsNotReadyError) return undefined;
    throw e;
  });
  if (s === undefined) return <NotOn />;
  if (!s) notFound();
  // Feedback takes minutes: over an hour after the start, the server gave up on it.
  const stuck = s.status === "marking" && isOlderThan(s.startedAt, 75);

  const uid = await getCurrentUserId();
  const offer = uid && s.kind === "warmup" && s.status === "done" ? await getOralOffer(uid, limitTier(await getProStatus()) !== "free") : null;

  return (
    <OralPage back={{ href: `/oral/${s.oralId}`, label: s.oral.issue }}>
      <h1 className={pageTitle}>{sittingName(s)}</h1>
      {s.report ? (
        <FeedbackView report={s.report} words={s} course={s.oral.course} lang={s.oral.lang} />
      ) : s.status === "marking" && !stuck ? (
        <>
          <LookAgain />
          <p className={pageLede} role="status">
            Your feedback is being written. It takes a minute or two and appears here by itself. You can leave this page.
          </p>
        </>
      ) : s.status === "failed" || stuck ? (
        <>
          <p className={pageLede}>The feedback didn&apos;t finish. What you said is saved, so nothing is lost and it won&apos;t use up another oral.</p>
          <GetFeedback session={s.id} label="Try again" />
        </>
      ) : s.status === "running" ? (
        <>
          <p className={pageLede}>This one was cut off before the end. {s.hasWords ? "What you'd said by then is saved." : "Nothing had been said yet."}</p>
          {s.hasWords && <GetFeedback session={s.id} label={s.kind === "full" ? "Get feedback on what I said" : "Finish it"} />}
        </>
      ) : (
        <>
          {/* The notes take a few seconds to write. */}
          {s.kind === "warmup" && !s.notes && !isOlderThan(s.startedAt, 10) && <LookAgain />}
          <p className={pageLede}>{s.kind === "full" ? "This one was too short to mark, so it didn't count towards your orals." : "Warm-ups get a note or two, not marks. A full oral is marked on every criterion."}</p>
          {(s.notes || offer) && (
            <div className="oral-table p-lg md:p-xl flex flex-col items-center gap-xl">
              {s.notes && <WarmupNotes notes={s.notes} />}
              {offer && <FullOralOffer offer={offer} course={s.oral.course} />}
            </div>
          )}
        </>
      )}

      {!s.report && (s.talk || s.turns.length > 0) && (
        <details className={`${card} p-lg`}>
          <summary className={`${h3} cursor-pointer`}>What you said</summary>
          <div className="pt-md flex flex-col gap-md text-body-md">
            {s.talk && <p className="text-on-surface whitespace-pre-line">{s.talk}</p>}
            {s.turns.map((t, i) => (
              <p key={i} className={t.who === "examiner" ? "font-semibold text-on-surface" : "pl-md border-l-2 border-outline-variant text-on-surface-variant"}>
                {t.text}
              </p>
            ))}
          </div>
        </details>
      )}
      <DeleteSitting id={s.id} oral={s.oralId} />
    </OralPage>
  );
}
