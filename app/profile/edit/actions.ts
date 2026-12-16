"use server";

import { revalidatePath } from "next/cache";
import { saveNameAction, saveYearAction } from "@/app/onboarding/actions";
import { setExamSession, setProBadgeHidden, getViewer } from "@/lib/data";

/** Their name, from Edit profile. Same rules as Welcome; `error` is for the student. */
export async function saveProfileNameAction(name: string): Promise<{ error: string | null }> {
  const result = await saveNameAction(name);
  if (!result.error) revalidatePath("/", "layout");
  return result;
}

export async function saveProfileYearAction(year: string): Promise<void> {
  await saveYearAction(year);
  revalidatePath("/", "layout");
}

/** Their final exams, which the Hub's countdown and Practice read too. */
export async function saveProfileSessionAction(sessionId: string): Promise<void> {
  await getViewer();
  await setExamSession(sessionId);
  revalidatePath("/", "layout");
}

/** "Hide my Pro badge": everyone else stops seeing it (public_profiles.is_pro goes false). */
export async function setProBadgeHiddenAction(hidden: boolean): Promise<void> {
  await setProBadgeHidden(hidden);
  revalidatePath("/profile/edit");
  revalidatePath("/", "layout");
}
