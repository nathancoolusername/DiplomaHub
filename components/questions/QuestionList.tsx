import type { CheckQuestion } from "@/components/home/system/QuickCheck";
import { MathMarkdown } from "@/components/shared/MathMarkdown";
import { partHeading } from "@/components/practice/player/question-format";
import { card } from "@/components/design/kit";

/**
 * The page's questions written out in full, each with its markscheme folded
 * underneath. The card at the top shows one question at a time and only after
 * a click, so this is what search engines (and anyone skimming) read.
 */
export function QuestionList({ questions }: { questions: CheckQuestion[] }) {
  return (
    <ol className="flex flex-col gap-md">
      {questions.map(({ question: q, markscheme: ms, topic }, i) => (
        <li key={q.id + i} className={`${card} p-md sm:p-lg flex flex-col gap-sm min-w-0`}>
          <p className="text-label-md text-on-surface-variant">
            <span className="font-semibold text-on-surface">{i + 1}.</span> {topic} · {q.totalMarks} mark{q.totalMarks === 1 ? "" : "s"}
            {q.hlOnly && " · HL only"}
          </p>
          {q.stemMd && (
            <div className="text-body-md text-on-surface leading-relaxed overflow-x-auto">
              <MathMarkdown>{q.stemMd}</MathMarkdown>
            </div>
          )}
          {q.parts.map((p) => (
            <div key={p.label} className="flex items-start gap-sm text-body-md text-on-surface">
              {partHeading(p.label) && <span className="font-semibold">{partHeading(p.label)}</span>}
              <div className="flex-1 min-w-0 overflow-x-auto">
                <MathMarkdown>{p.textMd}</MathMarkdown>
              </div>
              {q.type !== "mcq" && <span className="text-on-surface-variant tabular-nums">[{p.marks}]</span>}
            </div>
          ))}
          {q.options && (
            <ul className="grid sm:grid-cols-2 gap-x-lg gap-y-xs text-body-md text-on-surface">
              {q.options.map((o) => (
                <li key={o.key} className="flex gap-sm min-w-0">
                  <span className="text-on-surface-variant">{o.key}</span>
                  <div className="flex-1 min-w-0">
                    <MathMarkdown>{o.textMd}</MathMarkdown>
                  </div>
                </li>
              ))}
            </ul>
          )}
          <details className="border-t border-outline-variant pt-sm">
            <summary className="cursor-pointer text-label-lg font-semibold text-primary">Show the markscheme</summary>
            <div className="pt-sm flex flex-col gap-sm text-body-md text-on-surface">
              {q.type === "mcq" && ms.correctOption ? (
                <p>
                  The answer is <strong>{ms.correctOption}</strong>.
                </p>
              ) : (
                ms.parts.map((p) => (
                  <div key={p.label} className="flex items-start gap-sm">
                    {partHeading(p.label) && <span className="font-semibold">{partHeading(p.label)}</span>}
                    <ul className="flex-1 min-w-0 flex flex-col gap-xs">
                      {p.markPoints.map((m, n) => (
                        <li key={n} className="flex gap-sm">
                          <span className="w-10 shrink-0 font-mono text-label-md font-bold text-pen">{m.implied ? `(${m.code})` : m.code}</span>
                          <span className="flex-1 min-w-0 overflow-x-auto">
                            <MathMarkdown inline>{m.text}</MathMarkdown>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          </details>
        </li>
      ))}
    </ol>
  );
}
