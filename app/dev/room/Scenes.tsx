"use client";

import { useEffect, useRef, useState } from "react";
import { RoomBro } from "@/components/room/RoomBro";
import { RoomView } from "@/components/room/RoomView";
import { COUNTRIES } from "@/lib/flags/countries";
import type { Activity, Kind, Person, Phase, RaceGroup, RoomActions, RoomState } from "@/lib/room/types";
import { NAMES, NO_ACTIVITY } from "./Preview";

// Dev-only: one screen each for the activities that aren't a practice round
// (/dev/room?act=swap&phase=mark, act=flags, act=forty_five, act=deadline&phase=final…).
// The others move a little; nothing is checked the way the database checks it.
const iso = (ms = Date.now()) => new Date(ms).toISOString();
const GROUPS: Omit<RaceGroup, "found">[] = [
  { difficulty: 1, label: "Parts of a plant cell", words: ["Vacuole", "Cell wall", "Chloroplast", "Nucleus"], explanation: "All four are seen with a light microscope." },
  { difficulty: 2, label: "Market structures", words: ["Monopoly", "Oligopoly", "Duopoly", "Monopsony"], explanation: "How many firms sell, or buy." },
  { difficulty: 3, label: "Ways of showing data", words: ["Histogram", "Box plot", "Scatter", "Ogive"], explanation: "An ogive is a cumulative frequency curve." },
  { difficulty: 4, label: "___ theory", words: ["String", "Game", "Set", "Big Bang"], explanation: "Four theories." },
];
const QUESTION = {
  id: "s1", subject_id: "biology", subtopic_code: "", marks: 5, stem_md: "A student measured the rate of photosynthesis of an aquatic plant at different light intensities.", options: null,
  parts: [{ label: "a", marks: 2, text_md: "State **two** variables, other than light intensity, that should be controlled." }, { label: "b", marks: 3, text_md: "Explain why the rate stops rising at high light intensity." }],
};
const MARKSCHEME = {
  question_id: "s1", worked_solution_md: null,
  markscheme: [
    { label: "a", answer_md: "Temperature and carbon dioxide concentration.", markscheme_md: "Award [1] for each, up to [2 max].", mark_points: [{ text: "temperature", marks: 1, code: "A1" }, { text: "carbon dioxide concentration", marks: 1, code: "A1" }] },
    { label: "b", answer_md: "Another factor becomes limiting.", markscheme_md: "", mark_points: [{ text: "another factor is limiting", marks: 1, code: "A1" }, { text: "such as carbon dioxide concentration or temperature", marks: 1, code: "A1" }, { text: "all light-dependent reactions are already at their fastest", marks: 1, code: "A1" }] },
  ],
} as unknown as NonNullable<RoomState["markscheme"]>;
const BODY = { a: "temperature, and the same plant every time", b: "because something else is limiting it, like CO2.\nso more light doesnt help" };
const FIRST: Record<Kind, Phase> = { practice: "question", swap: "write", flags: "race", forty_five: "race", deadline: "tables" };

export function RoomScene({ kind, phase = FIRST[kind], n, host, guest }: { kind: Kind; phase?: Phase; n: number; host: boolean; guest: boolean }) {
  const [state, setState] = useState<RoomState | null>(null);
  const latest = useRef<RoomState | null>(null);
  useEffect(() => { latest.current = state; }, [state]);

  useEffect(() => {
    const race = phase === "race", now = Date.now();
    const people: Person[] = NAMES.slice(0, n).map((name, i) => ({ user_id: `p${i}`, name, avatar_url: null, guest: i % 7 === 5, score: phase === "results" ? 5 - (i % 5) : 0, muted: false, here: i !== 6, answered: phase !== "results" && !race && i % 3 === 1, n: race ? 0 : null, place: null, table: null }));
    const count = n <= 8 ? 1 : n <= 12 ? 3 : n <= 16 ? 4 : 5;
    const tables = Array.from({ length: count }, (_, t) => ({ round: 1 as const, n: t + 1, players: people.filter((_, i) => i % count === t).map((p) => p.user_id), dealt: phase === "final" || phase === "results", ended: phase === "final" || phase === "results", winner_id: phase === "final" || phase === "results" ? `p${t}` : null }));
    const all = phase === "final" || phase === "results" ? [...tables, ...(count > 1 ? [{ round: 2 as const, n: 1, players: tables.map((t) => t.winner_id!), dealt: phase === "results", ended: phase === "results", winner_id: phase === "results" ? "p0" : null }] : [])] : tables;
    const seconds = { write: 300, mark: 150, review: 180, race: kind === "flags" ? 180 : 240 }[phase as string] ?? 480;
    const at = race ? now + 5000 : kind === "deadline" ? now + 20_000 : now;
    const worth = { practice: [8, 10], swap: [4, 5], flags: [20, 20], forty_five: [4, 4], deadline: [12, 0] }[kind];
    const activity: Activity = {
      id: "a", kind, subject_id: kind === "swap" ? "biology" : null, level: kind === "swap" ? "SL" : null, total: kind === "swap" ? 2 : 1, position: 0, seconds, opened_at: iso(), closed_at: null, phase_at: iso(at), phase_ends: iso(at + seconds * 1000), hardest: null,
      podium: kind === "swap" ? null : [0, 1, 2].slice(0, n).map((i) => ({ user_id: `p${i + 1}`, name: NAMES[i + 1], avatar_url: null, correct: worth[0] - i, answered: worth[1], ms: kind === "flags" || kind === "forty_five" ? (i < 2 ? 61_000 + i * 8000 : null) : null, place: i + 1, gained: [5, 3, 2][i] })),
      missed: kind === "swap" ? [{ text: "all light-dependent reactions are already at their fastest", got: 2, answers: 11 }] : null, written: kind === "swap" ? n - 1 : null, tables: kind === "deadline" ? all : null,
    };
    const codes = COUNTRIES.filter((_, i) => i % 9 === 2).slice(0, 20).map((c) => c.code);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one client-only start
    setState({
      ok: true, server_now: iso(), me: "p0", me_guest: guest, in_squad: false, players: people, activity,
      room: { id: "r", code: "K7MP", host_id: host ? "p0" : "p1", phase, version: 1, squad: null, saved: false },
      question: kind === "swap" ? QUESTION : undefined, markscheme: kind === "swap" && phase !== "write" ? MARKSCHEME : undefined,
      paper: kind === "swap" ? { id: "mine", body: phase === "write" ? {} : BODY, done: phase !== "write", taken: null, marks: phase === "review" ? [{ id: "k", ticked: { a: [0], b: [0, 1] }, comment: "say what limits it before you say it's limited", own: false }] : null } : null,
      to_mark: phase === "mark" ? { id: "theirs", body: { a: BODY.a, b: BODY.b }, ticked: {}, comment: null, done: false, own: false } : null,
      flags: kind === "flags" ? { codes, named: phase === "results" ? codes.slice(0, 14) : [] } : undefined,
      puzzle: kind === "forty_five" ? { number: 32, words: GROUPS.flatMap((g) => g.words).sort(), knew: false, locked_until: null, groups: phase === "results" ? GROUPS.map((g, i) => ({ ...g, found: i < 3 })) : [] } : undefined,
      my_result: phase === "results" ? { correct: kind === "swap" ? 7 : 14, answered: kind === "swap" ? 10 : 20, place: kind === "swap" ? 999 : 6, gained: 2, marked: 2, attempt_id: null } : null,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the link decides, once
  }, []);

  // The others hand in, or get further along the race.
  useEffect(() => {
    const t = setInterval(() => {
      const s = latest.current;
      if (!s?.activity || s.room.phase === "results" || Date.now() < Date.parse(s.activity.phase_at!)) return;
      const left = s.players.filter((p) => p.here && !p.answered && p.user_id !== "p0");
      const one = left[Math.floor(Math.random() * left.length)];
      if (!one || s.room.phase === "tables" || s.room.phase === "final") return;
      const top = s.activity.kind === "flags" ? 20 : 4, placed = s.players.filter((p) => p.place).length;
      setState({ ...s, players: s.players.map((p) => { if (p !== one) return p; if (s.room.phase !== "race") return { ...p, answered: true }; const k = (p.n ?? 0) + 1; return { ...p, n: k, answered: k >= top, place: k >= top ? placed + 1 : null }; }) });
    }, kind === "flags" ? 250 : 1600);
    return () => clearInterval(t);
  }, [kind]);

  if (!state) return null;
  const set = (f: (s: RoomState) => RoomState) => { if (latest.current) { latest.current = f(latest.current); setState(latest.current); } return Promise.resolve({ ok: true }); };
  const go = (p: string) => { window.location.search = `?act=${kind}&phase=${p}&n=${n}${host ? "" : "&host=0"}`; return Promise.resolve({ ok: true }); };
  const did = (p: Person, d: boolean) => (p.user_id === "p0" ? { ...p, answered: d } : p);
  const actions: RoomActions = {
    ...NO_ACTIVITY,
    menu: async () => null, start: async () => ({ ok: true }), answer: async () => ({ ok: true }),
    next: () => go(phase === "write" ? "mark" : phase === "mark" ? "review" : "results"), stop: () => go("results"), toLobby: async () => { window.location.search = `?n=${n}`; return { ok: true }; },
    saveSquad: async () => ({ ok: true }), joinSquad: async () => ({ ok: true }), leave: async () => { window.location.href = "/room"; },
    sendChat: async () => ({ ok: true }), react: async () => {}, report: async () => {}, mute: async () => {}, kick: async () => ({ ok: true }),
    write: (_, body, done) => set((s) => ({ ...s, paper: { ...s.paper!, body, done }, players: s.players.map((p) => did(p, done)) })),
    markPaper: (_, ticked, comment, done) => set((s) => ({ ...s, to_mark: { ...s.to_mark!, ticked, comment, done }, players: s.players.map((p) => did(p, done)) })),
    take: (taken) => set((s) => ({ ...s, paper: { ...s.paper!, taken }, players: s.players.map((p) => did(p, true)) })),
    flag: (code) => set((s) => { const named = [...s.flags!.named, code]; return { ...s, flags: { ...s.flags!, named }, players: s.players.map((p) => (p.user_id === "p0" ? { ...p, n: named.length, answered: named.length >= 20, place: named.length >= 20 ? s.players.filter((x) => x.place).length + 1 : null } : p)) }; }),
    guess: async (words) => {
      const g = GROUPS.find((x) => words.every((w) => x.words.includes(w)));
      if (!g) return { ok: true, result: GROUPS.some((x) => words.filter((w) => x.words.includes(w)).length === 3) ? "one_away" : "wrong", locked_until: iso(Date.now() + 10_000) };
      await set((s) => { const groups = [...s.puzzle!.groups, { ...g, explanation: null, found: true }]; return { ...s, puzzle: { ...s.puzzle!, groups }, players: s.players.map((p) => (p.user_id === "p0" ? { ...p, n: groups.length, answered: groups.length === 4, place: groups.length === 4 ? s.players.filter((x) => x.place).length + 1 : null } : p)) }; });
      return { ok: true, result: "correct" };
    },
  };
  return (
    <>
      <RoomView state={state} offset={0} messages={[]} reactions={[]} actions={actions} />
      <RoomBro state={state} isPro={false} />
    </>
  );
}
