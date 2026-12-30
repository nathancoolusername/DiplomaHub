"use client";

import type { McqOption } from "@/lib/data/types";
import { Strikethrough, Undo2 } from "lucide-react";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { hand, PenMark, vars } from "@/components/home/marked/pen";

/**
 * Four options, like an answer sheet: the picked letter is circled in ink. With
 * instant feedback (once the right option is known) the examiner's red pen ticks
 * the right answer and crosses a wrong pick, and choices lock. With `onCross`,
 * options can be crossed out while working it out.
 */
export function McqAnswer({
  options,
  selected,
  correctOption,
  onSelect,
  votes,
  crossed = [],
  onCross,
}: {
  options: McqOption[];
  selected: string | null;
  /** Set once feedback is showing. */
  correctOption: string | null;
  onSelect: (key: string) => void;
  /** A study room, once the answer shows: how many people chose each option. */
  votes?: Record<string, number>;
  /** Options the student has ruled out. */
  crossed?: string[];
  /** Crosses an option out, or brings it back. Absent: no crossing out. */
  onCross?: (key: string) => void;
}) {
  const locked = correctOption !== null;
  const correct = correctOption;

  return (
    <div role="radiogroup" aria-label="Options" className="grid gap-sm">
      {options.map((option) => {
        const isSelected = selected === option.key;
        const isCorrect = locked && option.key === correct;
        const isWrongPick = locked && isSelected && option.key !== correct;
        const isCrossed = crossed.includes(option.key) && !isSelected && !isCorrect;
        const canCross = !!onCross && !locked && !isSelected;
        // Quiet rows; the marks do the talking: the student's ink ring on their
        // letter, then the examiner's red tick or cross once feedback shows.
        const tone = isCorrect
          ? "border-secondary/70 bg-secondary-container/40"
          : isWrongPick
            ? "border-pen/50 bg-pen/5"
            : isSelected
              ? "border-primary bg-primary/5"
              : "border-outline-variant bg-surface-container-lowest hover:border-primary/60 hover:bg-surface-container-low";
        return (
          <div key={option.key} className="relative grid">
          <button
            type="button"
            role="radio"
            aria-checked={isSelected}
            disabled={locked}
            onClick={() => onSelect(option.key)}
            className={`flex items-center gap-md rounded-lg border px-md py-sm text-left text-on-surface transition-colors cursor-pointer disabled:cursor-default ${canCross ? "pr-14" : ""} ${tone}`}
          >
            <span className={`relative w-8 h-8 shrink-0 flex items-center justify-center font-semibold text-body-md ${isSelected ? "text-primary" : "text-on-surface-variant"}`}>
              {option.key}
              {isSelected && (
                <svg key={option.key} className="absolute -inset-1 overflow-visible" viewBox="0 0 40 40" aria-hidden="true">
                  <path
                    className="dm-draw"
                    style={vars({ "--t": "420ms" })}
                    pathLength={1}
                    d="M21 5 C 10 4, 4 12, 5 21 C 6 31, 14 36, 22 35 C 31 34, 36 27, 35 18 C 34 10, 27 5, 17 6"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </span>
            {/* A drawn line: line-through skips maths. */}
            <span className={`text-body-lg min-w-0 ${isCrossed ? "relative opacity-45 after:absolute after:-inset-x-1 after:top-1/2 after:h-[1.5px] after:bg-current" : ""}`}>
              {isCrossed && <span className="sr-only">Crossed out: </span>}
              <MathMarkdown inline>{option.textMd}</MathMarkdown>
            </span>
            {(isCorrect || isWrongPick) && (
              <span className="ml-auto flex items-center gap-xs shrink-0">
                <span className={`${hand} text-[1.3rem] leading-none text-pen ${votes ? "max-xl:sr-only" : ""}`}>{isCorrect ? "correct answer" : "your answer"}</span>
                <PenMark right={isCorrect} size={28} />
              </span>
            )}
            {votes && (
              <span className={`${isCorrect || isWrongPick ? "" : "ml-auto"} min-w-6 shrink-0 text-right text-body-md font-semibold tabular-nums text-on-surface-variant`}>
                {votes[option.key] ?? 0}
                <span className="sr-only"> {votes[option.key] === 1 ? "person" : "people"} chose this</span>
              </span>
            )}
          </button>
          {canCross && (
            <button
              type="button"
              onClick={() => onCross(option.key)}
              aria-label={isCrossed ? `Bring ${option.key} back` : `Cross out ${option.key}`}
              title={isCrossed ? "Bring it back" : "Cross it out"}
              className="absolute right-xs top-1/2 -translate-y-1/2 w-10 h-10 inline-flex items-center justify-center rounded-lg text-on-surface-variant/70 hover:text-primary cursor-pointer"
            >
              {isCrossed ? <Undo2 size={16} aria-hidden="true" /> : <Strikethrough size={16} aria-hidden="true" />}
            </button>
          )}
          </div>
        );
      })}
    </div>
  );
}
