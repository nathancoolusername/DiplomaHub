import Link from "next/link";
import { proPlansHref } from "@/lib/ref";
import { ArrowRight, Check } from "lucide-react";
import { IA_SUBJECTS, type ReviewKind } from "@/lib/review/labels";
import { canUseFree, type FreeReviews } from "@/lib/review/free";
import { InviteCard } from "./InviteCard";
import { AskParentButton } from "@/components/pro/AskParentButton";

/**
 * Under a free review: the rest of the student's coursework that could be
 * reviewed (their IA subjects, the EE, TOK), and the two ways to get more
 * reviews: a free one per friend invited, or DiplomaPro's 6 a month.
 *
 * While sign-up is open, `offer` adds the Pro card (decided 2026-12-06: right
 * after a free review is when a student has just seen what Pro does), built
 * from their own review: the mark, what's still on the table, the redraft.
 */

export type ProOffer = {
  /** Free until then; null after the launch campaign, when joining means paying today. */
  endDate: string | null;
  price: string;
  reviewsPerMonth: number;
  /** Their latest review: "14–15" of `max`, and the marks above the top of that range. */
  mark: string | null;
  max: number;
  toWin: number;
  priorities: number;
  payUrl: string | null;
};

export function FreeReviewNext({
  free,
  inviteUrl,
  started,
  subjects,
  offer,
}: {
  free: FreeReviews | null;
  inviteUrl: string | null;
  /** Projects they already have. */
  started: { kind: ReviewKind; subjectId: string | null }[];
  /** Their subjects. */
  subjects: { id: string; name: string }[];
  offer?: ProOffer | null;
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
      {offer && <ProCard offer={offer} />}
      <div className="rounded-lg bg-primary-fixed text-on-primary-fixed p-lg flex flex-col gap-sm">
        <h2 className="font-semibold tracking-[-0.02em] text-headline-md">{freeLeft > 0 ? `You have ${freeLeft} free review${freeLeft === 1 ? "" : "s"} left` : "What about the rest of your coursework?"}</h2>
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
            : offer
              ? "Each of these, and every redraft, can be reviewed with DiplomaPro."
              : "DiplomaPro gives you 6 reviews a month: every IA, your EE and TOK, and each redraft, so you can see your marks move."}
        </p>
        <div className="flex flex-wrap gap-sm pt-xs">
          {freeLeft > 0 ? (
            <Link href="/review/new" className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-semibold hover:opacity-90">
              Start another project <ArrowRight size={16} aria-hidden="true" />
            </Link>
          ) : offer ? null : (
            <Link href={proPlansHref("review")} className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-semibold hover:opacity-90">
              See DiplomaPro <ArrowRight size={16} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
      {free?.open && inviteUrl && free.friends < free.inviteMax && <InviteCard url={inviteUrl} friends={free.friends} max={free.inviteMax} />}
    </section>
  );
}

function ProCard({ offer }: { offer: ProOffer }) {
  const points = [
    offer.priorities > 0 ? `Fix the ${offer.priorities} changes above, upload the redraft, and see which marks moved` : "Upload each redraft and see which marks moved",
    `${offer.reviewsPerMonth} reviews a month: every IA, your EE and TOK, any mix`,
    "Ask Bro about any comment, on the page it's about",
  ];
  return (
    <div id="pro-offer" className="scroll-mt-24 rounded-xl bg-primary text-on-primary p-lg md:p-xl flex flex-col gap-md">
      <p className="text-label-md font-bold opacity-90">DiplomaPro · {offer.endDate ? `free until ${offer.endDate}` : `${offer.price} a month`}</p>
      <h2 className="font-semibold tracking-[-0.02em] text-headline-md md:text-headline-lg">
        {offer.mark !== null && offer.toWin > 0
          ? `${offer.mark} / ${offer.max} now. Up to ${offer.toWin} more mark${offer.toWin === 1 ? "" : "s"} are still there to win.`
          : "Now see what your next draft is worth."}
      </h2>
      <ul className="flex flex-col gap-xs">
        {points.map((t) => (
          <li key={t} className="flex items-start gap-sm text-body-md">
            <Check size={18} className="shrink-0 mt-0.5" aria-hidden="true" />
            {t}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-sm pt-xs">
        <Link href="/pro/join?ref=review" className="inline-flex items-center gap-xs rounded-lg bg-on-primary text-primary px-lg py-sm font-bold hover:opacity-90">
          {offer.endDate ? "Start Pro free" : "Get DiplomaPro"} <ArrowRight size={16} aria-hidden="true" />
        </Link>
        {offer.payUrl && (
          <AskParentButton
            payUrl={offer.payUrl}
            endDate={offer.endDate}
            price={offer.price}
            className="inline-flex items-center gap-xs rounded-lg border border-on-primary/60 px-lg py-sm font-bold hover:bg-on-primary/10 cursor-pointer"
          />
        )}
      </div>
      <p className="text-label-md opacity-90">
        {offer.endDate
          ? `Nothing is charged until ${offer.endDate}, then ${offer.price} a month or less as more students join. Cancel before then and you pay nothing.`
          : "Cancel any time, or pay once until your exams and save 20%."}
      </p>
    </div>
  );
}
