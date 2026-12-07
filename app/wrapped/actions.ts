"use server";

import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getWrapped } from "@/lib/data";
import type { WrappedData } from "@/lib/wrapped";

export type WrappedResult = { ok: true; data: WrappedData } | { ok: false; reason: "signed_out" | "future" | "unavailable" };

/** The signed-in student's year in their time zone (the browser's). */
export async function loadWrappedAction(year: number, tz: string): Promise<WrappedResult> {
  if (!(await getCurrentUserId())) return { ok: false, reason: "signed_out" };
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return { ok: false, reason: "unavailable" };
  try {
    const data = await getWrapped(year, String(tz).slice(0, 64));
    return data ? { ok: true, data } : { ok: false, reason: "unavailable" };
  } catch {
    return { ok: false, reason: "future" };
  }
}
