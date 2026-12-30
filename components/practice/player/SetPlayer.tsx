"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, useTransition } from "react";
import { unstable_rethrow, useRouter } from "next/navigation";
import { ArrowRight, BookOpen, CheckCheck, ChevronLeft, ChevronRight, Flag, LayoutGrid, Lightbulb, Table2, X } from "lucide-react";
import type { Attempt, AttemptAnswer, Level, Markscheme, PracticeSet, Question } from "@/lib/data/types";
import { topicOfSubtopic, type Booklet } from "@/lib/booklets";
import { isAnswered } from "@/lib/practice/marking";
import { links } from "@/lib/practice/links";
import { discardAttemptAction, finishAttemptAction, revealMarkschemeAction, saveAnswerAction } from "@/app/practice/actions";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { QuestionFigures } from "@/components/shared/QuestionFigures";
import { openBro, useBroOverride, useBroQuestion } from "@/components/shared/bro/bro-visibility";
import { McqAnswer } from "./McqAnswer";
import { BroTasteCard } from "./BroTasteCard";
import { Navigator, type DotState } from "./Navigator";
import { PlayerTimer } from "./PlayerTimer";
import { ShortAnswer } from "./ShortAnswer";
import type { PhotoJob } from "./PhotoBox";
import type { MarkedQuestion, PhotoAllowance } from "@/lib/data/supabase/photo-marks";
import { hasTyped, type PhotoMarks } from "@/lib/practice/photo-marks";
import { EssayAnswer } from "./EssayAnswer";
import { paperLabel } from "./question-format";
import { ReportQuestion } from "../ReportQuestion";
import { forgetUnsaved, keepUnsaved, readUnsaved } from "@/lib/practice/unsaved";
import { BookletPanel } from "./BookletPanel";
import { ReferenceViewer } from "./ReferenceViewer";
import { useHintTurn } from "@/components/shared/FirstTimeHint";
import { BOOKLET_TIP_ID } from "@/lib/booklets";
import { card, press, pressQuiet, sm } from "@/components/design/kit";
import { NoteThisButton } from "@/components/desk-notes/NoteThisButton";

const SAVE_DELAY_MS = 600;
/** Waits between tries when an answer doesn't save; the last one repeats. */
const RETRY_MS = [2_000, 5_000, 10_000, 20_000];
/** Failed tries before the student hears about it. */
const QUIET_TRIES = 3;
const BOTTOM_BAR_PX = 72;
// Whether the booklet was left open, so it stays open from set to set (this browser only).
const BOOKLET_OPEN_KEY = "dp-booklet-open";
const noSubscribe = () => () => {};
const BIG_SCREEN = () => window.matchMedia("(min-width: 1024px)").matches;

function readBookletOpen(): boolean {
  try {
    // Phones: it would cover half the question before it's been read.
    return BIG_SCREEN() && localStorage.getItem(BOOKLET_OPEN_KEY) === "1";
  } catch {
    return false;
  }
}

type SaveState = "saved" | "saving" | "error";

export function SetPlayer({
  set,
  attempt,
  questions,
  initialAnswers,
  initialSchemes,
  mcqKeys = {},
  examPaceS,
  isPro,
  booklet = null,
  bookletTip = false,
  level,
  topicNames = {},
  startAt = null,
  photos = null,
  photosUrl,
}: {
  set: PracticeSet;
  attempt: Attempt;
  questions: Question[];
  initialAnswers: AttemptAnswer[];
  /** Markschemes already revealed in this attempt (after a refresh or resume). */
  initialSchemes: Record<string, Markscheme>;
  /** Right options for MCQs when feedback is instant (empty otherwise, or before migration 23). */
  mcqKeys?: Record<string, string>;
  examPaceS: number;
  isPro: boolean;
  /** The subject's formula booklet at the set's level, or null if its exam has none. */
  booklet?: Booklet | null;
  /** Show the one-time "the booklet is here, press B" tip (not dismissed yet). */
  bookletTip?: boolean;
  level: Level;
  /** Syllabus topic names by code ("5" → "Calculus"), for the booklet. */
  topicNames?: Record<string, string>;
  /** Open on this question (1-based, from a desk note's link) instead of the first unanswered one. */
  startAt?: number | null;
  /** Pro: photo markings left, and what Bro already marked in this set. */
  photos?: { allowance: PhotoAllowance; marks: PhotoMarks | null } | null;
  /** Dev pages only. */
  photosUrl?: string;
}) {
  const router = useRouter();
  const timed = attempt.timed;
  const instantMcq = !timed && set.settings.mcqFeedback === "each";

  const [answers, setAnswers] = useState<Record<string, AttemptAnswer>>(() =>
    Object.fromEntries(initialAnswers.map((a) => [a.questionId, a])),
  );
  const [index, setIndex] = useState(() => {
    if (startAt && startAt >= 1 && startAt <= questions.length) return startAt - 1;
    const first = questions.findIndex((q) => !isAnswered(q, initialAnswers.find((a) => a.questionId === q.id)));
    return first === -1 ? 0 : first;
  });
  const [schemes, setSchemes] = useState<Record<string, Markscheme>>(initialSchemes);
  const [revealing, setRevealing] = useState<string | null>(null);
  // MCQ explanations the student opened or closed; untouched ones open by themselves after a wrong answer.
  const [solutions, setSolutions] = useState<Record<string, boolean>>({});
  // Options crossed out while working a multiple-choice question out (this visit only).
  const [crossed, setCrossed] = useState<Record<string, string[]>>({});
  const [saveState, setSaveState] = useState<SaveState>("saved");
  // Saving failed QUIET_TRIES times in a row: only then a small line says so, until it has saved.
  const [stuck, setStuck] = useState(false);
  const [finishError, setFinishError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(() => initialAnswers.reduce((s, a) => s + a.timeSpentS, 0));
  const [sheetOpen, setSheetOpen] = useState(false);
  // Reopens if it was left open (closed on the server, which can't see localStorage).
  const leftOpen = useSyncExternalStore(noSubscribe, readBookletOpen, () => false);
  const [bookletChoice, setBookletChoice] = useState<boolean | null>(null);
  const bookletOpen = !!booklet && (bookletChoice ?? leftOpen);
  // With the booklet open, big screens give the page more room so the question keeps its width.
  const rowWidth = bookletOpen ? "max-w-[1200px] xl:max-w-[1440px] 2xl:max-w-[1680px]" : "max-w-[1200px]";
  const { show: showBookletTip, dismiss: dismissBookletTip } = useHintTurn(BOOKLET_TIP_ID, bookletTip);
  const bookletTipDone = useRef(!bookletTip);
  // Chemistry: the booklet's element data as a full-screen periodic table (button or P).
  const hasPeriodicTable = !!booklet?.sections.some((s) => s.periodicTable);
  // Chemistry and Biology: tables, diagrams (and the periodic table) in the full-screen reference viewer (D, or P for the periodic table).
  const hasViewer = !!booklet?.referenceViewer;
  const [viewer, setViewer] = useState<{ item?: string } | null>(null);
  const toggleBooklet = useCallback((open: boolean) => {
    setBookletChoice(open);
    // Opening it (button or B) means they've found it: the tip goes, once.
    if (open && !bookletTipDone.current) {
      bookletTipDone.current = true;
      dismissBookletTip();
    }
    try {
      if (BIG_SCREEN()) localStorage.setItem(BOOKLET_OPEN_KEY, open ? "1" : "0");
    } catch {
      // only remembered for this visit
    }
  }, [dismissBookletTip]);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const [leaving, setLeaving] = useState<"save" | "delete" | null>(null);
  const [exitError, setExitError] = useState<string | null>(null);
  const [leaveUnsaved, setLeaveUnsaved] = useState(false);
  const [finishing, startFinish] = useTransition();

  // Refs mirror state for the save queue (read only in handlers/timers).
  const answersRef = useRef(answers);
  const timeRef = useRef<Record<string, number>>(Object.fromEntries(initialAnswers.map((a) => [a.questionId, a.timeSpentS])));
  const pending = useRef(new Map<string, ReturnType<typeof setTimeout>>());
  const inFlight = useRef(0);
  const failed = useRef(new Set<string>());
  const retry = useRef<{ timer: ReturnType<typeof setTimeout> | null; tries: number }>({ timer: null, tries: 0 });
  const retryNow = useRef(() => {});
  // Runs once the question's current answer has landed (opening an MCQ's explanation).
  const afterSave = useRef(new Map<string, () => void>());
  const indexRef = useRef(index);

  useBroOverride(timed, BOTTOM_BAR_PX);

  const question = questions[index];
  // Bro helps with the question on screen (Pro, or the free taste); timed sets hide Bro, so nothing is attached then.
  useBroQuestion(!timed && question ? { attemptId: attempt.id, questionId: question.id, label: `Question ${index + 1}` } : null);
  const answer = answers[question.id];
  const scheme = schemes[question.id] ?? null;
  // The right option, once feedback shows (then the pick is locked).
  const mcqCorrect = instantMcq ? (scheme?.correctOption ?? (answer.revealed ? (mcqKeys[question.id] ?? null) : null)) : null;
  const mcqLocked = mcqCorrect !== null;
  // A wrong answer explains itself.
  const solutionOpen = solutions[question.id] ?? (mcqLocked && answer.selectedOption !== mcqCorrect);

  // ── saving ──────────────────────────────────────────────────────────────
  const send = useCallback(
    async (qid: string): Promise<boolean> => {
      const a = answersRef.current[qid];
      inFlight.current += 1;
      setSaveState("saving");
      try {
        await saveAnswerAction(attempt.id, qid, {
          partAnswers: a.partAnswers,
          selectedOption: a.selectedOption,
          onPaper: a.onPaper,
          tickedPoints: a.tickedPoints,
          criterionMarks: a.criterionMarks,
          flagged: a.flagged,
          timeSpentS: timeRef.current[qid] ?? 0,
        });
        inFlight.current -= 1;
        if (failed.current.delete(qid)) keepUnsaved(attempt.id, failed.current, answersRef.current);
        if (failed.current.size === 0) {
          retry.current.tries = 0;
          setStuck(false);
          setFinishError(null);
          if (inFlight.current === 0 && pending.current.size === 0) setSaveState("saved");
        }
        // Not after an older save of the same question: the answer it carried isn't the one on screen.
        if (answersRef.current[qid].selectedOption === a.selectedOption) {
          const then = afterSave.current.get(qid);
          afterSave.current.delete(qid);
          then?.();
        }
        return true;
      } catch {
        inFlight.current -= 1;
        failed.current.add(qid);
        // Kept in this browser too, so closing the page doesn't lose it.
        keepUnsaved(attempt.id, failed.current, answersRef.current);
        setSaveState("error");
        if (!retry.current.timer) {
          retry.current.timer = setTimeout(() => retryNow.current(), RETRY_MS[Math.min(retry.current.tries, RETRY_MS.length - 1)]);
          retry.current.tries += 1;
          if (retry.current.tries >= QUIET_TRIES) setStuck(true);
        }
        return false;
      }
    },
    [attempt.id],
  );

  const scheduleSave = useCallback(
    (qid: string) => {
      const existing = pending.current.get(qid);
      if (existing) clearTimeout(existing);
      setSaveState("saving");
      pending.current.set(
        qid,
        setTimeout(() => {
          pending.current.delete(qid);
          void send(qid);
        }, SAVE_DELAY_MS),
      );
    },
    [send],
  );

  /** Saves one question right now (skipping the debounce); false if it didn't save. */
  const saveNow = useCallback(
    async (qid: string): Promise<boolean> => {
      const existing = pending.current.get(qid);
      if (existing) clearTimeout(existing);
      pending.current.delete(qid);
      return send(qid);
    },
    [send],
  );

  /** "Have Bro check my answer" / "review my essay": save it first, so Bro reads what's on screen, then open Bro on this question. */
  // Without Pro this is the free taste (a few messages a day, this question only): see BroTasteCard.
  const canAskBro = !timed;
  const askBro = useCallback(
    async (qid: string, label: string, prompt: string) => {
      await saveNow(qid);
      openBro({ question: { attemptId: attempt.id, questionId: qid, label }, prompt });
    },
    [saveNow, attempt.id],
  );

  /** Saves everything still waiting; false if any of it didn't save. */
  const flushAll = useCallback(async (): Promise<boolean> => {
    const qids = new Set([...pending.current.keys(), ...failed.current, questions[indexRef.current].id]);
    pending.current.forEach((t) => clearTimeout(t));
    pending.current.clear();
    return (await Promise.all([...qids].map((qid) => send(qid)))).every(Boolean);
  }, [questions, send]);

  // Answers that didn't save are sent again by themselves: after a wait, and as soon as the connection is back.
  useEffect(() => {
    const state = retry.current;
    const again = () => {
      if (state.timer) clearTimeout(state.timer);
      state.timer = null;
      failed.current.forEach((qid) => void send(qid));
    };
    retryNow.current = again;
    window.addEventListener("online", again);
    return () => {
      window.removeEventListener("online", again);
      if (state.timer) clearTimeout(state.timer);
      state.timer = null;
    };
  }, [send]);

  // The browser asks before closing the page on answers that aren't saved.
  useEffect(() => {
    if (!stuck) return;
    const ask = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [stuck]);

  const update = (qid: string, patch: Partial<AttemptAnswer>) => {
    answersRef.current = { ...answersRef.current, [qid]: { ...answersRef.current[qid], ...patch } };
    setAnswers(answersRef.current);
    scheduleSave(qid);
  };

  // Switching to (or from) paper becomes the default for the rest of the
  // set, so students don't have to flip it on every question. Questions
  // already typed into are left alone.
  const setPaperForRest = (onPaper: boolean) => {
    for (const q of questions.slice(index + 1)) {
      const a = answersRef.current[q.id];
      if (q.type === "mcq" || a.onPaper === onPaper) continue;
      if (Object.values(a.partAnswers).some((t) => t.trim() !== "")) continue;
      update(q.id, { onPaper });
    }
  };

  // ── time on the current question (only while the tab is visible) ───────
  useEffect(() => {
    const id = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const qid = questions[indexRef.current].id;
      timeRef.current[qid] = (timeRef.current[qid] ?? 0) + 1;
      setElapsed((e) => e + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [questions]);

  // Save time spent when leaving the page.
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === "hidden") void flushAll();
    };
    document.addEventListener("visibilitychange", onHide);
    return () => document.removeEventListener("visibilitychange", onHide);
  }, [flushAll]);

  // ── markschemes ─────────────────────────────────────────────────────────
  const reveal = useCallback(
    async (qid: string) => {
      setRevealing(qid);
      try {
        const ms = await revealMarkschemeAction(attempt.id, qid);
        setSchemes((s) => ({ ...s, [qid]: ms }));
        answersRef.current = { ...answersRef.current, [qid]: { ...answersRef.current[qid], revealed: true } };
        setAnswers(answersRef.current);
      } finally {
        setRevealing(null);
      }
    },
    [attempt.id],
  );

  /** Picks an option. With instant feedback that also locks it and opens the markscheme. */
  const answerMcq = (qid: string, key: string) => {
    const known = instantMcq ? mcqKeys[qid] : undefined;
    // Known answer: right/wrong shows now (the pick locks), and the rest happens in the background.
    update(qid, known ? { selectedOption: key, revealed: true } : { selectedOption: key });
    setCrossed((c) => (c[qid]?.includes(key) ? { ...c, [qid]: c[qid].filter((k) => k !== key) } : c));
    if (!instantMcq) return;
    // The server locks an MCQ once its markscheme is opened, so the answer is saved first (a retry
    // counts too): opening it before the save landed would leave the MCQ unanswered.
    afterSave.current.set(qid, () => void reveal(qid).catch(() => {}));
    void saveNow(qid);
  };

  // Answers that never reached the server last time (the connection dropped and the page was closed).
  const restore = useRef(() => {});
  useEffect(() => {
    restore.current = () => {
      for (const [qid, draft] of Object.entries(readUnsaved(attempt.id))) {
        const q = questions.find((x) => x.id === qid);
        if (!q || answersRef.current[qid].revealed) continue;
        if (q.type === "mcq") {
          if (draft.selectedOption) answerMcq(qid, draft.selectedOption);
        } else update(qid, draft);
      }
    };
  });
  useEffect(() => {
    const t = setTimeout(() => restore.current(), 0);
    return () => clearTimeout(t);
  }, []);

  // ── marking one answer from a photo ─────────────────────────────────────
  const [jobs, setJobs] = useState<Record<string, PhotoJob>>({});
  const [photoRead, setPhotoRead] = useState<PhotoMarks["parts"]>(photos?.marks?.parts ?? {});
  const [setsLeft, setSetsLeft] = useState(photos && !photos.allowance.counted ? photos.allowance.left : null);
  const [typedLeft, setTypedLeft] = useState(photos && !photos.allowance.typed.counted ? photos.allowance.typed.left : null);
  const running = useRef(new Set<Promise<void>>());
  const clearJob = (qid: string) =>
    setJobs((j) => {
      const rest = { ...j };
      delete rest[qid];
      return rest;
    });
  /** Runs here, not in the box, so it survives moving to another question. No photos: marks what they typed. */
  const markPhoto = (qid: string, shots: string[]) => {
    setJobs((j) => ({ ...j, [qid]: { shots } }));
    const run = (async () => {
      let error = "The connection dropped. Reload the page to see if Bro finished, or try again.";
      try {
        await saveNow(qid); // Bro reads what they typed too
        const res = await fetch(photosUrl ?? `/api/practice/${attempt.id}/photos`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(!shots.length ? { question: qid, typed: true } : { question: qid, pages: shots.map((s) => s.slice(s.indexOf(",") + 1)) }),
        });
        const got = (await res.json().catch(() => null)) as (MarkedQuestion & { error?: string }) | null;
        if (!res.ok || !got) {
          error = got?.error ?? "Marking it didn't work. Try again in a moment.";
          throw new Error(error);
        }
        setSchemes((s) => ({ ...s, [qid]: got.markscheme }));
        setPhotoRead((r) => ({ ...r, [qid]: { ...r[qid], ...got.parts } }));
        // Anything they typed while Bro was marking stays.
        const typed = Object.fromEntries(Object.entries(answersRef.current[qid].partAnswers).filter(([, t]) => t.trim()));
        update(qid, { tickedPoints: got.tickedPoints, partAnswers: { ...got.partAnswers, ...typed }, onPaper: got.onPaper, revealed: true });
        (shots.length ? setSetsLeft : setTypedLeft)(null); // this set is counted now: marking more of it is free
        clearJob(qid);
      } catch {
        setJobs((j) => ({ ...j, [qid]: { shots, error } }));
      }
    })();
    running.current.add(run);
    void run.finally(() => running.current.delete(run));
  };
  const photoBusy = Object.values(jobs).some((j) => !j.error);

  // ── navigation ──────────────────────────────────────────────────────────
  const goTo = (next: number) => {
    if (next < 0 || next >= questions.length || next === index) return;
    // Persist time spent on the question we're leaving (it also decides
    // whether an on-paper answer counts as answered).
    update(question.id, { timeSpentS: timeRef.current[question.id] ?? 0 });
    indexRef.current = next;
    setIndex(next);
    setSheetOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ← / → move between questions and 1–4 pick an option, except while typing an answer.
  const goToRef = useRef(goTo);
  const toggleBookletRef = useRef(() => {});
  const pickRef = useRef((n: number) => {
    void n;
  });
  const openViewerRef = useRef((item?: string) => {
    void item;
  });
  useEffect(() => {
    goToRef.current = goTo;
    toggleBookletRef.current = () => {
      if (booklet) toggleBooklet(!bookletOpen);
    };
    openViewerRef.current = (item?: string) => {
      if (item === "periodic" ? hasPeriodicTable : hasViewer) setViewer({ item });
    };
    pickRef.current = (n) => {
      const option = question.type === "mcq" ? question.options?.[n] : undefined;
      if (option && !mcqLocked && !confirmFinish && !confirmExit && !sheetOpen && !viewer) answerMcq(question.id, option.key);
    };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const booklet = e.key === "b" || e.key === "B";
      const table = e.key === "p" || e.key === "P";
      const data = e.key === "d" || e.key === "D";
      const option = /^[1-9]$/.test(e.key);
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight" && !booklet && !table && !data && !option) return;
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName))) return;
      // An open window (Report a problem, Bro) has the keys to itself.
      if (option && (e.repeat || document.querySelector('[aria-modal="true"]'))) return;
      e.preventDefault();
      if (option) return pickRef.current(Number(e.key) - 1);
      // 1 to 4 pick an option; B opens or closes the formula booklet; P opens the periodic table, D the tables and diagrams (the viewer closes itself).
      if (booklet) toggleBookletRef.current();
      else if (table) openViewerRef.current("periodic");
      else if (data) openViewerRef.current();
      else goToRef.current(indexRef.current + (e.key === "ArrowRight" ? 1 : -1));
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  // Exit: answers are saved as you go, so leaving keeps the set in "Pick up
  // where you left off"; Delete throws the attempt (and an unsaved set) away.
  const exit = async () => {
    setLeaving("save");
    if (!(await flushAll()) && !leaveUnsaved) {
      setLeaving(null);
      setLeaveUnsaved(true);
      return setExitError("Your last answers aren't saved yet. Check your connection and try again. If you leave now, they stay in this browser and are sent when you open this set here again (within a day).");
    }
    router.push(links.practice());
  };

  const discard = async () => {
    setLeaving("delete");
    setExitError(null);
    pending.current.forEach((t) => clearTimeout(t));
    pending.current.clear();
    try {
      await discardAttemptAction(attempt.id);
      failed.current.clear();
      forgetUnsaved(attempt.id);
      router.push(links.practice());
    } catch {
      setLeaving(null);
      setExitError("Couldn't delete it. Try again.");
    }
  };

  const dotStates: DotState[] = useMemo(
    () =>
      questions.map((q) => {
        const a = answers[q.id];
        if (a?.flagged) return "flagged";
        return isAnswered(q, a) ? "answered" : "unanswered";
      }),
    [questions, answers],
  );
  const unanswered = questions.filter((q) => !isAnswered(q, answers[q.id])).length;
  const allAnswered = unanswered === 0;
  const marksTotal = questions.reduce((s, q) => s + q.totalMarks, 0);
  const marksAttempted = questions.reduce((s, q) => s + (isAnswered(q, answers[q.id]) ? q.totalMarks : 0), 0);

  // Marking as you go. A short answer is marked once its markscheme is open
  // (its ticks become its marks on Finish), an MCQ once it's answered (the
  // server marks those on Finish). Essays, and everything in a timed set,
  // are marked after the set. When nothing is left to mark, Finish goes
  // straight to the results: finish_attempt skips the marking step.
  const markedCount = questions.filter((q) =>
    q.type === "mcq" ? answers[q.id]?.selectedOption != null : q.type === "short" && !timed && !!answers[q.id]?.revealed,
  ).length;
  // Pro: what they typed is graded by Bro, here or as soon as they finish.
  const broGrades = (q: Question) => isPro && !!photos && typedLeft !== 0 && q.type !== "mcq" && !answers[q.id]?.onPaper && !answers[q.id]?.revealed && hasTyped(answers[q.id]);
  const forBro = questions.filter(broGrades).length;
  const toMark = timed ? [] : questions.flatMap((q, i) => (q.type === "short" && !answers[q.id]?.revealed && !(isPro && answers[q.id]?.onPaper) && !broGrades(q) ? [i] : []));
  // Done by hand and not marked yet: Bro marks them from photos after Finish.
  const forPhotos = isPro && questions.some((q) => q.type !== "mcq" && answers[q.id]?.onPaper && !answers[q.id]?.revealed);
  const straightToResults = !timed && questions.every((q) => q.type === "mcq" || (q.type === "short" && !!answers[q.id]?.revealed));
  const hasShort = questions.some((q) => q.type === "short");
  const finishLabel = finishing ? (photoBusy ? "Bro is still marking…" : "Finishing…") : straightToResults ? "See your results" : forBro > 0 ? "Finish and grade with Bro" : "Finish set";
  const requestFinish = () => (unanswered > 0 ? setConfirmFinish(true) : finish());
  // Under a marked short answer: on to the next question, back to the ones
  // still to mark, or (all marked) the results.
  const isLast = index === questions.length - 1;
  const afterMarking = !isLast
    ? { label: "Next question", onClick: () => goTo(index + 1) }
    : toMark.length > 0
      ? { label: toMark.length === 1 ? "Mark the 1 left" : `Mark the ${toMark.length} left`, onClick: () => goTo(toMark[0]) }
      : { label: finishLabel, onClick: requestFinish, disabled: finishing };

  const finish = () => {
    setConfirmFinish(false);
    setFinishError(null);
    startFinish(async () => {
      await Promise.all(running.current);
      // Finishing locks the answers, so never with some of them missing.
      if (!(await flushAll())) {
        setConfirmExit(false);
        return setFinishError("Your set isn't finished yet: some answers haven't saved. Check your connection, then finish again.");
      }
      try {
        await finishAttemptAction(attempt.id);
      } catch (e) {
        unstable_rethrow(e); // the redirect to the results
        setConfirmExit(false);
        setFinishError("Couldn't finish the set. Your answers are saved: try again in a moment.");
      }
    });
  };

  return (
    // On smaller screens the open booklet covers the lower part, so the question can scroll above it.
    <div className={bookletOpen ? "pb-[calc(45vh+7rem)] lg:pb-28" : "pb-28"}>
      {/* Top bar */}
      <div className="sticky top-16 z-30 bg-surface glass border-b border-outline-variant">
        <div className={`${rowWidth} mx-auto px-md h-14 flex items-center gap-md`}>
          <div className="min-w-0 flex-1">
            <p className="font-semibold tracking-[-0.02em] text-on-surface truncate">{set.title}</p>
          </div>
          <span className="hidden sm:inline text-label-md text-on-surface-variant tabular-nums">
            Question {index + 1} of {questions.length}
          </span>
          <PlayerTimer timed={timed} elapsedS={elapsed} examPaceS={examPaceS} marksAttempted={marksAttempted} marksTotal={marksTotal} />
          <span className="hidden md:inline text-label-sm text-on-surface-variant w-16 text-right" aria-live="polite">
            {stuck ? "Not saved" : saveState === "saved" ? "Saved" : "Saving…"}
          </span>
          {booklet && (
            <span className="relative">
              <button
                type="button"
                onClick={() => toggleBooklet(!bookletOpen)}
                aria-pressed={bookletOpen}
                aria-keyshortcuts="B"
                title="Formula booklet (B)"
                className={`inline-flex items-center gap-xs rounded-lg px-sm py-xs text-label-md font-semibold cursor-pointer ${
                  bookletOpen ? "bg-primary-fixed text-on-primary-fixed" : "text-on-surface-variant hover:text-primary"
                }`}
              >
                <BookOpen size={16} aria-hidden="true" /> <span className="hidden sm:inline">Booklet</span>
              </button>
              {showBookletTip && (
                <span
                  role="note"
                  className="absolute right-0 top-full mt-sm z-50 w-72 rounded-xl bg-inverse-surface text-inverse-on-surface p-md flex flex-col gap-sm"
                >
                  <span aria-hidden="true" className="absolute -top-1.5 right-6 w-3 h-3 rotate-45 bg-inverse-surface" />
                  <span className="font-semibold flex items-center gap-xs">
                    <BookOpen size={16} aria-hidden="true" /> New: your {booklet.title.includes("data") ? "data booklet" : "formula booklet"}
                  </span>
                  <span className="text-label-md opacity-90">
                    Everything the exam booklet gives you, beside the question. Open it here or press <kbd className="rounded bg-inverse-on-surface/15 px-1 font-mono font-semibold">B</kbd> any time.
                  {hasPeriodicTable && (
                    <>
                      {" "}
                      The periodic table opens with <kbd className="rounded bg-inverse-on-surface/15 px-1 font-mono font-semibold">P</kbd>.
                    </>
                  )}
                  {hasViewer && (
                    <>
                      {" "}
                      Tables{booklet.diagrams?.length ? " and diagrams" : ""} open with <kbd className="rounded bg-inverse-on-surface/15 px-1 font-mono font-semibold">D</kbd>.
                    </>
                  )}
                  </span>
                  <span className="flex justify-end gap-xs">
                    <button
                      type="button"
                      onClick={() => {
                        bookletTipDone.current = true;
                        dismissBookletTip();
                      }}
                      className="rounded-lg px-md py-xs text-label-md font-semibold opacity-90 hover:opacity-100 cursor-pointer">
                      Got it
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleBooklet(true)}
                      className="rounded-lg bg-inverse-on-surface/15 px-md py-xs text-label-md font-semibold hover:bg-inverse-on-surface/25 cursor-pointer"
                    >
                      Open it
                    </button>
                  </span>
                </span>
              )}
            </span>
          )}
          {hasPeriodicTable && (
            <button
              type="button"
              onClick={() => setViewer({ item: "periodic" })}
              aria-keyshortcuts="P"
              title="Periodic table (P)"
              className="inline-flex items-center gap-xs rounded-lg px-sm py-xs text-label-md font-semibold text-on-surface-variant hover:text-primary cursor-pointer"
            >
              <LayoutGrid size={16} aria-hidden="true" /> <span className="hidden lg:inline">Periodic table</span>
            </button>
          )}
          {hasViewer && (
            <button
              type="button"
              onClick={() => setViewer({})}
              aria-keyshortcuts="D"
              title={`${booklet?.diagrams?.length ? "Tables and diagrams" : "Tables"} (D)`}
              className="inline-flex items-center gap-xs rounded-lg px-sm py-xs text-label-md font-semibold text-on-surface-variant hover:text-primary cursor-pointer"
            >
              <Table2 size={16} aria-hidden="true" /> <span className="hidden lg:inline">{booklet?.diagrams?.length ? "Tables & diagrams" : "Tables"}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setExitError(null);
              setLeaveUnsaved(false);
              setConfirmExit(true);
            }}
            className="inline-flex items-center gap-xs text-label-md font-semibold text-on-surface-variant hover:text-primary cursor-pointer"
          >
            <X size={16} aria-hidden="true" /> Exit
          </button>
        </div>
        {(stuck || finishError) && (
          <p role="status" className={`${rowWidth} mx-auto px-md pb-xs text-label-sm text-on-surface-variant`}>
            {finishError ?? "Your last answers haven't saved yet. Still trying."}
          </p>
        )}
      </div>

      <div className={`${rowWidth} mx-auto px-md pt-lg flex gap-lg`}>
        {/* Navigator rail (desktop) */}
        <aside className="hidden md:block sticky top-36 self-start pt-xs">
          <Navigator states={dotStates} current={index} onJump={goTo} layout="rail" />
        </aside>

        {/* Question */}
        {/* A sheet of the exam paper: red margin line, the question number in the margin. */}
        <article className={`${card} relative flex-1 min-w-0 py-lg pr-lg pl-14 md:py-xl md:pr-xl md:pl-20 flex flex-col gap-lg`}>
          <span className="absolute top-0 bottom-0 left-10 md:left-14 w-[1.5px] bg-pen/45" aria-hidden="true" />
          <span className="absolute left-0 w-10 md:w-14 top-lg md:top-xl text-center text-title-lg font-semibold text-on-surface tabular-nums" aria-hidden="true">
            {index + 1}.
          </span>
          <header className="flex items-start justify-between gap-md">
            <div className="flex flex-col gap-xs">
              <p className="text-label-md text-on-surface-variant sm:hidden tabular-nums sr-only">
                Question {index + 1} of {questions.length}
              </p>
              <p className="text-label-sm text-on-surface-variant">
                {paperLabel(question)}
                {question.type === "mcq" ? " · Multiple choice" : question.type === "extended" ? " · Essay" : ""}
                {question.subtopicIds && ` · Mixed topics (${question.subtopicIds.join(", ")})`}
              </p>
            </div>
            <div className="flex items-center gap-xs">
              <NoteThisButton key={question.id} link={{ href: `${links.play(set.id)}?q=${index + 1}`, label: `${set.title} · Q${index + 1}`.slice(0, 80) }} />
              <button
                type="button"
                onClick={() => update(question.id, { flagged: !answer.flagged })}
                aria-pressed={answer.flagged}
                className={`inline-flex items-center gap-xs rounded-lg px-sm py-xs text-label-md font-semibold cursor-pointer ${
                  answer.flagged ? "bg-tertiary-container text-on-tertiary-container" : "text-on-surface-variant hover:text-primary"
                }`}
              >
                <Flag size={14} className={answer.flagged ? "fill-current" : ""} aria-hidden="true" />
                {answer.flagged ? "Flagged" : "Flag"}
              </button>
            </div>
          </header>

          {question.stemMd && (
            <div className="text-body-lg text-on-surface">
              <MathMarkdown>{question.stemMd}</MathMarkdown>
            </div>
          )}
          <QuestionFigures figures={question.figures} />

          {question.type === "mcq" && question.options ? (
            <div className="flex flex-col gap-md">
              <div className="flex items-start gap-md">
                <div className="flex-1 text-body-lg text-on-surface min-w-0">
                  <MathMarkdown>{question.parts[0].textMd}</MathMarkdown>
                </div>
                <span className="shrink-0 font-semibold text-on-surface tabular-nums">[{question.totalMarks}]</span>
              </div>
              <McqAnswer
                options={question.options}
                selected={answer.selectedOption}
                correctOption={mcqCorrect}
                onSelect={(key) => answerMcq(question.id, key)}
                crossed={crossed[question.id]}
                onCross={(key) =>
                  setCrossed((c) => {
                    const now = c[question.id] ?? [];
                    return { ...c, [question.id]: now.includes(key) ? now.filter((k) => k !== key) : [...now, key] };
                  })
                }
              />
              {answer.selectedOption === null && (
                <p className="hidden md:block text-label-sm text-on-surface-variant">
                  Press <kbd className="font-mono font-semibold">1</kbd> to <kbd className="font-mono font-semibold">{question.options.length}</kbd> to answer.
                </p>
              )}
              {/* On the last question with everything answered, the card below already leads to the results. */}
              {answer.selectedOption !== null && !(isLast && unanswered === 0) && (
                <button type="button" onClick={afterMarking.onClick} disabled={afterMarking.disabled} className={`self-start ${press} ${sm} disabled:opacity-60 cursor-pointer`}>
                  {afterMarking.label} <ArrowRight size={14} aria-hidden="true" />
                </button>
              )}
              {instantMcq && answer.selectedOption !== null && (
                <div className="flex flex-col gap-sm">
                  {scheme ? (
                    <button
                      type="button"
                      onClick={() => setSolutions((s) => ({ ...s, [question.id]: !solutionOpen }))}
                      aria-expanded={solutionOpen}
                      className="self-start inline-flex items-center gap-xs text-label-md font-semibold text-primary hover:underline cursor-pointer"
                    >
                      <Lightbulb size={14} aria-hidden="true" /> {solutionOpen ? "Hide explanation" : "Explain this"}
                    </button>
                  ) : revealing === question.id || (saveState !== "saved" && !stuck) ? (
                    <p className="text-label-md text-on-surface-variant">Loading the explanation…</p>
                  ) : (
                    <button
                      type="button"
                      onClick={() => answerMcq(question.id, answer.selectedOption!)}
                      className="self-start inline-flex items-center gap-xs text-label-md font-semibold text-primary hover:underline cursor-pointer"
                    >
                      <Lightbulb size={14} aria-hidden="true" /> Load the explanation
                    </button>
                  )}
                  {scheme && solutionOpen && (
                    <div className="rounded-xl bg-surface-container-low border border-outline-variant p-md text-body-md text-on-surface">
                      <MathMarkdown>{scheme.workedSolutionMd}</MathMarkdown>
                    </div>
                  )}
                </div>
              )}
            </div>
          ) : question.type === "extended" ? (
            <EssayAnswer
              key={question.id}
              question={question}
              answer={answer}
              isPro={canAskBro}
              onChange={(patch) => update(question.id, patch)}
              onAskBro={canAskBro ? (p) => void askBro(question.id, `Question ${index + 1}`, p) : undefined}
              hasPro={isPro}
              onGrade={broGrades(question) || (!isPro && hasTyped(answer)) ? { label: questions.length > 1 ? "Finish set and grade with Bro" : "Grade with Bro", onClick: requestFinish, busy: finishing } : undefined}
            />
          ) : (
            <ShortAnswer
              key={question.id}
              question={question}
              answer={answer}
              markscheme={timed ? null : scheme}
              timed={timed}
              isPro={canAskBro}
              revealing={revealing === question.id}
              onChange={(patch) => {
                update(question.id, patch);
                if (patch.onPaper !== undefined) setPaperForRest(patch.onPaper);
              }}
              onReveal={() => void reveal(question.id)}
              onAskBro={canAskBro ? (p) => void askBro(question.id, `Question ${index + 1}`, p) : undefined}
              hasPro={isPro}
              photo={
                timed
                  ? undefined
                  : { job: jobs[question.id], left: setsLeft, typedLeft, read: photoRead[question.id], onMark: (shots) => markPhoto(question.id, shots), onClear: () => clearJob(question.id) }
              }
              done={timed ? undefined : afterMarking}
            />
          )}

          {/* The free taste of Bro, under every question (most students who gave up did so after question 1). */}
          {!isPro && canAskBro && (
            <BroTasteCard
              key={`taste-${question.id}`}
              type={question.type === "mcq" ? "mcq" : question.type === "extended" ? "extended" : "short"}
              answered={isAnswered(question, answer) && !(answer.onPaper && question.type !== "mcq")}
              onAsk={(p) => void askBro(question.id, `Question ${index + 1}`, p)}
            />
          )}

          {/* Everything answered: say so, and point at the results (students used to stop here without finishing).
              Not under a single essay Bro grades: its own button does the same. */}
          {unanswered === 0 && !(questions.length === 1 && question.type === "extended" && broGrades(question)) && (
            <div className="rounded-xl bg-primary-fixed text-on-primary-fixed p-md flex flex-wrap items-center gap-sm">
              <CheckCheck size={18} aria-hidden="true" className="shrink-0" />
              <p className="flex-1 min-w-48 text-body-md">
                <span className="font-semibold">All {questions.length} answered.</span>{" "}
                {forPhotos
                  ? "Finish, then take a photo of your pages and Bro marks them."
                  : forBro > 0
                  ? "Finish, and Bro marks what's left straight away."
                  : timed
                  ? "Finish to see the markscheme and mark them."
                  : toMark.length > 0
                    ? `${toMark.length} still to mark: mark ${toMark.length === 1 ? "it" : "them"} here, or on the next page.`
                    : "Everything is marked."}
              </p>
              <button
                type="button"
                onClick={finish}
                disabled={finishing}
                className={`${press} ${sm} disabled:opacity-60 cursor-pointer`}
              >
                {finishLabel}
              </button>
            </div>
          )}

          <ReportQuestion key={`report-${question.id}`} questionId={question.id} />
        </article>

        {booklet && bookletOpen && (
          <BookletPanel booklet={booklet} level={level} topic={topicOfSubtopic(question.subtopicId, Object.keys(topicNames)) ?? ""} topicNames={topicNames} onClose={() => toggleBooklet(false)} />
        )}
      </div>

      {viewer && booklet && <ReferenceViewer booklet={booklet} topicNames={topicNames} initialItem={viewer.item} onClose={() => setViewer(null)} />}

      {/* Bottom bar */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-surface glass border-t border-outline-variant" style={{ height: BOTTOM_BAR_PX }}>
        <div className={`${rowWidth} mx-auto h-full px-md flex items-center gap-sm`}>
          <button
            type="button"
            onClick={() => goTo(index - 1)}
            disabled={index === 0}
            aria-label="Previous question"
            className={`${pressQuiet} ${sm} disabled:opacity-40 disabled:pointer-events-none cursor-pointer`}
          >
            <ChevronLeft size={16} aria-hidden="true" /> <span className="hidden sm:inline">Previous</span>
          </button>
          <button
            type="button"
            onClick={() => setSheetOpen(true)}
            className="md:hidden inline-flex items-center gap-xs rounded-lg px-sm py-sm text-label-md font-semibold text-on-surface-variant cursor-pointer"
            aria-label="All questions"
          >
            <LayoutGrid size={16} aria-hidden="true" /> {index + 1}/{questions.length}
          </button>
          <button
            type="button"
            onClick={() => goTo(index + 1)}
            disabled={index === questions.length - 1}
            className={`${pressQuiet} ${sm} disabled:opacity-40 disabled:pointer-events-none cursor-pointer`}
          >
            Next <ChevronRight size={16} aria-hidden="true" />
          </button>
          {!timed && hasShort && (
            <span className="ml-auto hidden sm:inline text-label-sm text-on-surface-variant tabular-nums">
              {markedCount} of {questions.length} marked
            </span>
          )}
          <button
            type="button"
            onClick={requestFinish}
            disabled={finishing}
            className={`${!timed && hasShort ? "sm:ml-0 ml-auto" : "ml-auto"} ${press} ${sm} disabled:opacity-60 cursor-pointer whitespace-nowrap`}
          >
            {/* Short on phones, where the bar is tight. */}
            {(straightToResults || forBro > 0) && !finishing ? (
              <>
                <span className="sm:hidden">{straightToResults ? "Results" : "Finish"}</span>
                <span className="hidden sm:inline">{finishLabel}</span>
              </>
            ) : (
              finishLabel
            )}
          </button>
        </div>
      </div>

      {/* Navigator sheet (mobile) */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <div className="absolute inset-0 bg-scrim/40" onClick={() => setSheetOpen(false)} aria-hidden="true" />
          <div role="dialog" aria-label="All questions" className="absolute bottom-0 inset-x-0 rounded-t-2xl bg-surface-raised glass border-t border-outline-variant p-lg pb-xl">
            <div className="flex items-center justify-between mb-md">
              <p className="font-semibold tracking-[-0.02em] text-on-surface">Questions</p>
              <button type="button" onClick={() => setSheetOpen(false)} aria-label="Close" className="text-on-surface-variant cursor-pointer">
                <X size={18} />
              </button>
            </div>
            <Navigator states={dotStates} current={index} onJump={goTo} layout="grid" />
          </div>
        </div>
      )}

      {/* Finish with unanswered questions */}
      {confirmFinish && (
        <div className="fixed inset-0 z-100 flex items-center justify-center p-md">
          <div className="absolute inset-0 bg-scrim/40" onClick={() => setConfirmFinish(false)} aria-hidden="true" />
          <div role="alertdialog" aria-label="Finish set?" className="relative w-full max-w-100 rounded-xl bg-surface-raised glass border border-outline-variant p-lg flex flex-col gap-md">
            <p className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">Finish the set?</p>
            <p className="text-body-md text-on-surface-variant">
              {unanswered === 1 ? "1 question is" : `${unanswered} questions are`} still unanswered. They&apos;ll count as no marks.
            </p>
            <div className="flex justify-end gap-sm">
              <button type="button" onClick={() => setConfirmFinish(false)} className="rounded-lg px-md py-sm text-label-md font-semibold text-on-surface-variant hover:text-primary cursor-pointer">
                Keep going
              </button>
              <button type="button" onClick={finish} className={`${press} ${sm} cursor-pointer`}>
                Finish anyway
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Exit mid-set: save for later or delete */}
      {confirmExit && (
        <div className="fixed inset-0 z-100 flex items-center justify-center p-md">
          <div className="absolute inset-0 bg-scrim/40" onClick={() => !leaving && setConfirmExit(false)} aria-hidden="true" />
          <div role="alertdialog" aria-label="Leave the set?" className="relative w-full max-w-110 rounded-xl bg-surface-raised glass border border-outline-variant p-lg flex flex-col gap-md">
            <p className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">{allAnswered ? "You've answered everything" : "Leave the set?"}</p>
            <p className="text-body-md text-on-surface-variant">
              {allAnswered
                ? straightToResults
                  ? "Your results are ready. See them now, or leave and they'll wait for you on Practice."
                  : "One step left: tick your marks against the markscheme to get your results. Or leave and it waits for you on Practice."
                : "Your answers are saved. Carry on later from \u201cPick up where you left off\u201d on Practice or the Hub, or delete this set."}
            </p>
            {exitError && <p className="text-label-sm text-error">{exitError}</p>}
            <div className="flex flex-wrap items-center gap-sm">
              <button
                type="button"
                onClick={discard}
                disabled={!!leaving}
                className="mr-auto rounded-lg px-md py-sm text-label-md font-semibold text-error hover:bg-error-container disabled:opacity-60 cursor-pointer"
              >
                {leaving === "delete" ? "Deleting…" : "Delete set"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmExit(false)}
                disabled={!!leaving}
                className="rounded-lg px-md py-sm text-label-md font-semibold text-on-surface-variant hover:text-primary cursor-pointer"
              >
                Keep going
              </button>
              <button
                type="button"
                onClick={exit}
                disabled={!!leaving || finishing}
                className={
                  allAnswered
                    ? "rounded-lg px-md py-sm text-label-md font-semibold text-on-surface-variant hover:text-primary disabled:opacity-60 cursor-pointer"
                    : "rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-semibold hover:bg-primary/90 disabled:opacity-60 cursor-pointer"
                }
              >
                {leaving === "save" ? "Saving…" : leaveUnsaved ? "Leave anyway" : "Save and exit"}
              </button>
              {/* Everything answered: 93 students once left here without ever seeing their results. */}
              {allAnswered && (
                <button
                  type="button"
                  onClick={finish}
                  disabled={!!leaving || finishing}
                  className={`${press} ${sm} disabled:opacity-60 cursor-pointer`}
                >
                  {finishing ? "Finishing…" : straightToResults ? "See your results" : "Mark it now"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <noscript>
        <p className="text-center text-on-surface-variant">
          The player needs JavaScript. <Link href={links.practice()}>Back to practice</Link>
        </p>
      </noscript>
    </div>
  );
}
