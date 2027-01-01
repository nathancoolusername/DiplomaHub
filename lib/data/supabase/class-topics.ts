import "server-only";

import { classTopics } from "@/lib/catalog";
import type { SubjectId } from "@/lib/data/types";
import { check, db, requireUserId } from "./client";

// The topics a student says they've done in class (migration 20270222120000).

/** Topic codes done in class; null when they haven't been asked yet, undefined before the migration (or when it can't be read). */
export async function getClassTopics(subjectId: SubjectId): Promise<string[] | null | undefined> {
  const uid = await requireUserId();
  const { data, error } = await (await db()).from("class_topics").select("topic_codes").eq("user_id", uid).eq("subject_id", subjectId).maybeSingle();
  if (error) return undefined;
  return data ? (data.topic_codes as string[]) : null;
}

/** Saves the list, keeping only real topics of the subject. */
export async function setClassTopics(subjectId: SubjectId, codes: string[]): Promise<void> {
  const uid = await requireUserId();
  const topic_codes = classTopics(subjectId).map((t) => t.code).filter((c) => codes.includes(c));
  const { error } = await (await db())
    .from("class_topics")
    .upsert({ user_id: uid, subject_id: subjectId, topic_codes, updated_at: new Date().toISOString() }, { onConflict: "user_id,subject_id" });
  check(error);
}
