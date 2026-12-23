"use client";

import { useEffect, useId, useRef, useState, type ClipboardEvent, type DragEvent } from "react";
import { ImagePlus, X } from "lucide-react";
import { BRO_PICTURES, BRO_PICTURES_CHARS } from "@/lib/bro/pictures";
import { PICTURE_TYPES, PictureError, toPictures, type PageRange, type TooManyPages } from "@/lib/pictures";

const src = (p: string) => `data:image/jpeg;base64,${p}`;

/** The pictures waiting to go with the next message to Bro: picked, pasted or dropped. */
export function useBroPictures(on: boolean) {
  const [pictures, setPictures] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState<TooManyPages | null>(null);
  const [error, setError] = useState("");
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);

  const add = async (files: File[], range?: PageRange) => {
    if (!on || !files.length || busy) return;
    setError("");
    setAsk(null);
    const most = BRO_PICTURES - pictures.length;
    if (most < 1) return setError(`${BRO_PICTURES} pictures a message at most.`);
    setBusy(true);
    try {
      const r = await toPictures(files, { most, maxChars: Math.floor(BRO_PICTURES_CHARS / BRO_PICTURES), range });
      if (!live.current) return;
      if (r.ask) setAsk(r);
      setPictures((p) => [...p, ...r.pictures].slice(0, BRO_PICTURES));
    } catch (e) {
      if (live.current) setError(e instanceof PictureError ? e.message : "That file didn't open. Use a photo, a screenshot or a PDF.");
    } finally {
      if (live.current) setBusy(false);
    }
  };

  const usable = (list: FileList | undefined | null) => [...(list ?? [])].filter((f) => f.type.startsWith("image/") || f.type === "application/pdf");
  return {
    on,
    pictures,
    busy,
    ask,
    error,
    add,
    remove: (i: number) => setPictures((p) => p.filter((_, k) => k !== i)),
    clear: () => {
      setPictures([]);
      setAsk(null);
      setError("");
    },
    cancelAsk: () => setAsk(null),
    /** On the text box: a pasted screenshot is attached; pasted text stays text. */
    onPaste: (e: ClipboardEvent) => {
      const files = usable(e.clipboardData?.files);
      if (!on || !files.length || e.clipboardData.getData("text/plain")) return;
      e.preventDefault();
      void add(files);
    },
    /** On the form: drop files anywhere on it. */
    drop: on
      ? {
          onDragOver: (e: DragEvent) => {
            if (e.dataTransfer.types.includes("Files")) e.preventDefault();
          },
          onDrop: (e: DragEvent) => {
            if (!e.dataTransfer.types.includes("Files")) return;
            e.preventDefault();
            void add(usable(e.dataTransfer.files));
          },
        }
      : {},
  };
}
export type BroPictureBox = ReturnType<typeof useBroPictures>;

/** The attach button. On a phone the picker offers the camera too. */
export function BroPictureButton({ box, size = 18 }: { box: BroPictureBox; size?: number }) {
  const id = useId();
  if (!box.on) return null;
  return (
    <span className="inline-flex">
      <input
        id={id}
        type="file"
        multiple
        accept={PICTURE_TYPES}
        className="sr-only peer"
        aria-label="Add a photo or PDF"
        onChange={(e) => {
          void box.add([...(e.target.files ?? [])]);
          e.target.value = "";
        }}
      />
      <label
        htmlFor={id}
        title="Add a photo or PDF"
        className="rounded-[50%] p-sm text-on-surface-variant hover:text-primary hover:bg-surface-container cursor-pointer peer-focus-visible:outline-2 peer-focus-visible:outline-primary"
      >
        <ImagePlus size={size} aria-hidden="true" />
      </label>
    </span>
  );
}

/** What's attached, above the text box: thumbnails, a long PDF's question, or what went wrong. */
export function BroPictureTray({ box }: { box: BroPictureBox }) {
  const [page, setPage] = useState("1");
  const { pictures, busy, ask, error } = box;
  if (!pictures.length && !busy && !ask && !error) return null;
  const from = Number(page);
  const room = BRO_PICTURES - pictures.length;
  const ok = !!ask && Number.isInteger(from) && from >= 1 && from <= ask.pages;
  const addPages = () => {
    if (ok) void box.add([ask.file, ...ask.rest], { from, to: from + room - 1 });
  };
  return (
    <div className="basis-full flex flex-wrap items-center gap-sm">
      {pictures.map((p, i) => (
        <span key={i} className="relative">
          {/* eslint-disable-next-line @next/next/no-img-element -- made in this browser */}
          <img src={src(p)} alt={`Picture ${i + 1}`} className="h-16 w-16 object-cover rounded-md border border-outline-variant" />
          <button
            type="button"
            onClick={() => box.remove(i)}
            aria-label={`Remove picture ${i + 1}`}
            className="absolute -top-1.5 -right-1.5 rounded-[50%] bg-on-surface text-surface p-1 cursor-pointer"
          >
            <X size={11} aria-hidden="true" />
          </button>
        </span>
      ))}
      {busy && <span className="text-label-md text-on-surface-variant" role="status">Getting it ready…</span>}
      {ask && (
        <span className="flex flex-wrap items-center gap-sm text-label-md text-on-surface">
          <label className="inline-flex items-center gap-xs">
            That PDF has {ask.pages} pages. Start at page
            <input
              value={page}
              inputMode="numeric"
              onChange={(e) => setPage(e.target.value)}
              // Inside the message form: Enter adds the pages, it doesn't send.
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                addPages();
              }}
              className="w-14 rounded border border-outline bg-surface-container-lowest px-xs py-1 text-center tabular-nums"
            />
          </label>
          <button type="button" disabled={!ok} onClick={addPages} className="font-semibold text-primary hover:underline disabled:opacity-50 cursor-pointer">
            {room === 1 ? "Add that page" : `Add ${room} pages`}
          </button>
          <button type="button" onClick={box.cancelAsk} className="text-on-surface-variant hover:underline cursor-pointer">
            Cancel
          </button>
        </span>
      )}
      {error && (
        <span role="alert" className="text-label-md font-semibold text-error">
          {error}
        </span>
      )}
    </div>
  );
}

/** A sent message's pictures. `saved`: only how many there were, once the chat has been closed. */
export function SentPictures({ pictures, saved }: { pictures?: string[]; saved?: number }) {
  if (pictures?.length)
    return (
      <span className="flex flex-wrap justify-end gap-xs pb-xs">
        {pictures.map((p, i) => (
          // eslint-disable-next-line @next/next/no-img-element -- made in this browser
          <img key={i} src={src(p)} alt={`Picture ${i + 1} you sent`} className="max-h-40 max-w-[12rem] rounded-md object-cover" />
        ))}
      </span>
    );
  if (!saved) return null;
  return (
    <span className="flex items-center gap-xs pb-0.5 text-label-md opacity-85">
      <ImagePlus size={14} aria-hidden="true" /> {saved === 1 ? "1 picture" : `${saved} pictures`}
    </span>
  );
}
