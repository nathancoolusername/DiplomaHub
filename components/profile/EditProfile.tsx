"use client";

import { useRef, useState, useTransition, type ReactNode } from "react";
import Link from "next/link";
import { Camera } from "lucide-react";
import { uploadAvatar } from "@/app/lib/actions/upload";
import { initialsFor } from "@/app/lib/initials";
import { saveProfileNameAction, saveProfileSessionAction, saveProfileYearAction } from "@/app/profile/edit/actions";
import { signOut } from "@/app/auth/actions";
import { hand } from "@/components/home/marked/pen";
import { getSubjectColor } from "@/components/hub/subject-colors";
import { HideToggle } from "@/components/leaderboard/HideToggle";
import { ChangeSubjects } from "@/components/practice/overview/ChangeSubjects";
import { Spinner } from "@/components/spinner";
import { card, pageTitle, press, pressQuiet, sm } from "@/components/design/kit";
import type { ExamSession, Subject, UserSubject } from "@/lib/data/types";
import { NAME_MAX, nameProblem } from "@/lib/names";
import type { IbYear } from "@/lib/welcome";
import { DeleteAccount } from "./DeleteAccount";
import { ProBadgeToggle } from "./ProBadgeToggle";
import { ResendConfirmationButton } from "./ReconfirmButton";
import "@/components/design/desk.css";

// Edit profile. Every change saves as it's made, like Welcome: there's no
// form to submit and nothing to lose. `demo` (/dev/profile) saves nothing.

const YEARS: [IbYear, string][] = [
  ["MYP", "MYP"],
  ["Pre-IB", "Pre-IB"],
  ["DP1", "DP1"],
  ["DP2", "DP2"],
  ["Alumni", "Finished the IB"],
  ["Educator", "Teacher"],
];

export type EditProfileProps = {
  userId: string;
  name: string;
  photo: string | null;
  /** Behind their initials while they have no photo. */
  colour: string;
  year: IbYear | null;
  email: string;
  emailConfirmed: boolean;
  sessions: ExamSession[];
  sessionId: string | null;
  subjects: UserSubject[];
  catalog: Subject[];
  practiceIds: string[] | null;
  hidden: boolean;
  /** Null without Pro. */
  pro: { badgeHidden: boolean; until: string } | null;
  demo?: boolean;
};

export function EditProfile(p: EditProfileProps) {
  const [savedName, setSavedName] = useState(p.name);
  const [name, setName] = useState(p.name);
  const [photo, setPhoto] = useState(p.photo);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [year, setYear] = useState(p.year);
  const [sessionId, setSessionId] = useState(p.sessionId);
  const [error, setError] = useState<{ at: "you" | "exams"; text: string } | null>(null);
  const [busy, start] = useTransition();
  // "Saved", in pen, beside the thing that was saved; gone after a moment.
  const [saved, setSaved] = useState<"you" | "exams" | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tick = (at: "you" | "exams") => {
    if (timer.current) clearTimeout(timer.current);
    setSaved(at);
    timer.current = setTimeout(() => setSaved(null), 2500);
  };
  const pause = () => new Promise((r) => setTimeout(r, 300));

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setPhotoBusy(true);
    setError(null);
    try {
      const result = p.demo ? { success: true as const, data: { avatarUrl: URL.createObjectURL(file) } } : await uploadAvatar(file);
      if (result.success) {
        setPhoto(result.data.avatarUrl);
        tick("you");
      } else setError({ at: "you", text: result.error });
    } catch {
      setError({ at: "you", text: "That photo didn't upload. Try one under 3 MB." });
    }
    setPhotoBusy(false);
  }

  const changed = name.trim() !== savedName;
  const saveName = () => {
    const clean = name.trim();
    if (!changed || busy) return;
    const problem = clean ? nameProblem(clean) : "Type a name first.";
    if (problem) return setError({ at: "you", text: problem });
    start(async () => {
      setError(null);
      try {
        const result = p.demo ? (await pause(), { error: null }) : await saveProfileNameAction(clean);
        if (result.error) return setError({ at: "you", text: result.error });
        setName(clean);
        setSavedName(clean);
        tick("you");
      } catch {
        setError({ at: "you", text: "That didn't save. Check your connection and try again." });
      }
    });
  };

  const pickYear = (id: IbYear) => {
    if (id === year) return;
    const before = year;
    setYear(id);
    start(async () => {
      setError(null);
      try {
        await (p.demo ? pause() : saveProfileYearAction(id));
        tick("you");
      } catch {
        setYear(before);
        setError({ at: "you", text: "That didn't save. Check your connection and tap it again." });
      }
    });
  };

  const pickSession = (id: string) => {
    if (id === sessionId) return;
    const before = sessionId;
    setSessionId(id);
    start(async () => {
      setError(null);
      try {
        await (p.demo ? pause() : saveProfileSessionAction(id));
        tick("exams");
      } catch {
        setSessionId(before);
        setError({ at: "exams", text: "That didn't save. Check your connection and tap it again." });
      }
    });
  };

  const core = p.subjects.filter((s) => s.isCore);

  return (
    <div className="paper-desk min-h-[calc(100vh-4rem)] px-md py-10 md:py-14">
      <div className="max-w-[44rem] mx-auto flex flex-col gap-lg">
        <div className="flex flex-wrap items-end justify-between gap-md">
          <h1 className={pageTitle}>Your profile</h1>
          <Link href={`/profile/${p.userId}`} className={`${pressQuiet} ${sm}`}>
            See what others see
          </Link>
        </div>

        {!p.emailConfirmed && (
          <div role="status" className="flex flex-wrap items-center justify-between gap-sm rounded-xl border border-tertiary/30 bg-tertiary-container px-lg py-md text-on-tertiary-container">
            <p className="text-body-md">
              <b className="font-semibold">Confirm your email.</b> We sent a link to {p.email}.
            </p>
            <ResendConfirmationButton email={p.email} />
          </div>
        )}

        {/* You */}
        <section aria-label="Name, photo and year" className={`${card} relative px-md py-xl flex flex-col items-center gap-lg`}>
          <Saved show={saved === "you"} />
          <label className="group flex flex-col items-center gap-xs cursor-pointer">
            <span style={!photo && !photoBusy && initialsFor(name) ? { backgroundColor: p.colour, color: "#fff" } : undefined} className="relative flex h-32 w-32 items-center justify-center overflow-hidden rounded-[50%] border border-outline-variant bg-surface-container-low text-[2.75rem] font-semibold tracking-[-0.03em] text-on-surface shadow-[0_18px_32px_-20px_rgb(12_18_34/0.45)] group-focus-within:outline-2 group-focus-within:outline-offset-2 group-focus-within:outline-primary">
              {photoBusy ? (
                <Spinner size={24} />
              ) : photo ? (
                // eslint-disable-next-line @next/next/no-img-element -- may be a local preview (blob:)
                <img src={photo} alt="" className="h-full w-full object-cover" />
              ) : (
                initialsFor(name) || <Camera size={32} className="text-on-surface-variant" aria-hidden="true" />
              )}
            </span>
            <span className="text-label-lg font-semibold text-primary group-hover:underline">{photo ? "Change photo" : "Add a photo"}</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={photoBusy} onChange={(e) => void pickPhoto(e.target.files?.[0])} className="sr-only" />
          </label>

          <form
            className="w-full max-w-[26rem] flex flex-col items-center gap-sm"
            onSubmit={(e) => {
              e.preventDefault();
              saveName();
            }}
          >
            <input
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              maxLength={Math.max(NAME_MAX, p.name.length)}
              autoComplete="nickname"
              aria-label="Your name"
              aria-describedby="name-note"
              placeholder="Your name"
              className="w-full border-0 border-b-2 border-outline-variant bg-transparent px-sm py-xs text-center text-[clamp(1.6rem,5vw,2.25rem)] font-semibold tracking-[-0.03em] text-on-surface outline-none transition-colors placeholder:text-on-surface-variant/50 hover:border-on-surface-variant focus:border-primary"
            />
            {changed ? (
              <span className="flex items-center gap-sm">
                <button type="submit" disabled={busy || !name.trim()} className={`${press} ${sm} cursor-pointer`}>
                  {busy && <Spinner size={14} />}
                  Save name
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setName(savedName);
                    setError(null);
                  }}
                  className="px-sm py-1.5 text-label-lg font-semibold text-on-surface-variant hover:text-on-surface cursor-pointer"
                >
                  Undo
                </button>
              </span>
            ) : (
              <p id="name-note" className="text-label-md text-on-surface-variant text-center text-balance">
                A first name or nickname is fine. The photo doesn&apos;t have to be of you.
              </p>
            )}
          </form>

          <div className="flex flex-wrap justify-center gap-xs" role="radiogroup" aria-label="Where you are in the IB">
            {YEARS.map(([id, label]) => (
              <Pick key={id} on={year === id} onClick={() => pickYear(id)}>
                {label}
              </Pick>
            ))}
          </div>
          {error?.at === "you" && <Problem>{error.text}</Problem>}
        </section>

        {/* Exams and subjects: not for MYP students, who have no Diploma subjects yet. */}
        {year !== "MYP" && (
          <section aria-labelledby="exams" className={`${card} relative p-lg flex flex-col gap-lg`}>
            <Saved show={saved === "exams"} />
            <div className="flex flex-col gap-sm">
              <h2 id="exams" className={heading}>
                Final exams
              </h2>
              <div className="flex flex-wrap gap-xs" role="radiogroup" aria-labelledby="exams">
                {p.sessions.map((s) => (
                  <Pick key={s.id} on={sessionId === s.id} onClick={() => pickSession(s.id)}>
                    {s.label}
                  </Pick>
                ))}
              </div>
              {error?.at === "exams" && <Problem>{error.text}</Problem>}
            </div>
            <div className="flex flex-col gap-sm">
              <div className="flex items-baseline justify-between gap-md">
                <h2 className={heading}>Subjects</h2>
                <ChangeSubjects core={core} catalog={p.catalog} practiceIds={p.practiceIds} label={core.length ? "Change" : "Add yours"} />
              </div>
              {core.length > 0 ? (
                <ul className="grid sm:grid-cols-2 gap-x-xl">
                  {core.map((s) => (
                    <li key={s.subject.id} className="flex items-center gap-sm border-b border-outline-variant py-sm text-body-md text-on-surface">
                      <span className="h-4 w-1 rounded-sm shrink-0" style={{ background: getSubjectColor(s.subject.id).base }} aria-hidden="true" />
                      <span className="min-w-0 truncate">{s.subject.name}</span>
                      <span className="ml-auto shrink-0 text-label-md font-semibold text-on-surface-variant">{s.level}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body-md text-on-surface-variant">Practice and your Hub are built around these.</p>
              )}
            </div>
          </section>
        )}

        <section aria-labelledby="privacy" className={`${card} p-lg flex flex-col gap-md`}>
          <div className="flex flex-col gap-xs">
            <h2 id="privacy" className={heading}>
              What others see
            </h2>
            <p className="text-body-md text-on-surface-variant">
              Your name, photo, year, scores and anything you share. Never your email. Hiding yourself from leaderboards takes your scores off your profile too.
            </p>
          </div>
          <HideToggle hidden={p.hidden} />
          {p.pro && <ProBadgeToggle hidden={p.pro.badgeHidden} />}
        </section>

        <section aria-labelledby="account" className={`${card} px-lg pt-lg pb-sm`}>
          <h2 id="account" className={`${heading} pb-xs`}>
            Account
          </h2>
          <dl className="flex flex-col divide-y divide-outline-variant">
            <Row label="Email" value={p.email} />
            <Row label="DiplomaPro" value={p.pro ? p.pro.until : "You're on the free plan."}>
              <Link href="/pro" className={rowLink}>
                {p.pro ? "Open" : "See Pro"}
              </Link>
            </Row>
            <Row label="Password" value="Set a new one">
              <Link href="/reset-password" className={rowLink}>
                Change
              </Link>
            </Row>
            <Row label="Notifications and emails" value="Reminders, messages and news">
              <Link href="/reminders" className={rowLink}>
                Choose
              </Link>
            </Row>
            <Row label="This device" value="Log out of DiplomaHub here">
              <form action={p.demo ? undefined : signOut}>
                <button type="submit" disabled={p.demo} className={`${rowLink} cursor-pointer`}>
                  Log out
                </button>
              </form>
            </Row>
          </dl>
        </section>

        <DeleteAccount hasPro={!!p.pro} demo={p.demo} />
      </div>
    </div>
  );
}

const heading = "text-headline-md font-semibold tracking-[-0.02em] text-on-surface";
const rowLink = "-mr-sm px-sm py-2 text-label-lg font-semibold text-primary hover:underline";

function Row({ label, value, children }: { label: string; value: string; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-md py-sm min-h-14">
      <div className="min-w-0">
        <dt className="text-body-md font-semibold text-on-surface">{label}</dt>
        <dd className="text-label-lg text-on-surface-variant break-words">{value}</dd>
      </div>
      {children && <div className="shrink-0">{children}</div>}
    </div>
  );
}

function Pick({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      onClick={onClick}
      className={`rounded-lg border px-md py-2 text-label-lg font-semibold transition-colors cursor-pointer ${
        on ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface-container-lowest text-on-surface hover:border-on-surface-variant"
      }`}
    >
      {children}
    </button>
  );
}

function Saved({ show }: { show: boolean }) {
  return (
    <span role="status" className={`absolute right-lg top-md ${hand} text-pen text-[1.6rem] leading-none -rotate-6 transition-opacity duration-300 ${show ? "opacity-100" : "opacity-0"}`}>
      {show && "Saved"}
    </span>
  );
}

function Problem({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="text-body-md text-error">
      {children}
    </p>
  );
}
