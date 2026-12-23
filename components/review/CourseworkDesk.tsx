import "@/components/design/desk.css";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Paper } from "@/components/design/Paper";
import { h2, h3, md, pageLede, pageTitle, press } from "@/components/design/kit";
import { hand, PenScore } from "@/components/home/marked/pen";
import { AllowancePill } from "@/components/review/AllowancePill";
import type { ReviewAllowance, ReviewDraft, ReviewProject } from "@/lib/data/supabase/reviews";
import { links } from "@/lib/practice/links";
import { KIND_LABELS } from "@/lib/review/labels";
import { reportTotal } from "@/lib/review/report";
import type { CriteriaView } from "@/lib/review/view-types";

// /review for a signed-in student: their coursework as marked papers on the
// desk. The piece marked last lies open, the rest are beside it.

export type DeskItem = { project: ReviewProject; view: CriteriaView | null; subject: string | null };

const span = (low: number, high: number) => (low === high ? `${low}` : `${low}–${high}`);

function markOf(d: ReviewDraft | undefined, view: CriteriaView | null): string | null {
  if (!d?.report || !view) return null;
  const t = reportTotal(d.report, Object.fromEntries(view.criteria.map((c) => [c.id, c.max])));
  return `${span(t.low, t.high)}/${t.max ?? view.total}`;
}

const marked = (p: ReviewProject) => p.drafts.filter((d) => d.status === "done" && d.report).sort((a, b) => b.version - a.version);

/** What's happening with the newest draft, when that isn't simply "marked". */
function stateOf(p: ReviewProject): string | null {
  const latest = p.drafts[0];
  if (!latest) return "No draft yet";
  if (latest.status === "marking") return `Draft ${latest.version} is being marked`;
  if (latest.status === "checked") return `Draft ${latest.version} is ready to be marked`;
  if (latest.status === "failed") return `Draft ${latest.version} wasn't marked, try again`;
  if (latest.status === "uploading") return `Draft ${latest.version} didn't finish uploading`;
  return null;
}

const kindLine = ({ project, subject }: DeskItem) => `${KIND_LABELS[project.kind]}${subject ? `, ${subject}` : ""}`;

export function CourseworkDesk({
  items,
  allowance,
  canStart,
  emptyTitle,
  emptyText,
  children,
}: {
  items: DeskItem[];
  allowance: ReviewAllowance;
  /** Pro, or a free review left. */
  canStart: boolean;
  emptyTitle: string;
  emptyText: string;
  /** Mock orals and invites, under the papers. */
  children?: React.ReactNode;
}) {
  const open = items.find((i) => marked(i.project).length) ?? null;
  const rest = items.filter((i) => i !== open);

  return (
    <div className="paper-desk min-h-[calc(100vh-4rem)]">
      <div className="max-w-[1120px] mx-auto px-md md:px-xl py-12 md:py-14 flex flex-col gap-xl">
        <header className="flex flex-wrap items-end justify-between gap-lg">
          <div className="flex flex-col gap-sm">
            <h1 className={pageTitle}>Your coursework</h1>
            <p className={pageLede}>IAs, your extended essay and TOK, marked against the official criteria with comments on your own pages.</p>
          </div>
          <div className="flex flex-wrap items-center gap-md">
            {canStart ? (
              <Link href="/review/new" className={`${press} ${md}`}>
                <Plus size={17} aria-hidden="true" /> New project
              </Link>
            ) : (
              <Link href={links.plans()} className={`${press} ${md}`}>
                Join DiplomaPro for 6 a month
              </Link>
            )}
            <AllowancePill allowance={allowance} />
          </div>
        </header>

        {items.length === 0 && <EmptyDesk title={emptyTitle} text={emptyText} canStart={canStart} />}

        {open && <OpenPaper item={open} />}

        {rest.length > 0 && (
          <ul className="grid gap-lg sm:grid-cols-2">
            {rest.map((i) => (
              <Sheet key={i.project.id} item={i} />
            ))}
          </ul>
        )}

        {children}
      </div>
    </div>
  );
}

/** The piece marked last: total, each criterion, how it moved, and what to change next. */
function OpenPaper({ item }: { item: DeskItem }) {
  const { project, view } = item;
  const done = marked(project);
  const latest = done[0];
  const report = latest.report!;
  const state = stateOf(project);
  const nextIndex = report.priorities.findIndex((_, i) => !latest.donePriorities.includes(i));
  const next = report.priorities[nextIndex];
  const history = [...done].reverse().slice(-4);
  return (
    <Paper as="section" raised className="py-lg md:py-xl pr-lg md:pr-xl grid gap-x-xl gap-y-lg md:grid-cols-[1.3fr_1fr] md:grid-rows-[auto_1fr]" aria-labelledby="open-paper">
        <div className="min-w-0">
          <p className="text-label-lg text-on-surface-variant">{kindLine(item)}</p>
          <h2 id="open-paper" className={`${h2} text-balance pt-xs`}>
            <Link href={`/review/${project.id}`} className="hover:text-primary">
              {project.title}
            </Link>
          </h2>
          {project.question && <p className="text-body-md text-on-surface-variant line-clamp-2 pt-xs">{project.question}</p>}
        </div>
      <div className="max-md:order-3 min-w-0 flex flex-col gap-md">
        {next && (
          <div>
            <p className="text-label-lg text-on-surface-variant">Change this next</p>
            <p className={`${hand} text-pen text-[1.75rem] leading-[1.15] text-pretty`}>{next.title}</p>
            <p className="text-body-md text-on-surface pt-xs max-w-[34rem]">{next.detail}</p>
          </div>
        )}
        {!next && report.priorities.length > 0 && <p className="text-body-md text-on-surface">You&apos;ve ticked off every change. Upload the new draft and see what moved.</p>}
        <div className="mt-auto pt-sm flex flex-wrap items-center gap-md">
          <Link href={`/review/${project.id}`} className={`${press} ${md}`}>
            Open the marked draft
          </Link>
          {state && <span className="text-label-lg text-on-surface-variant">{state}</span>}
        </div>
      </div>

      <div className="max-md:order-2 md:col-start-2 md:row-start-1 md:row-span-2 min-w-0 flex flex-col gap-md">
        <p className="flex items-start justify-between gap-md">
          <span className="text-label-lg text-on-surface-variant">Draft {latest.version}
            <span className="block">Estimated mark</span>
          </span>
          <PenScore className="text-[2.75rem] md:text-[3.75rem] -rotate-3 tabular-nums whitespace-nowrap">{markOf(latest, view)}</PenScore>
        </p>
        {view && view.criteria.length > 1 && (
          <ul>
            {view.criteria.map((c) => {
              const m = report.criteria.find((x) => x.id === c.id);
              return (
                <li key={c.id} className="flex items-baseline justify-between gap-md border-t border-outline-variant py-1.5 text-body-md text-on-surface">
                  <span className="min-w-0">{c.name}</span>
                  {!m || m.not_assessed ? (
                    <span className="text-label-md text-on-surface-variant shrink-0">Not marked</span>
                  ) : (
                    <span className={`${hand} text-pen text-[1.5rem] leading-none tabular-nums shrink-0`}>
                      {span(m.mark_low, m.mark_high)}/{c.max}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {history.length > 1 && (
          <ol className="flex flex-wrap items-baseline gap-x-md gap-y-xs border-t border-outline-variant pt-sm" aria-label="Your drafts so far">
            {history.map((d, i) => (
              <li key={d.id} className="flex items-baseline gap-xs text-label-md text-on-surface-variant">
                {i > 0 && <span aria-hidden="true">→</span>}
                Draft {d.version}
                <span className={`${hand} text-pen text-[1.25rem] leading-none tabular-nums`}>{markOf(d, view)}</span>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Paper>
  );
}

function Sheet({ item }: { item: DeskItem }) {
  const { project, view } = item;
  const mark = markOf(marked(project)[0], view);
  const state = stateOf(project);
  return (
    <li>
      <Link href={`/review/${project.id}`} className="group block h-full transition-transform hover:-translate-y-0.5">
        <Paper className="h-full min-h-[9.5rem] py-lg pr-lg flex flex-col gap-xs group-hover:border-on-surface-variant transition-colors">
          <span className="text-label-md text-on-surface-variant">{kindLine(item)}</span>
          <span className={`${h3} text-balance`}>{project.title}</span>
          {project.question && <span className="text-label-lg text-on-surface-variant line-clamp-2">{project.question}</span>}
          <span className="mt-auto pt-sm flex items-end justify-between gap-md">
            <span className="text-label-md text-on-surface-variant">{state ?? `${project.drafts.length} draft${project.drafts.length === 1 ? "" : "s"}`}</span>
            {mark && <span className={`${hand} text-pen text-[2.25rem] leading-none -rotate-2 tabular-nums whitespace-nowrap`}>{mark}</span>}
          </span>
        </Paper>
      </Link>
    </li>
  );
}

const EXAMPLE = [
  ["Presentation", "3/4"],
  ["Mathematical communication", "3–4/4"],
  ["Reflection", "1–2/3"],
];

/** Nothing uploaded yet: what comes back, as a marked paper. */
function EmptyDesk({ title, text, canStart }: { title: string; text: string; canStart: boolean }) {
  return (
    <section className="grid gap-xl md:grid-cols-[1.1fr_1fr] items-center py-md">
      <div className="flex flex-col items-start gap-md">
        <h2 className={h2}>{title}</h2>
        <p className="text-body-lg text-on-surface-variant max-w-[32rem] text-pretty">{text}</p>
        {canStart && (
          <Link href="/review/new" className={`${press} ${md}`}>
            Start with your first piece
          </Link>
        )}
      </div>
      <Paper as="figure" raised className="py-lg pr-lg rotate-[1.2deg]">
        <figcaption className="text-label-lg text-on-surface-variant">Example of a marked Maths IA</figcaption>
        <p className="text-body-lg text-on-surface pt-sm">
          The curve fits the data well, and{" "}
          <span className="underline decoration-pen decoration-2 underline-offset-4">this shows the model is accurate</span>.
        </p>
        <p className={`${hand} text-pen text-[1.5rem] leading-tight pt-xs`}>Accurate by what measure? Say how close.</p>
        <ul className="pt-md">
          {EXAMPLE.map(([name, mark]) => (
            <li key={name} className="flex items-baseline justify-between gap-md border-t border-outline-variant py-1.5 text-body-md text-on-surface">
              {name}
              <span className={`${hand} text-pen text-[1.5rem] leading-none tabular-nums`}>{mark}</span>
            </li>
          ))}
        </ul>
      </Paper>
    </section>
  );
}
