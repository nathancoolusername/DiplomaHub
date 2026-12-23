"use client";

import { useEffect, useRef, useState } from "react";
import { MOST_PAGES, PAGES_CHARS } from "@/lib/oral/pages";
import type { PhotoMarks } from "@/lib/practice/photo-marks";
import type { ReadExtract, ReadOutline, ReadPicture } from "@/lib/oral/read";
import { PictureError, toPictures, type PageRange, type TooManyPages } from "@/lib/pictures";

type Got = { extract: ReadExtract & { pages: string[] }; outline: ReadOutline; picture: ReadPicture & { pages: string[] }; marks: PhotoMarks & { /** The whole set is marked. */ done: boolean } };

const PREFIX = "data:image/jpeg;base64,";

/**
 * A pile of pages (photos, screenshots, PDF pages), added one by one or all at
 * once, then read into text when the student says so. `ask`: a long PDF,
 * waiting to hear which pages.
 */
export function usePages<W extends keyof Got>(what: W, url: string, onRead: (got: Got[W], shots: string[]) => void, most = MOST_PAGES, start: string[] = []) {
  const [shots, setShots] = useState<string[]>(start);
  const [busy, setBusy] = useState<"" | "adding" | "reading">("");
  /** The pile is out: pages are being added or taken away. */
  const [open, setOpen] = useState(false);
  const [ask, setAsk] = useState<TooManyPages | null>(null);
  const [error, setError] = useState("");
  const stop = useRef<AbortController | null>(null);
  const gone = useRef(false);
  useEffect(() => {
    gone.current = false;
    return () => {
      gone.current = true;
      stop.current?.abort();
    };
  }, []);

  const pile = async (files: File[], had: string[], range?: PageRange) => {
    setBusy("adding");
    setError("");
    setAsk(null);
    try {
      if (had.length >= most) throw new PictureError(most === 1 ? "One picture. Take this one away first." : `${most} pages at most. Take one away first.`);
      const r = await toPictures(files, { most: most - had.length, maxChars: Math.floor(PAGES_CHARS / Math.max(most, MOST_PAGES)), range });
      if (gone.current) return;
      setShots([...had, ...r.pictures.map((p) => PREFIX + p)]);
      if (r.ask) setAsk(r);
    } catch (e) {
      if (!gone.current) setError(e instanceof PictureError ? e.message : "That file didn't open. Use a photo, a screenshot or a PDF.");
    } finally {
      if (!gone.current) setBusy("");
    }
  };

  const add = async (files: File[], range?: PageRange) => {
    if (!files.length || busy) return;
    setOpen(true);
    await pile(files, shots, range);
  };

  /** Take the pile out again. `saved`: addresses of pages kept from last time. */
  const reopen = async (saved: string[]) => {
    if (busy) return;
    setOpen(true);
    if (shots.length || !saved.length) return;
    setBusy("adding");
    const files = await Promise.all(
      saved.map(async (s, i) => {
        const res = await fetch(s);
        if (!res.ok) throw new Error(`page ${res.status}`);
        return new File([await res.blob()], `page-${i + 1}.jpg`, { type: "image/jpeg" });
      }),
    ).catch(() => null);
    if (gone.current) return;
    if (files) return pile(files, []);
    setBusy("");
    setError("Your earlier pages didn't load. Add them again to read them together.");
  };

  const read = async () => {
    if (!shots.length || busy) return;
    setBusy("reading");
    setError("");
    stop.current = new AbortController();
    try {
      const pages = shots.map((s) => s.slice(PREFIX.length));
      const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ what, pages }), signal: stop.current.signal });
      const got = (await res.json().catch(() => null)) as (Got[W] & { error?: string }) | null;
      if (!res.ok || !got) throw new PictureError(got?.error ?? "Reading it didn't work. Try again in a moment.");
      onRead(got, shots);
      setOpen(false);
    } catch (e) {
      if (stop.current?.signal.aborted) return;
      setError(e instanceof PictureError ? e.message : "Reading it didn't work. Check your connection and try again.");
    } finally {
      setBusy("");
    }
  };

  return {
    most,
    shots,
    busy,
    open,
    ask,
    error,
    add,
    read,
    reopen,
    remove: (i: number) => {
      setError("");
      setShots((s) => s.filter((_, k) => k !== i));
    },
    /** Swap a page with the one before it. */
    earlier: (i: number) => setShots((s) => s.map((p, k) => (k === i - 1 ? s[i] : k === i ? s[i - 1] : p))),
    close: () => {
      setOpen(false);
      setError("");
      setAsk(null);
    },
    /** Skip the long PDF, keep the rest. */
    cancelAsk: () => {
      const rest = ask?.rest ?? [];
      setAsk(null);
      if (rest.length) void pile(rest, shots);
    },
    pick: (range: PageRange) => {
      if (ask) void pile([ask.file, ...ask.rest], shots, range);
    },
  };
}
export type Pages = Pick<ReturnType<typeof usePages>, "most" | "shots" | "busy" | "open" | "ask" | "error" | "add" | "read" | "remove" | "earlier" | "close" | "cancelAsk" | "pick">;

/** Drop files anywhere on a sheet. */
export function useDrop(onFiles: (f: File[]) => void) {
  const [over, setOver] = useState(false);
  return {
    over,
    drop: {
      onDragOver: (e: React.DragEvent) => {
        if (!e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (e: React.DragEvent) => {
        if (!e.dataTransfer.files.length) return;
        e.preventDefault();
        setOver(false);
        onFiles([...e.dataTransfer.files]);
      },
    },
  };
}
