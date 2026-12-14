import { getDeadlinePromptList } from "@/app/lib/actions/admin-deadline";
import { DeadlineBank } from "@/components/admin/DeadlineBank";
import { DeadlineEditor } from "@/components/admin/DeadlineEditor";
import { PageHeader, StatCard, StatGrid, StatsError } from "@/components/admin/ui";
import { DeadlineTabs } from "@/components/admin/DeadlineTabs";
import { getDeadlineWaiting } from "@/app/lib/admin-deadline-stats";

// Admin → Deadline (migration 56): the party game's prompt bank, edited here.
// Only the prompt list loads with the page; a prompt's answers load when it's opened.
export default async function AdminDeadlinePage() {
  const [list, waiting] = await Promise.all([getDeadlinePromptList(), getDeadlineWaiting()]);
  const header = (
    <PageHeader
      title="Deadline"
      description="The party game's prompts and answers. Edit them here: every save is live for the next prompt that comes up."
      right={<DeadlineTabs current="prompts" waiting={waiting} />}
    />
  );
  if (!list.success) return (<>{header}<StatsError error={list.error} /><DeadlineBank /></>);

  const all = list.data.prompts;
  const on = all.filter((p) => p.active);
  const subjects = new Map<string, number>();
  for (const p of on) subjects.set(p.subject, (subjects.get(p.subject) ?? 0) + 1);
  return (
    <>
      {header}
      <StatGrid>
        <StatCard accent label="Prompts in play" value={on.length} hint={all.length > on.length ? `${all.length - on.length} switched off` : undefined} />
        <StatCard label="Answers (all prompts)" value={list.data.answers} hint={all.length ? `about ${Math.round(list.data.answers / all.length)} per prompt` : undefined} />
        <StatCard label="Subjects" value={subjects.size} />
        <StatCard label="Reviewed" value={`${on.filter((p) => p.extra?.reviewed === true).length} / ${on.length}`} />
      </StatGrid>
      {subjects.size > 0 && (
        <ul className="flex flex-wrap gap-xs" aria-label="Prompts per subject">
          {[...subjects.entries()].sort((a, b) => b[1] - a[1]).map(([subject, n]) => (
            <li key={subject} className="rounded-full border border-outline-variant bg-surface-container-lowest px-md py-1 text-label-md text-on-surface-variant">
              <span className="font-semibold text-on-surface">{subject}</span> {n} prompts
            </li>
          ))}
        </ul>
      )}
      <DeadlineEditor initial={all} lazy />
      <DeadlineBank />
    </>
  );
}
