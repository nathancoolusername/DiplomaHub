// What the reminders say. Plain functions (no server imports) so they can be
// checked on their own. Dry, short, IB: no exclamation marks, no emoji.

export type DigestItem = { title: string; kind: string | null; type: string; all_day: boolean; start_at: string };
export type DigestPayload = { tz: string; tomorrow: DigestItem[]; soon: DigestItem[] };
/** `game`: a Forty-Five or Flags streak (with the student's time zone); practice otherwise. */
export type StreakPayload = { current: number; game?: "forty_five" | "flags"; tz?: string };
export type PushMessage = { title: string; body: string; url: string; tag: string };

const clip = (s: string, n = 60) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);

function list(items: DigestItem[], max = 2): string {
  const names = items.slice(0, max).map((i) => clip(i.title, 40));
  const more = items.length - names.length;
  if (more > 0) return `${names.join(", ")} and ${more} more`;
  return names.length === 2 ? `${names[0]} and ${names[1]}` : names[0] ?? "";
}

function timeOf(item: DigestItem, tz: string): string | null {
  if (item.all_day) return null;
  try {
    return new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: tz }).format(new Date(item.start_at));
  } catch {
    return null;
  }
}

/** The evening digest: what's due tomorrow, and big things (tests, mocks, IB components) in 3 days. */
export function digestMessage(p: DigestPayload, day: string): PushMessage {
  const { tomorrow, soon } = p;
  const soonLine = soon.length ? `In 3 days: ${list(soon)}.` : "";
  let title: string;
  let body: string;
  if (tomorrow.length === 1) {
    const at = timeOf(tomorrow[0], p.tz);
    title = `Tomorrow: ${clip(tomorrow[0].title)}`;
    body = [at ? `At ${at}.` : "Still on your Hub. Not ticked off yet.", soonLine].filter(Boolean).join(" ");
  } else if (tomorrow.length > 1) {
    title = `${tomorrow.length} things due tomorrow`;
    body = [`${list(tomorrow, 3)}.`, soonLine].filter(Boolean).join(" ");
  } else {
    title = `In 3 days: ${clip(list(soon, 1))}`;
    body = soon.length > 1 ? `Also ${list(soon.slice(1))}. Enough time, if tonight counts.` : "Enough time, if tonight counts.";
  }
  return { title, body, url: "/hub", tag: `deadlines-${day}` };
}

export function streakMessage(p: StreakPayload, day: string): PushMessage {
  if (p.game) {
    // The puzzle and the sprint change at 00:00 UTC, which isn't midnight for most people.
    const at = timeOf({ title: "", kind: null, type: "", all_day: false, start_at: new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString() }, p.tz ?? "UTC");
    const [name, body, url] = p.game === "flags" ? ["Flags", "Twenty flags. Two minutes, if you know Kiribati.", "/flags"] : ["Forty-Five", "Today's puzzle is still open. Solved or not, playing it counts.", "/forty-five"];
    return { title: `Your ${p.current}-day ${name} streak ends at ${at ?? "midnight UTC"}`, body, url, tag: `streak-${day}` };
  }
  return {
    title: `Your ${p.current}-day streak ends at midnight`,
    body: "Three questions keeps it going. About five minutes.",
    url: "/practice",
    tag: `streak-${day}`,
  };
}

export const TEST_MESSAGE: PushMessage = {
  title: "Reminders are on",
  body: "This is what one looks like. The real ones come the evening before.",
  url: "/hub",
  tag: "test",
};

/** A planned squad session, in the hour before it (push_sessions_due). */
export function sessionMessage(p: { session_id: string; squad_id: string; squad: string; subject: string | null; starts_at: string; going: number; tz: string }): PushMessage {
  const at = timeOf({ title: "", kind: null, type: "", all_day: false, start_at: p.starts_at }, p.tz);
  return {
    title: `${clip(p.squad, 40)}${at ? ` at ${at}` : " soon"}`,
    body: `${p.subject ? `${p.subject}. ` : ""}${p.going > 1 ? `${p.going} of you said you'd be there.` : "You said you'd be there."}`,
    url: `/squads/${p.squad_id}`,
    tag: `session-${p.session_id}`,
  };
}

/** An announcement (lib/announcements.ts) as a notification. */
export function newsMessage(a: { id: string; title: string; body: string; href: string }): PushMessage {
  return { title: clip(a.title, 80), body: clip(a.body, 180), url: a.href.startsWith("/") ? a.href : "/", tag: a.id };
}
