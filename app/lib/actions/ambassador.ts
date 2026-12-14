"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { adminUserIds } from "@/app/lib/admin";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { createNotification } from "./notifications";
import { AMB_MESSAGE_MAX } from "@/lib/ambassador-messages";
import { checkRateLimit } from "@/app/lib/ratelimit";
import { resolveOrigin } from "@/app/lib/resolveOrigin";
import { createAdminClient } from "@/app/lib/supabase/admin";
import type { ActionResult } from "@/app/lib/types";
import { INVITE_COOKIE, INVITE_COOKIE_MAX_AGE } from "@/lib/review/free";
import { BLOCKED_TEXT_MESSAGE, isBlockedText } from "@/lib/moderation";
import { AMBASSADOR_YEARS } from "@/lib/ambassador-apply";
import { AMB_CODE_RE, ambassadorForCode, getMyAmbassador, hasAmbassador, parseAmbassadorCode, recordAmbassadorReferral } from "@/lib/ambassadors";

/**
 * /pro/join: a student types an ambassador's code before saving their card.
 * It goes into the same cookie as the /a/ link; checkout copies it into the
 * sign-up and the ambassador is credited when the card is saved.
 */
export async function applyAmbassadorCode(formData: FormData): Promise<ActionResult<{ name: string }>> {
  const uid = await getCurrentUserId();
  if (!uid) return { success: false, error: "Log in first." };
  const limit = await checkRateLimit("write", `amb-code:${uid}`);
  if (!limit.allowed) return { success: false, error: limit.error };

  const code = parseAmbassadorCode(formData.get("code"));
  const amb = code ? await ambassadorForCode(code) : null;
  if (!code || !amb) return { success: false, error: "That code doesn't exist. Check it with your ambassador." };
  if (amb.userId === uid) return { success: false, error: "That's your own code. Share it with others." };
  if (await hasAmbassador(uid)) return { success: false, error: "An ambassador has already been thanked for your account." };

  // Already signed up for Pro (card saved before typing the code): there's
  // no checkout left to carry it, so credit the ambassador now.
  const { data: signedUp } = await createAdminClient()
    .from("pro_signups")
    .select("user_id")
    .eq("user_id", uid)
    .in("status", ["card_saved", "action_needed", "charged"])
    .limit(1)
    .maybeSingle();
  if (signedUp) {
    const res = await recordAmbassadorReferral(uid, code, "pro", false);
    if (res === "ok") {
      revalidatePath("/pro/join");
      return { success: true, data: { name: amb.displayName } };
    }
    if (res === "already") return { success: false, error: "An ambassador has already been thanked for your account." };
    return { success: false, error: "That code doesn't exist. Check it with your ambassador." };
  }

  const origin = resolveOrigin(await headers());
  (await cookies()).set(INVITE_COOKIE, code, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    maxAge: INVITE_COOKIE_MAX_AGE,
    path: "/",
  });
  return { success: true, data: { name: amb.displayName } };
}

/** An ambassador shows or hides their badge (and their place on /ambassadors). */
export async function setAmbassadorBadgeShown(show: boolean): Promise<ActionResult<null>> {
  const uid = await getCurrentUserId();
  if (!uid) return { success: false, error: "Log in first." };
  if (!(await getMyAmbassador(uid))) return { success: false, error: "You're not an ambassador." };
  const { error } = await createAdminClient().from("ambassadors").update({ show_badge: !!show }).eq("user_id", uid);
  if (error) return { success: false, error: "Couldn't save. Try again." };
  revalidatePath("/ambassador");
  revalidatePath("/ambassadors");
  revalidatePath(`/profile/${uid}`);
  return { success: true, data: null };
}

// ── Applications (/ambassadors form, migration 20270112120000) ─────────────

const text = (v: FormDataEntryValue | null, max: number) => (typeof v === "string" ? v.trim().replace(/\s+/g, " ").slice(0, max) : "");

export async function applyToBeAmbassador(_: unknown, formData: FormData): Promise<ActionResult<null>> {
  const uid = await getCurrentUserId();
  if (!uid) return { success: false, error: "Log in first, so we know which account to make an ambassador." };
  const limit = await checkRateLimit("write", `amb-apply:${uid}`);
  if (!limit.allowed) return { success: false, error: limit.error };

  const school = text(formData.get("school"), 120);
  const country = text(formData.get("country"), 60);
  const year = text(formData.get("year"), 10);
  const why = typeof formData.get("why") === "string" ? (formData.get("why") as string).trim().slice(0, 1500) : "";
  const instagram = text(formData.get("instagram"), 31).replace(/^@/, "").toLowerCase() || null;

  if (school.length < 2) return { success: false, error: "Add your school." };
  if (country.length < 2) return { success: false, error: "Add your country." };
  if (!AMBASSADOR_YEARS.some((y) => y.value === year)) return { success: false, error: "Pick your year." };
  if (why.length < 20) return { success: false, error: "Tell us a bit more about why (a sentence or two)." };
  if (instagram && !/^[a-z0-9._]{1,30}$/.test(instagram)) return { success: false, error: "That Instagram handle doesn't look right. Leave it empty if you like." };
  if ([school, country, why, instagram ?? ""].some((t) => isBlockedText(t, "content"))) return { success: false, error: BLOCKED_TEXT_MESSAGE };

  if (await getMyAmbassador(uid)) return { success: false, error: "You're already an ambassador." };
  const { error } = await createAdminClient().from("ambassador_applications").insert({ user_id: uid, school, country, year, why, instagram });
  if (error) {
    if (error.code === "23505") return { success: false, error: "We already have your application. We'll be in touch." };
    console.error("[ambassador apply]", error.message);
    return { success: false, error: "Couldn't send it. Try again, or DM us on Instagram." };
  }
  await notifyAdminsOfApplication(uid, school, country).catch((e) => console.error("[ambassador apply] notify", e));
  revalidatePath("/admin/ambassadors");
  return { success: true, data: null };
}

// The bell shows only the message (and the applicant's avatar), so the name goes in the text.
async function notifyAdminsOfApplication(uid: string, school: string, country: string) {
  const { data } = await createAdminClient().from("public_profiles").select("display_name").eq("id", uid).maybeSingle();
  const name = data?.display_name?.trim() || "Someone";
  await Promise.all(
    adminUserIds().map((adminId) =>
      createNotification({
        userId: adminId,
        actorId: uid,
        type: "admin_pro_upgrade",
        message: `New ambassador application: ${name}, ${school} (${country}).`,
        link: "/admin/ambassadors",
      }),
    ),
  );
}

/**
 * An ambassador writes to Nathan from /ambassador. Saved in
 * ambassador_messages (lib/ambassador-messages.ts), unread until an admin
 * answers or marks it read, and sent to every admin's bell in full.
 */
export async function sendAmbassadorMessage(text: string): Promise<ActionResult<null>> {
  const uid = await getCurrentUserId();
  if (!uid) return { success: false, error: "Log in first." };
  if (!(await getMyAmbassador(uid))) return { success: false, error: "Only ambassadors can send messages here. DM @the_diplomahub on Instagram instead." };
  const limit = await checkRateLimit("write", `amb-msg:${uid}`);
  if (!limit.allowed) return { success: false, error: limit.error };
  const body = (typeof text === "string" ? text : "").trim().slice(0, AMB_MESSAGE_MAX);
  if (!body) return { success: false, error: "Write a message first." };

  const admin = createAdminClient();
  const { error } = await admin.from("ambassador_messages").insert({ user_id: uid, content: body });
  if (error) {
    console.error("[ambassador message]", error.message);
    return { success: false, error: "Couldn't send it. Try again, or DM @the_diplomahub on Instagram." };
  }

  const { data } = await admin.from("public_profiles").select("display_name").eq("id", uid).maybeSingle();
  const name = data?.display_name?.trim() || "An ambassador";
  const preview = body.replace(/\s+/g, " ");
  await Promise.all(
    adminUserIds().map((adminId) =>
      createNotification({
        userId: adminId,
        actorId: uid,
        type: "admin_pro_upgrade",
        message: `${name} (ambassador): ${preview.length > 600 ? `${preview.slice(0, 600)}…` : preview}`,
        link: "/admin/ambassadors#messages",
      }),
    ),
  ).catch((e) => console.error("[ambassador message] notify", e));

  revalidatePath("/ambassador");
  revalidatePath("/admin/ambassadors");
  return { success: true, data: null };
}

/** /ambassador → "Request a code change": arrives as a message to Nathan; he changes it in Admin → Ambassadors. */
export async function requestCodeChange(wanted: string): Promise<ActionResult<null>> {
  const uid = await getCurrentUserId();
  if (!uid) return { success: false, error: "Log in first." };
  const me = await getMyAmbassador(uid);
  if (!me) return { success: false, error: "Only ambassadors can ask for a code change." };
  const code = (typeof wanted === "string" ? wanted : "").trim().toLowerCase();
  if (!AMB_CODE_RE.test(code)) return { success: false, error: "Use 3–16 letters and digits, starting with a letter (e.g. sarah or sarahparis)." };
  if (code === me.code) return { success: false, error: "That's already your code." };
  return sendAmbassadorMessage(`Code change request: could my code be ${code.toUpperCase()} instead of ${me.code.toUpperCase()}?`);
}
