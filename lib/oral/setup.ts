import { isLang, LANGS } from "./langs";
import { isPageKey, MOST_PAGES } from "./pages";
import { isB, type OralCourse, type OralExtract, type OralSetup } from "./types";

// What a student fills in before an oral, checked the same way in the form and
// on the server. Client-safe.

export type OralInput = Omit<OralSetup, "name">;

export const LIMITS = { issue: 300, title: 120, by: 120, wider: 300, text: 4000, textMin: 60, points: 10, point: 200 };
/** The IB's guide for an extract: lines in Language A, words in Language B. */
export const MAX_LINES = 40;
export const MAX_WORDS = 300;

const line = (x: unknown, max: number) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, max) : "");
const COURSES: OralCourse[] = ["langlit", "lit", "b_sl", "b_hl"];

export function checkSetup(x: unknown): { ok: true; data: OralInput } | { ok: false; error: string } {
  const no = (error: string) => ({ ok: false as const, error });
  const o = (x ?? {}) as Record<string, unknown>;
  const course = COURSES.find((c) => c === o.course) ?? "langlit";
  const lang = isLang(o.lang) ? o.lang : "en";
  const b = isB(course);
  const picture = course === "b_sl";
  let issue = line(o.issue, LIMITS.issue);
  if (!b && !issue) return no("Write your global issue.");
  const raw = Array.isArray(o.extracts) ? o.extracts : [];
  const extracts: OralExtract[] = [];
  for (const [i, e] of (b ? [raw[0]] : [raw[0], raw[1]]).entries()) {
    const r = (e ?? {}) as Record<string, unknown>;
    const n = b ? "" : i === 0 ? "first " : "second ";
    const text = typeof r.text === "string" ? r.text.replace(/\r\n?/g, "\n").replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim() : "";
    const title = line(r.title, LIMITS.title);
    if (picture && !text) return no("Add your picture.");
    if (!title) return no(picture ? "Give your picture a short title." : `Add the title of your ${n}text.`);
    if (text.length < LIMITS.textMin) return no(picture ? "Say a little more about what's in the picture, so your examiner knows it." : `Add your ${n}extract: a photo, a PDF or the text.`);
    if (text.length > LIMITS.text) return no(`Your ${n}extract is too long. The IB asks for about ${b ? `${MAX_WORDS} words` : `${MAX_LINES} lines`} at most.`);
    const pages = (Array.isArray(r.pages) ? r.pages : []).filter(isPageKey).slice(0, MOST_PAGES);
    extracts.push({
      title,
      text,
      ...(pages.length > 0 && { pages }),
      ...((picture || r.visual === true) && { visual: true }),
      by: line(r.by, LIMITS.by),
      wider: line(r.wider, LIMITS.wider),
      kind: picture || (course === "langlit" && r.kind === "non-literary") ? "non-literary" : "literary",
    });
  }
  // What it's listed under: the theme at SL, the extract at HL.
  if (picture) {
    const theme = LANGS[lang].themes.find((t) => t === issue);
    if (!theme) return no("Choose the theme your picture goes with.");
    issue = theme;
  } else if (b) issue = extracts[0].title;
  const outline = (Array.isArray(o.outline) ? o.outline : []).map((p) => line(p, LIMITS.point).replace(/^[-•·*]\s*/, "")).filter(Boolean);
  if (outline.length > LIMITS.points) return no(`Your ${b ? "notes" : "outline"} can have ${LIMITS.points} points at most, like in the real one.`);
  return { ok: true, data: { lang, course, issue, extracts, outline } };
}
