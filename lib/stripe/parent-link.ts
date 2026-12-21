import "server-only";

import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { headers } from "next/headers";
import { resolveOrigin } from "@/app/lib/resolveOrigin";
import { createAdminClient } from "@/app/lib/supabase/admin";

// "Ask a parent to pay" (decided 2026-12-06): a student copies a link, a
// parent opens it without an account and saves their card for the student's
// DiplomaPro. The link is signed, so it can't be made for someone else, and
// works for LINK_DAYS. The page shows the price of the day it's opened. No
// table: the token carries the student id.
//
// Secret: PARENT_LINK_SECRET if set, otherwise derived from the service-role
// key (server-only either way). Changing it breaks links already sent.

/** How long a link works. Long enough that one sent over the winter break still opens in January. */
export const LINK_DAYS = 30;

function secret(): Buffer {
  const own = process.env.PARENT_LINK_SECRET;
  if (own) return Buffer.from(own);
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!base) throw new Error("no secret for parent links");
  return createHash("sha256").update(`diplomahub:parent-pay-link:${base}`).digest();
}

const b64 = (b: Buffer | string) => Buffer.from(b).toString("base64url");
const sign = (body: string) => createHmac("sha256", secret()).update(body).digest().subarray(0, 18);

export function makeParentToken(userId: string): string {
  // To the end of the day, so the link stays the same when a page re-renders.
  const exp = (Math.floor(Date.now() / 86_400_000) + LINK_DAYS + 1) * 86_400;
  const body = b64(`${userId}.${exp}`);
  return `${body}.${b64(sign(body))}`;
}

/** The student id in a valid, unexpired token; null otherwise. */
export function readParentToken(token: string): string | null {
  if (typeof token !== "string" || token.length > 200) return null;
  const [body, mac] = token.split(".");
  if (!body || !mac) return null;
  const given = Buffer.from(mac, "base64url");
  const want = sign(body);
  if (given.length !== want.length || !timingSafeEqual(given, want)) return null;
  const [userId, exp] = Buffer.from(body, "base64url").toString().split(".");
  if (!/^[0-9a-f-]{36}$/i.test(userId ?? "") || !(Number(exp) * 1000 > Date.now())) return null;
  return userId;
}

export async function parentPayUrl(userId: string): Promise<string> {
  return `${resolveOrigin(await headers())}/pro/pay/${makeParentToken(userId)}`;
}

export type PayStudent = { id: string; firstName: string; email: string | null; examSessionId: string | null; isMyp: boolean };

/** What the parent's page needs about the student: a first name only, nothing else shown. */
export async function getPayStudent(userId: string): Promise<PayStudent | null> {
  const { data, error } = await createAdminClient().from("users").select("id, display_name, email, exam_session_id, ib_year").eq("id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!data) return null;
  const first = ((data.display_name as string | null) ?? "").trim().split(/\s+/)[0];
  return {
    id: data.id as string,
    firstName: first || "your child",
    email: (data.email as string | null) ?? null,
    examSessionId: (data.exam_session_id as string | null) ?? null,
    isMyp: data.ib_year === "MYP",
  };
}

/** Paid (non-trial) Pro the student already has, so there's nothing to pay for. */
export async function studentHasPaidPro(userId: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("entitlements")
    .select("plan")
    .eq("user_id", userId)
    .gt("expires_at", new Date().toISOString())
    .neq("plan", "trial")
    .limit(1);
  if (error) throw new Error(error.message);
  return (data ?? []).length > 0;
}
