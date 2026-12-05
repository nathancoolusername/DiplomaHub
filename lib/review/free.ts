import "server-only";

import { randomInt } from "node:crypto";
import { cookies, headers } from "next/headers";
import { resolveOrigin } from "@/app/lib/resolveOrigin";
import { createAdminClient } from "@/app/lib/supabase/admin";

// Free coursework reviews (migration 20270105120000): one for everyone, plus
// one for each friend who signs up with your invite link (up to 3). They all
// come out of one budget for the whole site; when it's spent, free reviews
// stop until it's raised.

/**
 * The site-wide budget for free reviews, in euros. FREE_REVIEW_BUDGET_EUR
 * overrides it; "0" switches free reviews off.
 */
export const BUDGET_EUR = Number(process.env.FREE_REVIEW_BUDGET_EUR ?? 100);
/** Review costs are recorded in dollars (list prices). Rough rate; check now and then. */
export const USD_PER_EUR = 1.17;
/** What a free review still running counts for until it's priced (same as dp_free_review_status). */
export const RUNNING_ESTIMATE_USD = 0.7;

/** The budget in dollars for dp_claim_review / dp_free_review_status; null = off. */
export function freeBudgetUsd(): number | null {
  return Number.isFinite(BUDGET_EUR) && BUDGET_EUR > 0 ? Math.round(BUDGET_EUR * USD_PER_EUR * 100) / 100 : null;
}

export type FreeReviews = {
  /** Free reviews this student can still use (welcome + invite). */
  left: number;
  /** 1 while the welcome review is unused. */
  welcome: number;
  /** Friends who signed up with their link. */
  friends: number;
  /** Most friends that earn a review. */
  inviteMax: number;
  /** False once the site-wide budget is spent. */
  open: boolean;
};

/** Null until the migration has run. */
export async function getFreeReviews(uid: string): Promise<FreeReviews | null> {
  const { data, error } = await createAdminClient().rpc("dp_free_review_status", { p_user: uid, p_budget_usd: freeBudgetUsd() });
  if (error || !data) return null;
  const r = data as { left: number; welcome: number; friends: number; invite_max: number; open: boolean };
  return { left: r.left, welcome: r.welcome, friends: r.friends, inviteMax: r.invite_max, open: r.open };
}

/** A free review can start right now. */
export const canUseFree = (f: FreeReviews | null) => !!f && f.open && f.left > 0;

// ── Invite links ────────────────────────────────────────────────────────

/** Holds the inviter's code between /invite/<code> and sign-up. */
export const INVITE_COOKIE = "dh_invite";
export const INVITE_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
export const INVITE_CODE_RE = /^[a-z0-9]{8}$/;

const ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789"; // no 0/o, 1/i/l

/** The student's invite code, made the first time they need it. Null before the migration. */
export async function getInviteCode(uid: string): Promise<string | null> {
  const admin = createAdminClient();
  const { data, error } = await admin.from("invite_links").select("code").eq("user_id", uid).maybeSingle();
  if (error) return null;
  if (data) return data.code as string;
  for (let i = 0; i < 5; i++) {
    const code = Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join("");
    const ins = await admin.from("invite_links").insert({ user_id: uid, code }).select("code").single();
    if (!ins.error) return ins.data.code as string;
    if (ins.error.code !== "23505") return null;
    // A clash on user_id means another request made it first; on code, try another.
    const again = await admin.from("invite_links").select("code").eq("user_id", uid).maybeSingle();
    if (again.data) return again.data.code as string;
  }
  return null;
}

/**
 * Credits the inviter when a new account was made through their link. Only
 * call it for an account that was created just now (sign-up, a guest
 * upgrading, or a first Google sign-in); one inviter per account, never
 * yourself. Failures are logged and swallowed: sign-up must never fail here.
 */
export async function recordInvite(inviteeId: string, code: string | undefined | null): Promise<void> {
  if (!code || !INVITE_CODE_RE.test(code)) return;
  try {
    const admin = createAdminClient();
    const { data } = await admin.from("invite_links").select("user_id").eq("code", code).maybeSingle();
    const inviterId = data?.user_id as string | undefined;
    if (!inviterId || inviterId === inviteeId) return;
    const { error } = await admin.from("invites").upsert({ invitee_id: inviteeId, inviter_id: inviterId }, { onConflict: "invitee_id", ignoreDuplicates: true });
    if (error) console.warn("invite not recorded", error.message);
  } catch (e) {
    console.warn("invite not recorded", e);
  }
}

/** Server actions: records the invite cookie (if any) for a just-made account and clears it. */
export async function recordInviteFromCookie(inviteeId: string): Promise<void> {
  const jar = await cookies();
  const code = jar.get(INVITE_COOKIE)?.value;
  if (!code) return;
  await recordInvite(inviteeId, code);
  jar.delete(INVITE_COOKIE);
}

/** The full invite link for this student (null before the migration). */
export async function getInviteUrl(uid: string): Promise<string | null> {
  const code = await getInviteCode(uid);
  if (!code) return null;
  return `${resolveOrigin(await headers())}/invite/${code}`;
}

/**
 * Whether free reviews are still being given out at all (the site-wide
 * budget isn't spent), for ads and the public /review page. Asks the status
 * function about a user id nobody has, so only its 'open' answer means anything.
 */
export async function freeReviewsOpen(): Promise<boolean> {
  if (freeBudgetUsd() === null) return false;
  const { data, error } = await createAdminClient().rpc("dp_free_review_status", {
    p_user: "00000000-0000-0000-0000-000000000000",
    p_budget_usd: freeBudgetUsd(),
  });
  if (error || !data) return false;
  return !!(data as { open: boolean }).open;
}
