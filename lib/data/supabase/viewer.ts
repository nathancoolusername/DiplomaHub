import "server-only";
import { allowedLevel, slOnly } from "@/lib/subject-level";

import { cache } from "react";
import type { CalendarItemKind, ExamSession, GettingStarted, Level, Subject, SubjectId, UserSubject, Viewer } from "@/lib/data/types";
import { allSubjects, subjectById } from "@/lib/catalog";
import { check, db, requireUserId, rpc } from "./client";
import { getNextTimedItem } from "./calendar";
import { ownPhoto } from "@/lib/avatar";
import { getProStatus } from "./pro";
import { MAX_SUBJECTS, MIN_SUBJECTS } from "@/lib/subject-count";

type UserRow = {
  id: string;
  display_name: string | null;
  exam_session_id: string | null;
  diplomapro_onboarded_at: string | null;
  dismissed_hints: string[] | null;
  theme: ThemePreference | null;
};

export type ThemePreference = "system" | "light" | "dark" | "midnight";

const userRow = cache(async (): Promise<UserRow> => {
  const uid = await requireUserId();
  const { data, error } = await (await db())
    .from("users")
    .select("id, display_name, exam_session_id, diplomapro_onboarded_at, dismissed_hints, theme")
    .eq("id", uid)
    .single();
  check(error);
  return data as UserRow;
});

export const getViewer = cache(async (): Promise<Viewer> => {
  const [u, pro] = await Promise.all([userRow(), getProStatus()]);
  const name = (u.display_name ?? "").trim();
  return {
    id: u.id,
    displayName: name,
    firstName: name.split(/\s+/)[0] || "there",
    // From entitlements (migration 30): beta testers have Pro even while it's "coming soon".
    isPro: pro.isPro,
    examSessionId: u.exam_session_id,
  };
});

/** The saved theme, or null if the student hasn't saved one yet. */
export async function getThemePreference(): Promise<ThemePreference | null> {
  return (await userRow()).theme;
}

/** Saved accent and background, or null before migration 48 or when nothing is saved. */
export async function getAppearancePreference(): Promise<{ accent: string | null; backdrop: string | null } | null> {
  const uid = await requireUserId();
  const { data, error } = await (await db()).from("users").select("accent, backdrop").eq("id", uid).maybeSingle();
  if (error || !data) return null;
  return { accent: (data as { accent: string | null }).accent, backdrop: (data as { backdrop: string | null }).backdrop };
}

export async function setAppearancePreference(accent: string, backdrop: string): Promise<void> {
  await rpc("set_appearance", { p_accent: accent, p_backdrop: backdrop });
}

export async function setThemePreference(theme: ThemePreference): Promise<void> {
  await rpc("set_theme", { p_theme: theme });
}

/** Saves the student's exam session (an exam_sessions id). */
export async function setExamSession(id: string): Promise<void> {
  await rpc("set_exam_session", { p_id: id });
}

export const getExamSessions = cache(async (): Promise<ExamSession[]> => {
  const { data, error } = await (await db()).from("exam_sessions").select("id, label, first_exam_date").order("first_exam_date");
  check(error);
  return (data ?? []).map((s) => ({ id: s.id, label: s.label, firstExamDate: s.first_exam_date }));
});

export async function getExamSession(): Promise<ExamSession | null> {
  const [viewer, sessions] = await Promise.all([getViewer(), getExamSessions()]);
  return sessions.find((s) => s.id === viewer.examSessionId) ?? null;
}

// ── user_subjects (the only source of a student's subjects) ─────────────

/** A subject the student typed themselves: "custom:xxxx" (the Hub's id format), no practice content. */
export function isCustomSubjectId(id: string): boolean {
  return id.startsWith("custom:");
}

export function customSubject(id: string, name: string): Subject {
  return { id, name, shortName: name, ibGroup: 0, resourceTag: null, supportedTypes: [], papers: [] };
}

/** One of the student's subjects as it's picked and saved; `name` only for custom subjects. */
export type SubjectChoice = { subjectId: SubjectId; level: Level; name?: string };

function validChoice(c: SubjectChoice): boolean {
  if (c.level !== "HL" && c.level !== "SL") return false;
  if (isCustomSubjectId(c.subjectId)) {
    const name = c.name?.trim() ?? "";
    return /^custom:[A-Za-z0-9_-]{1,40}$/.test(c.subjectId) && name.length >= 1 && name.length <= 40;
  }
  return !!subjectById(c.subjectId);
}

function toRow(uid: string, c: SubjectChoice, isCore: boolean) {
  return {
    user_id: uid,
    subject_id: c.subjectId,
    level: allowedLevel(subjectById(c.subjectId), c.level),
    is_core: isCore,
    custom_name: isCustomSubjectId(c.subjectId) ? c.name!.trim() : null,
  };
}

export const getUserSubjects = cache(async (): Promise<UserSubject[]> => {
  const uid = await requireUserId();
  const { data, error } = await (await db())
    .from("user_subjects")
    .select("subject_id, level, is_core, custom_name, created_at")
    .eq("user_id", uid)
    .order("created_at");
  check(error);
  const list = (data ?? []).flatMap((r): UserSubject[] => {
    const subject = r.custom_name ? customSubject(r.subject_id, r.custom_name) : subjectById(r.subject_id);
    return subject ? [{ subject, level: allowedLevel(subject, (r.level ?? "SL") as Level), levelSet: r.level !== null || slOnly(subject), isCore: r.is_core }] : [];
  });
  return [...list.filter((s) => s.isCore), ...list.filter((s) => !s.isCore)];
});

export async function getUserSubject(subjectId: string): Promise<UserSubject | null> {
  return (await getUserSubjects()).find((s) => s.subject.id === subjectId) ?? null;
}

export async function getAllSubjects(): Promise<Subject[]> {
  return allSubjects();
}

/** Replaces the core subjects (six to eight). An extra class that becomes core stops being an extra. */
export async function setCoreSubjects(core: SubjectChoice[]): Promise<void> {
  if (core.length < MIN_SUBJECTS || core.length > MAX_SUBJECTS) throw new Error(`Pick ${MIN_SUBJECTS} to ${MAX_SUBJECTS} subjects`);
  if (new Set(core.map((c) => c.subjectId)).size !== core.length) throw new Error("Each subject can only be picked once");
  if (!core.every(validChoice)) throw new Error("Unknown subject or level");
  const uid = await requireUserId();
  const sb = await db();
  const ids = core.map((c) => c.subjectId);
  check((await sb.from("user_subjects").delete().eq("user_id", uid).eq("is_core", true)).error);
  check((await sb.from("user_subjects").delete().eq("user_id", uid).in("subject_id", ids)).error);
  check((await sb.from("user_subjects").insert(core.map((c) => toRow(uid, c, true)))).error);
}

export async function addExtraClass(choice: SubjectChoice): Promise<void> {
  if (!validChoice(choice)) throw new Error("Unknown subject");
  const uid = await requireUserId();
  const { error } = await (await db()).from("user_subjects").insert(toRow(uid, choice, false));
  if (error?.code === "23505") throw new Error("You already take this subject");
  check(error);
}

/** Sets HL/SL on one of the student's subjects (core or extra). */
export async function setSubjectLevel(subjectId: SubjectId, level: Level): Promise<void> {
  if (level !== "HL" && level !== "SL") throw new Error("Unknown level");
  if (level === "HL" && slOnly(subjectById(subjectId))) throw new Error("This subject only exists at SL");
  const uid = await requireUserId();
  const { data, error } = await (await db()).from("user_subjects").update({ level }).eq("user_id", uid).eq("subject_id", subjectId).select("subject_id");
  check(error);
  if (!data?.length) throw new Error("You don't take this subject");
}

export async function removeExtraClass(subjectId: SubjectId): Promise<void> {
  const uid = await requireUserId();
  check((await (await db()).from("user_subjects").delete().eq("user_id", uid).eq("subject_id", subjectId).eq("is_core", false)).error);
}

// ── Onboarding and first-time hints ─────────────────────────────────────

export async function needsOnboarding(): Promise<boolean> {
  return (await userRow()).diplomapro_onboarded_at === null;
}

/**
 * The rows onboarding starts from: the student's core subjects (which also
 * hold what they picked in the Hub). Never padded with guesses: with fewer
 * than six, the wizard asks them to pick the rest.
 */
export async function getOnboardingSubjects(): Promise<SubjectChoice[]> {
  const current = await getUserSubjects();
  return current
    .filter((s) => s.isCore)
    .map((s) => ({ subjectId: s.subject.id, level: s.level, ...(isCustomSubjectId(s.subject.id) ? { name: s.subject.name } : {}) }))
    .slice(0, MAX_SUBJECTS);
}

export type OnboardingAnswers = {
  examSessionId: string;
  subjects: SubjectChoice[];
  nextTest: { title: string; subjectId: SubjectId | null; kind: CalendarItemKind; date: string; hasTimer: boolean } | null;
  /** The student's IANA timezone, so the test lands at 09:00 their time. */
  timezone?: string;
};

export async function completeOnboarding(answers: OnboardingAnswers): Promise<void> {
  const a = { ...answers, subjects: answers.subjects.map((s) => ({ ...s, level: allowedLevel(subjectById(s.subjectId), s.level) })) };
  try {
    await rpc("complete_onboarding", { p: a });
  } catch (e) {
    // Before migration 20270127120000 the function takes exactly six: save those, then all of them.
    if (a.subjects.length <= MIN_SUBJECTS || !(e instanceof Error) || !e.message.includes("exactly six")) throw e;
    await rpc("complete_onboarding", { p: { ...a, subjects: a.subjects.slice(0, MIN_SUBJECTS) } });
    await setCoreSubjects(a.subjects);
  }
}

export const HINT_IDS = ["strength-map", "bro-button", "midnight", "share-set"] as const;
export type HintId = (typeof HINT_IDS)[number];

/** Whether this student has dismissed a hint (regardless of setup). */
export async function hasDismissedHint(id: HintId): Promise<boolean> {
  return ((await userRow()).dismissed_hints ?? []).includes(id);
}

/** Every tip and announcement this student has dismissed. */
export async function getDismissedHints(): Promise<string[]> {
  return (await userRow()).dismissed_hints ?? [];
}

/** Hints still to show; none while onboarding is open, so they don't stack on the wizard. */
export async function getPendingHints(): Promise<HintId[]> {
  const u = await userRow();
  if (u.diplomapro_onboarded_at === null) return [];
  return HINT_IDS.filter((id) => !(u.dismissed_hints ?? []).includes(id));
}

export async function dismissHint(id: string): Promise<void> {
  await rpc("dismiss_hint", { p_hint: id });
}

/** Home's "Getting started" checklist, derived from real data so it ticks itself off. */
export async function getGettingStarted(): Promise<GettingStarted> {
  const uid = await requireUserId();
  const sb = await db();
  const [subjects, timed, marked, saved] = await Promise.all([
    getUserSubjects(),
    getNextTimedItem(),
    // Reaching the marking/results page counts as finishing.
    sb.from("attempts").select("id", { count: "exact", head: true }).eq("user_id", uid).in("status", ["marking", "marked"]),
    sb.from("practice_sets").select("id", { count: "exact", head: true }).eq("owner_id", uid).eq("saved", true),
  ]);
  check(marked.error);
  check(saved.error);
  const now: GettingStarted = {
    pickSubjects: subjects.filter((s) => s.isCore).length >= MIN_SUBJECTS,
    addCountdownTest: timed !== null,
    finishFirstSet: (marked.count ?? 0) > 0,
    saveOrEnterCode: (saved.count ?? 0) > 0,
  };
  // Once done, a step stays done (deleting the countdown test doesn't untick it).
  const doneNow = (Object.keys(now) as (keyof GettingStarted)[]).filter((k) => now[k]);
  let ever: string[] = doneNow;
  try {
    ever = await rpc<string[]>("record_getting_started", { p_done: doneNow });
  } catch {
    // Migration 11 not run yet: fall back to what's true right now.
  }
  return {
    pickSubjects: now.pickSubjects || ever.includes("pickSubjects"),
    addCountdownTest: now.addCountdownTest || ever.includes("addCountdownTest"),
    finishFirstSet: now.finishFirstSet || ever.includes("finishFirstSet"),
    saveOrEnterCode: now.saveOrEnterCode || ever.includes("saveOrEnterCode"),
  };
}

/** Whether this student still has the picture or name every account starts with. */
export type ProfileDefaults = { defaultPhoto: boolean; defaultName: boolean; name: string };

/**
 * For the one-time "make your profile yours" tip (app/actions/viewer.ts): the
 * student still has the sign-up picture (avatars/<id>/defaultprofile.png) or
 * the name taken from their email. Only accounts from before the Welcome
 * screens, which ask for both. Null for everyone else, or when anything can't be read.
 */
const WELCOME_SINCE = "2026-12-16T13:00:00Z";
export async function getProfileDefaults(): Promise<ProfileDefaults | null> {
  try {
    const u = await userRow();
    const sb = await db();
    const { data, error } = await sb.from("users").select("email, avatar_url, created_at").eq("id", u.id).maybeSingle();
    if (error || !data) return null;
    const row = data as { email: string | null; avatar_url: string | null; created_at: string };
    if (new Date(row.created_at) >= new Date(WELCOME_SINCE)) return null;
    const name = (u.display_name ?? "").trim();
    const fromEmail = (row.email ?? "").split("@")[0].trim().toLowerCase();
    const defaultPhoto = !ownPhoto(row.avatar_url);
    const defaultName = !name || (!!fromEmail && name.toLowerCase() === fromEmail);
    if (!defaultPhoto && !defaultName) return null;
    return { defaultPhoto, defaultName, name };
  } catch {
    return null;
  }
}
