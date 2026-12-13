import Link from "next/link";
import type { Metadata } from "next";
import { getRoadmapItems } from "@/app/lib/actions/roadmap";
import { ROADMAP_TAG_ICONS } from "@/components/roadmap/icons";
import type { RoadmapItem, RoadmapStatus } from "@/app/lib/types";
import { h3, kicker, md, pageLede, pageTitle, pressQuiet, wrap } from "@/components/design/kit";
import { Paper } from "@/components/design/Paper";
import { PenMark } from "@/components/home/marked/pen";

// Served statically and regenerated at most hourly; admin roadmap edits
// also refresh it immediately via revalidatePath("/roadmap").
export const revalidate = 3600;

export const metadata: Metadata = {
  title: "Roadmap",
  description:
    "See what we're building next for DiplomaHub and share your own ideas for the platform.",
  alternates: { canonical: "/roadmap" },
};

// Only the first 3 items (after sorting) are shown, so the page always
// reads as "what's done, what's active, what's next" rather than a long
// scrolling list.
const VISIBLE_COUNT = 3;
const STATUS_PRIORITY: Record<RoadmapStatus, number> = {
  completed: 0,
  in_progress: 1,
  planned: 2,
};

const STATUS_LABEL: Record<RoadmapStatus, string> = {
  completed: "Done",
  in_progress: "Building now",
  planned: "Planned",
};

/** One roadmap item as a sheet of paper; the margin says where it stands (a red tick when done). */
function RoadmapCard({ item }: { item: RoadmapItem }) {
  const done = item.status === "completed";
  const now = item.status === "in_progress";
  return (
    <Paper
      as="li"
      raised={now}
      margin={
        done ? (
          <PenMark right size={26} />
        ) : now ? (
          <span className="mt-1 w-3 h-3 rounded-[50%] bg-primary" aria-hidden="true" />
        ) : (
          <span className="mt-1 w-3 h-3 rounded-[50%] border-2 border-outline-variant" aria-hidden="true" />
        )
      }
      className="pr-lg py-lg flex flex-col gap-sm"
    >
      <p className="flex flex-wrap items-baseline gap-x-sm text-label-md">
        <span className={`font-semibold ${done ? "text-secondary" : now ? "text-primary" : "text-on-surface-variant"}`}>{STATUS_LABEL[item.status]}</span>
        {item.release_label && <span className="text-on-surface-variant">· {item.release_label}</span>}
      </p>
      <h2 className={`${h3} ${item.status === "planned" ? "text-on-surface-variant" : ""}`}>{item.title}</h2>
      {item.description && <p className="text-body-md text-on-surface-variant">{item.description}</p>}

      {now && item.completion_percentage !== null && (
        <div className="flex items-center gap-sm pt-xs">
          <div className="flex-1 h-1.5 rounded-full bg-surface-container overflow-hidden">
            <div className="h-full rounded-full bg-primary" style={{ width: `${item.completion_percentage}%` }} />
          </div>
          <span className="text-label-md font-semibold text-on-surface tabular-nums">{item.completion_percentage}%</span>
        </div>
      )}

      {item.tags.length > 0 && (
        <ul className="flex flex-wrap gap-xs pt-xs">
          {item.tags.map((tag) => {
            const Icon = ROADMAP_TAG_ICONS[tag.icon];
            return (
              <li key={tag.label} className="inline-flex items-center gap-xs rounded-lg bg-surface-container px-sm py-xs text-label-md font-semibold text-primary">
                {Icon && <Icon size={14} aria-hidden="true" />}
                {tag.label}
              </li>
            );
          })}
        </ul>
      )}
    </Paper>
  );
}

export default async function Roadmap() {
  const result = await getRoadmapItems();
  const allItems = result.success ? result.data : [];

  // Completed first, then in-progress, then planned/"coming" — ties within
  // a status broken by the admin-set sort_order.
  const items = [...allItems]
    .sort((a, b) => {
      const statusDiff = STATUS_PRIORITY[a.status] - STATUS_PRIORITY[b.status];
      return statusDiff !== 0 ? statusDiff : a.sort_order - b.sort_order;
    })
    .slice(0, VISIBLE_COUNT);

  return (
    <div className={`${wrap} w-full px-md py-14 md:py-16 flex flex-col gap-xl`}>
      <header className="flex flex-col gap-sm">
        <p className={kicker}>Roadmap</p>
        <h1 className={pageTitle}>What we&apos;re building</h1>
        <p className={pageLede}>What just shipped, what&apos;s being built now and what&apos;s next. Most of it started as an idea from a student.</p>
      </header>

      <div className="grid lg:grid-cols-[1fr_20rem] gap-xl items-start">
        {items.length > 0 ? (
          <ol className="flex flex-col gap-md">
            {items.map((item) => (
              <RoadmapCard key={item.id} item={item} />
            ))}
          </ol>
        ) : (
          <p className="text-body-md text-on-surface-variant">The roadmap is being updated. Check back soon.</p>
        )}

        <aside className="rounded-xl bg-primary text-on-primary p-lg flex flex-col gap-sm lg:sticky lg:top-24">
          <h2 className="font-semibold text-headline-md tracking-[-0.01em]">Help us shape it</h2>
          <p className="text-body-md text-on-primary/80">DiplomaHub is built with its students. Tell us the feature or tool you&apos;d love to see.</p>
          <Link href="/feedback" className={`${pressQuiet} ${md} self-start text-primary`}>
            Share an idea
          </Link>
        </aside>
      </div>
    </div>
  );
}
