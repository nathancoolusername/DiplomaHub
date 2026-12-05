import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { IA_SUBJECTS, type ReviewKind } from "@/lib/review/labels";
import { canUseFree, type FreeReviews } from "@/lib/review/free";
import { links } from "@/lib/practice/links";
import { InviteCard } from "./InviteCard";

/**
 * Under a free review: the rest of the student's coursework that could be
 * reviewed (their IA subjects, the EE, TOK), and the two ways to get more
 * reviews: a free one per friend invited, or DiplomaPro's 6 a month.
 */
export function FreeReviewNext({
  free,
  inviteUrl,
  started,
  subjects,
}: {
  free: FreeReviews | null;
  inviteUrl: string | null;
  /** Projects they already have. */
  started: { kind: ReviewKind; subjectId: string | null }[];
  /** Their subjects. */
  subjects: { id: string; name: string }[];
}) {
  const has = (kind: ReviewKind, subjectId: string | null = null) => started.some((p) => p.kind === kind && (subjectId === null || p.subjectId === subjectId));
  const todo = [
    ...subjects.filter((s) => s.id in IA_SUBJECTS && !has("ia", s.id)).map((s) => `${s.name} IA`),
    ...(has("ee") ? [] : ["Extended essay"]),
    ...(has("tok_essay") ? [] : ["TOK essay"]),
  ];
  const freeLeft = canUseFree(free) ? free!.left : 0;

  return (
    <section className="mt-xl flex flex-col gap-md print:hidden">
      <div className="rounded-2xl bg-primary-fixed text-on-primary-fixed p-lg flex flex-col gap-sm">
        <h2 className="font-serif font-bold text-headline-md">{freeLeft > 0 ? `You have ${freeLeft} free review${freeLeft === 1 ? "" : "s"} left` : "What about the rest of your coursework?"}</h2>
        {todo.length > 0 && (
          <ul className="flex flex-wrap gap-xs" aria-label="Coursework not reviewed yet">
            {todo.map((t) => (
              <li key={t} className="rounded-full bg-surface-container-lowest/70 px-md py-0.5 text-label-md">
                {t}
              </li>
            ))}
          </ul>
        )}
        <p className="text-body-md">
          {freeLeft > 0
            ? "Use it on another piece, or on your next draft to see what your changes are worth."
            : "DiplomaPro gives you 6 reviews a month: every IA, your EE and TOK, and each redraft, so you can see your marks move."}
        </p>
        <div className="flex flex-wrap gap-sm pt-xs">
          {freeLeft > 0 ? (
            <Link href="/review/new" className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-semibold hover:opacity-90">
              Start another project <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ) : (
            <Link href={links.plans()} className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-semibold hover:opacity-90">
              See DiplomaPro <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
      {free?.open && inviteUrl && free.friends < free.inviteMax && <InviteCard url={inviteUrl} friends={free.friends} max={free.inviteMax} />}
    </section>
  );
}
