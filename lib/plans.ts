// The single list of DiplomaPro feature keys and limits. Server checks
// (consume_quota), the UsageBanner and Pro badges all read from here.
//
// Practice from the question bank is free with no limit (it costs nothing to
// run); the Pro caps are PLACEHOLDER NUMBERS until there's API cost data.

export type FeatureKey =
  | "written_questions"
  | "mcq"
  | "rule_suggestions"
  | "bro_suggestions"
  | "bro_explain"
  | "bro_chat"
  | "bro_auto_fill"
  | "short_answer_review"
  | "essay_review"
  | "photo_marking"
  | "generate_more"
  | "scheduling"
  | "midnight_theme"
  | "backgrounds";

type Access = { allowed: false } | { allowed: true; limit: number | null; period: "week" | "month" | null };

export type FeaturePlan = {
  label: string;
  free: Access;
  pro: Access;
};

/** Sets marked from photos a month (photoMarkCap below). */
export const PRO_PHOTO_MARKS_PER_MONTH = 10;
/** Sets with typed answers Bro marks a month (typedMarkCap below). */
export const PRO_TYPED_MARKS_PER_MONTH = 20;

const unlimited: Access = { allowed: true, limit: null, period: null };
const no: Access = { allowed: false };

export const FEATURES: Record<FeatureKey, FeaturePlan> = {
  written_questions: { label: "Written questions", free: unlimited, pro: unlimited },
  mcq: { label: "Multiple choice", free: unlimited, pro: unlimited },
  rule_suggestions: { label: "Suggestions", free: unlimited, pro: unlimited },
  bro_suggestions: { label: "Bro suggestions", free: no, pro: unlimited },
  bro_explain: { label: "Explanations", free: no, pro: { allowed: true, limit: 100, period: "month" } },
  bro_chat: { label: "Bro chat", free: no, pro: { allowed: true, limit: 200, period: "month" } },
  bro_auto_fill: { label: "Auto sets", free: no, pro: { allowed: true, limit: 60, period: "month" } },
  short_answer_review: { label: "Answer checks", free: no, pro: { allowed: true, limit: 40, period: "month" } },
  // IA, EE and TOK reviews (/review): 6 a month in total, counted by dp_claim_review (migration 65).
  essay_review: { label: "Coursework reviews", free: no, pro: { allowed: true, limit: 6, period: "month" } },
  photo_marking: { label: "Photo marking", free: no, pro: { allowed: true, limit: PRO_PHOTO_MARKS_PER_MONTH, period: "month" } },
  generate_more: { label: "Generate more", free: no, pro: { allowed: true, limit: 5, period: "month" } },
  scheduling: { label: "Scheduling", free: no, pro: unlimited },
  midnight_theme: { label: "Midnight theme", free: no, pro: unlimited },
  backgrounds: { label: "Backgrounds", free: no, pro: unlimited },
};

/**
 * DiplomaPro is "coming soon": nobody has Pro yet (the viewer's isPro is
 * forced off), every Pro feature points at the /pro waitlist, and the few
 * things below are free to everyone until Pro launches. Set
 * NEXT_PUBLIC_PRO_COMING_SOON=false (e.g. in .env.local) to test the real
 * Pro features; remove this flag and FREE_WHILE_COMING_SOON at launch.
 */
export const PRO_COMING_SOON = process.env.NEXT_PUBLIC_PRO_COMING_SOON !== "false";

/**
 * Free for now: Midnight. On launch day (the flag above set to false) it
 * becomes Pro only: the picker locks it and ThemePreferenceSync moves anyone
 * without Pro to Dark. Run supabase/launch/midnight_pro.sql the same day.
 */
const FREE_WHILE_COMING_SOON: FeatureKey[] = ["midnight_theme", "backgrounds"];

/**
 * Capped features worth showing in the UsageBanner, in display order. Only
 * features that are built: photo_marking shows its own count on the marking page.
 */
export const BANNER_FEATURES: Record<"free" | "pro", FeatureKey[]> = {
  free: [],
  pro: ["essay_review", "bro_explain", "generate_more"],
};

/**
 * Daily caps, counted per UTC day in usage_counters by dp_consume_usage()
 * (migration 31; lib/data/supabase/usage.ts → consumeUsage). null means no
 * cap (still counted). PLACEHOLDER NUMBERS until there's API cost data.
 */
/** Bro messages a day without Pro, only about the practice question on screen. */
export const FREE_BRO_TASTE = 3;

export type UsageMetric = "bro_message" | "opus_escalation" | "generated_question";

export const DAILY_CAPS: Record<UsageMetric, { free: number | null; trial: number | null; pro: number | null }> = {
  // free: the taste of Bro, about the practice question on screen only (app/api/bro/chat).
  bro_message: { free: FREE_BRO_TASTE, trial: 40, pro: 150 },
  opus_escalation: { free: 0, trial: 2, pro: 10 },
  generated_question: { free: 3, trial: 10, pro: 40 },
};

/**
 * Bro messages a month (UTC), on top of the daily cap, for Pro and trials. A
 * reply costs about $0.025, so 150 a day all month would cost far more than
 * Pro does. The terms promise notice before a limit drops, so it starts later
 * than it's announced.
 */
export const BRO_PER_MONTH = 300;
/** Messages with pictures a day (up to 3 pictures each, about $0.01 a message on top). The free taste has none. */
export const BRO_PICTURE_MESSAGES: Record<LimitTier, number | null> = { free: 0, trial: 5, pro: 15, unlimited: null };
export const BRO_MONTHLY_FROM = "2027-01-01";
export function broMonthlyCap(tier: LimitTier, now = new Date()): number | null {
  return (tier === "pro" || tier === "trial") && now.toISOString() >= BRO_MONTHLY_FROM ? BRO_PER_MONTH : null;
}

/**
 * Which set of limits a student gets. A trial (plan 'trial': the card-saved
 * launch trial, Pro trial codes and the referral week) is Pro with harsher
 * caps. PLACEHOLDER NUMBERS, like the Pro ones.
 */
export type LimitTier = "free" | "trial" | "pro" | "unlimited";

export function limitTier(plan: { isPro: boolean; plan?: string | null }): LimitTier {
  if (!plan.isPro) return "free";
  if (plan.plan === "unlimited") return "unlimited";
  return plan.plan === "trial" ? "trial" : "pro";
}

/** IA, EE and TOK reviews a month (UTC month), per tier. */
export const PRO_REVIEWS_PER_MONTH = 6;
export const REVIEW_CAPS: Record<Exclude<LimitTier, "unlimited">, number> = { free: 0, trial: 1, pro: PRO_REVIEWS_PER_MONTH };

/**
 * Mock orals (/oral). A full one is the whole 15 minutes with written feedback
 * by criterion; a warm-up is 2 minutes plus 2 of questions, talked through but
 * not marked. They cost about $0.41 and $0.16 (measured 2026-12-23). Per UTC month, except the free warm-up: one, ever.
 */
export const PRO_ORALS_PER_MONTH = 4;
export const ORAL_CAPS: Record<Exclude<LimitTier, "unlimited">, { full: number; warmup: number }> = {
  free: { full: 0, warmup: 1 },
  trial: { full: 1, warmup: 1 },
  pro: { full: PRO_ORALS_PER_MONTH, warmup: 4 },
};
export function oralCap(tier: LimitTier, kind: "full" | "warmup"): number | null {
  return tier === "unlimited" ? null : ORAL_CAPS[tier][kind];
}

/** Times a day we read an oral text from photos or a PDF (about $0.02 each). */
export const ORAL_READS_PER_DAY: Record<LimitTier, number> = { free: 8, trial: 15, pro: 25, unlimited: 100 };

/**
 * Photo marking: a set done on paper, marked from photos (up to 8 pages a go).
 * Per UTC month.
 */
const PHOTO_MARK_CAPS: Record<LimitTier, number | null> = { free: 0, trial: 2, pro: PRO_PHOTO_MARKS_PER_MONTH, unlimited: null };
export const photoMarkCap = (tier: LimitTier): number | null => PHOTO_MARK_CAPS[tier];
/** Typed essays and written answers, marked by Bro: sets a UTC month (about $0.05 each). */
const TYPED_MARK_CAPS: Record<LimitTier, number | null> = { free: 0, trial: 4, pro: PRO_TYPED_MARKS_PER_MONTH, unlimited: null };
export const typedMarkCap = (tier: LimitTier): number | null => TYPED_MARK_CAPS[tier];

/**
 * Talking to Bro out loud, in minutes a month (UTC). About $0.05 a minute:
 * hearing, thinking and speaking. Spoken turns don't count as messages.
 */
export const BRO_VOICE_MINUTES = 60;
const VOICE_MINUTES: Record<LimitTier, number | null> = { free: 0, trial: 10, pro: BRO_VOICE_MINUTES, unlimited: null };
export const voiceMinutes = (tier: LimitTier): number | null => VOICE_MINUTES[tier];

/** The day's cap for this student. The admin's unlimited plan has none. */
export function dailyCap(metric: UsageMetric, tier: LimitTier): number | null {
  return tier === "unlimited" ? null : DAILY_CAPS[metric][tier];
}

/** This month's coursework review cap; null = no cap. */
export function reviewCap(tier: LimitTier): number | null {
  return tier === "unlimited" ? null : REVIEW_CAPS[tier];
}

export function access(feature: FeatureKey, isPro: boolean): Access {
  if (PRO_COMING_SOON && FREE_WHILE_COMING_SOON.includes(feature)) return unlimited;
  return isPro ? FEATURES[feature].pro : FEATURES[feature].free;
}

export function isProFeature(feature: FeatureKey): boolean {
  return !access(feature, false).allowed && FEATURES[feature].pro.allowed;
}
