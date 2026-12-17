import "server-only";

import { createAdminClient } from "@/app/lib/supabase/admin";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { isAdmin } from "@/app/lib/admin";

// Admin → Rooms: how live rooms are used. Rounds live in rm_activities and
// stay after their room is gone; rooms themselves (rm_rooms, rm_players) are
// cleared 24 hours after they go quiet, so "open now" is all there is of them.
// Rounds only admins were in are left out (and counted, so tests don't vanish
// silently); admins never count as players.

const DAY = 86_400_000;

export const ROOM_KIND_LABEL: Record<string, string> = {
  practice: "Practice (multiple choice)",
  swap: "Practice (swap and mark)",
  flags: "Flags race",
  forty_five: "Forty-Five race",
  deadline: "Deadline",
};

export type RoundRow = {
  id: string;
  kind: string;
  subject_id: string | null;
  level: string | null;
  hard: boolean;
  topics: number;
  total: number;
  players: number;
  inSquad: boolean;
  host: string;
  started_at: string;
  minutes: number | null;
  end: string;
};

export type OpenRoom = { code: string; host: string; inSquad: boolean; phase: string; activity: string | null; here: number; joined: number; created_at: string };

export type RoomStats = {
  rounds: number;
  roundsAllTime: number;
  rooms: number;
  /** Different people who finished at least one round in range. */
  people: number;
  /** People with rounds on 2+ different days, all time. */
  returning: number;
  hosts: number;
  avgPlayers: number | null;
  biggest: number;
  squadShare: number;
  finished: number;
  stopped: number;
  abandoned: number;
  running: number;
  avgMinutes: number | null;
  adminRoundsLeftOut: number;
  byKind: { label: string; count: number }[];
  bySubject: { label: string; count: number }[];
  /** Practice rounds only: how they were set up. */
  practice: { total: number; hard: number; topics: number; hl: number; sl: number; avgQuestions: number | null };
  playersPerRound: { label: string; count: number }[];
  series: { date: string; rounds: number; people: number }[];
  topHosts: { name: string; count: number }[];
  recent: RoundRow[];
  open: OpenRoom[];
};

type Activity = {
  id: string;
  room_id: string;
  squad_id: string | null;
  host_id: string | null;
  kind: string;
  subject_id: string | null;
  settings: { level?: string; topics?: string[]; count?: number; hard?: boolean } | null;
  total: number;
  players: number;
  results: { user_id: string }[] | null;
  started_at: string;
  ended_at: string | null;
  end_reason: string | null;
};

export async function getRoomStats(days: number, subjectName: (id: string) => string): Promise<{ ok: true; data: RoomStats } | { ok: false; error: string }> {
  if (!isAdmin(await getCurrentUserId())) return { ok: false, error: "Not authorized" };
  return loadRoomStats(days, subjectName);
}

/** The numbers without the admin check: only for getRoomStats and local previews. */
export async function loadRoomStats(days: number, subjectName: (id: string) => string): Promise<{ ok: true; data: RoomStats } | { ok: false; error: string }> {
  const sb = createAdminClient();

  const all: Activity[] = [];
  for (let i = 0; ; i += 1000) {
    const { data, error } = await sb
      .from("rm_activities")
      .select("id, room_id, squad_id, host_id, kind, subject_id, settings, total, players, results, started_at, ended_at, end_reason")
      .order("started_at")
      .range(i, i + 999);
    if (error) return { ok: false, error: error.message };
    all.push(...((data ?? []) as Activity[]));
    if (!data || data.length < 1000) break;
  }
  // Admin tests: rounds nobody but an admin was in. A round an admin hosted for students stays.
  const playersOf = (r: Activity) => (r.results ?? []).map((x) => x.user_id).filter((u) => u && !isAdmin(u));
  const adminOnly = (r: Activity) => (!r.host_id || isAdmin(r.host_id)) && playersOf(r).length === 0;
  const rows = all.filter((r) => !adminOnly(r));
  const since = new Date(Date.now() - days * DAY).toISOString();
  const inRange = rows.filter((r) => r.started_at >= since);
  const adminRoundsLeftOut = all.filter((r) => r.started_at >= since && adminOnly(r)).length;

  const tally = (list: string[]) => {
    const m = new Map<string, number>();
    for (const k of list) m.set(k, (m.get(k) ?? 0) + 1);
    return [...m].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count);
  };

  // People: everyone in a round's results (stopped rounds have none).
  const people = new Set(inRange.flatMap(playersOf));
  const daysByPerson = new Map<string, Set<string>>();
  for (const r of rows) for (const u of playersOf(r)) (daysByPerson.get(u) ?? daysByPerson.set(u, new Set()).get(u)!).add(r.started_at.slice(0, 10));
  const returning = [...daysByPerson.values()].filter((s) => s.size >= 2).length;

  const played = inRange.filter((r) => playersOf(r).length > 0);
  const durations = inRange.filter((r) => r.ended_at && r.end_reason === "finished").map((r) => (Date.parse(r.ended_at!) - Date.parse(r.started_at)) / 60_000);
  const practice = inRange.filter((r) => r.kind === "practice" || r.kind === "swap");

  const buckets = [
    { label: "Alone", min: 1, max: 1 },
    { label: "2–3", min: 2, max: 3 },
    { label: "4–6", min: 4, max: 6 },
    { label: "7–12", min: 7, max: 12 },
    { label: "13–20", min: 13, max: 99 },
  ];

  const series = Array.from({ length: days }, (_, i) => {
    const date = new Date(Date.now() - (days - 1 - i) * DAY).toISOString().slice(0, 10);
    const that = inRange.filter((r) => r.started_at.slice(0, 10) === date);
    return { date, rounds: that.length, people: new Set(that.flatMap(playersOf)).size };
  });

  // Rooms open now (cleared a day after they go quiet).
  const { data: openRooms, error: roomsError } = await sb
    .from("rm_rooms")
    .select("id, code, host_id, squad_id, phase, activity_id, created_at, updated_at")
    .order("updated_at", { ascending: false })
    .limit(50);
  if (roomsError) return { ok: false, error: roomsError.message };
  const roomIds = (openRooms ?? []).map((r) => r.id as string);
  const { data: roomPlayers } = roomIds.length
    ? await sb.from("rm_players").select("room_id, user_id, last_seen, left_at, kicked_at").in("room_id", roomIds)
    : { data: [] as { room_id: string; user_id: string; last_seen: string; left_at: string | null; kicked_at: string | null }[] };
  const actKind = new Map(all.map((a) => [a.id, a.kind]));

  // Names: hosts of the recent rounds, the top hosts and open rooms.
  const hostCount = tally(inRange.map((r) => r.host_id).filter((h): h is string => !!h));
  const recent = [...inRange].reverse().slice(0, 40);
  const nameIds = [...new Set([...hostCount.slice(0, 10).map((h) => h.label), ...recent.map((r) => r.host_id), ...(openRooms ?? []).map((r) => r.host_id)].filter(Boolean) as string[])];
  const names = new Map<string, string>();
  for (let i = 0; i < nameIds.length; i += 100) {
    const { data } = await sb.from("users").select("id, display_name").in("id", nameIds.slice(i, i + 100));
    for (const u of data ?? []) names.set(u.id as string, (u.display_name as string) || "No name");
  }
  const nameOf = (id: string | null) => (id ? (names.get(id) ?? "Deleted account") : "Deleted account");

  const fresh = Date.now() - 2 * 60_000;
  return {
    ok: true,
    data: {
      rounds: inRange.length,
      roundsAllTime: rows.length,
      rooms: new Set(inRange.map((r) => r.room_id)).size,
      people: people.size,
      returning,
      hosts: hostCount.length,
      avgPlayers: played.length ? Math.round((played.reduce((s, r) => s + playersOf(r).length, 0) / played.length) * 10) / 10 : null,
      biggest: Math.max(0, ...inRange.map((r) => playersOf(r).length)),
      squadShare: inRange.filter((r) => r.squad_id).length,
      finished: inRange.filter((r) => r.end_reason === "finished").length,
      stopped: inRange.filter((r) => r.end_reason === "stopped").length,
      abandoned: inRange.filter((r) => r.end_reason === "abandoned").length,
      running: inRange.filter((r) => !r.ended_at).length,
      avgMinutes: durations.length ? Math.round((durations.reduce((s, m) => s + m, 0) / durations.length) * 10) / 10 : null,
      adminRoundsLeftOut,
      byKind: tally(inRange.map((r) => ROOM_KIND_LABEL[r.kind] ?? r.kind)),
      bySubject: tally(practice.map((r) => (r.subject_id ? subjectName(r.subject_id) : "No subject"))),
      practice: {
        total: practice.length,
        hard: practice.filter((r) => r.settings?.hard).length,
        topics: practice.filter((r) => (r.settings?.topics?.length ?? 0) > 0).length,
        hl: practice.filter((r) => r.settings?.level === "HL").length,
        sl: practice.filter((r) => r.settings?.level === "SL").length,
        avgQuestions: practice.length ? Math.round((practice.reduce((s, r) => s + r.total, 0) / practice.length) * 10) / 10 : null,
      },
      playersPerRound: buckets.map((b) => ({ label: b.label, count: played.filter((r) => playersOf(r).length >= b.min && playersOf(r).length <= b.max).length })),
      series,
      topHosts: hostCount.slice(0, 10).map((h) => ({ name: nameOf(h.label), count: h.count })),
      recent: recent.map((r) => ({
        id: r.id,
        kind: r.kind,
        subject_id: r.subject_id,
        level: r.settings?.level ?? null,
        hard: !!r.settings?.hard,
        topics: r.settings?.topics?.length ?? 0,
        total: r.total,
        players: playersOf(r).length,
        inSquad: !!r.squad_id,
        host: nameOf(r.host_id),
        started_at: r.started_at,
        minutes: r.ended_at ? Math.max(0, Math.round((Date.parse(r.ended_at) - Date.parse(r.started_at)) / 60_000)) : null,
        end: r.end_reason ?? "running",
      })),
      open: (openRooms ?? [])
        .map((r) => {
          const ps = (roomPlayers ?? []).filter((p) => p.room_id === r.id && !p.left_at && !p.kicked_at && !isAdmin(p.user_id as string));
          return { r, ps };
        })
        .filter(({ r, ps }) => !isAdmin(r.host_id as string) || ps.length > 0)
        .map(({ r, ps }) => {
          return {
            code: r.code as string,
            host: nameOf(r.host_id as string),
            inSquad: !!r.squad_id,
            phase: r.phase as string,
            activity: r.activity_id ? (ROOM_KIND_LABEL[actKind.get(r.activity_id as string) ?? ""] ?? null) : null,
            here: ps.filter((p) => Date.parse(p.last_seen) > fresh).length,
            joined: ps.length,
            created_at: r.created_at as string,
          };
        }),
    },
  };
}
