"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { RoomBro } from "@/components/room/RoomBro";
import { RoomView } from "@/components/room/RoomView";
import type { ChatMessage, Reaction } from "@/lib/deadline/types";
import { topicTree } from "@/lib/catalog";
import type { Person, Phase, RawQuestion, RoomActions, RoomState, SubjectOption } from "@/lib/room/types";

// Dev-only: a small stand-in for the database. Made-up questions.
export const NAMES = ["Nathan", "Maya", "Leo", "Sofia", "Omar", "Ines", "Jonas", "Priya", "Theodora Papadopoulou", "Amara", "Luca", "Noor", "Elif", "Hugo", "Yuki", "Sara", "Finn", "Zoe", "Ravi", "Clara"];
const t = (i: number) => topicTree("biology").flatMap((x) => x.subtopics)[i * 3]?.code ?? "";
const opts = (...o: string[]) => o.map((text_md, i) => ({ key: "ABCD"[i], text_md }));
const QUESTIONS: (RawQuestion & { correct: string; why: string })[] = [
  { id: "1", subject_id: "biology", subtopic_code: t(1), marks: 1, stem_md: "An enzyme-controlled reaction is running with the enzyme **fully saturated** with substrate.", parts: [{ label: "", marks: 1, text_md: "Which change would increase the rate of reaction?" }], options: opts("Adding more substrate", "Adding more enzyme", "Adding a competitive inhibitor", "Lowering the temperature"), correct: "B", why: "Every active site is already occupied, so more substrate has nowhere to bind. Only more enzyme gives more active sites." },
  { id: "2", subject_id: "biology", subtopic_code: t(2), marks: 1, stem_md: "The table shows the percentage change in mass of potato cylinders left in sucrose solutions for one hour.\n\n| Concentration / mol dm$^{-3}$ | 0.0 | 0.2 | 0.4 | 0.6 | 0.8 |\n|---|---|---|---|---|---|\n| Change in mass / % | +12.4 | +4.1 | −5.8 | −11.9 | −16.3 |\n\nA student plots the results and draws a line of best fit to estimate the osmolarity of the potato tissue, then repeats the experiment at a higher temperature.",
    parts: [{ label: "", marks: 1, text_md: "Which is the best estimate of the sucrose concentration that is isotonic with the tissue, and what happens to the cells in the 0.8 mol dm$^{-3}$ solution?" }], options: opts("About 0.28 mol dm$^{-3}$; the cells lose water by osmosis and become plasmolysed", "About 0.28 mol dm$^{-3}$; the cells gain water by osmosis and become turgid", "About 0.40 mol dm$^{-3}$; sucrose enters the cells by active transport", "About 0.80 mol dm$^{-3}$; there is no net movement of water"),
    figures: [{ alt: "Axes with a falling line", svg: '<svg viewBox="0 0 320 170"><line x1="40" y1="10" x2="40" y2="150" stroke="currentColor"/><line x1="40" y1="75" x2="310" y2="75" stroke="currentColor"/><polyline points="40,20 105,55 170,95 235,120 300,140" fill="none" stroke="currentColor" stroke-width="2"/><text x="175" y="166" font-size="12" text-anchor="middle" fill="currentColor">Concentration</text></svg>' }], correct: "A", why: "The line crosses 0% between 0.2 and 0.4:\n\n$$0.2 + 0.2 \\times \\frac{4.1}{4.1 + 5.8} \\approx 0.28$$\n\nAt 0.8 the solution is hypertonic, so water leaves and the membrane pulls away from the wall." },
  { id: "3", subject_id: "biology", subtopic_code: t(3), marks: 1, stem_md: "", parts: [{ label: "", marks: 1, text_md: "Which structure is found in both prokaryotic and eukaryotic cells?" }], options: opts("Nucleolus", "Mitochondrion", "Ribosome", "Golgi apparatus"), correct: "C", why: "Both make proteins, so both need ribosomes (70S in prokaryotes, 80S in eukaryotic cytoplasm)." },
];
export const NO_ACTIVITY: Pick<RoomActions, "write" | "markPaper" | "take" | "reportSwap" | "flag" | "guess"> = {
  write: async () => ({ ok: true }), markPaper: async () => ({ ok: true }), take: async () => ({ ok: true }), reportSwap: async () => ({ ok: true }), flag: async () => ({ ok: true }), guess: async () => ({ ok: true }),
};
const iso = (ms = Date.now()) => new Date(ms).toISOString();
const ME = "p0";

type Engine = { phase: Phase; pos: number; opened: number; closed: number; seconds: number; players: Person[]; answers: Record<string, string>; right: Record<string, number>; done: Record<string, number>; total: number; version: number; squad: { id: string; name: string } | null; hostId: string; subject: string };

export function RoomPreview({ n, phase, host, guest, at }: { n: number; phase?: string; host: boolean; guest: boolean; at: number }) {
  const [e, setE] = useState<Engine | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const ref = useRef<Engine | null>(null);
  useEffect(() => { ref.current = e; }, [e]);

  const people = (): Person[] => NAMES.slice(0, n).map((name, i) => ({ user_id: `p${i}`, name, avatar_url: null, guest: i % 7 === 5 || (i === 0 && guest), score: 0, muted: false, here: i !== 6, answered: false }));
  const open = (s: Engine, pos: number): Engine => ({ ...s, phase: "question", pos, opened: Date.now(), answers: {}, players: s.players.map((p) => ({ ...p, answered: false })), version: s.version + 1 });
  const close = (s: Engine): Engine => {
    const q = QUESTIONS[s.pos % 3], right = { ...s.right }, done = { ...s.done };
    for (const [u, c] of Object.entries(s.answers)) { done[u] = (done[u] ?? 0) + 1; if (c === q.correct) right[u] = (right[u] ?? 0) + 1; }
    return { ...s, phase: "answer", closed: Date.now(), right, done, version: s.version + 1 };
  };
  const ranked = (s: Engine) => Object.entries(s.right).sort((a, b) => b[1] - a[1]);
  const finish = (s: Engine): Engine => {
    const order = ranked(s).map(([u]) => u);
    return { ...s, phase: "results", version: s.version + 1, players: s.players.map((p) => ({ ...p, score: p.score + (s.done[p.user_id] ? [5, 3, 2][order.indexOf(p.user_id)] ?? 1 : 0) })) };
  };
  const everyone = (s: Engine): Engine => ({ ...s, answers: Object.fromEntries(s.players.filter((p) => p.here).map((p, i) => [p.user_id, i % 3 === 2 ? "ACD"[i % 2] : QUESTIONS[s.pos % 3].correct])), players: s.players.map((p) => ({ ...p, answered: p.here })) });

  // Starts in the browser only (clocks and random bots), in the phase the link asks for.
  useEffect(() => {
    let s: Engine = { phase: "lobby", pos: 0, opened: 0, closed: 0, seconds: 60, players: people(), answers: {}, right: {}, done: {}, total: 10, version: 1, squad: null, hostId: host ? ME : "p1", subject: "biology" };
    if (phase && phase !== "lobby") s = open(s, at);
    if (phase === "answer" || phase === "results") s = close(everyone(s));
    if (phase === "results") s = finish(s);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one client-only start
    setE(s);
    setMessages(n > 1 ? [{ id: "m1", user_id: "p1", body: "ok who's doing paper 1 in may", created_at: iso() }, { id: "m2", user_id: "p2", body: "not me, I'm in denial", created_at: iso() }] : []);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the link decides, once
  }, []);

  // Bots answer one by one; the question closes when everyone here has, or on time.
  useEffect(() => {
    const t = setInterval(() => {
      const s = ref.current;
      if (!s || s.phase !== "question" || phase === "question") return;
      const left = s.players.filter((p) => p.here && !p.answered && p.user_id !== ME);
      if (left.length && Math.random() < 0.6) {
        const p = left[Math.floor(Math.random() * left.length)];
        const q = QUESTIONS[s.pos % 3];
        setE({ ...s, answers: { ...s.answers, [p.user_id]: Math.random() < 0.6 ? q.correct : "ABCD"[Math.floor(Math.random() * 4)] }, players: s.players.map((x) => (x === p ? { ...x, answered: true } : x)), version: s.version + 1 });
      } else if (s.players.every((p) => !p.here || p.answered) || Date.now() > s.opened + s.seconds * 1000) setE(close(s));
    }, 600);
    return () => clearInterval(t);
  }, [phase]);

  const actions: RoomActions = useMemo(() => {
    const set = (f: (s: Engine) => Engine) => { if (ref.current) setE(f(ref.current)); return Promise.resolve({ ok: true }); };
    return {
      menu: async () => { const all = ["biology", "chemistry", "physics", "math_aa", "economics", "ess"].filter((id) => topicTree(id).length).map((id): SubjectOption => ({ subject_id: id, topics: topicTree(id).map((x, i) => ({ code: x.code, sl: 40 + i, hl: 60 + i, sl_hard: i === 1 ? 0 : 7, hl_hard: 12, subs: x.subtopics.map((s, j) => ({ code: s.code, sl: j === 2 ? 0 : 8, hl: 12, sl_hard: i === 1 ? 0 : j % 3, hl_hard: 1 + (j % 3) })) })) })); return { practice: all.slice(0, 4), swap: [all[0], ...all.slice(4)] }; },
      start: (x) => x.kind !== "practice" ? (window.location.search = `?act=${x.kind}&n=${ref.current?.players.length ?? 12}`, Promise.resolve({ ok: true })) : set((s) => open({ ...s, total: x.count, right: {}, done: {}, subject: x.subject }, 0)),
      answer: (_, c) => set((s) => ({ ...s, answers: { ...s.answers, [ME]: c }, players: s.players.map((p) => (p.user_id === ME ? { ...p, answered: true } : p)), version: s.version + 1 })),
      next: () => set((s) => (s.phase === "question" ? close(s) : s.pos + 1 >= s.total ? finish(s) : open(s, s.pos + 1))),
      stop: () => set((s) => finish(s.phase === "question" ? close(s) : s)),
      toLobby: () => set((s) => ({ ...s, phase: "lobby", version: s.version + 1 })),
      leave: async () => { window.location.href = "/room"; },
      sendChat: async (body) => { setMessages((m) => [...m, { id: String(Math.random()), user_id: ME, body, created_at: iso() }]); return { ok: true }; },
      react: async (emoji) => { const r = { id: String(Math.random()), user_id: ME, emoji }; setReactions((x) => [...x, r]); setTimeout(() => setReactions((x) => x.filter((y) => y !== r)), 2000); },
      report: async () => {},
      mute: async (u, muted) => { await set((s) => ({ ...s, players: s.players.map((p) => (p.user_id === u ? { ...p, muted } : p)) })); },
      kick: (u) => set((s) => ({ ...s, players: s.players.filter((p) => p.user_id !== u) })),
      saveSquad: (name) => set((s) => ({ ...s, squad: { id: "x", name } })),
      joinSquad: async () => ({ ok: true }),
      ...NO_ACTIVITY,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the engine lives in a ref
  }, []);

  if (!e) return null;
  const q = QUESTIONS[e.pos % 3];
  const order = ranked(e);
  const votes: Record<string, number> = {};
  for (const c of Object.values(e.answers)) votes[c] = (votes[c] ?? 0) + 1;
  const name = (u: string) => e.players.find((p) => p.user_id === u)?.name ?? "Someone";
  const state: RoomState = {
    ok: true, server_now: iso(e.opened), me: ME, me_guest: guest, in_squad: !!e.squad,
    room: { id: "r", code: "K7MP", host_id: e.hostId, phase: e.phase, version: e.version, squad: e.squad, saved: !!e.squad },
    players: e.players,
    activity: e.phase === "lobby" ? null : {
      id: "a", kind: "practice", subject_id: e.subject, level: "SL", total: e.total, position: e.pos, seconds: e.seconds, opened_at: iso(e.opened), closed_at: iso(e.closed),
      podium: order.slice(0, 3).map(([u, correct], i) => ({ user_id: u, name: name(u), avatar_url: null, correct, answered: e.done[u], place: i + 1, gained: [5, 3, 2][i] })),
      hardest: [{ subtopic_code: t(2), right: 4, answers: 11 }, { subtopic_code: t(3), right: 6, answers: 12 }],
    },
    question: q,
    mine: e.answers[ME] ? { choice: e.answers[ME], correct: e.phase === "answer" ? e.answers[ME] === q.correct : null } : null,
    answer: e.phase === "answer" ? { correct_option: q.correct, worked_solution_md: q.why, votes } : undefined,
    my_result: e.done[ME] ? { correct: e.right[ME] ?? 0, answered: e.done[ME], place: 1, gained: 5, attempt_id: guest ? null : "demo" } : null,
  };
  return (
    <>
      <RoomView state={state} offset={0} messages={messages} reactions={reactions} actions={actions} mySubjects={["physics"]} />
      <RoomBro state={state} isPro={false} />
    </>
  );
}
