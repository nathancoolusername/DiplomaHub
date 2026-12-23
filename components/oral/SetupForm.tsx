"use client";

import "./oral.css";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { saveOralAction } from "@/app/oral/actions";
import { hand } from "@/components/home/marked/pen";
import { LANG_IDS, LANGS } from "@/lib/oral/langs";
import { LIMITS, MAX_LINES, MAX_WORDS, type OralInput } from "@/lib/oral/setup";
import { isB, prepMinutes, wordCount, type OralCourse, type OralExtract, type OralLang } from "@/lib/oral/types";
import { PageTray } from "./AddPages";
import { tableLink, solid } from "./ui";
import { usePages } from "./usePages";

// The student's own oral, laid out on the table they'll sit at: the global
// issue, two sheets for their texts (a photo, a PDF, or typed), and the outline.
// Language B has one sheet: a picture at SL, an extract at HL.

const BLANK: OralExtract = { title: "", by: "", kind: "literary", wider: "", text: "" };
const COURSES: { value: OralCourse; label: string }[] = [
  { value: "langlit", label: "A: Lang & Lit" },
  { value: "lit", label: "A: Literature" },
  { value: "b_sl", label: "B SL" },
  { value: "b_hl", label: "B HL" },
];

const ISSUE: Record<OralLang, string> = {
  en: "How the language of honour makes war look like a duty",
  fr: "Comment de beaux mots peuvent cacher la violence",
  es: "Cómo el lenguaje del honor convierte la guerra en un deber",
  de: "Wie die Sprache der Ehre den Krieg zur Pflicht macht",
};

/** A small switch on the dark table. */
function Switch<T extends string>({ name, value, options, onChange }: { name: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <span role="radiogroup" aria-label={name} className={`inline-flex max-w-full overflow-x-auto [scrollbar-width:none] rounded-full border p-0.5 border-white/20`}>
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={`shrink-0 whitespace-nowrap rounded-full px-2.5 md:px-md py-1.5 text-label-md font-semibold cursor-pointer transition-colors ${
            value === o.value ? "bg-[#f3ead8] text-[#171d2c]" : "text-[#c3c7d3] hover:text-white"
          }`}
        >
          {o.label}
        </button>
      ))}
    </span>
  );
}

/** Drop files anywhere on a sheet. */
function useDrop(onFiles: (f: File[]) => void) {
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

function Shots({ shots, reading = false }: { shots: string[]; reading?: boolean }) {
  return (
    <span className="flex justify-center gap-sm">
      {shots.map((s, i) => (
        <span key={i} className={`block rounded-[3px] border border-white/15 shadow-[0_8px_18px_-10px_rgb(0_0_0/0.5)] ${reading ? "oral-scan" : ""}`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- the student's own picture, from memory or a private address */}
          <img src={s} alt={`Page ${i + 1}`} className={reading ? "max-h-56 w-auto" : "h-16 w-auto"} />
        </span>
      ))}
    </span>
  );
}

function TextSheet({ n, e, b, langlit, readUrl, saved, onChange }: { /** 0: the only one. */ n: number; e: OralExtract; /** Language B HL. */ b: boolean; langlit: boolean; readUrl: string; saved: string[]; onChange: (next: Partial<OralExtract>) => void }) {
  const [open, setOpen] = useState(!!e.text);
  const [shots, setShots] = useState(saved);
  const pages = usePages("extract", readUrl, (got, seen) => {
    onChange({ title: got.title, by: got.by, wider: got.wider, kind: got.kind, text: got.text, pages: got.pages, visual: got.visual });
    setShots(seen);
    setOpen(true);
  });
  const { over, drop } = useDrop(pages.add);
  const name = n ? `Text ${n}` : "Your extract";
  const lines = e.text.split("\n").filter((l) => l.trim()).length;
  const non = langlit && e.kind === "non-literary";
  const sheet = `oral-well min-w-0 p-lg flex flex-col ${over ? "oral-well-over" : ""}`;

  if (pages.busy === "reading" || pages.open || !open)
    return (
      <fieldset className={`${sheet} oral-well-empty min-h-[19rem] items-center justify-center gap-md text-center`} {...drop}>
        <legend className="sr-only">{name}</legend>
        {pages.busy === "reading" ? (
          <>
            <Shots shots={pages.shots} reading />
            <p className="text-body-md font-semibold" role="status">
              Reading your page{pages.shots.length > 1 ? "s" : ""}
            </p>
          </>
        ) : (
          <>
            <span className="flex flex-col gap-0.5">
              <span className="text-[1.45rem] font-semibold tracking-[-0.02em]">{name}</span>
              <span className="text-body-md text-[#a7adbd] text-pretty">{over ? "Drop it here" : langlit ? "A photo, screenshot or PDF of the page. Adverts and images work too." : "A photo, screenshot or PDF of the page."}</span>
            </span>
            <PageTray pages={pages} what="page" replaces={!!e.text} />
            {!pages.busy && !pages.ask && (
              <button
                type="button"
                className={tableLink}
                onClick={() => {
                  pages.close();
                  setOpen(true);
                }}
              >
                {e.text ? "Keep the text as it is" : "Paste the text instead"}
              </button>
            )}
          </>
        )}
      </fieldset>
    );

  return (
    <fieldset className={`${sheet} gap-sm`} {...drop}>
      <legend className="sr-only">{name}</legend>
      <span className="flex items-start justify-between gap-md">
        <span className="flex flex-col gap-xs">
          <span className="text-label-md font-semibold text-[#a7adbd]">{name}</span>
          {langlit && (
            <Switch
              name={`What kind of text ${n} is`}
              value={e.kind}
              onChange={(kind) => onChange({ kind })}
              options={[
                { value: "literary", label: "Literary" },
                { value: "non-literary", label: "Non-literary" },
              ]}
            />
          )}
        </span>
        {shots.length > 0 && <Shots shots={shots} />}
      </span>
      <input aria-label="Title" placeholder="Title" className="oral-line text-[1.2rem] font-semibold" value={e.title} maxLength={LIMITS.title} onChange={(ev) => onChange({ title: ev.target.value })} />
      <input aria-label="Who made it" placeholder={non ? "Who made it" : "Author"} className="oral-line text-body-md" value={e.by} maxLength={LIMITS.by} onChange={(ev) => onChange({ by: ev.target.value })} />
      <input
        aria-label={non ? "Body of work it comes from" : "Work it comes from"}
        placeholder={non ? "Body of work: the campaign, series or site" : b ? "Where it comes in the book (optional)" : "Work it comes from: the book or collection"}
        className="oral-line text-body-md"
        value={e.wider}
        maxLength={LIMITS.wider}
        onChange={(ev) => onChange({ wider: ev.target.value })}
      />
      <textarea
        aria-label="The text"
        placeholder={non ? "The words, and what the picture shows" : "The extract"}
        className="oral-area oral-lines pt-sm text-[0.98rem] min-h-[15rem]"
        rows={Math.min(16, Math.max(9, e.text.split("\n").length))}
        value={e.text}
        maxLength={LIMITS.text}
        onChange={(ev) => onChange({ text: ev.target.value })}
      />
      <span className="mt-auto pt-xs flex flex-wrap items-center justify-between gap-sm text-label-md text-[#a7adbd]">
        <span>
          {b && wordCount(e.text) > MAX_WORDS + 40
            ? `${wordCount(e.text)} words. The IB asks for about ${MAX_WORDS}: keep the best part.`
            : !b && !e.visual && lines > MAX_LINES
            ? `${lines} lines. The IB asks for about ${MAX_LINES}: keep the part you'll talk about.`
            : shots.length > 0
              ? e.visual
                ? "Your examiner works from this description. Fix anything that's off."
                : "Check it against your page."
              : ""}
        </span>
        <button type="button" className={tableLink} onClick={() => void pages.reopen(saved)}>
          {shots.length > 0 ? "Add or change pages" : "Use photos or a PDF"}
        </button>
      </span>
    </fieldset>
  );
}

function OutlineSheet({ b, value, onChange, readUrl }: { b: boolean; value: string; onChange: (v: string) => void; readUrl: string }) {
  const pages = usePages("outline", readUrl, (got) => onChange(got.points.join("\n")));
  const { over, drop } = useDrop(pages.add);
  const points = value.split("\n").filter((l) => l.trim()).length;
  return (
    <fieldset className={`oral-well min-w-0 p-lg flex flex-col gap-xs ${over ? "oral-well-over" : ""}`} {...drop}>
      <legend className="sr-only">{b ? "Notes" : "Outline"}</legend>
      <span className="flex items-baseline justify-between gap-sm">
        <span className="text-label-md font-semibold text-[#a7adbd]">{b ? "Notes, if you have some" : "Outline, if you have one"}</span>
        <span className={`text-label-md tabular-nums ${points > LIMITS.points ? "font-semibold text-[#ffb4a9]" : "text-[#a7adbd]"}`}>
          {points}/{LIMITS.points}
        </span>
      </span>
      {pages.busy === "reading" ? (
        <span className="flex-1 flex flex-col items-center justify-center gap-sm py-lg" role="status">
          <Shots shots={pages.shots} reading />
          <span className="text-body-md font-semibold">Reading your notes</span>
        </span>
      ) : pages.open ? (
        <span className="flex flex-col items-center gap-md py-md">
          <PageTray pages={pages} what="page" replaces={points > 0} />
          {!pages.busy && !pages.ask && (
            <button type="button" className={tableLink} onClick={pages.close}>
              {points > 0 ? `Keep the ${b ? "notes" : "outline"} as ${b ? "they are" : "it is"}` : "Type it instead"}
            </button>
          )}
        </span>
      ) : (
        <>
          <textarea
            aria-label={`${b ? "Notes" : "Outline"}, one point per line`}
            className={`oral-area flex-1 ${hand} text-[1.35rem] leading-[1.4]`}
            rows={Math.max(3, value.split("\n").length)}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={b ? "One short point per line. You can also write them in the preparation time" : "One short point per line, like the page you take in"}
          />
          <button type="button" className={`self-start ${tableLink}`} onClick={() => void pages.reopen([])}>
            Use photos of your notes
          </button>
        </>
      )}
    </fieldset>
  );
}

/** Language B at SL: one picture to look at and talk about, and its theme. */
function PictureSheet({ e, readUrl, saved, onChange }: { e: OralExtract; readUrl: string; saved: string[]; onChange: (next: Partial<OralExtract>, theme?: number) => void }) {
  const [shot, setShot] = useState(saved[0] ?? "");
  const pages = usePages(
    "picture",
    readUrl,
    (got, seen) => {
      onChange({ title: got.title, by: "", wider: "", kind: "non-literary", text: got.text, pages: got.pages, visual: true }, got.theme);
      setShot(seen[0]);
    },
    1,
  );
  const { over, drop } = useDrop(pages.add);
  const sheet = `oral-well min-w-0 p-lg flex flex-col ${over ? "oral-well-over" : ""}`;
  if (pages.busy === "reading" || pages.open || !e.text)
    return (
      <fieldset className={`${sheet} oral-well-empty min-h-[19rem] items-center justify-center gap-md text-center`} {...drop}>
        <legend className="sr-only">Your picture</legend>
        {pages.busy === "reading" ? (
          <>
            <Shots shots={pages.shots} reading />
            <p className="text-body-md font-semibold" role="status">
              Your examiner is looking at it
            </p>
          </>
        ) : (
          <>
            <span className="flex flex-col gap-0.5">
              <span className="text-[1.45rem] font-semibold tracking-[-0.02em]">Your picture</span>
              <span className="text-body-md text-[#a7adbd] text-pretty">{over ? "Drop it here" : "A photo, a poster or an advert with a scene to talk about, like the one you'll be given."}</span>
            </span>
            <PageTray pages={pages} what="picture" replaces={false} />
            {!pages.busy && !pages.ask && e.text && (
              <button type="button" className={tableLink} onClick={pages.close}>
                Keep the one I have
              </button>
            )}
          </>
        )}
      </fieldset>
    );
  return (
    <fieldset className={`${sheet} gap-md`} {...drop}>
      <legend className="sr-only">Your picture</legend>
      {shot && (
        // eslint-disable-next-line @next/next/no-img-element -- the student's own picture, from memory or a private address
        <img src={shot} alt={e.title} className="self-center max-h-[24rem] w-auto rounded-[3px]" />
      )}
      <input aria-label="A short title" placeholder="A short title" className="oral-line text-[1.2rem] font-semibold" value={e.title} maxLength={LIMITS.title} onChange={(ev) => onChange({ title: ev.target.value })} />
      <details>
        <summary className={`${tableLink} cursor-pointer w-fit`}>What your examiner sees in it</summary>
        <textarea aria-label="What your examiner sees" className="oral-area pt-sm w-full text-[0.95rem]" rows={7} value={e.text} maxLength={LIMITS.text} onChange={(ev) => onChange({ text: ev.target.value })} />
      </details>
      <button type="button" className={`self-start ${tableLink}`} onClick={() => void pages.reopen(saved)}>
        Change the picture
      </button>
    </fieldset>
  );
}

export function SetupForm({ id, likely = { lang: "en", course: "langlit" }, start, pictures = [[], []], readUrl = "/api/oral/read" }: { id?: string; /** What to start from, from their subjects. */ likely?: { lang: OralLang; course: OralCourse }; start?: OralInput; /** Their saved pages, to look at. */ pictures?: string[][]; readUrl?: string }) {
  const router = useRouter();
  const [course, setCourse] = useState<OralCourse>(start?.course ?? likely.course);
  const [lang, setLang] = useState<OralLang>(start?.lang ?? likely.lang);
  const b = isB(course);
  const [theme, setTheme] = useState(start?.course === "b_sl" ? LANGS[start.lang].themes.indexOf(start.issue) : -1);
  const [issue, setIssue] = useState(start && !isB(start.course) ? start.issue : "");
  const [extracts, setExtracts] = useState<OralExtract[]>(start ? [start.extracts[0], start.extracts[1] ?? BLANK] : [BLANK, { ...BLANK, kind: "non-literary" }]);
  const [outline, setOutline] = useState(start?.outline.join("\n") ?? "");
  const [error, setError] = useState("");
  const [saving, save] = useTransition();
  const change = (n: number, next: Partial<OralExtract>) => setExtracts((x) => x.map((e, i) => (i === n ? { ...e, ...next } : e)));

  return (
    <form
      className="oral-table p-md md:p-xl flex flex-col gap-lg"
      onSubmit={(e) => {
        e.preventDefault();
        setError("");
        save(async () => {
          const r = await saveOralAction({ lang, course, issue: course === "b_sl" ? LANGS[lang].themes[theme] : issue, extracts, outline: outline.split("\n") }, id);
          if (r.ok) router.push(`/oral/${r.data}`);
          else setError(r.error);
        });
      }}
    >
      <div className="flex flex-wrap items-center gap-x-lg gap-y-sm">
        <Switch name="Language" value={lang} onChange={setLang} options={LANG_IDS.map((value) => ({ value, label: LANGS[value].name }))} />
        <Switch
          name="Your course"
          value={course}
          onChange={(next) => {
            // A picture isn't an extract, and the other way round.
            if ((next === "b_sl") !== (course === "b_sl")) setExtracts([BLANK, { ...BLANK, kind: "non-literary" }]);
            setCourse(next);
          }}
          options={COURSES}
        />
      </div>
      {!b && (
        <div className="flex flex-col gap-md">
          <label htmlFor="oral-issue" className="text-body-md font-semibold">
            Your global issue
          </label>
          <textarea
            id="oral-issue"
            rows={1}
            className="field-sizing-content w-full resize-none bg-transparent border-b-[1.5px] border-white/25 focus:border-[#f3ead8] outline-none pb-sm text-[clamp(1.35rem,2.6vw,1.9rem)] leading-[1.25] font-semibold tracking-[-0.02em] placeholder:text-[#8f97ab] placeholder:font-medium"
            value={issue}
            maxLength={LIMITS.issue}
            onChange={(e) => setIssue(e.target.value.replace(/\n/g, " "))}
            placeholder={ISSUE[lang]}
          />
          <p className="text-label-md text-[#a7adbd]">One specific idea both texts deal with, not just a theme like &ldquo;war&rdquo;.</p>
        </div>
      )}

      <div className={`grid gap-md items-stretch ${b ? "lg:grid-cols-[1.6fr_1fr]" : "md:grid-cols-2"}`}>
        {course === "b_sl" ? (
          <PictureSheet
            key="picture"
            e={extracts[0]}
            readUrl={readUrl}
            saved={start?.course === "b_sl" ? (pictures[0] ?? []) : []}
            onChange={(next, t) => {
              change(0, next);
              if (t !== undefined) setTheme(t);
            }}
          />
        ) : (
          (b ? extracts.slice(0, 1) : extracts).map((e, i) => (
            <TextSheet key={i} n={b ? 0 : i + 1} b={b} e={e} langlit={course === "langlit"} readUrl={readUrl} saved={start && start.course !== "b_sl" ? (pictures[i] ?? []) : []} onChange={(next) => change(i, next)} />
          ))
        )}
        <div className={b ? "grid gap-md content-stretch" : "grid md:col-span-2"}>
          {course === "b_sl" && (
            <fieldset className="oral-well min-w-0 p-lg flex flex-col gap-sm">
              <legend className="sr-only">Theme</legend>
              <span className="text-label-md font-semibold text-[#a7adbd]">Its theme</span>
              <span className="flex flex-wrap gap-xs">
                {LANGS[lang].themes.map((t, i) => (
                  <button
                    key={t}
                    type="button"
                    aria-pressed={theme === i}
                    onClick={() => setTheme(i)}
                    className={`rounded-full border px-3 py-1.5 text-label-md font-semibold cursor-pointer ${theme === i ? "border-[#f3ead8] bg-[#f3ead8] text-[#171d2c]" : "border-white/20 text-[#c3c7d3] hover:border-white/50"}`}
                  >
                    {t}
                  </button>
                ))}
              </span>
            </fieldset>
          )}
          <OutlineSheet b={b} value={outline} onChange={setOutline} readUrl={readUrl} />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-md">
        <button type="submit" disabled={saving} className={solid}>
          {saving ? "Saving" : id ? "Save changes" : "Save and continue"}
        </button>
        {error ? (
          <p role="alert" className="text-body-md font-semibold text-[#ffb4a9]">
            {error}
          </p>
        ) : (
          <p className="text-label-md text-[#a7adbd]">{b ? `Next: a short warm-up or the full oral, with ${prepMinutes(course)} minutes to prepare if you want them.` : "You'll choose a 2-minute warm-up or the full 15 minutes next."}</p>
        )}
      </div>
    </form>
  );
}
