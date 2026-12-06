"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { checkRateLimit } from "@/app/lib/ratelimit";
import type { ActionResult } from "@/app/lib/types";
import { INVITE_CLAIM_DAYS, canClaimInvite, parseInviteCode, recordInvite } from "@/lib/review/free";

/**
 * A new student typing in the friend's code they didn't use at sign-up (they
 * opened the link in another browser, or got the code by message). Only in
 * the account's first INVITE_CLAIM_DAYS days, and only once.
 */
export async function redeemInviteCode(formData: FormData): Promise<ActionResult<null>> {
  const uid = await getCurrentUserId();
  if (!uid) return { success: false, error: "Log in first." };
  const limit = await checkRateLimit("write", `invite:${uid}`);
  if (!limit.allowed) return { success: false, error: limit.error };

  const code = parseInviteCode(formData.get("code"));
  if (!code) return { success: false, error: "An invite code is 8 letters and numbers, like K7QM2XPA." };
  if (!(await canClaimInvite(uid))) {
    return { success: false, error: `Invite codes only work in your first ${INVITE_CLAIM_DAYS} days, and once per account.` };
  }

  const result = await recordInvite(uid, code);
  if (result === "unknown") return { success: false, error: "That code doesn't exist. Check it with your friend." };
  if (result === "self") return { success: false, error: "That's your own code. Send it to a friend instead." };
  if (result === "already") return { success: false, error: "A friend has already been thanked for your account." };
  if (result === "error") return { success: false, error: "Something went wrong. Try again in a minute." };
  revalidatePath("/review");
  return { success: true, data: null };
}
