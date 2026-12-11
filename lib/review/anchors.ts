import "server-only";

import fs from "node:fs";
import path from "node:path";
import { createAdminClient } from "@/app/lib/supabase/admin";

// Reference work already marked by IB examiners, shown to the marker before the
// student's work so its marks sit on the examiners' scale (without them it
// marks TOK essays that IB gave 9–10 as 5–6). Like the criteria text, these are
// internal: supabase/review/anchors/<set id>/ on the private diplomapro branch,
// and the private storage bucket "internal" (review/anchors/<set id>/...) on the
// live site (upload: scripts/review/upload-anchors.mjs). Never send them to the browser.

export type Anchor = { file: string; mark: number; max: number; note: string };
export type LoadedAnchor = Anchor & { pdf: string };

/** Which reference work each criteria set uses. Sets not listed mark without references. */
export const ANCHORS: Record<string, Anchor[]> = {
  tok_essay: [
    {
      file: "ethics_10.pdf",
      mark: 10,
      max: 10,
      note: "May 2022, prescribed title 6. Examiner's overall comment: an excellent essay from beginning to end, with sustained focus, effective arguments and links, various points of view considered and evaluated, and implications considered.",
    },
    {
      file: "truth_10.pdf",
      mark: 10,
      max: 10,
      note: "May 2022, prescribed title 2. The examiner's ticks and margin comments are on the pages. Note that its definitions of truth and fact are philosophically loose and some claims are overstated (DNA evidence as 'absolute certainty'), yet the examiner judged it clear, relevant and focused and gave full marks.",
    },
  ],
};

const BUCKET = "internal";
const LOCAL = path.join(process.cwd(), "supabase/review/anchors");
const cache = new Map<string, Promise<LoadedAnchor[]>>();

async function readOne(setId: string, a: Anchor): Promise<LoadedAnchor> {
  try {
    return { ...a, pdf: fs.readFileSync(path.join(LOCAL, setId, a.file)).toString("base64") };
  } catch {
    // not on this machine: the live site reads private storage
  }
  const { data, error } = await createAdminClient().storage.from(BUCKET).download(`review/anchors/${setId}/${a.file}`);
  if (error || !data) throw new Error("The reference work couldn't be loaded");
  return { ...a, pdf: Buffer.from(await data.arrayBuffer()).toString("base64") };
}

/** The reference work for a criteria set (empty if it has none). Cached for the life of the server process. */
export function getAnchors(setId: string): Promise<LoadedAnchor[]> {
  const list = ANCHORS[setId];
  if (!list?.length) return Promise.resolve([]);
  let p = cache.get(setId);
  if (!p) {
    p = Promise.all(list.map((a) => readOne(setId, a))).catch((e) => {
      cache.delete(setId); // try again next time
      throw e;
    });
    cache.set(setId, p);
  }
  return p;
}
