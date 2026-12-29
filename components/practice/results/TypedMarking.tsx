"use client";

import "@/components/oral/oral.css";
import { useCallback, useEffect, useRef, useState } from "react";
import { solid } from "@/components/oral/ui";
import type { PhotoMarks } from "@/lib/practice/photo-marks";

type Job = { /** "off": nothing typed for Bro. */ state: "off" | "marking" | "done" | "failed"; error: string; again: () => void };

/** Typed answers go to Bro as soon as the page opens: no button, no picking marks. */
export function useTypedMarking(url: string, wanted: boolean, onMarks: (m: PhotoMarks) => void, onDone: () => void): Job {
  const [state, setState] = useState<Job["state"]>(wanted ? "marking" : "off");
  const [error, setError] = useState("");
  const started = useRef(false);
  const after = useRef({ onMarks, onDone });
  useEffect(() => {
    after.current = { onMarks, onDone };
  });
  const run = useCallback(async () => {
    setState("marking");
    let said = "The connection dropped. Reload the page to see if Bro finished.";
    try {
      for (let tries = 0; ; tries++) {
        const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ typed: true }) });
        const got = (await res.json().catch(() => null)) as (PhotoMarks & { done?: boolean; running?: boolean; error?: string }) | null;
        // Already on it (another tab, or this page was reloaded): ask again until it's through.
        if (got?.running && tries < 50) {
          await new Promise((r) => setTimeout(r, 5000));
          continue;
        }
        // The set isn't waiting any more: it was finished meanwhile, so show it.
        if (res.status === 409) return after.current.onDone();
        if (!res.ok || !got || got.running) {
          said = got?.error ?? "Marking it didn't work. Try again in a moment.";
          throw new Error(said);
        }
        if (got.done) {
          setState("done");
          return after.current.onDone();
        }
        after.current.onMarks({ parts: got.parts, essays: got.essays });
        return setState("off");
      }
    } catch {
      setError(said);
      setState("failed");
    }
  }, [url]);
  useEffect(() => {
    if (!wanted || started.current) return;
    started.current = true;
    void run();
  }, [wanted, run]);
  return { state, error, again: () => void run() };
}

export function TypedMarking({ job, count, essay }: { job: Job; count: number; essay: boolean }) {
  const what = essay ? (count === 1 ? "essay" : "essays") : count === 1 ? "answer" : "answers";
  return (
    <section className="oral-table p-lg md:p-xl flex flex-col items-center gap-md text-center" aria-label="Marking by Bro" role="status">
      <h2 className="text-[1.45rem] font-semibold tracking-[-0.02em]">{job.state === "failed" ? "Bro couldn't mark it" : job.state === "done" ? "Marked" : `Bro is marking your ${what}`}</h2>
      <p className="text-body-md text-[#c3c7d3] max-w-[34rem]">
        {job.state === "failed" ? job.error : job.state === "done" ? "Here are your results." : "Usually under half a minute. You can leave: your results will be here when you come back."}
      </p>
      {job.state === "failed" && (
        <button type="button" className={solid} onClick={job.again}>
          Try again
        </button>
      )}
    </section>
  );
}
