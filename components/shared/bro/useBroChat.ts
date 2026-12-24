"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { closeBro, nextCall } from "./bro-visibility";
import type { BroHandover, BroOpenRequest, BroQuestion, BroReviewRef } from "./bro-visibility";
import { speakable } from "@/lib/bro/spoken";
import { takeSentences } from "@/lib/oral/speech";
import type { OralLang } from "@/lib/oral/types";
import { readCards, type BroCard } from "@/lib/bro/cards";
import { BRO_PICTURE_FOLLOWUPS, PICTURE_ONLY, savedPictures } from "@/lib/bro/pictures";
import { useTheme } from "next-themes";
import { showChange } from "./card-effects";
import { announceBroChange } from "@/lib/bro-changes";
import { DESK_NOTE_ADDED, type DeskNote } from "@/lib/desk-notes";

// The chat itself, shared by the Bro bar (BroBar) and the full page (/bro).
// Talks to app/api/bro/chat: GET opens a chat (default: the latest) and lists
// the student's chats, POST streams a reply as NDJSON lines (delta / memory /
// forgot / done / error), DELETE ?c= deletes a chat. "New chat" only clears
// the screen: the chat is created with its first message, and the old one
// stays in the list.

export type BroChatMessage =
  | {
      role: "user" | "bro";
      text: string;
      /** Pictures sent with it (base64 JPEGs), while this chat is open; `saved`: how many, for a chat opened again. */
      pictures?: string[];
      savedPictures?: number;
      error?: boolean;
      id?: number;
      flagged?: boolean;
      cards?: BroCard[];
      note?: string;
      /** While a tool runs: "Building your set…". */
      status?: string;
    }
  /** Bro remembered (memoryId set) or forgot something. Shown in the chat only, not saved with it. */
  | { role: "memory"; text: string; memoryId?: number; undone?: boolean }
  /** Bro logged a test result on the Progress page. Shown in the chat only. */
  | { role: "result"; text: string; resultId: string; undone?: boolean }
  /** Bro stuck a note on the desk. Shown in the chat only. */
  | { role: "desknote"; text: string; noteId: string; undone?: boolean };

/** idle, waiting for the first words, or words streaming in. */
export type BroPhase = "idle" | "thinking" | "answering";

export type BroChatSummary = { id: string; title: string; updatedAt: string };

type Saved = { id: number; role: "user" | "assistant"; content: string; flagged?: boolean; attachments?: unknown };

function toMessages(saved: Saved[]): BroChatMessage[] {
  return saved.map((m) =>
    m.role === "user" ? { role: "user", text: m.content, savedPictures: savedPictures(m.attachments) } : { role: "bro", text: m.content, id: m.id, flagged: m.flagged, cards: readCards(m.attachments) },
  );
}

/** Cmd/Ctrl+N (where the browser lets a page have it) or Cmd/Ctrl+Shift+O: new chat. */
export function isNewChatShortcut(e: KeyboardEvent): boolean {
  if (!(e.metaKey || e.ctrlKey) || e.altKey) return false;
  const k = e.key.toLowerCase();
  return (k === "n" && !e.shiftKey) || (k === "o" && e.shiftKey);
}

/** A message said out loud on a voice call. */
type Spoken = { call: string; lang: OralLang; onText: (piece: string) => void; onPause: () => void; onWork?: (doing: string) => void };

type Line =
  | { t: "delta"; text: string }
  | { t: "done"; id: number; conversationId: string; remaining: number | null }
  | { t: "memory"; id: number; kind: string; content: string }
  | { t: "forgot"; content: string }
  | { t: "result"; id: string; text: string }
  | { t: "note"; note: DeskNote }
  | { t: "card"; card: BroCard }
  /** Something without a card changed (a set was renamed). */
  | { t: "changed" }
  | { t: "status"; text: string }
  /** On a call: that was the last word, before it's saved. */
  | { t: "said" }
  | { t: "error"; message: string }
  | { t: "open"; href: string }
  | { t: "settled"; messageId: number; index: number; card: BroCard };

async function readError(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as { message?: string };
    if (body.message) return body.message;
  } catch {
    // Not JSON.
  }
  return "Something went wrong. Try again?";
}

// ── Opening without a flicker ────────────────────────────────────────────
// The latest chat and the chats list are kept here for this page visit:
// /bro (which opens on the latest chat) shows it straight away, and the bar,
// which always starts a new chat, has its "Past chats" list ready. The first
// load can start early (prefetchBroChat on hovering the Bro button). Fresh
// data still replaces it once it arrives.

type Snapshot = { conversationId: string | null; messages: BroChatMessage[]; chats: BroChatSummary[] };
let snapshot: Snapshot | null = null;
const isFailed = (m: BroChatMessage | undefined) => !!m && m.role === "bro" && !!m.error;
let inflight: Promise<Snapshot | null> | null = null;

function loadLatest(): Promise<Snapshot | null> {
  inflight ??= (async () => {
    try {
      const res = await fetch("/api/bro/chat", { cache: "no-store" });
      if (!res.ok) return null;
      const body = (await res.json()) as { conversationId: string | null; messages: Saved[]; conversations: BroChatSummary[] };
      return { conversationId: body.conversationId, messages: toMessages(body.messages), chats: body.conversations };
    } catch {
      return null;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}

let owner: string | null = null;

/**
 * Called with the signed-in account on every page change (GlobalBro): a
 * different account (or signing out) drops the kept chat, so one student's
 * chat can never show for the next person on the same computer.
 */
export function setBroChatOwner(userId: string | null) {
  if (userId !== owner) {
    snapshot = null;
    owner = userId;
  }
}

// Warm-up: opening Bro asks the server to put the student's context in the model's cache
// (POST {warm:true}), so the first message starts straight away. The server limits it too.
let warmedAt = 0;
function warmBro() {
  if (Date.now() - warmedAt < 5 * 60_000) return;
  warmedAt = Date.now();
  void fetch("/api/bro/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ warm: true, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }),
    keepalive: true,
  }).catch(() => {
    warmedAt = 0;
  });
}

/** Starts loading the latest chat before the bar opens (Bro button hover). */
export function prefetchBroChat() {
  if (!snapshot && !inflight) void loadLatest().then((s) => (snapshot = s ?? snapshot));
}

/**
 * `attemptId`: Bro was opened with a practice question on screen, so it opens
 * that set's own chat (or a new one), never the latest general chat.
 * `startFresh`: the Bro bar (Cmd/Ctrl+K, the Bro button) always starts a new
 * chat; past chats are a tap away in "Past chats" and on /bro, which opens
 * on the latest. `chatId`: open this past chat instead (/bro?c=).
 */
export function useBroChat(request: BroOpenRequest | null = null, attemptId: string | null = null, startFresh = false, chatId: string | null = null) {
  // What this opening shows, fixed at mount: that set's chat, a fresh chat (the bar, "Talk to Bro", chips), or the latest chat (/bro).
  const [mode] = useState<"attempt" | "fresh" | "latest">(() => (attemptId ? "attempt" : request || startFresh ? "fresh" : "latest"));
  const [forAttempt] = useState(attemptId);
  // Opened plainly with a chat already in hand: show it at once.
  const [cached] = useState(() => (mode === "latest" && (!chatId || snapshot?.conversationId === chatId) ? snapshot : null));
  const [firstChat] = useState(chatId);
  const [messages, setMessages] = useState<BroChatMessage[]>(() =>
    request?.resume ? request.resume.messages : cached ? cached.messages : request?.context ? [{ role: "bro", text: request.context }] : [],
  );
  const [loaded, setLoaded] = useState(!!cached);
  const [phase, setPhase] = useState<BroPhase>("idle");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(request?.resume?.conversationId ?? cached?.conversationId ?? null);
  const [chats, setChats] = useState<BroChatSummary[]>(cached?.chats ?? []);

  // Keep the snapshot current, so the next opening starts where this one left off.
  useEffect(() => {
    // Failed exchanges (the question and its error) aren't kept: they were never saved either.
    // Only the general chat is kept: a set's chat shouldn't greet the next plain opening.
    if (phase === "idle" && mode === "latest") snapshot = { conversationId, messages: messages.filter((m, i) => !isFailed(m) && !isFailed(messages[i + 1])), chats };
  }, [conversationId, messages, chats, phase, mode]);
  const router = useRouter();
  const { setTheme } = useTheme();
  /** Bro changed something himself: show it (card-effects also has the page re-read). */
  const changed = useRef<(card: BroCard) => void>(() => {});
  useEffect(() => {
    changed.current = (card) => showChange(card, setTheme);
  }, [setTheme]);
  const abortRef = useRef<AbortController | null>(null);
  const stoppedRef = useRef(false);
  // Voice: whether Bro has already done something (saved, built) for this message, and whether it was taken back.
  const actedRef = useRef(false);
  const takenBackRef = useRef(false);
  const lastQuestionRef = useRef<BroQuestion | null>(null);
  // A review comment Bro was opened on: sent with every message in that chat, so Bro keeps the pages.
  const reviewRefRef = useRef<BroReviewRef | null>(request?.resume?.review ?? null);
  // The last pictures sent, and how many more messages they go along with (they aren't stored anywhere).
  const picturesRef = useRef<{ list: string[]; left: number } | null>(null);
  // Read inside send without making it change on every chat switch.
  const chatRef = useRef<string | null>(null);
  chatRef.current = conversationId;
  const busy = phase !== "idle";

  // Stop a reply that's still streaming when the chat goes away.
  useEffect(() => () => abortRef.current?.abort(), []);
  // Opening Bro warms the cache while they type.
  useEffect(() => warmBro(), []);

  const send = useCallback(
    async (text: string, opener?: string, question?: BroQuestion | null, review?: BroReviewRef | null, pictures: string[] = [], spoken?: Spoken): Promise<boolean> => {
      const trimmed = text.trim() || (pictures.length ? PICTURE_ONLY : "");
      if (!trimmed || abortRef.current) return false;
      let ok = false;
      let going: string | null = null;
      actedRef.current = false;
      takenBackRef.current = false;
      lastQuestionRef.current = question ?? null;
      if (review) reviewRefRef.current = review;
      const reviewNow = review ?? reviewRefRef.current;
      setPhase("thinking");
      // Never just dots: a status from the first moment, replaced as Bro moves along.
      setMessages((m) => [...m, { role: "user", text: trimmed, ...(pictures.length && { pictures }) }, { role: "bro", text: "", status: pictures.length ? "Looking at what you sent…" : question ? "Reading the question…" : "Reading your message…" }]);
      // Bro's reply is the last "bro" message; memory notes go just before it.
      const setReply = (update: (prev: BroChatMessage) => BroChatMessage) =>
        setMessages((m) => {
          const i = m.findLastIndex((x) => x.role === "bro");
          return i < 0 ? m : [...m.slice(0, i), update(m[i]), ...m.slice(i + 1)];
        });
      const addNote = (note: BroChatMessage) =>
        setMessages((m) => {
          const i = m.findLastIndex((x) => x.role === "bro");
          return i < 0 ? [...m, note] : [...m.slice(0, i), note, ...m.slice(i)];
        });

      if (pictures.length) picturesRef.current = { list: pictures, left: BRO_PICTURE_FOLLOWUPS };
      const earlier = !pictures.length && picturesRef.current && picturesRef.current.left-- > 0 ? picturesRef.current.list : undefined;

      const controller = new AbortController();
      abortRef.current = controller;
      stoppedRef.current = false;
      // Text arrives token by token; it's drawn at most once a frame, so long replies don't stutter.
      let pending = "";
      let frame = 0;
      const flush = () => {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        if (!pending) return;
        const add = pending;
        pending = "";
        setReply((r) => ({ ...r, text: r.text + add, status: undefined }));
      };
      try {
        const res = await fetch("/api/bro/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            message: trimmed,
            voice: spoken?.call,
            lang: spoken?.lang,
            opener,
            pictures: pictures.length ? pictures : undefined,
            earlierPictures: earlier,
            conversationId: chatRef.current,
            timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
            // The question on screen goes by reference; the server loads it from the student's own attempt.
            question: question && !question.room ? { attemptId: question.attemptId, questionId: question.questionId } : undefined,
            // A live room's question (once it has closed): loaded from the room, which checks they were in it.
            roomQuestion: question?.room,
            // A review comment, also by reference: loaded from the student's own draft.
            review: reviewNow ? { draftId: reviewNow.draftId, comment: reviewNow.comment } : undefined,
          }),
          signal: controller.signal,
        });
        if (!res.ok || !res.body) {
          const message = await readError(res);
          setReply(() => ({ role: "bro", text: message, error: true }));
          return false;
        }
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          let nl: number;
          while ((nl = buffer.indexOf("\n")) >= 0) {
            const raw = buffer.slice(0, nl);
            buffer = buffer.slice(nl + 1);
            if (!raw.trim()) continue;
            const line = JSON.parse(raw) as Line;
            if (line.t === "delta") {
              setPhase("answering");
              pending += line.text;
              spoken?.onText(line.text);
              frame ||= requestAnimationFrame(flush);
              continue;
            }
            flush();
            // A tool is about to run: say what's been written so far instead of going quiet.
            spoken?.onPause();
            if (line.t === "said") continue;
            if (line.t !== "status" && line.t !== "done" && line.t !== "error") actedRef.current = true;
            if (line.t === "status") {
              setReply((r) => (r.role === "bro" ? { ...r, status: line.text } : r));
              spoken?.onWork?.(line.text);
            } else if (line.t === "memory") {
              addNote({ role: "memory", text: line.content, memoryId: line.id });
              announceBroChange();
            } else if (line.t === "forgot") {
              addNote({ role: "memory", text: line.content });
              announceBroChange();
            } else if (line.t === "card") {
              setReply((r) => (r.role === "bro" ? { ...r, cards: [...(r.cards ?? []), line.card], status: undefined } : r));
              if (line.card.type === "redeem" || ("auto" in line.card && line.card.auto)) changed.current(line.card);
              // A new set, for My sets and the cards on Practice.
              else if (line.card.type === "set") announceBroChange();
            } else if (line.t === "changed") {
              announceBroChange();
            } else if (line.t === "settled") {
              // They said yes (or "undo that") to a card from an earlier reply.
              setMessages((all) => all.map((m) => (m.role === "bro" && m.id === line.messageId ? { ...m, cards: m.cards?.map((c, k) => (k === line.index ? line.card : c)) } : m)));
              changed.current(line.card);
            } else if (line.t === "result") {
              addNote({ role: "result", text: line.text, resultId: line.id });
              announceBroChange();
            } else if (line.t === "open") {
              // On a call the page changes while he talks.
              if (spoken) router.push(line.href);
              else going = line.href;
            } else if (line.t === "note") {
              addNote({ role: "desknote", text: line.note.body, noteId: line.note.id });
              // A desk on this page (Home, Hub, Practice) sticks it on straight away.
              window.dispatchEvent(new CustomEvent(DESK_NOTE_ADDED, { detail: line.note }));
              // And a desk that's still loading, or on a page they go to next, has it too.
              announceBroChange();
            } else if (line.t === "done") {
              ok = true;
              setRemaining(line.remaining);
              setReply((r) => ({ ...r, id: line.id, status: undefined }));
              // A new chat now exists (or an old one moved to the top of the list).
              setConversationId(line.conversationId);
              setChats((list) => {
                const old = list.find((c) => c.id === line.conversationId);
                const title = old?.title ?? (trimmed.length <= 60 ? trimmed : `${trimmed.slice(0, 57).trimEnd()}…`);
                return [{ id: line.conversationId, title, updatedAt: new Date().toISOString() }, ...list.filter((c) => c.id !== line.conversationId)];
              });
            } else {
              // A reply that already arrived stays on screen (with its cards); only an empty one becomes the error.
              setReply((r) =>
                r.role === "bro" && (r.text.trim() || r.cards?.length) ? { ...r, note: line.message } : { role: "bro", text: line.message, error: true },
              );
            }
          }
        }
      } catch {
        if (!controller.signal.aborted) setReply(() => ({ role: "bro", text: "Couldn't reach Bro. Check your connection?", error: true }));
      } finally {
        flush();
        // Typed: a moment to read the line, then the page they asked for, with the bar out of the way.
        if (going && !controller.signal.aborted) {
          const href = going;
          setTimeout(() => (closeBro(), router.push(href)), 700);
        }
        if (takenBackRef.current) {
          setMessages((m) => m.slice(0, m.findLastIndex((x) => x.role === "user")));
        } else if (stoppedRef.current) {
          // Stopped by the student: what came in stays on screen, but it wasn't saved.
          setReply((r) =>
            r.role === "bro" && (r.text.trim() || r.cards?.length)
              ? { ...r, status: undefined, note: r.cards?.some((c) => "auto" in c && c.auto) ? "Stopped, but that change was already made. Tell Bro to undo it if you didn't want it." : "Stopped. This reply wasn't saved." }
              : { role: "bro", text: "Stopped.", error: true },
          );
        }
        abortRef.current = null;
        setPhase("idle");
      }
      return ok;
    },
    [router],
  );

  // Load the saved chat, then send a prompt chip's message if one opened Bro.
  const opened = useRef(false);
  useEffect(() => {
    if (opened.current) return;
    opened.current = true;
    (async () => {
      try {
        if (mode === "attempt" && forAttempt) {
          // The chat about this practice set (none yet = a new chat, created with the first message).
          const res = await fetch(`/api/bro/chat?attempt=${encodeURIComponent(forAttempt)}`, { cache: "no-store" });
          if (res.ok) {
            const body = (await res.json()) as { conversationId: string | null; messages: Saved[]; conversations: BroChatSummary[] };
            setChats(body.conversations);
            setConversationId(body.conversationId);
            setMessages((m) => [...toMessages(body.messages), ...m]);
          }
        } else if (firstChat && mode === "latest") {
          const res = await fetch(`/api/bro/chat?c=${encodeURIComponent(firstChat)}`, { cache: "no-store" });
          if (res.ok) {
            const body = (await res.json()) as { conversationId: string | null; messages: Saved[]; conversations: BroChatSummary[] };
            setChats(body.conversations);
            setConversationId(body.conversationId);
            setMessages(toMessages(body.messages));
          }
        } else {
          const fresh = await loadLatest();
          if (fresh) {
            setChats(fresh.chats);
            // "Talk to Bro" and prompt chips start a fresh chat; otherwise Bro opens on the latest one.
            // With a snapshot already showing, only replace it if something changed elsewhere (another tab).
            if (mode === "latest" && (!cached || cached.conversationId !== fresh.conversationId || cached.messages.length !== fresh.messages.length)) {
              setConversationId(fresh.conversationId);
              setMessages(fresh.messages);
            }
          }
        }
      } finally {
        setLoaded(true);
      }
      if (request?.prompt) void send(request.prompt, request.context, request.question, request.review);
    })();
  }, [request, send, cached, mode, forAttempt, firstChat]);

  /** Clears the screen for a new chat; the old one stays in the list. */
  const newChat = useCallback(() => {
    reviewRefRef.current = null;
    picturesRef.current = null;
    abortRef.current?.abort();
    setConversationId(null);
    setMessages([]);
  }, []);

  /** Opens one of the student's past chats. */
  const openChat = useCallback(async (id: string) => {
    reviewRefRef.current = null;
    picturesRef.current = null;
    abortRef.current?.abort();
    setConversationId(id);
    setMessages([]);
    setLoaded(false);
    try {
      const res = await fetch(`/api/bro/chat?c=${encodeURIComponent(id)}`, { cache: "no-store" });
      if (res.ok) {
        const body = (await res.json()) as { conversationId: string | null; messages: Saved[]; conversations: BroChatSummary[] };
        setChats(body.conversations);
        setConversationId(body.conversationId);
        setMessages(toMessages(body.messages));
      }
    } finally {
      setLoaded(true);
    }
  }, []);

  /** Deletes a chat for good. */
  const deleteChat = useCallback(async (id: string) => {
    const res = await fetch(`/api/bro/chat?c=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!res.ok) return;
    setChats((list) => list.filter((c) => c.id !== id));
    if (chatRef.current === id) {
      setConversationId(null);
      setMessages([]);
    }
  }, []);

  // The first message after "Talk to Bro" carries the brief, so Bro knows what it's following up.
  const hasSent = messages.some((m) => m.role === "user");
  const context = request?.context ?? request?.resume?.context;
  const submit = (text: string, question?: BroQuestion | null, pictures?: string[]) => void send(text, !hasSent ? context : undefined, question, undefined, pictures);

  /** On a voice call: sends what they said and hands Bro's words back a sentence at a time. Throws when there's no reply. */
  const say = async (text: string, onSentence: (s: string) => void, call: string, lang: OralLang, question?: BroQuestion | null, onWork?: (doing: string) => void) => {
    let rest = "";
    const out = (s: string) => {
      const line = speakable(s);
      if (/[\p{L}\p{N}]/u.test(line)) onSentence(line);
    };
    const onPause = () => {
      out(rest);
      rest = "";
    };
    const onText = (piece: string) => {
      const next = takeSentences(rest + piece);
      rest = next.rest;
      next.ready.forEach(out);
    };
    const ok = await send(text, !hasSent ? context : undefined, question, undefined, [], { call, lang, onText, onPause, onWork });
    onPause();
    if (!ok) throw new Error("no reply");
  };

  /** This chat, to carry on somewhere else: a voice call, or back from one. */
  const handOver = (notice?: string): BroHandover => ({ conversationId, messages, review: reviewRefRef.current, context, notice, n: nextCall() });
  const adopt = useCallback((h: BroHandover) => {
    reviewRefRef.current = h.review;
    setConversationId(h.conversationId);
    setMessages(h.messages);
  }, []);

  /** On a voice call: they weren't finished, so forget the message just sent. False once Bro has acted on it. */
  const takeBack = useCallback(() => {
    if (!abortRef.current || actedRef.current) return false;
    takenBackRef.current = true;
    abortRef.current.abort();
    return true;
  }, []);

  /** Stops the reply that's coming in. */
  const stop = useCallback(() => {
    if (!abortRef.current) return;
    stoppedRef.current = true;
    abortRef.current.abort();
  }, []);

  /** Sends the last message again after an error (the failed exchange is replaced). */
  const retry = useCallback(() => {
    if (abortRef.current) return;
    const last = messages.findLastIndex((m) => m.role === "user");
    if (last < 0) return;
    const { text } = messages[last];
    const again = messages[last].role === "user" ? messages[last].pictures : undefined;
    setMessages((m) => m.slice(0, last));
    void send(text, undefined, lastQuestionRef.current, undefined, again);
  }, [messages, send]);

  return { messages, setMessages, loaded, phase, busy, remaining, submit, newChat, hasSent, conversationId, chats, openChat, deleteChat, stop, retry, say, takeBack, handOver, adopt };
}
