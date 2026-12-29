"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/app/lib/supabase/server";
import { buildTopicSet } from "@/app/practice/quick-set";
import { completeOnboarding, dismissHint, getUserSubject, getViewer, type OnboardingAnswers } from "@/lib/data";
import { links } from "@/lib/practice/links";
import { nameProblem } from "@/lib/names";
import { IB_YEARS } from "@/lib/welcome";

/** Their name, from the Welcome screens. Same rules as Edit profile; the message is for the student. */
export async function saveNameAction(name: string): Promise<{ error: string | null }> {
  const viewer = await getViewer();
  const clean = typeof name === "string" ? name.trim() : "";
  if (!clean) return { error: "Type a name first." };
  const problem = nameProblem(clean);
  if (problem) return { error: problem };
  const { error } = await (await createClient()).from("users").update({ display_name: clean }).eq("id", viewer.id);
  return { error: error ? "That didn't save. Try again." : null };
}

/** Their IB year, from the Welcome screens. */
export async function saveYearAction(year: string): Promise<void> {
  const viewer = await getViewer();
  if (!(IB_YEARS as readonly string[]).includes(year)) throw new Error("Pick one of the options");
  const { error } = await (await createClient()).from("users").update({ ib_year: year }).eq("id", viewer.id);
  if (error) throw new Error("Couldn't save that. Try again.");
}

/**
 * Saves setup. Deliberately no revalidatePath: the last Welcome screen still
 * has to show, and refreshing the page here would close it. Leaving that
 * screen is a full page load (or startFirstSetAction), which is fresh anyway.
 */
export async function completeOnboardingAction(answers: OnboardingAnswers): Promise<void> {
  await getViewer();
  await completeOnboarding(answers);
}

/** The last Welcome screen: a paper and the topic they're doing in class (null: not sure), so 3 exam-level questions on it open. */
export async function startFirstSetAction(subjectId: string, topicCode: string | null = null): Promise<never> {
  await getViewer();
  const us = await getUserSubject(subjectId);
  if (!us) throw new Error("You don't take this subject");
  const setId = await buildTopicSet(us, "First look", typeof topicCode === "string" ? topicCode : null);
  revalidatePath("/", "layout");
  redirect(links.play(setId));
}

/** Remembers that a first-time hint was dismissed, so it never returns. */
export async function dismissHintAction(id: string): Promise<void> {
  await getViewer();
  await dismissHint(id);
}
