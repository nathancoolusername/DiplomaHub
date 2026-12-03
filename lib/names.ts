// Display names (accounts and guests). Shared by the signup, profile and guest
// forms (for a clear message) and mirrored in SQL: public.is_blocked_name and
// public.name_problem (migration 20270104120000_moderation.sql), which the
// users trigger enforces for every write path.
//
// Two checks:
//   · words: lib/moderation.ts at the "name" level (slurs, sexual words,
//     swearing). Enforced on every write, signup included.
//   · junk: keyboard mash, mostly numbers, too long. Enforced only when a
//     person picks or changes a name, never on account creation, because
//     Google sign-ups get their email prefix (kehaoren2010) as a name.

import { foldText, isBlockedText } from "./moderation.ts";

export const NAME_MAX = 32;

export { foldText as foldName };

export function isBlockedName(name: string): boolean {
  return isBlockedText(name, "name");
}

/** Why a typed name can't be used as is, or null when it's fine. Words first. */
export function nameProblem(name: string): string | null {
  const n = name.trim();
  if (isBlockedName(n)) return BLOCKED_NAME_MESSAGE;
  if (n.length > NAME_MAX) return `Keep your name under ${NAME_MAX + 1} characters.`;
  if (isJunkName(n)) return JUNK_NAME_MESSAGE;
  return null;
}

// Mirrored in SQL by public.is_junk_name. ASCII only on purpose (Postgres
// character classes depend on the server locale): names in other scripts
// (엥, 李) are never junk.
const SYMBOLS = /[\s!-/:-@[-`{-~]/g;
export function isJunkName(name: string): boolean {
  const n = name.trim().toLowerCase();
  const digits = (n.match(/[0-9]/g) ?? []).length;
  const rest = n.replace(SYMBOLS, "").replace(/[0-9]/g, "").length; // letters, any script
  if (rest < 1) return true; // "6387", "!!"
  if (digits > 4 && digits >= rest) return true; // "8723h8ryb87hrg7h3"
  if (/(.)\1{4}/.test(n.replace(/\s/g, ""))) return true; // "zzzzz"
  if (/[bcdfghjklmnpqrstvwxz]{7}/.test(n.replace(/[^a-z]/g, ""))) return true; // "sdfghjkl"
  return false;
}

export const BLOCKED_NAME_MESSAGE = "That name isn't allowed. Pick a different one.";
export const JUNK_NAME_MESSAGE = "Pick a name people can read: not a keyboard mash or mostly numbers.";
