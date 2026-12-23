"use client";

import { useId, useState } from "react";
import { ArrowLeft, Camera, FileUp, Images, X } from "lucide-react";
import { PICTURE_TYPES, type PageRange, type TooManyPages } from "@/lib/pictures";
import { solid, tableLink } from "./ui";
import type { Pages } from "./usePages";

const line = "!bg-transparent !text-[#f3ead8] border border-white/25 hover:border-white/60";

/** "Choose files" everywhere, and the camera on phones. `more`: there are pages already, so these step back. `gallery`: phones get their photos instead of files. */
export function AddPages({ onFiles, label, more = false, gallery = false }: { onFiles: (f: File[]) => void; label: string; more?: boolean; gallery?: boolean }) {
  const id = useId();
  const input = (key: string, camera: boolean, accept = camera ? "image/*" : PICTURE_TYPES) => (
    <input
      id={`${id}${key}`}
      type="file"
      className="sr-only peer"
      accept={accept}
      multiple={!camera}
      {...(camera && { capture: "environment" as const })}
      onChange={(e) => {
        onFiles([...(e.target.files ?? [])]);
        e.target.value = "";
      }}
    />
  );
  const ring = "peer-focus-visible:outline-2 peer-focus-visible:outline-offset-3 peer-focus-visible:outline-[#f3ead8]";
  return (
    <span className="flex flex-wrap items-center justify-center gap-sm">
      <span className="pointer-fine:hidden">
        {input("c", true)}
        <label htmlFor={`${id}c`} className={`${solid} ${ring} ${more ? line : ""}`}>
          <Camera size={17} aria-hidden="true" /> {more ? "Another photo" : "Take a photo"}
        </label>
      </span>
      {gallery && (
        <span className="pointer-fine:hidden">
          {input("g", false, "image/*")}
          <label htmlFor={`${id}g`} className={`${solid} ${ring} ${line}`}>
            <Images size={17} aria-hidden="true" /> From your photos
          </label>
        </span>
      )}
      <span className={gallery ? "pointer-coarse:hidden" : ""}>
        {input("f", false)}
        <label htmlFor={`${id}f`} className={`${solid} ${ring} ${more ? line : ""} pointer-coarse:!bg-transparent pointer-coarse:!text-[#f3ead8] pointer-coarse:border pointer-coarse:border-white/25`}>
          <FileUp size={17} aria-hidden="true" /> {label}
        </label>
      </span>
    </span>
  );
}

/** A long PDF: which of its pages? */
function WhichPages({ ask, most, onPick, onCancel }: { ask: TooManyPages; most: number; onPick: (r: PageRange) => void; onCancel: () => void }) {
  const [from, setFrom] = useState("1");
  const [to, setTo] = useState("1");
  const [a, b] = [Number(from), Number(to)];
  const ok = Number.isInteger(a) && Number.isInteger(b) && a >= 1 && b >= a && b <= ask.pages && b - a < most;
  const box = "oral-line !w-14 text-center text-body-lg tabular-nums";
  return (
    <div className="flex flex-col items-center gap-md text-center">
      <p className="text-body-md text-pretty">
        That PDF has {ask.pages} pages. Which ones is it on? Up to {most}, counted from the front of the file.
      </p>
      <span className="flex items-baseline gap-sm text-body-md">
        <input aria-label="From page" inputMode="numeric" className={box} value={from} onChange={(e) => (setFrom(e.target.value), setTo(e.target.value))} />
        to
        <input aria-label="To page" inputMode="numeric" className={box} value={to} onChange={(e) => setTo(e.target.value)} />
      </span>
      {/* Not a submit: this sits inside the set-up form. */}
      <span className="flex items-center gap-md">
        <button type="button" className={solid} disabled={!ok} onClick={() => onPick({ from: a, to: b })}>
          Add these pages
        </button>
        <button type="button" className={tableLink} onClick={onCancel}>
          Cancel
        </button>
      </span>
    </div>
  );
}

/** The pages so far, in reading order: add more, take one away, swap two, then have them read. */
export function PageTray({ pages, what, go, replaces = false, gallery }: { pages: Pages; what: string; /** Phones: camera or their photos, no files. */ gallery?: boolean; /** The button, if not "Read these pages". */ go?: string; /** There's text already, which reading again writes over. */ replaces?: boolean }) {
  const { shots, busy, ask, error } = pages;
  if (ask) return <WhichPages ask={ask} most={pages.most - shots.length} onPick={pages.pick} onCancel={pages.cancelAsk} />;
  const room = pages.most - shots.length;
  const small = "absolute rounded-[50%] bg-[#171d2c] text-white p-1.5 cursor-pointer hover:bg-[#27304a]";
  return (
    <div className="flex flex-col items-center gap-md text-center">
      {shots.length > 0 && (
        <ol className="flex flex-wrap justify-center gap-md" aria-label="Pages so far">
          {shots.map((s, i) => (
            <li key={i} className="relative flex flex-col items-center gap-1">
              {/* eslint-disable-next-line @next/next/no-img-element -- made in this browser */}
              <img src={s} alt={`Page ${i + 1}`} className="h-32 w-24 object-cover rounded-[3px] border border-white/15 shadow-[0_8px_18px_-10px_rgb(0_0_0/0.5)]" />
              {pages.most > 1 && <span className="text-label-md text-[#a7adbd] tabular-nums">{i + 1}</span>}
              {!busy && (
                <>
                  <button type="button" className={`${small} -top-2 -right-2`} onClick={() => pages.remove(i)} aria-label={`Remove page ${i + 1}`}>
                    <X size={12} aria-hidden="true" />
                  </button>
                  {i > 0 && (
                    <button type="button" className={`${small} top-13 -left-[1.4rem]`} onClick={() => pages.earlier(i)} aria-label={`Move page ${i + 1} before page ${i}`} title="Swap these two">
                      <ArrowLeft size={12} aria-hidden="true" />
                    </button>
                  )}
                </>
              )}
            </li>
          ))}
        </ol>
      )}
      {busy ? (
        <p className="text-body-md font-semibold" role="status">
          Adding it
        </p>
      ) : (
        <>
          {shots.length > 0 && (
            <button type="button" className={solid} onClick={pages.read}>
              {go ?? (what === "picture" ? "Use this picture" : shots.length === 1 ? `Read this ${what}` : `Read these ${shots.length} ${what}s`)}
            </button>
          )}
          {room > 0 && <AddPages gallery={gallery} more={shots.length > 0} onFiles={pages.add} label={shots.length ? "Add a file" : pages.most === 1 ? "Choose a picture" : "Choose files"} />}
          <span className="text-label-md text-[#a7adbd] text-pretty">
            {pages.most === 1 ? "" : room === 0 ? `That's the most: ${pages.most} pages.` : shots.length ? `Room for ${room} more.` : `Up to ${pages.most} pages, one by one or all at once.`}
            {replaces && shots.length > 0 ? " Reading again replaces the text you have." : ""}
          </span>
        </>
      )}
      {error && (
        <p role="alert" className="text-label-md font-semibold text-[#ffb4a9] text-pretty">
          {error}
        </p>
      )}
    </div>
  );
}
