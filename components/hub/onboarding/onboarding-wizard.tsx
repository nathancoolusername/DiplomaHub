"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { makeCustomSubjectId, type CustomSubject, type SubjectId } from "../mock-data";
import StepWelcome from "./step-welcome";
import StepCalendar from "./step-calendar";
import StepTimer from "./step-timer";
import StepPickSubjects from "./step-pick-subjects";
import StepDeskNotes from "./step-desk-notes";
import { SubjectPicker, type SubjectPick } from "@/components/practice/SubjectPicker";
import { HlNudge, picksFromCore } from "@/components/practice/overview/ChangeSubjects";
import type { Subject, UserSubject } from "@/lib/data/types";
import { CORE_SUBJECT_IDS, MAX_SUBJECTS, MIN_SUBJECTS, countNonCore, toggleWithCap } from "./subject-cap";

function getFocusable(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ),
  );
}

// Each step lights up one real element on the page behind the tour (matched
// by data-tour): the page scrolls to it, then the light comes up on it. The
// panel itself stays in its corner. Step 0 has no target, so it's centred.
const STEP_TARGETS: (string[] | null)[] = [
  null,
  ['[data-tour="calendar"]'],
  ['[data-tour="desk-notes"]'],
  ['[data-tour="timer"]'],
  ['[data-tour="subject-filter"]'],
];

const PANEL_WIDTH = 380;
const GAP = 24;
const DIM = "color-mix(in srgb, var(--color-scrim) 70%, transparent)";
/** Where a section stops: just under the menu bar, clear of the panel below. */
const TOP_SPACE = 96;
const MOBILE_BREAKPOINT = 768;

type Rect = { top: number; left: number; width: number; height: number };

function unionRect(selectors: string[]): Rect | null {
  const rects = selectors
    .map((sel) => document.querySelector(sel)?.getBoundingClientRect())
    .filter((r): r is DOMRect => !!r && r.width > 0 && r.height > 0);
  if (!rects.length) return null;
  const top = Math.min(...rects.map((r) => r.top));
  const left = Math.min(...rects.map((r) => r.left));
  const bottom = Math.max(...rects.map((r) => r.bottom));
  const right = Math.max(...rects.map((r) => r.right));
  return { top, left, width: right - left, height: bottom - top };
}

export default function OnboardingWizard({
  onFinish,
  onSkip,
  signedIn = true,
  levels = null,
  onFinishLevels,
}: {
  onFinish: (subjectIds: SubjectId[] | null, customSubjects: CustomSubject[]) => void;
  onSkip: () => void;
  signedIn?: boolean;
  /** Signed in: pick subjects as in Practice (full catalog, HL/SL), saved through onFinishLevels. */
  levels?: { core: UserSubject[]; catalog: Subject[] } | null;
  onFinishLevels?: (picks: SubjectPick[]) => void;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [step, setStep] = useState(0);
  // Subjects picked already (Welcome, Practice): the tour only shows them around.
  const [askSubjects] = useState(() => !levels || levels.core.length < MIN_SUBJECTS);
  const stepCount = askSubjects ? STEP_TARGETS.length : STEP_TARGETS.length - 1;
  const [picks, setPicks] = useState<SubjectPick[]>(() => (levels ? picksFromCore(levels.core) : []));
  // With levels it's at least six or none (they can pick later from Edit subjects).
  const picksShort: number = levels && picks.length > 0 && picks.length < MIN_SUBJECTS ? MIN_SUBJECTS - picks.length : 0;
  // Every IB Diploma student takes both TOK and the Extended Essay, so they
  // start pre-checked — the user can still uncheck them, but starting from
  // "nothing selected" would make almost everyone do the same first click.
  const [selected, setSelected] = useState<Set<SubjectId>>(() => new Set(CORE_SUBJECT_IDS));
  const [customSubjects, setCustomSubjects] = useState<CustomSubject[]>([]);
  const [spotlight, setSpotlight] = useState<Rect | null>(null);
  // The step whose section has been reached: its light is on.
  const [litStep, setLitStep] = useState<number | null>(null);
  // Phones: the tour is a bottom sheet (no spotlight, no floating card).
  const [isPhone, setIsPhone] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${MOBILE_BREAKPOINT - 1}px)`);
    const sync = () => setIsPhone(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, []);

  // Scroll to the step's section, follow it while the page moves, and turn the
  // light on once it has stopped. Phones get a plain sheet instead: there's no
  // room beside it for a section to light.
  useEffect(() => {
    const selectors = window.innerWidth >= MOBILE_BREAKPOINT ? STEP_TARGETS[step] : null;
    const first = selectors ? unionRect(selectors) : null;
    if (first) {
      const top = window.scrollY + first.top - TOP_SPACE;
      const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: Math.max(0, top), behavior: still ? "auto" : "smooth" });
    }

    let frame = 0;
    let last = "";
    let since = 0; // when it last moved
    const follow = (now: number) => {
      const rect = selectors ? unionRect(selectors) : null;
      const key = rect ? [rect.top, rect.left, rect.width, rect.height].map(Math.round).join() : "none";
      if (key !== last) {
        last = key;
        since = now;
        setSpotlight(rect);
      } else if (now - since > 120) {
        setLitStep(step);
      }
      frame = requestAnimationFrame(follow);
    };
    frame = requestAnimationFrame(follow);
    return () => cancelAnimationFrame(frame);
  }, [step]);

  useEffect(() => {
    const prevActive = document.activeElement as HTMLElement | null;
    getFocusable(dialogRef.current)[0]?.focus();
    return () => prevActive?.focus?.();
  }, []);

  // The tour drives page scroll itself, so a user scrolling at the same time
  // would fight it. Block real
  // scroll input (wheel/touch/keys) for the page while the tour is open,
  // but let it through inside the panel itself in case its own content
  // ever needs to scroll.
  useEffect(() => {
    function blockWheelOrTouch(e: Event) {
      if (dialogRef.current?.contains(e.target as Node)) return;
      e.preventDefault();
    }
    function blockScrollKeys(e: KeyboardEvent) {
      if (dialogRef.current?.contains(e.target as Node)) return;
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(e.key)) {
        e.preventDefault();
      }
    }
    window.addEventListener("wheel", blockWheelOrTouch, { passive: false });
    window.addEventListener("touchmove", blockWheelOrTouch, { passive: false });
    window.addEventListener("keydown", blockScrollKeys);
    return () => {
      window.removeEventListener("wheel", blockWheelOrTouch);
      window.removeEventListener("touchmove", blockWheelOrTouch);
      window.removeEventListener("keydown", blockScrollKeys);
    };
  }, []);

  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        onSkip();
        return;
      }
      if (e.key !== "Tab") return;
      const focusable = getFocusable(dialogRef.current);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [onSkip]);

  // Keep focus inside the panel as it hops between steps — otherwise focus
  // can be left behind on whatever was under the old spotlight.
  useLayoutEffect(() => {
    if (dialogRef.current?.contains(document.activeElement)) return;
    getFocusable(dialogRef.current)[0]?.focus();
  }, [step]);

  function toggleSubject(id: SubjectId) {
    setSelected((prev) => toggleWithCap(prev, id));
  }

  function addCustomSubject(name: string) {
    if (countNonCore(selected) >= MAX_SUBJECTS) return;
    const id = makeCustomSubjectId();
    setCustomSubjects((prev) => [...prev, { id, name }]);
    setSelected((prev) => new Set([...prev, id]));
  }

  function removeCustomSubject(id: string) {
    setCustomSubjects((prev) => prev.filter((s) => s.id !== id));
    setSelected((prev) => {
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
  }

  function handleNext() {
    if (step === stepCount - 1 && levels && onFinishLevels) {
      if (askSubjects && picksShort) return;
      onFinishLevels(askSubjects ? picks : []); // none: leaves their subjects as they are
      return;
    }
    if (step === stepCount - 1) {
      onFinish(selected.size > 0 ? Array.from(selected) : null, customSubjects);
      return;
    }
    setStep((s) => s + 1);
  }

  return createPortal(
    <div className="fixed inset-0 z-100">
      {/* Catches clicks anywhere outside the panel — including over a
          spotlighted element, since the real page stays non-interactive
          for the duration of the tour — and treats them as Skip. */}
      <div className="absolute inset-0" onClick={onSkip} aria-hidden="true" />

      {/* The dark around the section is the shadow of a box exactly over it.
          The box starts just as dark, then clears: the light coming on. */}
      {spotlight ? (
        <div
          aria-hidden="true"
          data-lit={litStep === step || undefined}
          className={`absolute rounded-xl pointer-events-none ${litStep === step ? "transition-[background-color,box-shadow] duration-700 ease-out" : ""}`}
          style={{
            top: spotlight.top - 8,
            left: spotlight.left - 8,
            width: spotlight.width + 16,
            height: spotlight.height + 16,
            backgroundColor: litStep === step ? "transparent" : DIM,
            boxShadow: `0 0 ${litStep === step ? "40px 2px" : "0 0"} color-mix(in srgb, var(--color-primary) ${litStep === step ? 40 : 0}%, transparent), 0 0 0 9999px ${DIM}`,
          }}
        />
      ) : (
        <div className="absolute inset-0" style={{ backgroundColor: DIM }} aria-hidden="true" />
      )}

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        className={
          isPhone
            ? "fixed inset-x-0 bottom-0 bg-surface-raised rounded-t-3xl border-t border-outline-variant shadow-xl max-h-[85vh] overflow-y-auto overscroll-contain px-lg pt-sm pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] flex flex-col gap-lg animate-[tabsheet-up_260ms_cubic-bezier(0.2,0.8,0.2,1)]"
            : `fixed bg-surface-raised glass rounded-xl border border-outline-variant max-h-[85vh] overflow-y-auto p-lg flex flex-col gap-lg ${
                step === 0 ? "top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" : ""
              }`
        }
        style={isPhone ? undefined : { width: PANEL_WIDTH, ...(step > 0 && { right: GAP, bottom: GAP }) }}
      >
        {isPhone && <div className="mx-auto h-1 w-10 shrink-0 rounded-full bg-outline-variant" aria-hidden="true" />}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {Array.from({ length: stepCount }, (_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === step ? "w-6 bg-primary" : "w-1.5 bg-outline-variant"
                }`}
              />
            ))}
          </div>
          <button
            type="button"
            onClick={onSkip}
            className="flex items-center gap-1 text-label-md font-semibold text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
          >
            Skip
            <X size={16} />
          </button>
        </div>

        <div id="onboarding-title">
          {step === 0 && <StepWelcome />}
          {step === 1 && <StepCalendar touch={isPhone} />}
          {step === 2 && <StepDeskNotes touch={isPhone} signedIn={signedIn} />}
          {step === 3 && <StepTimer />}
          {step === 4 && levels && (
            <div className="flex flex-col gap-lg">
              <div>
                <h2 className="text-headline-md font-semibold tracking-[-0.02em] text-on-surface">Pick your subjects</h2>
                <p className="text-body-md text-on-surface-variant mt-1">
                  {`Your ${MIN_SUBJECTS} diploma subjects, HL or SL, or up to ${MAX_SUBJECTS} if you take extra. The same list as Practice, and it sets the Hub's subject filter. TOK, EE, CAS and General are in for everyone.`}
                </p>
              </div>
              <SubjectPicker catalog={levels.catalog} value={picks} onChange={setPicks} min={MIN_SUBJECTS} max={MAX_SUBJECTS} />
              <HlNudge picks={picks} />
            </div>
          )}
          {step === 4 && !levels && (
            <StepPickSubjects
              selected={selected}
              onToggle={toggleSubject}
              customSubjects={customSubjects}
              onAddCustom={addCustomSubject}
              onRemoveCustom={removeCustomSubject}
            />
          )}
        </div>

        {/* Phones: the buttons stay at the bottom of the sheet while the subject list scrolls. */}
        <div
          className={`flex items-center justify-between gap-sm pt-sm border-t border-outline-variant/50 ${
            isPhone ? "sticky -bottom-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] -mx-lg px-lg pb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] -mb-[calc(env(safe-area-inset-bottom,0px)+1.25rem)] bg-surface-raised" : ""
          }`}
        >
          <button
            type="button"
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
            className={`px-md py-2 rounded-lg border border-outline-variant text-label-md font-semibold text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer disabled:pointer-events-none ${
              isPhone ? "h-12 disabled:hidden" : "disabled:opacity-0"
            }`}
          >
            Back
          </button>
          <button
            type="button"
            onClick={handleNext}
            disabled={step === stepCount - 1 && picksShort > 0}
            className={`px-lg py-2 rounded-lg bg-primary text-on-primary font-semibold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              isPhone ? "flex-1 h-12 text-body-md" : "text-label-md"
            }`}
          >
            {step === stepCount - 1 ? (picksShort ? `Pick ${picksShort} more` : "Start planning") : "Next"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
