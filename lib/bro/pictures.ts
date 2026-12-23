// Pictures a student sends Bro (photos, screenshots, PDF pages), shared by the
// chat and the server. They're read with the message and never stored: the
// saved message only says how many there were.

export const BRO_PICTURES = 3;
/** Base64 characters for all of them together: a request to the server can't be over 4.5 MB. */
export const BRO_PICTURES_CHARS = 3_600_000;
/** Follow-up messages the last pictures are sent along with, so "what about line 3?" works. */
export const BRO_PICTURE_FOLLOWUPS = 4;

/** What's sent when they attach something and type nothing. */
export const PICTURE_ONLY = "Have a look at this.";

/** The pictures from the browser, or null when they can't be used. */
export function cleanBroPictures(v: unknown): string[] | null {
  if (!Array.isArray(v) || v.length < 1 || v.length > BRO_PICTURES) return null;
  // "/9j/" is how every JPEG starts in base64.
  if (!v.every((p): p is string => typeof p === "string" && p.startsWith("/9j/") && /^[A-Za-z0-9+/]+={0,2}$/.test(p))) return null;
  return v.reduce((n, p) => n + p.length, 0) <= BRO_PICTURES_CHARS ? v : null;
}

export type PictureMark = { type: "pictures"; n: number };
export const pictureMark = (n: number): PictureMark => ({ type: "pictures", n });

/** How many pictures a saved message was sent with. */
export function savedPictures(attachments: unknown): number {
  if (!Array.isArray(attachments)) return 0;
  const m = attachments.find((a): a is PictureMark => !!a && typeof a === "object" && (a as PictureMark).type === "pictures");
  return m && Number.isInteger(m.n) && m.n > 0 ? Math.min(m.n, BRO_PICTURES) : 0;
}
