"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { SubjectTags, ActiveSubjectTags } from "@/components/pills";
import { BROWSE_SUBJECT_TAGS, SUBJECT_TAG_GROUPS } from "@/lib/subjectTags";

const ALL_PILL = "px-md py-sm rounded-xl text-label-md font-bold uppercase";

/**
 * The subject filter on /resources and /articles: "All", the busiest
 * subjects as pills, and "More subjects" for the rest, grouped by IB group
 * with their counts. Only subjects with something in them are offered. The
 * row keeps one short height however many subjects the site grows.
 */
export function SubjectFilterRow({
  counts,
  active,
  onSelect,
  top = 8,
}: {
  /** Published items per subject tag; null = unknown (every subject offered, no counts). */
  counts: Record<string, number> | null;
  /** The selected tag, or "All". */
  active: string;
  onSelect: (tag: string) => void;
  top?: number;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const known = new Set(BROWSE_SUBJECT_TAGS);
  // Busiest first; ties keep the usual browse order (maths, sciences, …).
  const available = BROWSE_SUBJECT_TAGS.filter((t) => !counts || (counts[t] ?? 0) > 0);
  const ranked = counts
    ? [...available].sort((a, b) => (counts[b] ?? 0) - (counts[a] ?? 0) || BROWSE_SUBJECT_TAGS.indexOf(a) - BROWSE_SUBJECT_TAGS.indexOf(b))
    : available;
  const shown = ranked.slice(0, top);
  // A subject picked from "More" (or arriving via ?subject=) joins the row while it's selected.
  if (active !== "All" && known.has(active) && !shown.includes(active)) shown.push(active);
  const rest = available.filter((t) => !shown.includes(t));

  const pick = (tag: string) => {
    onSelect(tag);
    setOpen(false);
  };

  return (
    <div ref={ref} className="relative flex flex-row gap-sm flex-wrap items-center">
      <button type="button" onClick={() => pick("All")} className="cursor-pointer my-1">
        <span className={`${ALL_PILL} ${active === "All" ? "bg-primary text-on-primary" : "bg-surface-container text-primary"}`}>All</span>
      </button>
      {shown.map((tag) => (
        <button type="button" key={tag} onClick={() => pick(tag)} aria-pressed={active === tag} className="cursor-pointer my-1">
          {active === tag ? ActiveSubjectTags[tag] : SubjectTags[tag]}
        </button>
      ))}

      {rest.length > 0 && (
        <div className="my-1">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-haspopup="dialog"
            className={`${ALL_PILL} inline-flex items-center gap-xs border border-outline-variant text-on-surface-variant hover:text-primary hover:border-primary transition-colors cursor-pointer`}
          >
            More subjects ({rest.length})
            <ChevronDown size={14} className={`transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
          </button>
          {open && (
            <div
              role="dialog"
              aria-label="More subjects"
              className="absolute left-0 right-0 top-full mt-sm z-100 max-h-[60vh] overflow-y-auto rounded-xl border border-outline-variant bg-surface-raised glass shadow-md p-md flex flex-col gap-md"
            >
              {SUBJECT_TAG_GROUPS.map((group) => {
                const tags = group.tags.map((x) => x.tag).filter((t) => rest.includes(t));
                if (tags.length === 0) return null;
                return (
                  <div key={group.label} className="flex flex-col gap-xs">
                    <span className="text-label-sm font-semibold text-on-surface-variant">{group.label}</span>
                    <div className="flex flex-wrap gap-xs">
                      {tags.map((tag) => (
                        <button
                          type="button"
                          key={tag}
                          onClick={() => pick(tag)}
                          className="inline-flex items-center gap-xs rounded-full border border-outline-variant px-md py-1 text-label-md font-semibold text-on-surface hover:border-primary hover:text-primary transition-colors cursor-pointer"
                        >
                          {tag}
                          {counts && <span className="text-on-surface-variant font-normal tabular-nums">{counts[tag]}</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
