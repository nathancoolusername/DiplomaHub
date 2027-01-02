import type { Level, Subject } from "@/lib/data/types";

// Some subjects only exist at SL (Language ab initio): their papers have no HL
// version in the catalog. Safe for client and server.

/** True when the subject can't be taken at HL. Custom subjects have no papers, so they can be either. */
export function slOnly(subject: Pick<Subject, "papers"> | null | undefined): boolean {
  return !!subject && subject.papers.length > 0 && subject.papers.every((p) => p.duration.HL === undefined);
}

/** The level to save: SL for an SL-only subject, whatever was asked for. */
export function allowedLevel(subject: Pick<Subject, "papers"> | null | undefined, level: Level): Level {
  return slOnly(subject) ? "SL" : level;
}
