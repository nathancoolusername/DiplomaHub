"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { ArrowLeft, Check, Flame } from "lucide-react";
import { useSeen } from "@/components/home/marked/useSeen";
import { press, sm } from "@/components/design/kit";
import { Dialog } from "@/components/shared/Dialog";
import { saveClassTopicsAction, streakSetAction } from "@/app/practice/actions";
import { Spinner } from "@/components/spinner";
import type { PracticeStreak, StreakTopic } from "@/lib/data";

/**
 * The practice streak (Practice and Home): days in a row with at least one
 * question answered. Games don't count (Forty-Five and Flags have their own:
 * components/games/GameStreak.tsx). Before today's practice it says the
 * streak ends at midnight and offers 3 quick questions to keep it, in today's
 * subject (it rotates daily through the student's subjects, no languages).
 *
 * The button always asks: an old topic or a new one. The first time a subject
 * comes up it asks which topics they've done in class, and old topics only come
 * from those: we never guess a topic they may not have been taught.
 */
export function StreakCard({ streak }: { streak: PracticeStreak }) {
  const [starting, start] = useTransition();
  const [picking, setPicking] = useState(false);
  const [inClass, setInClass] = useState(streak.inClass);
  const topics = streak.topics ?? [];
  const { current, best, today } = streak;
  const days = (n: number) => `${n} ${n === 1 ? "day" : "days"}`;

  const headline =
    current === 0 ? "Start a streak today" : today ? `${days(current)} in a row` : `${days(current)} in a row: keep it going`;
  const line =
    current === 0
      ? best > 1
        ? `Your best was ${days(best)}. Answer one question today to start again.`
        : "Answer one practice question a day. Your streak shows next to your name on the leaderboard."
      : today
        ? `Today's done. Come back tomorrow to make it ${current + 1}.${best > current ? ` Best: ${days(best)}.` : ""}`
        : "You haven't practised today yet. One question keeps it alive; it ends at midnight.";

  const urgent = current > 0 && !today;

  return (
    <section
      aria-label="Practice streak"
      className={`rounded-xl border px-lg py-md flex flex-wrap items-center gap-x-lg gap-y-md ${
        urgent ? "border-[light-dark(#fdba74,#9a3412)] bg-[light-dark(#fff7ed,#2a1206)]" : "border-outline-variant bg-surface-container-lowest"
      }`}
    >
      <div className="flex-1 min-w-48 flex flex-col gap-0.5">
        <p className="text-body-lg font-semibold text-on-surface tabular-nums">{headline}</p>
        <p className="text-body-md text-on-surface-variant">{line}</p>
      </div>
      <StreakDays streak={streak} />
      {!today && (
        <div className="flex flex-wrap items-center gap-sm">
        <button
          type="button"
          disabled={starting}
          onClick={() => (topics.length ? setPicking(true) : start(() => streakSetAction(null, streak.subjectId)))}
          className={`${press} ${sm} shrink-0 disabled:opacity-60`}
        >
          {starting && !picking && <Spinner size={14} />}
          {starting
            ? "Building…"
            : streak.subject
              ? current > 0
                ? `Keep it: 3 ${streak.subject} questions`
                : `3 quick ${streak.subject} questions`
              : current > 0
                ? "Keep it: 3 questions"
                : "3 quick questions"}
        </button>
        </div>
      )}
      {picking && (
        <TopicDialog
          subject={streak.subject ?? "today's subject"}
          subjectId={streak.subjectId ?? null}
          topics={topics}
          inClass={inClass}
          onSaved={setInClass}
          busy={starting}
          onClose={() => !starting && setPicking(false)}
          onPick={(code) => start(() => streakSetAction(code, streak.subjectId))}
        />
      )}
    </section>
  );
}

type Step = "ask" | "old" | "new" | "class";
const row =
  "w-full min-h-11 flex items-center justify-between gap-sm rounded-lg border border-outline-variant bg-surface-container-lowest px-md py-sm text-left text-body-md font-semibold text-on-surface hover:border-primary disabled:opacity-60 cursor-pointer";

/** An old topic or a new one? Then which. Starts with what they've done in class, the first time. */
function TopicDialog({
  subject,
  subjectId,
  topics,
  inClass,
  onSaved,
  busy,
  onClose,
  onPick,
}: {
  subject: string;
  subjectId: string | null;
  topics: StreakTopic[];
  inClass: string[] | null | undefined;
  onSaved: (codes: string[]) => void;
  busy: boolean;
  onClose: () => void;
  /** Null: we pick, from the old ones. */
  onPick: (code: string | null) => void;
}) {
  const [step, setStep] = useState<Step>(inClass === null && subjectId ? "class" : "ask");
  const [picked, setPicked] = useState<string | null | undefined>(undefined);
  const [ticked, setTicked] = useState<string[]>(inClass ?? []);
  const [saving, startSaving] = useTransition();
  const [failed, setFailed] = useState(false);

  // Before the list exists (the migration), old means practised before.
  const isOld = (t: StreakTopic) => (inClass ? inClass.includes(t.code) : t.covered);
  const old = topics.filter(isOld);
  const fresh = topics.filter((t) => !isOld(t));

  const pick = (code: string | null) => {
    setPicked(code);
    onPick(code);
  };
  const save = () =>
    startSaving(async () => {
      setFailed(false);
      try {
        await saveClassTopicsAction(subjectId!, ticked);
        onSaved(ticked);
        setStep("ask");
      } catch {
        setFailed(true);
      }
    });

  if (step === "class") {
    return (
      <Dialog
        title={`What have you done in ${subject}?`}
        onClose={onClose}
        footer={
          <button type="button" disabled={saving || ticked.length === 0} onClick={save} className={`${press} ${sm}`}>
            {saving && <Spinner size={14} />}
            {saving ? "Saving…" : "Save"}
          </button>
        }
      >
        <div className="flex flex-col gap-md">
          <p className="text-body-md text-on-surface-variant">Tick the topics you&apos;ve done in class. Your streak questions stay on these, and you can change them any time.</p>
          <ul className="grid gap-xs">
            {topics.map((t) => {
              const on = ticked.includes(t.code);
              return (
                <li key={t.code}>
                  <button
                    type="button"
                    role="checkbox"
                    aria-checked={on}
                    disabled={saving}
                    onClick={() => setTicked((c) => (on ? c.filter((x) => x !== t.code) : [...c, t.code]))}
                    className={row}
                  >
                    {t.name}
                    <span
                      aria-hidden="true"
                      className={`shrink-0 w-5 h-5 rounded flex items-center justify-center border ${on ? "bg-primary border-primary text-on-primary" : "border-outline"}`}
                    >
                      {on && <Check size={14} strokeWidth={3} />}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {failed && (
            <p role="alert" className="text-body-md text-error">
              That didn&apos;t save. Try again.
            </p>
          )}
        </div>
      </Dialog>
    );
  }

  if (step === "ask") {
    return (
      <Dialog title={`3 ${subject} questions`} onClose={onClose}>
        <div className="flex flex-col gap-md">
          <p className="text-body-md text-on-surface-variant">Old topic or new topic?</p>
          <div className="grid gap-sm sm:grid-cols-2">
            <Choice title="Old topic" note={old.length ? "Go over something you've done." : "Nothing here yet. Start with a new one."} disabled={!old.length} onClick={() => setStep("old")} />
            <Choice title="New topic" note={fresh.length ? "Start one you haven't done yet." : "You've done them all."} disabled={!fresh.length} onClick={() => setStep("new")} />
          </div>
          {inClass && (
            <button
              type="button"
              onClick={() => {
                setTicked(inClass);
                setStep("class");
              }}
              className="self-start text-label-lg font-semibold text-primary hover:underline cursor-pointer"
            >
              Change what you&apos;ve done in class
            </button>
          )}
        </div>
      </Dialog>
    );
  }

  const list = step === "old" ? old : fresh;
  return (
    <Dialog title={step === "old" ? "Which old topic?" : "Which new topic?"} onClose={onClose}>
      <div className="flex flex-col gap-md">
        <ul className="grid gap-xs">
          {step === "old" && (
            <li>
              <button type="button" disabled={busy} onClick={() => pick(null)} className={row}>
                <span className="flex flex-col">
                  Pick for me
                  <span className="text-label-md font-normal text-on-surface-variant">Your weakest first</span>
                </span>
                {busy && picked === null && <Spinner size={16} />}
              </button>
            </li>
          )}
          {list.map((t) => (
            <li key={t.code}>
              <button type="button" disabled={busy} onClick={() => pick(t.code)} className={row}>
                {t.name}
                {busy && picked === t.code && <Spinner size={16} />}
              </button>
            </li>
          ))}
        </ul>
        <button
          type="button"
          disabled={busy}
          onClick={() => setStep("ask")}
          className="self-start inline-flex items-center gap-xs text-label-lg font-semibold text-primary hover:underline disabled:opacity-60 cursor-pointer"
        >
          <ArrowLeft size={16} /> Back
        </button>
      </div>
    </Dialog>
  );
}

function Choice({ title, note, disabled, onClick }: { title: string; note: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className="flex flex-col gap-0.5 rounded-xl border border-outline-variant bg-surface-container-lowest p-lg text-left enabled:hover:border-primary disabled:opacity-60 enabled:cursor-pointer"
    >
      <span className="text-body-lg font-semibold text-on-surface">{title}</span>
      <span className="text-body-md text-on-surface-variant">{note}</span>
    </button>
  );
}

const WEEK = ["M", "T", "W", "T", "F", "S", "S"];
const LETTERS = ["S", "M", "T", "W", "T", "F", "S"];
const noop = () => () => {};

/**
 * The week strip, as on the public homepage: practised days fill in one by one
 * when the card scrolls into view, then the flame. Today, not yet practised,
 * gets a dashed ring; days still to come are faint.
 *
 * With the real week from the database (migration 20270117120000) it's Monday
 * to Sunday. Before that, it's the last 7 days ending today with only the
 * current run filled, and the letters come from the student's own clock (so
 * they render after hydration).
 */
export function StreakDays({ streak, did = "practised" }: { streak: Pick<PracticeStreak, "current" | "today" | "week" | "todayIndex">; /** What was done on a filled day. */ did?: string }) {
  const { current, today, week, todayIndex } = streak;
  const [ref, seen] = useSeen<HTMLDivElement>(0.6);
  const clockDay = useSyncExternalStore(noop, () => new Date().getDay(), () => null);

  const real = week !== null && todayIndex !== null;
  const todayAt = real ? todayIndex : 6;
  // Fallback: the run ends today if it's done, else yesterday.
  const end = today ? 6 : 5;
  const lit = (i: number) => (real ? week[i] : current > 0 && i <= end && i > end - current);
  const litIdx = [0, 1, 2, 3, 4, 5, 6].filter(lit);
  const letter = (i: number) => (real ? WEEK[i] : clockDay === null ? "" : LETTERS[(clockDay - 6 + i + 7) % 7]);
  const label = real
    ? `This week: ${did} ${litIdx.length} of ${todayAt + 1} days so far. ${current > 0 ? `${current}-day streak.` : "No streak yet."}`
    : current > 0
      ? `${current}-day streak${today ? "" : ", today not done yet"}`
      : "No streak yet";

  return (
    <div ref={ref} className="flex items-center gap-1.5 shrink-0" role="img" aria-label={label}>
      {[0, 1, 2, 3, 4, 5, 6].map((i) => {
        const on = seen && lit(i);
        const pending = i === todayAt && !today;
        const future = i > todayAt;
        const delay = Math.max(0, litIdx.indexOf(i)) * 120;
        return (
          <span
            key={i}
            aria-hidden="true"
            className={`dm-motion w-8 h-8 rounded-[50%] flex items-center justify-center text-label-sm font-semibold ${
              on
                ? "bg-on-surface text-surface scale-100"
                : pending
                  ? "text-[light-dark(#c2410c,#fdba74)] border-[1.5px] border-dashed border-[light-dark(#c2410c,#fdba74)] scale-100"
                  : `bg-surface-container-lowest text-on-surface-variant ring-1 ring-inset ring-outline-variant scale-[0.92] ${future ? "opacity-50" : ""}`
            }`}
            style={{
              transition: `background-color 300ms ${delay}ms, color 300ms ${delay}ms, transform 400ms cubic-bezier(0.2, 0.8, 0.2, 1.4) ${delay}ms`,
            }}
          >
            {letter(i)}
          </span>
        );
      })}
      <span
        aria-hidden="true"
        className={`ml-xs inline-flex items-center gap-0.5 text-label-md font-semibold tabular-nums transition-opacity duration-300 ${
          current > 0 ? "text-[light-dark(#c2410c,#fdba74)]" : "text-on-surface-variant"
        } ${seen ? "opacity-100" : "opacity-0"}`}
        style={{ transitionDelay: `${litIdx.length * 120 + 60}ms` }}
      >
        <Flame size={16} className={current > 0 ? "fill-current" : ""} />
        {current}
      </span>
    </div>
  );
}
