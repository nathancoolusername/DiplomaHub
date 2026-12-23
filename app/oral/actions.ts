"use server";

import { revalidatePath } from "next/cache";
import { countOrals, deleteOral, deleteSitting, OralsNotReadyError, saveOral, withdrawOralConsent } from "@/lib/data/supabase/orals";
import { PRACTICE_SETS } from "@/lib/oral/practice-sets";
import { checkSetup } from "@/lib/oral/setup";

export type OralResult<T = null> = { ok: true; data: T } | { ok: false; error: string };

async function guard<T>(fn: () => Promise<T>): Promise<OralResult<T>> {
  try {
    const data = await fn();
    revalidatePath("/oral", "layout");
    return { ok: true, data };
  } catch (e) {
    if (e instanceof OralsNotReadyError) return { ok: false, error: "Mock orals aren't switched on yet." };
    console.error("oral action:", e instanceof Error ? e.message : e);
    return { ok: false, error: "Something went wrong. Try again in a moment." };
  }
}

const MOST = 60;
const FULL: OralResult<never> = { ok: false, error: `You have ${MOST} orals saved. Delete one to add another.` };

export async function saveOralAction(input: unknown, id?: string): Promise<OralResult<string>> {
  const c = checkSetup(input);
  if (!c.ok) return c;
  if (!id && (await countOrals().catch(() => 0)) >= MOST) return FULL;
  return guard(() => saveOral(c.data, null, id));
}

export async function startFromSetAction(setId: string): Promise<OralResult<string>> {
  const set = PRACTICE_SETS.find((s) => s.id === setId);
  if (!set) return { ok: false, error: "That pair isn't there any more." };
  if ((await countOrals().catch(() => 0)) >= MOST) return FULL;
  return guard(() => saveOral({ lang: set.lang, course: set.course, issue: set.issue, extracts: set.extracts, outline: [] }, set.id));
}

export async function deleteOralAction(id: string): Promise<OralResult> {
  return guard(async () => (await deleteOral(id), null));
}
export async function deleteSittingAction(id: string): Promise<OralResult> {
  return guard(async () => (await deleteSitting(id), null));
}
export async function withdrawConsentAction(): Promise<OralResult> {
  return guard(async () => (await withdrawOralConsent(), null));
}
