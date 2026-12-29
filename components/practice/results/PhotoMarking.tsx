"use client";

import "@/components/oral/oral.css";
import Link from "next/link";
import { useState } from "react";
import { PageTray } from "@/components/oral/AddPages";
import { solid, tableLink } from "@/components/oral/ui";
import { usePages } from "@/components/oral/usePages";
import type { PhotoAllowance } from "@/lib/data/supabase/photo-marks";
import { PHOTO_PAGES, type PhotoMarks } from "@/lib/practice/photo-marks";

const names = (ns: number[], start = false) => `${start ? "Q" : "q"}uestion${ns.length === 1 ? "" : "s"} ${ns.length === 1 ? ns[0] : `${ns.slice(0, -1).join(", ")} and ${ns.at(-1)}`}`;

/** A set done on paper: photograph the pages, and Bro marks it. The student only sees what it couldn't read or find. */
export function PhotoMarking({ url, typed = false, isPro, allowance, found, unsure, missing, onMarks, onDone }: { url: string; /** Without Pro: some answers are typed. */ typed?: boolean; isPro: boolean; allowance: PhotoAllowance; /** How many questions Bro has marked; null: no photos yet. */ found: number | null; /** Numbers of the questions left for the student. */ unsure: number[]; missing: number[]; onMarks: (m: PhotoMarks) => void; /** Everything is marked: show the results. */ onDone: () => void }) {
  const [left, setLeft] = useState(allowance.counted ? null : allowance.left);
  const [again, setAgain] = useState(false);
  const [done, setDone] = useState(false);
  const pages = usePages(
    "marks",
    url,
    ({ done: all, ...got }) => {
      if (all) {
        setDone(true);
        return onDone();
      }
      onMarks(got);
      setLeft(null); // one set is one marking: more pages of it are free
      setAgain(false);
    },
    PHOTO_PAGES,
  );
  const reading = pages.busy === "reading" || done;
  const shell = "oral-table p-lg md:p-xl flex flex-col items-center gap-md text-center";
  const title = "text-[1.45rem] font-semibold tracking-[-0.02em]";

  if (!isPro)
    return (
      <section className={shell} aria-label="Photo marking">
        <h2 className={title}>{typed ? "Let Bro mark it" : "Did it on paper? Bro can mark it from a photo"}</h2>
        <p className="text-body-md text-[#c3c7d3] max-w-[34rem]">{typed ? "No picking your own marks: Bro marks your essays and written answers, typed or photographed, and shows you where the marks went." : "It reads your handwriting, marks it and shows you where the marks went."}</p>
        <Link href="/pro?ref=photo" className={solid}>
          Get it marked with DiplomaPro
        </Link>
      </section>
    );

  if (found !== null && !again && !reading)
    return (
      <section className={shell} aria-label="Photo marking" role="status">
        <h2 className={title}>{found ? `Bro marked ${found} question${found === 1 ? "" : "s"}` : "One thing to check"}</h2>
        <p className="text-body-md text-[#c3c7d3] max-w-[34rem]">{unsure.length > 0 && `Part of ${names(unsure)} couldn't be read, so check ${unsure.length === 1 ? "it" : "them"} below. `}
          {missing.length > 0 && `${names(missing, true)} ${missing.length === 1 ? "isn't" : "aren't"} on your pages. Left blank? Just carry on to your results.`}</p>
        {missing.length > 0 && left !== 0 && (
          <button type="button" className={tableLink} onClick={() => setAgain(true)}>
            Add the pages that are missing
          </button>
        )}
      </section>
    );

  return (
    <section className={shell} aria-label="Photo marking">
      {reading ? (
        <div className="flex flex-col items-center gap-md" role="status">
          <span className="flex flex-wrap justify-center gap-sm">
            {pages.shots.map((s, i) => (
              <span key={i} className="oral-scan block rounded-[3px] border border-white/15">
                {/* eslint-disable-next-line @next/next/no-img-element -- made in this browser */}
                <img src={s} alt={`Page ${i + 1}`} className="h-40 w-auto" />
              </span>
            ))}
          </span>
          <p className={title}>{done ? "Marked" : "Bro is marking your pages"}</p>
          <p className="text-body-md text-[#c3c7d3]">{done ? "Here are your results." : "About a minute. You can leave: your results will be here when you come back."}</p>
        </div>
      ) : (
        <>
          <h2 className={title}>Did it on paper? Photograph your pages</h2>
          <p className="text-body-md text-[#c3c7d3] max-w-[34rem]">Bro reads your handwriting, marks it and tells you where the marks went. Keep the question numbers in the picture.</p>
          {left === 0 ? (
            <p className="text-body-md font-semibold">That&apos;s all your photo markings for this month. Tick your marks yourself below.</p>
          ) : (
            <>
              <PageTray pages={pages} what="page" go={pages.shots.length === 1 ? "Mark this page" : `Mark these ${pages.shots.length} pages`} />
              <p className="text-label-md text-[#a7adbd]">
                {left !== null && `${left} left this month. `}Your photos aren&apos;t kept.
              </p>
            </>
          )}
        </>
      )}
    </section>
  );
}
