import { notFound, redirect } from "next/navigation";
import { links } from "@/lib/practice/links";
import { getDismissedHints, getInstantMcqKeys, getSet, getSetQuestions, getSubject, getTopicTree, getViewer, revealMarkscheme, startOrResumeAttempt, syncStreakTimeZone } from "@/lib/data";
import { BOOKLET_TIP_ID, bookletFor } from "@/lib/booklets";
import { examPaceSeconds } from "@/lib/practice/pace";
import { getPhotoMarking } from "@/lib/data/supabase/photo-marks";
import { withLostTicks } from "@/lib/practice/photo-marks";
import { SetPlayer } from "@/components/practice/player/SetPlayer";

export default async function PlayPage({ params, searchParams }: { params: Promise<{ setId: string }>; searchParams: Promise<{ paper?: string; q?: string }> }) {
  const [{ setId }, { paper, q }] = await Promise.all([params, searchParams]);
  // Older links to a printed paper (?paper=1) go to marking it.
  if (paper === "1") redirect(links.markPaper(setId));
  // If the tips can't be read, the booklet tip stays hidden rather than risk repeating.
  // The streak counts days in the student's own time zone (never blocks: it swallows its errors).
  const [viewer, set, dismissed] = await Promise.all([getViewer(), getSet(setId), getDismissedHints().catch(() => [BOOKLET_TIP_ID]), syncStreakTimeZone()]);
  if (!set) notFound();

  const subject = getSubject(set.subjectId);
  if (!subject) notFound();

  // Resumes the unfinished attempt for this set if there is one.
  const [questions, { attempt, answers: saved }] = await Promise.all([getSetQuestions(setId), startOrResumeAttempt(setId)]);
  if (questions.length === 0) notFound();

  // Pro: what Bro already marked from photos in this set, also if the page was closed while it did.
  const photos = viewer.isPro && !attempt.timed ? await getPhotoMarking(attempt.id).catch(() => null) : null;
  const answers = photos?.marks ? withLostTicks(saved, photos.marks) : saved;

  // Untimed: bring back markschemes the student had already opened. Feedback
  // after each question: the MCQ answers come with the page so right/wrong
  // shows at once ({} before migration 23: the player falls back to asking
  // the server). Both at once.
  const [initialSchemes, mcqKeys] = await Promise.all([
    attempt.timed
      ? {}
      : Promise.all(
          answers.filter((a) => a.revealed).map(async (a) => [a.questionId, await revealMarkscheme(attempt.id, a.questionId)] as const),
        ).then((pairs) => Object.fromEntries(pairs)),
    !attempt.timed && set.settings.mcqFeedback === "each" && questions.some((q) => q.type === "mcq")
      ? getInstantMcqKeys(attempt.id).catch(() => ({}))
      : {},
  ]);

  const booklet = bookletFor(subject.id, set.settings.level);

  return (
    <SetPlayer
      // A fresh attempt (e.g. after finishing) must not reuse the old player state.
      key={attempt.id}
      set={set}
      attempt={attempt}
      questions={questions}
      initialAnswers={answers}
      initialSchemes={initialSchemes}
      mcqKeys={mcqKeys}
      examPaceS={examPaceSeconds(subject, set.settings.level, questions)}
      isPro={viewer.isPro}
      photos={photos}
      booklet={booklet}
      bookletTip={!!booklet && !dismissed.includes(BOOKLET_TIP_ID)}
      level={set.settings.level}
      topicNames={Object.fromEntries(getTopicTree(subject.id).map((t) => [t.code, t.name]))}
      // ?q=3 (a desk note's link back): open on question 3.
      startAt={typeof q === "string" && /^\d{1,3}$/.test(q) ? Number(q) : null}
    />
  );
}
