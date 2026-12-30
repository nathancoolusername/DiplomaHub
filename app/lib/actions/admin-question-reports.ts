"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "../supabase/admin";
import { getCurrentUserId } from "../get-current-user";
import { isAdmin } from "../admin";
import type { ActionResult } from "../types";

/** Admin → Practice: closes the reports that were on screen (one that came in since stays open). */
export async function closeQuestionReports(reportIds: string[]): Promise<ActionResult<null>> {
  if (!isAdmin(await getCurrentUserId())) return { success: false, error: "Not authorized" };
  if (!Array.isArray(reportIds) || reportIds.length === 0 || reportIds.length > 200) return { success: false, error: "Nothing to close." };
  const { error } = await createAdminClient().from("question_reports").update({ resolved_at: new Date().toISOString() }).in("id", reportIds).is("resolved_at", null);
  if (error) return { success: false, error: error.message };
  revalidatePath("/admin", "layout");
  return { success: true, data: null };
}
