import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";

// Private files aren't rows, so deleting an account doesn't cascade to them.
// Every private bucket whose paths start with the student's id is listed here.
const BUCKETS = ["coursework", "oral-pages"];

/** Everything under `prefix`, folders included. */
async function under(bucket: string, prefix: string, depth = 0): Promise<string[]> {
  const { data, error } = await createAdminClient().storage.from(bucket).list(prefix, { limit: 1000 });
  if (error || !data) return [];
  const paths = await Promise.all(
    // Folders come back without an id.
    data.map((f) => (f.id ? [`${prefix}/${f.name}`] : depth < 3 ? under(bucket, `${prefix}/${f.name}`, depth + 1) : [])),
  );
  return paths.flat();
}

/** Removes a deleted account's private files. Never throws: the account is already gone. */
export async function removeUserFiles(uid: string): Promise<void> {
  if (!/^[0-9a-f-]{36}$/i.test(uid)) return;
  for (const bucket of BUCKETS) {
    try {
      const paths = await under(bucket, uid);
      for (let i = 0; i < paths.length; i += 100) {
        const { error } = await createAdminClient().storage.from(bucket).remove(paths.slice(i, i + 100));
        if (error) throw new Error(error.message);
      }
    } catch (e) {
      console.error(`user files left in ${bucket}:`, e instanceof Error ? e.message : e);
    }
  }
}
