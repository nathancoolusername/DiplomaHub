"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { SubjectPill } from "@/components/practice/SubjectPicker";
import { SUBJECT_TAG_GROUPS } from "@/lib/subjectTags";

/**
 * One subject for a resource or article, picked from every IB subject with
 * the same grouped, subject-coloured pills as the Practice subject picker.
 */
export function SubjectTagPicker({
  value,
  onChange,
  label = "Subject",
}: {
  value: string;
  onChange: (tag: string) => void;
  label?: string;
}) {
  // Groups this long show their common subjects first, the rest behind "More".
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  return (
    <fieldset className="flex flex-col gap-md">
      <legend className="block text-body-md text-on-surface-variant mb-1 font-semibold">{label}</legend>
      {SUBJECT_TAG_GROUPS.map((group) => (
        <div key={group.label} className="flex flex-col gap-sm">
          <span className="text-label-sm font-semibold text-on-surface-variant">{group.label}</span>
          <div className="flex flex-wrap gap-sm">
            {(() => {
              const open = !group.common || expanded.has(group.label);
              // The picked subject always shows, even when it's behind "More".
              const tags = open ? group.tags : group.tags.filter((x) => group.common!.includes(x.tag) || x.tag === value);
              const hidden = group.tags.length - tags.length;
              return (
                <>
                  {tags.map(({ tag, colorId }) => (
                    <SubjectPill
                      key={tag}
                      id={colorId}
                      name={tag}
                      active={value === tag}
                      disabled={false}
                      onToggle={() => onChange(value === tag ? "" : tag)}
                    />
                  ))}
                  {hidden > 0 && (
                    <button
                      type="button"
                      onClick={() => setExpanded((s) => new Set(s).add(group.label))}
                      className="inline-flex items-center gap-1 px-md py-2 rounded-full border border-dashed border-outline-variant text-label-md font-semibold text-on-surface-variant hover:text-primary hover:border-primary transition-colors cursor-pointer"
                    >
                      {group.moreLabel ?? "More"} ({hidden})
                      <ChevronDown size={14} aria-hidden="true" />
                    </button>
                  )}
                </>
              );
            })()}
          </div>
        </div>
      ))}
    </fieldset>
  );
}
