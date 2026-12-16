import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { createAdminClient } from "@/app/lib/supabase/admin";

// The "Stop these emails" link: signed, so it works without logging in and
// can't be made for someone else. It never expires (an old email's link has
// to keep working) and can only switch study emails off.
//
// Secret: EMAIL_LINK_SECRET if set, otherwise derived from the service-role
// key. Changing it breaks the links in emails already sent.

function secret(): Buffer {
  const own = process.env.EMAIL_LINK_SECRET;
  if (own) return Buffer.from(own);
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base) throw new Error("no secret for unsubscribe links");
  return createHash("sha256").update(`diplomahub:unsubscribe:${base}`).digest();
}

const sign = (body: string) => createHmac("sha256", secret()).update(body).digest().subarray(0, 18);

export function makeUnsubscribeToken(userId: string): string {
  return `${Buffer.from(userId).toString("base64url")}.${sign(userId).toString("base64url")}`;
}

/** The student id in a valid token; null otherwise. */
export function readUnsubscribeToken(token: unknown): string | null {
  if (typeof token !== "string" || token.length > 200) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const userId = Buffer.from(body, "base64url").toString();
  if (!/^[0-9a-f-]{36}$/i.test(userId)) return null;
  const given = Buffer.from(mac, "base64url");
  const want = sign(userId);
  return given.length === want.length && timingSafeEqual(given, want) ? userId : null;
}

/** Switches study emails off for the student in the token. False for a bad token or a failed save. */
export async function unsubscribe(token: unknown): Promise<boolean> {
  const userId = readUnsubscribeToken(token);
  if (!userId) return false;
  const { error } = await createAdminClient()
    .from("notification_prefs")
    .upsert({ user_id: userId, email: false, updated_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) console.error("unsubscribe", error.message);
  return !error;
}
