"use client";

import { useState, type ReactNode } from "react";

/** The two things Pro marks, as two papers on top of each other: tap the one behind to bring it to the front. */
export function HeroPapers({ papers }: { papers: { id: string; label: string; paper: ReactNode }[] }) {
  const [front, setFront] = useState(0);
  return (
    <div className="flex flex-col gap-xl">
      <div className="self-center lg:self-end flex rounded-lg border border-outline-variant bg-surface-container-lowest p-0.5" role="tablist" aria-label="What Pro marks">
        {papers.map((p, i) => (
          <button
            key={p.id}
            type="button"
            role="tab"
            id={`tab-${p.id}`}
            aria-selected={i === front}
            aria-controls={`paper-${p.id}`}
            tabIndex={i === front ? 0 : -1}
            onClick={() => setFront(i)}
            onKeyDown={(e) => {
              if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
              const to = (i + (e.key === "ArrowRight" ? 1 : papers.length - 1)) % papers.length;
              setFront(to);
              document.getElementById(`tab-${papers[to].id}`)?.focus();
            }}
            className={`min-h-10 rounded-md px-md text-label-lg font-semibold cursor-pointer transition-colors ${i === front ? "bg-primary text-on-primary" : "text-on-surface-variant hover:text-on-surface"}`}
          >
            {p.label}
          </button>
        ))}
      </div>
      <div className="grid pb-md">
        {papers.map((p, i) => (
          <div
            key={p.id}
            id={`paper-${p.id}`}
            role="tabpanel"
            aria-labelledby={`tab-${p.id}`}
            onClick={i === front ? undefined : () => setFront(i)}
            className={`[grid-area:1/1] transition-transform duration-500 ease-out motion-reduce:transition-none ${i === front ? "z-10" : "cursor-pointer rotate-[3.5deg] translate-x-3 translate-y-3 hover:rotate-[5deg] [&_figure>*]:invisible [&_[data-score]]:invisible"}`}
          >
            <div inert={i !== front}>{p.paper}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
