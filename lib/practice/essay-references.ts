import "server-only";

import fs from "node:fs";
import path from "node:path";
import { createAdminClient } from "@/app/lib/supabase/admin";

// Real exam essays with their teacher's mark, shown to the marker before a
// student's essay so its marks sit on a teacher's scale: without them good
// Geography essays (8 to 9 out of 10) came out as 5 or 6. Students' work, so
// internal like the coursework anchors: supabase/review/anchors/exam_essays.json
// on the private diplomapro branch, and the private bucket "internal" on the
// live site (scripts/review/upload-anchors.mjs). Never sent to the browser.

export type EssayReference = { subject: string; max: number; mark: number; question: string; text: string; /** What the teacher said, or why it got this. */ note: string };

const FILE = "exam_essays.json";
let all: Promise<EssayReference[]> | null = null;

async function load(): Promise<EssayReference[]> {
  try {
    return JSON.parse(fs.readFileSync(path.join(process.cwd(), "supabase/review/anchors", FILE), "utf8"));
  } catch {
    // not on this machine: the live site reads private storage
  }
  const { data, error } = await createAdminClient().storage.from("internal").download(`review/anchors/${FILE}`);
  if (error || !data) throw new Error("the reference essays couldn't be loaded");
  return JSON.parse(await data.text());
}

/** References for one kind of essay question; none is fine (it's marked on the bands alone). */
export async function essayReferences(subject: string, max: number): Promise<EssayReference[]> {
  all ??= load();
  try {
    return (await all).filter((r) => r.subject === subject && r.max === max);
  } catch (e) {
    all = null; // try again next time
    console.error("essay references:", e instanceof Error ? e.message : e);
    return [];
  }
}
