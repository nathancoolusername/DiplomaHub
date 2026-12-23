// Bro looking back at the student's own earlier chats (the look_back tool).
// This half only shapes text; the reading is in lib/data/supabase/bro.ts.

export const LOOK_BACK_TOOL = {
  name: "look_back",
  description:
    "Search the student's own earlier chats with you, or read one of them. Use it when they mention something you talked about before that isn't in this chat or your memory, or when they ask you to check. Give words for a topic, dates for a time (\"last week\"), or both; neither lists their latest chats. You get short extracts with a chat id; call again with that chat_id only if the extracts aren't enough. Returns text, no card.",
  input_schema: {
    type: "object" as const,
    properties: {
      words: { type: "string", description: 'A few key words they would have used, e.g. "osmosis potato IA". Leave out filler words.' },
      from: { type: "string", description: "YYYY-MM-DD" },
      to: { type: "string", description: "YYYY-MM-DD" },
      chat_id: { type: "string", description: "Read this chat (an id from an earlier result)" },
    },
  },
};

export type PastMessage = { id: number; chat: string; title: string; role: "user" | "assistant"; content: string; at: string };

/** Up to six search words: letters and digits only, so nothing in them can change the query. */
export const searchWords = (x: unknown): string[] =>
  typeof x === "string" ? [...new Set(x.toLowerCase().slice(0, 200).split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 1))].slice(0, 6) : [];

/** Where a word starts in a text ("ia" in "my IA", not in "special"), or -1. */
const startOf = (text: string, word: string) => text.search(new RegExp(`(?<![\\p{L}\\p{N}])${word}`, "iu"));

const tidy = (s: string) => s.replace(/\s+/g, " ").trim();
function extract(content: string, words: string[], size: number): string {
  const text = tidy(content);
  if (text.length <= size) return text;
  const first = Math.min(...words.map((w) => startOf(text, w)).filter((i) => i >= 0), text.length);
  const from = first === text.length ? 0 : Math.max(0, Math.min(first - Math.round(size / 4), text.length - size));
  return `${from ? "…" : ""}${text.slice(from, from + size).trim()}${from + size < text.length ? "…" : ""}`;
}

type Day = (iso: string) => string;
const who = (m: PastMessage) => (m.role === "user" ? "Them" : "You");

/** The chats that fit the words best (most of the words, then the latest), with the best bits of each. `found` is newest first. */
export function bestMoments(found: PastMessage[], words: string[], day: Day): string | null {
  const chats = new Map<string, { hits: { m: PastMessage; n: number }[]; words: Set<string> }>();
  for (const m of found) {
    const has = words.filter((w) => startOf(m.content, w) >= 0);
    if (!has.length) continue;
    const c = chats.get(m.chat) ?? { hits: [], words: new Set<string>() };
    c.hits.push({ m, n: has.length });
    has.forEach((w) => c.words.add(w));
    chats.set(m.chat, c);
  }
  // Sorting keeps ties in order, so newer chats stay first.
  const best = [...chats.values()].sort((a, b) => b.words.size - a.words.size).slice(0, 4);
  if (!best.length) return null;
  return best
    .map(({ hits }) => {
      const top = [...hits].sort((a, b) => b.n - a.n).slice(0, 3).sort((a, b) => a.m.id - b.m.id);
      const { chat, title } = top[0].m;
      return `Chat ${chat}, "${title}", ${day(top[0].m.at)}\n${top.map(({ m }) => `${who(m)}: ${extract(m.content, words, 420)}`).join("\n")}`;
    })
    .join("\n\n");
}

/** One chat, oldest first, cut to size. */
export const wholeChat = (messages: PastMessage[], day: Day): string =>
  `"${messages[0].title}", ${day(messages[0].at)}\n${messages.map((m) => `${who(m)}: ${extract(m.content, [], 500)}`).join("\n")}`;
