import type { Accent, Backdrop } from "@/lib/appearance";
import type { ReminderKind } from "@/app/lib/actions/push";

// Cards on Bro's replies (bro_messages.attachments, migration 45): what Bro
// did or proposes, shown as clean previews with buttons. Shared by the
// server (tools) and the chat UI, so no server-only imports.

export type SetCard = {
  type: "set";
  setId: string;
  title: string;
  subjectId: string;
  subjectName: string;
  questionCount: number;
  topics: string[];
  timed: boolean;
  /** A full mock paper (build_mock). */
  mock?: { paper: string; marks: number; minutes: number };
};

export type HubCardItem = {
  title: string;
  kind: "test" | "mock" | "deadline" | "study";
  subjectId: string | null;
  subjectName: string | null;
  /** ISO, UTC. */
  start: string;
  end: string;
  allDay: boolean;
  /** A study session for one of their practice sets: on the Hub it opens the set, and finishing the set ticks it off. */
  practiceSetId?: string | null;
  practiceSetTitle?: string | null;
};

export type HubCard = {
  type: "hub";
  /** "undone": taken back out again. */
  status: "proposed" | "added" | "undone";
  /** Bro did it at once (nothing to lose): the card offers Undo. */
  auto?: true;
  items: HubCardItem[];
  /** A named plan ("Mocks timetable", "Mock revision plan"): shown with a calendar and shareable as a Hub set code. */
  title?: string | null;
  /** The Hub items it created, once added (for the share code). */
  addedIds?: string[];
  /** The Hub set it became when added (named plans; migration 46). */
  setId?: string | null;
  /** Its Hub set share code, once made. */
  code?: string | null;
};

export type ResourcesCard = {
  type: "resources";
  items: { id: string; title: string; typeTag: string; subjectTag: string }[];
};

/** One existing Hub item as it is, or as it will be. The optional fields are only compared when set. */
export type HubItemSnapshot = {
  title: string;
  kind: HubCardItem["kind"] | null;
  start: string;
  end: string;
  allDay: boolean;
  done?: boolean;
  /** The countdown on Home. */
  timer?: boolean;
  notes?: string | null;
  subjectName?: string | null;
  /** The Hub's subject id (for applying). */
  subjectId?: string | null;
  /** Its checklist (stage labels). */
  stages?: string[];
};

/** Changes Bro makes to existing Hub items and sets: at once with Undo, or, when something would be deleted, once the student agrees. */
export type HubChangesCard = {
  type: "hub_changes";
  status: "proposed" | "applied" | "cancelled" | "undone";
  auto?: true;
  /** Once applied: the items as they were, and the sets it made. */
  undo?: { rows: Record<string, unknown>[]; madeSets: string[] };
  items: { id: string; action: "update" | "delete"; before: HubItemSnapshot; after?: HubItemSnapshot }[];
  sets: {
    /** The set's id; for "create", made when applied. */
    id: string;
    action: "rename" | "delete" | "create" | "add_items" | "remove_items";
    name: string;
    newName?: string;
    deleteItems?: boolean;
    itemCount: number;
    /** create / add_items / remove_items: which items, and their titles to show. */
    itemIds?: string[];
    itemTitles?: string[];
  }[];
};

/** A share code Bro made for a practice set, Hub item or Hub set. */
export type CodeCard = {
  type: "code";
  codeType: "practice_set" | "hub_item" | "hub_set";
  code: string;
  title: string;
  /** Hub sets: how many items it copies. */
  count?: number;
};

/** A code the student gave Bro to use. Redeemed straight away, except a Hub set, which asks keep-the-dates or start-on first. */
export type RedeemCard = {
  type: "redeem";
  code: string;
  status: "needs_choice" | "done" | "failed";
  /** needs_choice: what the Hub set holds. */
  preview?: { name: string; count: number; firstStart: string; lastEnd: string };
  /** done: what it gave, in words, and where to see it. */
  result?: { text: string; href: string };
  /** failed: why. */
  error?: string;
};

/** The reminders they can switch (/reminders); names as on that page. */
export const REMINDER_LABEL: Record<ReminderKind, string> = { deadlines: "Deadline reminders", streak: "Streak reminders", messages: "Messages", activity: "Likes and comments", news: "DiplomaHub news", email: "Study emails" };

/** One settings change: what it does when applied, and how it reads on the card. */
export type SettingsOp = (
  | { op: "theme"; value: "system" | "light" | "dark" | "midnight" }
  | { op: "exam_session"; id: string }
  | { op: "level"; subjectId: string; level: "HL" | "SL" }
  | { op: "add_class"; subjectId: string; level: "HL" | "SL" }
  | { op: "remove_class"; subjectId: string }
  | { op: "swap_core"; from: string; to: string; level: "HL" | "SL" }
  | { op: "add_core"; subjectId: string; level: "HL" | "SL" }
  | { op: "drop_core"; subjectId: string }
  | { op: "accent"; value: Accent }
  | { op: "backdrop"; value: Backdrop }
  | { op: "reminder"; kind: ReminderKind; on: boolean }
  | { op: "pro_badge"; hidden: boolean }
) & { label: string; before: string; after: string };

/** Settings changes: at once with Undo, or, when a subject would go, once the student agrees. `undo`: the changes that take them back. */
export type SettingsCard = { type: "settings"; status: "proposed" | "applied" | "cancelled" | "undone"; auto?: true; undo?: SettingsOp[]; ops: SettingsOp[] };

/** Sticky notes Bro would take off their desk: always asks first, since a note can't be brought back. */
export type NotesCard = { type: "notes"; status: "proposed" | "applied" | "cancelled"; notes: { id: string; body: string }[] };

export type BroCard = SetCard | HubCard | ResourcesCard | HubChangesCard | CodeCard | RedeemCard | SettingsCard | NotesCard;

export const HUB_KIND_LABEL: Record<HubCardItem["kind"], string> = { test: "Test", mock: "Mock", deadline: "Deadline", study: "Study" };

/** Cards read back from the database, dropping anything malformed. */
export function readCards(v: unknown): BroCard[] {
  if (!Array.isArray(v)) return [];
  return v.filter((c): c is BroCard => !!c && typeof c === "object" && (c.type === "set" || c.type === "hub" || c.type === "resources" || c.type === "hub_changes" || c.type === "code" || c.type === "redeem" || c.type === "settings" || c.type === "notes"));
}

/** Bro does these at once. Anything that deletes, or drops a subject, waits for a yes. */
export function safeAtOnce(c: BroCard): boolean {
  if (c.type === "hub") return true;
  if (c.type === "hub_changes") return !c.items.some((i) => i.action === "delete") && !c.sets.some((s) => s.action === "delete");
  if (c.type === "settings") return !c.ops.some((o) => o.op === "swap_core" || o.op === "drop_core" || o.op === "remove_class");
  return false;
}

export const isWaiting = (c: BroCard): boolean => ("status" in c && c.status === "proposed") || (c.type === "redeem" && c.status === "needs_choice");

export function canUndo(c: BroCard): boolean {
  // A plan that's been shared stays: friends have its code.
  if (c.type === "hub") return c.status === "added" && !!c.addedIds?.length && !c.code;
  if (c.type === "hub_changes") return c.status === "applied" && !!c.undo;
  return c.type === "settings" && c.status === "applied" && !!c.undo?.length;
}

/** A card in one line, for Bro. */
export function cardLine(c: BroCard): string {
  const some = (xs: string[]) => xs.slice(0, 6).join(", ") + (xs.length > 6 ? ` and ${xs.length - 6} more` : "");
  if (c.type === "hub") return `add to the Hub: ${c.title ? `"${c.title}": ` : ""}${some(c.items.map((i) => i.title))}`;
  if (c.type === "hub_changes") return some([...c.items.map((i) => `${i.action === "delete" ? "delete" : "change"} "${i.before.title}"`), ...c.sets.map((s) => `${s.action.replace("_", " ")} set "${s.name}"${s.deleteItems ? " and its items" : ""}`)]);
  if (c.type === "settings") return some(c.ops.map((o) => `${o.label}: ${o.before} → ${o.after}`));
  if (c.type === "notes") return `delete ${c.notes.length === 1 ? "the sticky note" : "the sticky notes"} ${some(c.notes.map((n) => `"${n.body.replace(/\s+/g, " ").slice(0, 60)}"`))}`;
  if (c.type === "redeem") return `copy the Hub set "${c.preview?.name ?? c.code}": keep its dates, or start it on a day they pick`;
  return c.type;
}

/** What Bro is told about a change he asked for: done at once, or waiting. `extra`: the tool's own details. */
export function changeNote(c: BroCard, extra: string, failed?: string): string {
  if (failed) return `It didn't all go through: ${failed} Tell them.`;
  if (isWaiting(c)) return `Not done yet: it needs their OK (${cardLine(c)}). It's a card on their screen: they can tap it or just tell you yes, and then you use settle_card. Ask in a few words, naming what goes. ${extra}`.trim();
  const ids = c.type === "hub" ? ` Hub ids: ${(c.addedIds ?? []).join(", ")}.` : "";
  return `Done, it's already in place (${cardLine(c)}). The card shows it with an Undo for a few seconds. Say what you did in a few words; don't ask them to tap or confirm anything. ${extra}${ids}`.trim();
}

export const SETTLE_TOOL = {
  name: "settle_card",
  description:
    "Answer a card from one of your earlier replies for the student, by its ref from the list of cards sent with their message: \"apply\" when they clearly say yes to a card that's waiting (it counts as the tap), \"cancel\" when they say no, \"undo\" to take back a change you made. For a Hub set code waiting for dates, apply keeps the original dates, or give start_on.",
  input_schema: {
    type: "object" as const,
    properties: {
      card: { type: "string", description: "The ref, like 123:0" },
      do: { type: "string", enum: ["apply", "cancel", "undo"] },
      start_on: { type: "string", description: "Hub set codes only: the first day, YYYY-MM-DD" },
    },
    required: ["card", "do"],
  },
};
