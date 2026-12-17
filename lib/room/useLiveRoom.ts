"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/app/lib/supabase/client";
import { clockOffset } from "@/lib/deadline/clock";
import type { ChatMessage, Reaction } from "@/lib/deadline/types";
import { AUTO_NEXT_MS, GRACE_MS, WRITE_GRACE_MS, type GuessResult, type Menu, type RoomActions, type RoomSnapshot, type RoomState } from "./types";

// A live room, straight from the browser to Supabase (as lib/deadline/useRoom):
//  - the room's private channel (rm:{id}) sends what everyone may see; when the
//    question or the phase changes, each browser fetches its own full state;
//  - when a clock runs out, rm_tick asks the server to move on;
//  - a slow poll keeps you counted as "here" and covers anything missed.

const POLL_LIVE_MS = 20_000;
const POLL_DOWN_MS = 3_000;
const BUBBLE_MS = 2_000;

/** Which moment this is: when it changes, the player's own parts are out of date. */
const momentOf = (s: RoomSnapshot) => {
  const tables = (s.activity?.tables ?? []).map((t) => (t.ended ? "e" : t.dealt ? "d" : "-")).join("");
  return `${s.room.phase}:${s.activity?.id ?? ""}:${s.activity?.position ?? ""}:${s.room.squad?.id ?? ""}:${tables}`;
};

/** When the server will move this phase on by itself (server time, ms), or null. */
function dueAt(s: RoomSnapshot): number | null {
  const { phase } = s.room, a = s.activity;
  if (!a) return null;
  if (phase === "question") return a.opened_at ? Date.parse(a.opened_at) + (a.seconds ?? 0) * 1000 + GRACE_MS : null;
  if (phase === "answer") return a.closed_at ? Date.parse(a.closed_at) + AUTO_NEXT_MS : null;
  // Deadline tables drawn but not started: they start at phase_at.
  if ((phase === "tables" || phase === "final") && a.phase_at && a.tables?.some((t) => !t.dealt && !t.ended)) return Date.parse(a.phase_at);
  if (!a.phase_ends || phase === "results" || phase === "lobby") return null;
  return Date.parse(a.phase_ends) + (phase === "write" || phase === "mark" ? WRITE_GRACE_MS : phase === "review" ? 0 : GRACE_MS);
}

export function useLiveRoom(code: string, initial: RoomState) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [offset, setOffset] = useState(() => clockOffset(initial.server_now));
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [gone, setGone] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const ref = useRef(state);
  useEffect(() => { ref.current = state; }, [state]);
  const roomId = state.room.id;

  // One fetch at a time; a change during a fetch fetches once more.
  const inFlight = useRef(false);
  const again = useRef(false);
  const refetch = useCallback(async () => {
    if (inFlight.current) { again.current = true; return; }
    inFlight.current = true;
    try {
      do {
        again.current = false;
        const sent = Date.now();
        const { data, error } = await supabase.rpc("rm_state", { p_code: code });
        if (error) continue;
        const r = data as RoomState | { ok: false; reason: string };
        if (!r.ok) { setGone(r.reason); return; }
        setOffset(clockOffset(r.server_now, (sent + Date.now()) / 2));
        setState((old) => (r.room.version >= old.room.version ? r : old));
      } while (again.current);
    } finally {
      inFlight.current = false;
    }
  }, [supabase, code]);

  const loadMessages = useCallback(async () => {
    const { data } = await supabase.rpc("rm_get_messages", { p_room: roomId });
    if (Array.isArray(data)) setMessages(data as ChatMessage[]);
  }, [supabase, roomId]);

  const tick = useCallback(async () => {
    const { data } = await supabase.rpc("rm_tick", { p_room: roomId });
    return !!(data as { fired?: boolean } | null)?.fired;
  }, [supabase, roomId]);

  // ── The room's private channel.
  useEffect(() => {
    let channel: RealtimeChannel | null = null;
    let cancelled = false;
    (async () => {
      await supabase.realtime.setAuth();
      if (cancelled) return;
      channel = supabase.channel(`rm:${roomId}`, { config: { private: true } })
        .on("broadcast", { event: "state" }, ({ payload }) => {
          const next = payload as RoomSnapshot;
          const old = ref.current;
          if (!next?.ok || next.room.version < old.room.version) return;
          // Same question, same phase: only the seats changed. Otherwise get your own view of it.
          if (momentOf(next) !== momentOf(old) || !next.players.some((p) => p.user_id === old.me)) return void refetch();
          setState((cur) => (momentOf(next) === momentOf(cur) && next.room.version >= cur.room.version ? { ...cur, ...next } : cur));
        })
        // A Deadline table finished: whoever gets there first moves the room on.
        .on("broadcast", { event: "nudge" }, () => { setTimeout(() => void tick().then(refetch), Math.random() * 600); })
        .on("broadcast", { event: "chat" }, ({ payload }) => {
          const m = payload as ChatMessage;
          setMessages((ms) => (ms.some((x) => x.id === m.id) ? ms : [...ms, m].slice(-200)));
        })
        .on("broadcast", { event: "hide" }, ({ payload }) => setMessages((ms) => ms.filter((m) => m.id !== (payload as { id: string }).id)))
        .on("broadcast", { event: "react" }, ({ payload }) => {
          const reaction = { id: `${Date.now()}-${Math.random()}`, ...(payload as { user_id: string; emoji: string }) };
          setReactions((rs) => [...rs.slice(-40), reaction]);
          setTimeout(() => setReactions((rs) => rs.filter((x) => x.id !== reaction.id)), BUBBLE_MS);
        })
        .subscribe((status) => {
          const up = status === "SUBSCRIBED";
          setLive(up);
          if (up) { void refetch(); void loadMessages(); }
        });
    })();
    return () => { cancelled = true; if (channel) void supabase.removeChannel(channel); };
  }, [supabase, roomId, refetch, loadMessages, tick]);

  // ── Checking in: the tab coming back, and a poll (faster while the channel is down).
  useEffect(() => {
    if (gone) return;
    const back = () => { if (document.visibilityState === "visible") { void refetch(); void loadMessages(); } };
    const t = setInterval(async () => {
      if (document.visibilityState !== "visible") return;
      // Someone who closed their tab stops being waited for: this is what notices.
      if (ref.current.room.phase !== "results") await tick();
      void refetch();
    }, live ? POLL_LIVE_MS : POLL_DOWN_MS);
    document.addEventListener("visibilitychange", back);
    window.addEventListener("online", back);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", back); window.removeEventListener("online", back); };
  }, [gone, live, refetch, loadMessages, tick]);

  // ── The clock: when it runs out, ask the server to move on. A little random
  //    wait, so 20 browsers don't all ask in the same instant.
  const due = dueAt(state);
  useEffect(() => {
    if (due === null || gone) return;
    let t: ReturnType<typeof setTimeout>;
    const fire = async (tries: number) => {
      const fired = await tick();
      await refetch();
      if (!fired && tries < 4) t = setTimeout(() => void fire(tries + 1), 700);
    };
    t = setTimeout(() => void fire(0), Math.max(0, due + 80 + Math.random() * 500 - (Date.now() + offset)));
    return () => clearTimeout(t);
  }, [due, offset, gone, tick, refetch]);

  // ── Actions
  const held = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (held.current) clearTimeout(held.current); }, []);
  const actions: RoomActions = useMemo(() => {
    const call = async (fn: string, args: Record<string, unknown> = {}): Promise<{ ok: boolean; reason?: string } & Record<string, unknown>> => {
      const { data, error } = await supabase.rpc(fn, { p_room: roomId, ...args });
      return error ? { ok: false, reason: "error", message: error.message } : data;
    };
    const then = async (fn: string, args: Record<string, unknown> = {}) => { const r = await call(fn, args); void refetch(); return r; };
    /** Something the others see as "done": one quick retry, and if the update was held back (so 20 people aren't 20 updates), send what's waiting in a moment. */
    const doing = async (fn: string, args: Record<string, unknown>) => {
      let r = await call(fn, args);
      if (r.reason === "error") r = await call(fn, args);
      if (!r.ok) void refetch();
      else if (r.pushed === false && !held.current) {
        const wait = ref.current.room.phase === "race" ? 2100 : 1100;
        held.current = setTimeout(() => { held.current = null; void tick(); }, wait + Math.random() * 300);
      }
      return r;
    };
    return {
      menu: async () => { const { data } = await supabase.rpc("rm_menu"); return (data as Menu | null) ?? null; },
      start: (s) => s.kind === "practice" ? then("rm_start", { p_subject: s.subject, p_topics: s.topics, p_level: s.level, p_count: s.count, ...(s.hard && { p_hard: true }) })
        : s.kind === "swap" ? then("rm_start_swap", { p_subject: s.subject, p_topics: s.topics, p_level: s.level, p_count: s.swapCount, ...(s.hard && { p_hard: true }) })
        : then("rm_start_game", { p_kind: s.kind }),
      answer: (position, choice) => doing("rm_answer", { p_position: position, p_choice: choice }),
      write: (position, body, done) => doing("rm_write", { p_position: position, p_body: body, p_done: done }),
      markPaper: (paper, ticked, comment, done) => doing("rm_mark", { p_paper: paper, p_ticked: ticked, p_comment: comment, p_done: done }),
      take: async (ticked) => { const r = await doing("rm_take", { p_ticked: ticked }); void refetch(); return r; },
      reportSwap: (id) => then("rm_report_swap", { p_id: id }),
      flag: (code) => doing("rm_flag", { p_code: code }),
      guess: async (words) => { const r = await doing("rm_guess", { p_words: words }); if (r.result === "correct") void refetch(); return r as GuessResult; },
      next: (phase, position) => then("rm_skip", { p_phase: phase, p_position: position }),
      stop: () => then("rm_stop"),
      toLobby: () => then("rm_lobby"),
      leave: async () => { await call("rm_leave"); router.push("/room"); },
      sendChat: async (body) => {
        const r = await call("rm_send_message", { p_body: body });
        if (r.ok && r.id) {
          const m = { id: r.id as string, user_id: ref.current.me, body: body.replace(/\s+/g, " ").trim(), created_at: r.created_at as string };
          setMessages((ms) => (ms.some((x) => x.id === m.id) ? ms : [...ms, m]));
        }
        return r;
      },
      react: async (emoji) => { await call("rm_react", { p_emoji: emoji }); },
      report: async (id) => { await supabase.rpc("rm_report", { p_message: id }); },
      mute: async (userId, muted) => { await then("rm_mute", { p_user: userId, p_muted: muted }); },
      kick: (userId) => then("rm_kick", { p_user: userId }),
      saveSquad: async (name) => {
        const r = await then("rm_save_squad", { p_name: name });
        const m = String(r.message ?? "");
        return r.reason !== "error" ? r : { ok: false, reason: /up to 5 squads/i.test(m) ? "too_many" : /today/i.test(m) ? "rate_limited" : /name/i.test(m) ? "bad_name" : "error" };
      },
      joinSquad: () => then("rm_join_squad"),
    };
  }, [supabase, roomId, refetch, tick, router]);

  return { state, offset, messages, reactions, actions, gone, live };
}
