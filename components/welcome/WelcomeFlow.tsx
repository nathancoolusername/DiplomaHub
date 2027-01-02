"use client";

import { useEffect, useRef, useState, useTransition, type CSSProperties, type ReactNode } from "react";
import { unstable_rethrow } from "next/navigation";
import { ArrowLeft, Camera, Ticket } from "lucide-react";
import { redeemInviteCode } from "@/app/lib/actions/invite";
import { uploadAvatar } from "@/app/lib/actions/upload";
import { initialsFor } from "@/app/lib/initials";
import { completeOnboardingAction, saveNameAction, saveYearAction, startFirstSetAction } from "@/app/onboarding/actions";
import { defaultHubSession } from "@/components/hub/format";
import { getSubjectColor } from "@/components/hub/subject-colors";
import { SubjectPicker, type SubjectPick } from "@/components/practice/SubjectPicker";
import { field, md, press, pressQuiet } from "@/components/design/kit";
import { PenMark, hand } from "@/components/home/marked/pen";
import { Segmented } from "@/components/shared/Segmented";
import { useMarkOnboardingOpen } from "@/components/shared/onboarding-open";
import { Spinner } from "@/components/spinner";
import type { ClassTopic } from "@/lib/catalog";
import type { CalendarItemKind, ExamSession, Subject } from "@/lib/data/types";
import { HUB_SESSION_OVERRIDE_KEY_PREFIX, sessionIdFromLabel } from "@/lib/exam-sessions";
import { NAME_MAX, nameProblem } from "@/lib/names";
import { streakRotation } from "@/lib/practice/streak-subject";
import { MAX_SUBJECTS, MIN_SUBJECTS } from "@/lib/subject-count";
import { slOnly } from "@/lib/subject-level";
import { SETUP_LATER_COOKIE, type IbYear } from "@/lib/welcome";
import "@/components/design/desk.css";
import "./welcome.css";

// A new student's first minute: hello, then one question a screen (name and
// photo, year, exams, subjects, which are HL, next test), then their own papers
// laid out on the desk. Nothing is started for them: a paper opens on "what are
// you doing in class?", then 3 exam-level questions on that topic, or they go and
// look around.
//
// Shown full screen by /welcome, and by OnboardingGate over Home and Practice
// for anyone who hasn't finished. `demo` (/dev/welcome) saves nothing.

type Screen = "hello" | "name" | "year" | "exams" | "subjects" | "levels" | "test" | "ready" | "topic";

export type WelcomeProps = {
  /** What they're called, or what to offer (their Google first name); "" when unknown. */
  name: string;
  /** Ask their name (new accounts). */
  askName?: boolean;
  /** Offer a box for an invite or ambassador code: nobody has been credited for them yet. */
  askCode?: boolean;
  /** Their own photo, if they have one. */
  avatarUrl?: string | null;
  /** Null: ask it. */
  year: string | null;
  /** False when only their name and year are missing and they came for something else (a game room, a shared code). */
  setup?: boolean;
  /** Over Home: they can look around first instead. */
  canWait?: boolean;
  /** Where they were going before signing up. */
  next?: string | null;
  sessions: ExamSession[];
  savedSessionId: string | null;
  userId: string;
  /** The student's current core subjects (may be none). */
  initialSubjects: SubjectPick[];
  catalog: Subject[];
  practiceIds: string[] | null;
  /** Each subject's topics, to ask which one they're doing in class. */
  topics: Record<string, ClassTopic[]>;
  demo?: boolean;
  /** /dev/welcome: open on this screen. */
  startAt?: Screen;
};

const YEARS: { id: IbYear; title: string; body: string }[] = [
  { id: "DP1", title: "DP1", body: "First year of the Diploma" },
  { id: "DP2", title: "DP2", body: "Final year of the Diploma" },
  { id: "Pre-IB", title: "Pre-IB", body: "Starting the Diploma soon" },
  { id: "MYP", title: "MYP", body: "Middle Years Programme" },
];

const DAY_MS = 86_400_000;
const daysTo = (date: string) => Math.max(0, Math.ceil((Date.parse(`${date}T00:00:00Z`) - Date.now()) / DAY_MS));

function inDays(n: number): string {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const order = (i: number) => ({ "--i": i }) as CSSProperties;
const title = "font-semibold tracking-[-0.035em] text-on-surface text-balance outline-none text-[clamp(2.1rem,6vw,3.5rem)] leading-[1.06]";
const lede = "text-body-lg text-on-surface-variant text-balance max-w-[34rem]";

export function WelcomeFlow(props: WelcomeProps) {
  const [waiting, setWaiting] = useState(false);
  if (waiting) return null;
  const later = () => {
    if (!props.demo) document.cookie = `${SETUP_LATER_COOKIE}=1; path=/; max-age=86400; samesite=lax`;
    setWaiting(true);
  };
  return <Flow {...props} onLater={props.canWait ? later : undefined} />;
}

function Flow({ onLater, ...props }: WelcomeProps & { onLater?: () => void }) {
  const { askName = false, askCode = false, setup = true, next = null, savedSessionId, userId, initialSubjects, catalog, practiceIds, demo = false } = props;
  useMarkOnboardingOpen();

  // Decided once: saving their year mustn't take that screen away while they're on it.
  const [screens] = useState<Screen[]>(() => {
    const about: Screen[] = [...(askName ? (["name"] as const) : []), ...(props.year === null ? (["year"] as const) : [])];
    return setup ? ["hello", ...about, "exams", "subjects", "levels", "test", "ready"] : about;
  });
  const [screen, setScreen] = useState<Screen>(props.startAt ?? screens[0]);
  const at = screens.indexOf(screen);

  const sessions = props.sessions.filter((s) => daysTo(s.firstExamDate) > 0 || s.id === savedSessionId);
  const sessionFor = (year: string | null) => {
    const id = sessionIdFromLabel(defaultHubSession(false, year));
    return id && sessions.some((s) => s.id === id) ? id : (sessions[0]?.id ?? "");
  };
  const [name, setName] = useState(props.name);
  const [photo, setPhoto] = useState(props.avatarUrl ?? null);
  const [photoBusy, setPhotoBusy] = useState(false);
  // An invite or ambassador code they didn't add at sign-up (Google from the log-in page, say). Continue saves it with the name.
  const [codeBox, setCodeBox] = useState<"closed" | "open" | "done">("closed");
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const firstName = name.trim().split(/\s+/)[0] ?? "";
  const [year, setYear] = useState(props.year);
  const [sessionId, setSessionId] = useState(savedSessionId ?? sessionFor(props.year));
  const [rows, setRows] = useState<SubjectPick[]>(initialSubjects);
  const [test, setTest] = useState({ title: "", subjectId: null as string | null, kind: "test" as CalendarItemKind, date: inDays(7) });
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  /** Leaving (a full page load): keep the buttons busy until the next page is here. */
  const [leaving, setLeaving] = useState<string | null>(null);

  // A session picked in the Hub on this device (before it was saved to the account) wins over the year's default.
  // Read after mount: localStorage doesn't exist on the server.
  useEffect(() => {
    if (savedSessionId) return;
    const t = setTimeout(() => {
      try {
        const id = sessionIdFromLabel(localStorage.getItem(HUB_SESSION_OVERRIDE_KEY_PREFIX + userId));
        if (id && props.sessions.some((s) => s.id === id)) setSessionId(id);
      } catch {
        // no local copy: keep the default
      }
    }, 0);
    return () => clearTimeout(t);
  }, [savedSessionId, userId, props.sessions]);

  // The page behind doesn't scroll.
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  // A new screen starts at its top, with its question focused (screen readers read it out).
  const scroller = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const firstScreen = useRef(true);
  useEffect(() => {
    if (firstScreen.current) {
      firstScreen.current = false;
      return;
    }
    scroller.current?.scrollTo({ top: 0 });
    heading.current?.focus({ preventScroll: true });
  }, [screen]);

  const show = (s: Screen) => {
    setError(null);
    setScreen(s);
  };
  const forward = () => show(screens[at + 1]);

  const leave = (href: string, why = "leave") => {
    setLeaving(why);
    if (demo) {
      setTimeout(() => setLeaving(null), 900);
      return;
    }
    // A full page load: every page then knows their year, subjects and session.
    window.location.assign(href);
  };

  const saveName = () =>
    start(async () => {
      setError(null);
      setCodeError(null);
      try {
        const problem = demo ? nameProblem(name) : (await saveNameAction(name)).error;
        if (problem) return setError(problem);
        if (codeBox === "open" && code.trim()) {
          const data = new FormData();
          data.set("code", code);
          const r = demo ? { success: /^sarah$/i.test(code.trim()), error: "That code doesn't exist. Check it with your friend." } : await redeemInviteCode(data);
          if (!r.success) return setCodeError(r.error);
          setCodeBox("done");
        }
        if (at + 1 < screens.length) setScreen(screens[at + 1]);
        else leave(next ?? "/");
      } catch {
        setError("That didn't save. Check your connection and try again.");
      }
    });

  const pickPhoto = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (demo) return setPhoto(URL.createObjectURL(file));
    setPhotoBusy(true);
    try {
      const r = await uploadAvatar(file);
      if (r.success) setPhoto(r.data.avatarUrl);
      else setError(r.error);
    } catch {
      setError("That photo didn't upload. You can add one later from your profile.");
    }
    setPhotoBusy(false);
  };

  const pickYear = (id: IbYear) => {
    setYear(id);
    start(async () => {
      setError(null);
      try {
        if (demo) await new Promise((r) => setTimeout(r, 350));
        else await saveYearAction(id);
        if (!setup) return leave(next ?? "/");
        if (id === "MYP") return leave(next ?? "/myp");
        if (!savedSessionId) setSessionId(sessionFor(id));
        setScreen("exams");
      } catch {
        setError("That didn't save. Check your connection and tap it again.");
      }
    });
  };

  const save = (withTest: boolean) =>
    start(async () => {
      setError(null);
      try {
        if (demo) await new Promise((r) => setTimeout(r, 500));
        else
          await completeOnboardingAction({
            examSessionId: sessionId,
            subjects: rows,
            nextTest: withTest && test.title.trim() ? { ...test, title: test.title.trim(), hasTimer: true } : null,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
          });
        setScreen("ready");
      } catch {
        setError("That didn't save. Check your connection and try again.");
      }
    });

  // The paper they picked on the last screen: which topic, then 3 questions on it.
  const [paper, setPaper] = useState<string>(initialSubjects[0]?.subjectId ?? "");
  const paperRow = rows.find((r) => r.subjectId === paper) ?? null;
  const paperTopics = (props.topics[paper] ?? []).filter((t) => paperRow?.level === "HL" || !t.hlOnly);

  const pickPaper = (subjectId: string) => {
    if (leaving) return;
    setPaper(subjectId);
    show("topic");
  };

  const open = (subjectId: string, topicCode: string | null) => {
    if (leaving) return;
    const why = topicCode ?? "any";
    if (demo) return leave("", why);
    setLeaving(why);
    start(async () => {
      try {
        await startFirstSetAction(subjectId, topicCode);
      } catch (e) {
        unstable_rethrow(e);
        // Setup is saved, so Practice works even when this set couldn't be built.
        leave(`/practice/${encodeURIComponent(subjectId)}`);
      }
    });
  };

  const session = sessions.find((s) => s.id === sessionId) ?? null;
  const nameOf = (r: SubjectPick) => r.name ?? catalog.find((s) => s.id === r.subjectId)?.shortName ?? r.subjectId;
  const hl = rows.filter((r) => r.level === "HL").length;
  const missing = Math.max(0, MIN_SUBJECTS - rows.length);

  // Subjects with quick questions: the papers that can be opened on the last screen.
  const quick = new Set(
    streakRotation(
      rows.flatMap((r) => {
        const subject = catalog.find((s) => s.id === r.subjectId);
        return subject ? [{ subject, level: r.level, levelSet: true, isCore: true }] : [];
      }),
      practiceIds,
    ).map((u) => u.subject.id),
  );

  return (
    <div ref={scroller} className="wf paper-desk fixed inset-0 z-[90] overflow-y-auto overscroll-contain" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
      <div className="min-h-dvh flex flex-col">
        <header className="flex items-center justify-between gap-md px-md md:px-xl pt-[calc(env(safe-area-inset-top)+1rem)] h-[calc(env(safe-area-inset-top)+4rem)]">
          <div className="w-24">
            {((at > 0 && screen !== "ready") || screen === "topic") && (
              <button
                type="button"
                onClick={() => show(screen === "topic" ? "ready" : screens[at - 1])}
                disabled={busy || !!leaving}
                className="-ml-2 inline-flex items-center gap-xs rounded-lg px-2 py-2 text-label-md font-semibold text-on-surface-variant hover:text-on-surface cursor-pointer disabled:opacity-50"
              >
                <ArrowLeft size={18} aria-hidden="true" /> Back
              </button>
            )}
          </div>
          {setup && screen !== "hello" && screen !== "ready" && (
            <div className="flex items-center gap-1.5" role="img" aria-label={`Question ${at} of ${screens.length - 2}`}>
              {screens.slice(1, -1).map((s, i) => (
                <span key={s} className={`h-1 rounded-sm transition-all duration-500 ${i + 1 === at ? "w-8 bg-primary" : i + 1 < at ? "w-4 bg-primary/50" : "w-4 bg-outline-variant"}`} />
              ))}
            </div>
          )}
          <span className="w-24 text-right text-label-lg font-bold text-on-surface" aria-hidden="true">
            Diploma<span className="text-primary">Hub</span>
          </span>
        </header>

        {screen === "hello" && (
          <Centre key="hello">
            <h1 id="welcome-title" ref={heading} tabIndex={-1} className="font-semibold tracking-[-0.045em] text-on-surface outline-none text-[clamp(3rem,11vw,7rem)] leading-[1.02] max-w-full break-words" style={order(0)}>
              {firstName && "Hello, "}
              <span className="relative inline-block max-w-full">
                {firstName || "Hello"}.
                <svg className="wf-underline pointer-events-none absolute left-0 -bottom-[0.14em] w-full h-[0.2em] overflow-visible" viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
                  <path d="M3 8 C 40 2, 92 3, 128 6 S 182 9, 197 3" fill="none" stroke="var(--color-pen)" strokeWidth="4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                </svg>
              </span>
            </h1>
            <p className={`${lede} pt-sm`} style={order(4)}>
              Welcome to DiplomaHub. Let&apos;s put your exams and subjects on your desk. It takes about a minute.
            </p>
            <div className="pt-md" style={order(6)}>
              <button type="button" onClick={forward} className={`${press} px-xl py-3 text-body-lg cursor-pointer`}>
                Set up my desk
              </button>
              {onLater && (
                <button type="button" onClick={onLater} className="block mx-auto mt-sm px-md py-2 text-label-lg font-semibold text-on-surface-variant hover:text-on-surface cursor-pointer">
                  Look around first
                </button>
              )}
            </div>
          </Centre>
        )}

        {screen === "name" && (
          <Centre key="name">
            <h1 id="welcome-title" ref={heading} tabIndex={-1} className={title} style={order(0)}>
              What should we call you?
            </h1>
            <p className={lede} style={order(1)}>
              Other students see this on leaderboards and anything you share. A first name or nickname is fine.
            </p>
            <form
              className="w-full max-w-[26rem] flex flex-col items-center gap-lg pt-md"
              style={order(2)}
              onSubmit={(e) => {
                e.preventDefault();
                saveName();
              }}
            >
              <label className="group relative flex flex-col items-center gap-xs cursor-pointer">
                <span className="relative flex h-28 w-28 items-center justify-center overflow-hidden rounded-[50%] border border-outline-variant bg-surface-container-lowest text-[2.5rem] font-semibold tracking-[-0.03em] text-on-surface shadow-[0_18px_32px_-20px_rgb(12_18_34/0.45)] group-focus-within:outline-2 group-focus-within:outline-offset-2 group-focus-within:outline-primary">
                  {photoBusy ? (
                    <Spinner size={24} />
                  ) : photo ? (
                    // eslint-disable-next-line @next/next/no-img-element -- may be a local preview (blob:)
                    <img src={photo} alt="" className="h-full w-full object-cover" />
                  ) : (
                    initialsFor(name) || <Camera size={30} className="text-on-surface-variant" aria-hidden="true" />
                  )}
                </span>
                <span className="text-label-lg font-semibold text-primary group-hover:underline">{photo ? "Change photo" : "Add a photo"}</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" disabled={photoBusy || busy} onChange={(e) => void pickPhoto(e.target.files?.[0])} className="sr-only" />
              </label>
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setError(null);
                }}
                maxLength={NAME_MAX}
                autoComplete="nickname"
                aria-label="Your name"
                aria-invalid={!!error || undefined}
                placeholder="Your name"
                className="w-full border-0 border-b-2 border-outline-variant bg-transparent px-sm py-sm text-center text-[clamp(1.6rem,5vw,2.25rem)] font-semibold tracking-[-0.03em] text-on-surface outline-none transition-colors placeholder:text-on-surface-variant/50 focus:border-primary"
              />
              <Problem>{error}</Problem>
              {askCode && codeBox === "closed" && (
                <button type="button" onClick={() => setCodeBox("open")} className="inline-flex items-center gap-xs rounded-lg px-sm py-2 text-label-lg font-semibold text-primary hover:underline cursor-pointer">
                  <Ticket size={18} aria-hidden="true" /> Have an invite or ambassador code?
                </button>
              )}
              {askCode && codeBox === "open" && (
                <div className="w-full flex flex-col gap-xs text-left">
                  <label htmlFor="welcome-code" className="text-label-lg font-semibold text-on-surface">
                    Invite or ambassador code <span className="font-normal text-on-surface-variant">(optional)</span>
                  </label>
                  <input
                    id="welcome-code"
                    autoFocus
                    value={code}
                    onChange={(e) => {
                      setCode(e.target.value);
                      setCodeError(null);
                    }}
                    maxLength={40}
                    autoCapitalize="characters"
                    autoComplete="off"
                    spellCheck={false}
                    placeholder="e.g. K7QM2XPA or SARAH"
                    aria-invalid={!!codeError || undefined}
                    aria-describedby="welcome-code-note"
                    className={`${field} uppercase tracking-wider`}
                  />
                  <p id="welcome-code-note" role={codeError ? "alert" : undefined} className={`text-label-md ${codeError ? "text-error" : "text-on-surface-variant"}`}>
                    {codeError ? `${codeError} Or leave it empty.` : "A friend's code gets them a free coursework review; an ambassador's code gets you an extra one."}
                  </p>
                </div>
              )}
              {askCode && codeBox === "done" && <p className="text-label-lg font-semibold text-primary">Code added.</p>}
              <button type="submit" disabled={busy || photoBusy || !!leaving || !name.trim()} className={`${press} px-xl py-3 text-body-lg cursor-pointer`}>
                {(busy || !!leaving) && <Spinner size={18} />}
                Continue
              </button>
            </form>
          </Centre>
        )}

        {screen === "year" && (
          <Centre key="year">
            <h1 id="welcome-title" ref={heading} tabIndex={-1} className={title} style={order(0)}>
              Where are you in the IB?
            </h1>
            <div className="grid sm:grid-cols-2 gap-sm w-full max-w-[36rem] pt-md" style={order(1)}>
              {YEARS.map((y) => (
                <Choice key={y.id} picked={year === y.id} disabled={busy || !!leaving} onClick={() => pickYear(y.id)}>
                  <span className="text-headline-md font-semibold tracking-[-0.02em] text-on-surface">{y.title}</span>
                  <span className="text-label-md text-on-surface-variant">{y.body}</span>
                </Choice>
              ))}
            </div>
            <p className="flex flex-wrap justify-center gap-x-md gap-y-xs text-label-lg text-on-surface-variant" style={order(2)}>
              {(
                [
                  ["Educator", "I teach the IB"],
                  ["Alumni", "I've finished the IB"],
                ] as const
              ).map(([id, label]) => (
                <button key={id} type="button" disabled={busy || !!leaving} onClick={() => pickYear(id)} className="py-2 font-semibold text-primary hover:underline cursor-pointer disabled:opacity-50">
                  {label}
                </button>
              ))}
            </p>
            <Problem>{error}</Problem>
          </Centre>
        )}

        {screen === "exams" && (
          <Centre key="exams">
            <h1 id="welcome-title" ref={heading} tabIndex={-1} className={title} style={order(0)}>
              {year === "Educator" || year === "Alumni" ? "Which exams should we count down to?" : "When are your final exams?"}
            </h1>
            <div className="flex flex-col items-center" style={order(1)} aria-live="polite">
              {session && <CountTo value={daysTo(session.firstExamDate)} />}
              <span className="text-body-lg text-on-surface-variant">days until the first paper</span>
            </div>
            <div className="grid grid-cols-2 gap-sm w-full max-w-[32rem] pt-sm" role="radiogroup" aria-label="Exam session" style={order(2)}>
              {sessions.map((s) => (
                <Choice key={s.id} radio picked={sessionId === s.id} onClick={() => setSessionId(s.id)}>
                  <span className="text-body-md sm:text-body-lg font-semibold text-on-surface whitespace-nowrap">{s.label}</span>
                  <span className="text-label-md text-on-surface-variant">
                    from {new Date(`${s.firstExamDate}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" })}
                  </span>
                </Choice>
              ))}
            </div>
            <div className="pt-md" style={order(3)}>
              <button type="button" onClick={forward} disabled={!sessionId} className={`${press} px-xl py-3 text-body-lg cursor-pointer`}>
                Continue
              </button>
            </div>
          </Centre>
        )}

        {screen === "subjects" && (
          <>
            <main key="subjects" className="wf-in flex-1 w-full max-w-[52rem] mx-auto px-md pt-lg pb-xl flex flex-col gap-lg">
              <div className="flex flex-col items-center text-center gap-sm" style={order(0)}>
                <h1 id="welcome-title" ref={heading} tabIndex={-1} className={title}>
                  {year === "Educator" ? "Which subjects do you want here?" : "Which subjects do you take?"}
                </h1>
                <p className={lede}>{year === "Educator" ? "Pick six to eight." : "Tap all six. Some schools do seven or eight."}</p>
              </div>
              <div style={order(1)}>
                <SubjectPicker catalog={catalog} value={rows} onChange={setRows} min={MIN_SUBJECTS} max={MAX_SUBJECTS} practiceIds={practiceIds} levels={false} bare />
              </div>
            </main>
            <div className="sticky bottom-0 z-10 border-t border-outline-variant bg-surface-container-lowest/95 backdrop-blur-sm pb-[env(safe-area-inset-bottom)]">
              <div className="max-w-[52rem] mx-auto px-md py-sm flex flex-col sm:flex-row sm:items-center gap-sm sm:gap-lg">
                <div className="flex items-center gap-md flex-1 min-w-0">
                  <div className="flex gap-1.5" aria-hidden="true">
                    {Array.from({ length: Math.max(MIN_SUBJECTS, rows.length) }, (_, i) => (
                      <span key={i} className="wf-slot">
                        {rows[i] && <span key={rows[i].subjectId} className="wf-mini" style={{ borderTop: `5px solid ${getSubjectColor(rows[i].subjectId).base}` }} />}
                      </span>
                    ))}
                  </div>
                  <p className="text-label-md text-on-surface-variant whitespace-nowrap" aria-live="polite">
                    {missing > 0 ? `${rows.length} of ${MIN_SUBJECTS}` : `${rows.length} subjects`}
                  </p>
                </div>
                <button type="button" onClick={forward} disabled={missing > 0} className={`${press} ${md} w-full sm:w-auto cursor-pointer`}>
                  {missing > 0 ? `Pick ${missing} more` : "Continue"}
                </button>
              </div>
            </div>
          </>
        )}

        {screen === "levels" && (
          <Centre key="levels" wide>
            <h1 id="welcome-title" ref={heading} tabIndex={-1} className={title} style={order(0)}>
              Which ones are Higher Level?
            </h1>
            <p className={lede} style={order(1)}>
              Tap them. Most people take three, some take four.
            </p>
            <div className="w-full flex justify-center py-md md:py-xl" style={order(0)}>
              <div className="wf-papers" data-many={rows.length > 6 ? "" : undefined}>
                {rows.map((r, i) => {
                  const high = r.level === "HL";
                  const only = slOnly(catalog.find((s) => s.id === r.subjectId)); // ab initio: no HL to pick
                  return (
                    <button
                      key={r.subjectId}
                      type="button"
                      aria-pressed={high}
                      aria-label={only ? `${nameOf(r)}: Standard Level only` : `${nameOf(r)}: Higher Level`}
                      disabled={only}
                      onClick={() => setRows(rows.map((x) => (x.subjectId === r.subjectId ? { ...x, level: high ? "SL" : "HL" } : x)))}
                      className="wf-paper"
                      style={dealt(r.subjectId, i, rows.length)}
                    >
                      <span className="text-body-lg font-semibold leading-tight tracking-[-0.02em] break-words">{nameOf(r)}</span>
                      <span className="mt-auto flex items-end h-12">
                        {high ? (
                          <span className={`dm-pop ${hand} text-pen text-[3rem] leading-[0.9]`}>HL</span>
                        ) : (
                          <span className="text-label-lg text-on-surface-variant">{only ? "SL only" : "SL"}</span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex flex-col items-center gap-sm" style={order(10)}>
              <button type="button" onClick={forward} className={`${hl > 0 ? press : pressQuiet} px-xl py-3 text-body-lg cursor-pointer`}>
                {hl > 0 ? "Continue" : "None of them"}
              </button>
              <p className="text-label-lg text-on-surface-variant" aria-live="polite">
                {hl} HL, {rows.length - hl} SL
              </p>
            </div>
          </Centre>
        )}

        {screen === "test" && (
          <Centre key="test">
            <h1 id="welcome-title" ref={heading} tabIndex={-1} className={title} style={order(0)}>
              Is a test coming up?
            </h1>
            <p className={lede} style={order(1)}>
              Put it on your desk and Home counts down to it.
            </p>
            <form
              className="w-full max-w-[30rem] text-left flex flex-col gap-md pt-sm"
              style={order(2)}
              onSubmit={(e) => {
                e.preventDefault();
                if (test.title.trim()) save(true);
              }}
            >
              <div className="relative rounded-xl border border-outline-variant bg-surface-container-lowest p-lg pl-12 flex flex-col gap-md">
                <span className="absolute top-0 bottom-0 left-8 w-px bg-margin" aria-hidden="true" />
                <label className="flex flex-col gap-xs text-label-lg font-semibold text-on-surface">
                  What is it?
                  <input value={test.title} onChange={(e) => setTest({ ...test, title: e.target.value })} placeholder="Calculus test" maxLength={120} className={field} />
                </label>
                <div className="grid grid-cols-2 gap-sm">
                  <label className="flex flex-col gap-xs text-label-lg font-semibold text-on-surface min-w-0">
                    Subject
                    <select value={test.subjectId ?? ""} onChange={(e) => setTest({ ...test, subjectId: e.target.value || null })} className={field}>
                      <option value="">Any</option>
                      {rows.map((r) => (
                        <option key={r.subjectId} value={r.subjectId}>
                          {nameOf(r)}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex flex-col gap-xs text-label-lg font-semibold text-on-surface min-w-0">
                    Date
                    <input type="date" required value={test.date} min={inDays(0)} onChange={(e) => setTest({ ...test, date: e.target.value })} className={field} />
                  </label>
                </div>
                <Segmented
                  label="What kind"
                  value={test.kind}
                  onChange={(kind) => setTest({ ...test, kind })}
                  options={[
                    { value: "test", label: "Test" },
                    { value: "mock", label: "Mock" },
                    { value: "deadline", label: "Deadline" },
                  ]}
                />
              </div>
              <Problem>{error}</Problem>
              <div className="flex flex-col-reverse sm:flex-row sm:justify-center gap-sm">
                <button type="button" onClick={() => save(false)} disabled={busy} className={`${pressQuiet} ${md} cursor-pointer`}>
                  Nothing yet
                </button>
                <button type="submit" disabled={busy || !test.title.trim()} className={`${press} ${md} cursor-pointer`}>
                  {busy && <Spinner size={16} />}
                  Put it on my desk
                </button>
              </div>
            </form>
          </Centre>
        )}

        {screen === "ready" && (
          <Centre key="ready" wide>
            <h1 id="welcome-title" ref={heading} tabIndex={-1} className={title} style={order(0)}>
              Your desk is ready{firstName && `, ${firstName}`}.
            </h1>
            <p className={lede} style={order(1)}>
              {quick.size > 0 ? "Pick a paper for 3 exam-level questions on what you're doing in class. Or have a look around first." : "Everything's in place. Have a look around."}
            </p>
            <div className="w-full flex justify-center py-md md:py-xl" style={order(0)}>
              <div className="wf-papers" data-busy={leaving ? "" : undefined} data-many={rows.length > 6 ? "" : undefined}>
                {rows.map((r, i) => {
                  const style = dealt(r.subjectId, i, rows.length);
                  const can = quick.has(r.subjectId);
                  const inside = (
                    <>
                      <span className="text-body-lg font-semibold leading-tight tracking-[-0.02em] break-words">{nameOf(r)}</span>
                      <span className="text-label-md text-on-surface-variant">{r.level === "HL" ? "Higher level" : "Standard level"}</span>
                      <span className="mt-auto pt-sm min-h-8 flex items-center gap-xs">
                        {can ? (
                          <span className={`${hand} text-pen text-[1.35rem] leading-none`}>3 questions</span>
                        ) : null}
                      </span>
                    </>
                  );
                  return can ? (
                    <button key={r.subjectId} type="button" onClick={() => pickPaper(r.subjectId)} disabled={!!leaving} className="wf-paper" style={style}>
                      {inside}
                    </button>
                  ) : (
                    <div key={r.subjectId} className="wf-paper" style={style}>
                      {inside}
                    </div>
                  );
                })}
              </div>
            </div>
            <div style={order(10)}>
              <button type="button" onClick={() => leave(next ?? "/")} disabled={!!leaving} className={`${quick.size > 0 && !next ? pressQuiet : press} px-xl py-3 text-body-lg cursor-pointer`}>
                {leaving === "leave" && <Spinner size={18} />}
                {leaveLabel(next)}
              </button>
            </div>
          </Centre>
        )}

        {screen === "topic" && paperRow && (
          <Centre key="topic">
            <h1 id="welcome-title" ref={heading} tabIndex={-1} className={title} style={order(0)}>
              What are you doing in {nameOf(paperRow)}?
            </h1>
            <p className={lede} style={order(1)}>
              Tap a topic you&apos;ve started in class. You get 3 exam-level questions on it, marked as you go.
            </p>
            <div className="grid sm:grid-cols-2 gap-sm w-full max-w-[40rem] pt-sm" style={order(2)}>
              {paperTopics.map((t) => (
                <Choice key={t.code} picked={leaving === t.code} disabled={!!leaving} onClick={() => open(paper, t.code)}>
                  <span className="pr-8 text-body-lg font-semibold tracking-[-0.01em] text-on-surface">{t.name}</span>
                </Choice>
              ))}
            </div>
            <div style={order(3)}>
              <button type="button" onClick={() => open(paper, null)} disabled={!!leaving} className={`${pressQuiet} ${md} cursor-pointer`}>
                {leaving === "any" && <Spinner size={16} />}
                Not sure: 3 from across the subject
              </button>
            </div>
          </Centre>
        )}
      </div>
    </div>
  );
}

/** Where paper i of n lies on the desk, and its subject's colour (see .wf-paper). */
function dealt(subjectId: string, i: number, n: number): CSSProperties {
  const k = i - (n - 1) / 2;
  return { "--c": getSubjectColor(subjectId).base, "--n": i, "--r": `${(k * 1.5).toFixed(2)}deg`, "--r-phone": `${[-1.1, 0.8, 0.6, -0.9][i % 4]}deg`, "--from": `${Math.round(-k * 40)}px` } as CSSProperties;
}

function leaveLabel(next: string | null): string {
  if (next?.startsWith("/review")) return "Continue to coursework";
  if (next?.startsWith("/hub")) return "Open my Hub";
  if (next?.startsWith("/practice")) return "Open Practice";
  return next ? "Continue" : "Go to my desk";
}

/** One question, in the middle of the desk. */
function Centre({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <main className={`wf-in flex-1 w-full ${wide ? "max-w-[72rem]" : "max-w-[60rem]"} mx-auto px-md pt-md pb-[calc(env(safe-area-inset-bottom)+4.5rem)] flex flex-col items-center justify-center text-center gap-md`}>
      {children}
    </main>
  );
}

/** A sheet to tap; the pen ticks the picked one. */
function Choice({ picked, radio = false, disabled, onClick, children }: { picked: boolean; radio?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      {...(radio ? { role: "radio", "aria-checked": picked } : { "aria-pressed": picked })}
      disabled={disabled}
      onClick={onClick}
      className={`wf-choice relative flex flex-col items-start gap-0.5 text-left rounded-xl border bg-surface-container-lowest p-md cursor-pointer disabled:cursor-default ${picked ? "border-primary" : "border-outline-variant hover:border-on-surface-variant"}`}
    >
      {children}
      <span className="absolute right-2.5 bottom-2.5 h-7 w-7" aria-hidden="true">
        {picked && <PenMark right size={28} />}
      </span>
    </button>
  );
}

function Problem({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p role="alert" className="text-body-md text-error text-center">
      {children}
    </p>
  );
}

/** The days left, running to the new number when the session changes. */
function CountTo({ value }: { value: number }) {
  const [shown, setShown] = useState(value);
  const from = useRef(0);
  useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const a = from.current;
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = still ? 1 : Math.min(1, Math.max(0, (t - t0) / 800));
      const n = Math.round(a + (value - a) * (1 - Math.pow(1 - p, 4)));
      from.current = n;
      setShown(n);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  return (
    <span className="font-semibold tabular-nums tracking-[-0.05em] text-on-surface text-[clamp(5rem,18vw,9rem)] leading-[0.95]">
      <span aria-hidden="true">{shown}</span>
      <span className="sr-only">{value}</span>
    </span>
  );
}
