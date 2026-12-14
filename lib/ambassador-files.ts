import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";

// Files Nathan leaves for one ambassador (a report, a letter), shown on their
// own /ambassador page. Private storage bucket `ambassador-files`, one folder
// per ambassador: `<user id>/<file name>`. No storage policies: only the
// service role reads it, after the page has checked who is signed in, and
// each download is a signed link that lasts an hour.
//
// To add a file: upload it to ambassador-files/<their user id>/ in the
// Supabase dashboard (or with the service-role client). The name shows on the
// page with dashes as spaces and without ".pdf".

export const AMBASSADOR_FILES_BUCKET = "ambassador-files";
const LINK_SECONDS = 60 * 60;

export type AmbassadorFile = { name: string; label: string; addedAt: string | null; size: number | null; url: string };

export function fileLabel(name: string): string {
  return name.replace(/\.[a-z0-9]+$/i, "").replace(/[-_]+/g, " ").trim();
}

/** This ambassador's files, newest first, each with a signed download link. Empty on any error. */
export async function getAmbassadorFiles(uid: string): Promise<AmbassadorFile[]> {
  try {
    const bucket = createAdminClient().storage.from(AMBASSADOR_FILES_BUCKET);
    const { data, error } = await bucket.list(uid, { limit: 50, sortBy: { column: "created_at", order: "desc" } });
    if (error || !data?.length) return [];
    // Folders and the placeholder some uploaders leave have no id.
    const files = data.filter((f) => f.id && !f.name.startsWith("."));
    if (!files.length) return [];
    const signed = await Promise.all(
      files.map((f) => bucket.createSignedUrl(`${uid}/${f.name}`, LINK_SECONDS, { download: f.name })),
    );
    return files.flatMap((f, i) => {
      const url = signed[i].data?.signedUrl;
      if (!url) return [];
      const size = typeof f.metadata?.size === "number" ? f.metadata.size : null;
      return [{ name: f.name, label: fileLabel(f.name), addedAt: f.created_at ?? null, size, url }];
    });
  } catch (e) {
    console.error("ambassador files", e);
    return [];
  }
}
