import { notFound, redirect } from "next/navigation";
import { getAttemptPoints, getAttemptResult, getMarksWonBack, getMySquads, getPastSets, getMyStanding, getViewer } from "@/lib/data";
import { getPhotoMarking } from "@/lib/data/supabase/photo-marks";
import { links } from "@/lib/practice/links";
import { MarkingStep } from "@/components/practice/results/MarkingStep";
import { ResultsView } from "@/components/practice/results/ResultsView";

export default async function AttemptPage({ params }: { params: Promise<{ attemptId: string }> }) {
  const { attemptId } = await params;
  const [viewer, result] = await Promise.all([getViewer(), getAttemptResult(attemptId)]);
  if (!result) notFound();

  if (result.attempt.status === "in_progress") redirect(links.play(result.set.id));
  if (result.attempt.status === "marking") return <MarkingStep result={result} isPro={viewer.isPro} photos={await getPhotoMarking(attemptId).catch(() => null)} />;
  // Points this set earned and the new weekly rank; skipped quietly if the leaderboard isn't set up.
  // And where it puts them in their first squad (with at least one friend in it).
  const [points, standing, squads, photos] = await Promise.all([getAttemptPoints(attemptId).catch(() => null), getMyStanding("week").catch(() => null), getMySquads(), getPhotoMarking(attemptId).catch(() => null)]);
  // Marks this set won back. Counted from its finish time, so only for the latest set: an older one would claim later wins too.
  const latest = (await getPastSets({ limit: 1 }).catch(() => []))[0]?.attempt.id === attemptId;
  const wonBack = latest && result.attempt.finishedAt ? ((await getMarksWonBack(result.attempt.finishedAt))?.wonSince ?? 0) : 0;
  const squad = squads.find((s) => s.members > 1 && s.myRank) ?? null;
  return (
    <ResultsView
      result={result}
      isPro={viewer.isPro}
      points={points}
      photos={photos?.marks}
      wonBack={wonBack}
      standing={standing}
      squad={squad && { id: squad.id, name: squad.name, rank: squad.myRank!, members: squad.members }}
    />
  );
}
