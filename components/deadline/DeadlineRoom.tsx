"use client";

import { useEffect, useRef, useState } from "react";
import { TIERS } from "@/lib/deadline/config";
import { sfx } from "@/lib/deadline/sound";
import { LogOut, Square } from "lucide-react";
import type { ChatMessage, Reaction, RoomActions, RoomState, TypingStore } from "@/lib/deadline/types";
import { nameOf } from "./bits";
import { ChatButton, ChatPanel, ChatSheet } from "./Chat";
import { EndScreen } from "./EndScreen";
import { Confetti, SoundToggle, useUnlockAudio } from "./fx";
import { AnswerBar, AnswerChips, PromptClock, SeatRing } from "./Game";
import { Lobby } from "./Lobby";
import { ReactionBar } from "./Reactions";
import { useTurnPhase } from "@/lib/deadline/useTurnPhase";
import "./draft.css";

/** On a phone, the visible height (it shrinks when the keyboard opens), so the answer bar stays above it. */
function usePhoneViewportHeight(): number | null {
  const [h, setH] = useState<number | null>(null);
  useEffect(() => {
    const vv = window.visualViewport;
    const mq = window.matchMedia("(max-width: 1023px)");
    const update = () => setH(mq.matches ? Math.round(vv?.height ?? window.innerHeight) : null);
    update();
    vv?.addEventListener("resize", update);
    mq.addEventListener("change", update);
    return () => { vv?.removeEventListener("resize", update); mq.removeEventListener("change", update); };
  }, []);
  return h;
}

/**
 * A Deadline room: lobby → game → end, with chat in every phase.
 * Laptop (≥ 1024 px): the room in the middle, chat as a panel on the right.
 * Phone: in a game, full screen with the answer bar at the bottom and chat
 * behind a button (it closes itself when your turn starts); in the lobby and
 * end screen, chat sits below.
 */
export function DeadlineRoom({ state, offset, messages, reactions, actions, onEvent, typing, onTyping, embedded = false }: {
  state: RoomState;
  /** ms to add to Date.now() for server time. */
  offset: number;
  messages: ChatMessage[];
  reactions: Reaction[];
  actions: RoomActions;
  /** Funnel analytics (log_deadline_event). */
  onEvent?: (kind: "invite_copied" | "chat_opened") => void;
  /** The holder's live typing (others see it under the prompt). */
  typing?: TypingStore;
  /** Share what you type while it's your turn. */
  onTyping?: (text: string) => void;
  /** A table in a live room (components/room): the room starts and ends it, so no Stop and no room code. */
  embedded?: boolean;
}) {
  const { room, players, me, round } = state;
  const meP = players.find((p) => p.user_id === me);
  const isHost = room.host_id === me && !embedded;
  const playing = room.status === "playing" && !!round;
  // A new prompt opens with a short reveal (New prompt → the prompt → Go); the
  // holder's turn really starts at Go. holdsDraft: the draft is yours, live or not.
  const phase = useTurnPhase(playing ? round : null, offset);
  const holdsDraft = playing && round!.holder_id === me;
  const myTurn = holdsDraft && phase === "live";
  const holder = playing ? players.find((p) => p.user_id === round!.holder_id) : undefined;
  // Whose turn comes next: the following seat that's still in (as dl_next_holder picks it).
  const inPlay = players.filter((p) => p.seat !== null && !p.is_out).sort((a, b) => a.seat! - b.seat!);
  const nextUp = playing && holder?.seat != null
    ? (inPlay.find((p) => p.seat! > holder.seat!) ?? inPlay[0])?.user_id
    : undefined;
  const upNext = playing && !myTurn && nextUp === me;
  const vh = usePhoneViewportHeight();

  // A flash when the game starts, the prompt changes, and when the draft
  // reaches you (the new prompt's flash says "Your turn!" too).
  const [seenRound, setSeenRound] = useState(round?.id ?? null);
  const [flash, setFlash] = useState<{ key: string; text: string } | null>(null);
  if ((round?.id ?? null) !== seenRound) {
    setSeenRound(round?.id ?? null);
    // With a reveal, the card itself says "New prompt" and Go flashes when it ends.
    if (round && phase === "live") setFlash({ key: round.id, text: !seenRound ? "Go!" : myTurn ? "Your turn!" : round.subject === "flags" ? "New flag" : "New prompt" });
  }
  // The reveal ends: Go! (Your turn! for the one who goes first).
  const [seenPhase, setSeenPhase] = useState(phase);
  if (phase !== seenPhase) {
    setSeenPhase(phase);
    if (phase === "live" && round) setFlash({ key: `${round.id}:go`, text: holdsDraft ? "Your turn!" : "Go!" });
  }

  // Phone chat sheet: closed by default, closes itself when your turn starts.
  const [sheet, setSheet] = useState(false);
  const [seenTurn, setSeenTurn] = useState(myTurn);
  if (seenTurn !== myTurn) {
    setSeenTurn(myTurn);
    if (myTurn) {
      setSheet(false);
      // Same prompt, the draft reached you (a new prompt's flash already says so).
      if (round && round.id === seenRound) setFlash({ key: `${round.id}:${round.turn_started_at}`, text: "Your turn!" });
    }
  }
  // Overtime (after 5 minutes of play): "Overtime!" when it starts, "Faster!"
  // each time the turns get shorter. These win over the other flashes.
  const turnMs = playing ? round!.turn_ms : null;
  const [seenMs, setSeenMs] = useState(turnMs);
  if (turnMs !== seenMs) {
    setSeenMs(turnMs);
    if (round && turnMs !== null && seenMs !== null && turnMs < seenMs) {
      setFlash({ key: `${round.id}:${round.turn_started_at}:ot`, text: seenMs >= 10000 ? "Overtime!" : "Faster!" });
    }
  }
  // Unread: messages from others that arrived while the sheet was closed.
  const [readCount, setReadCount] = useState(messages.length);
  if (sheet && readCount !== messages.length) setReadCount(messages.length);
  const unread = messages.slice(readCount).filter((m) => m.user_id !== me).length;


  // What just happened at the table: a right answer bursts out, a miss shakes
  // the prompt and flashes red. Only events seen live (not on page load).
  const ev = room.last_event;
  const evKey = ev ? `${ev.type}:${ev.at}:${"user_id" in ev ? ev.user_id : ""}` : null;
  const [seenEv, setSeenEv] = useState(evKey);
  const [moment, setMoment] = useState<
    | { key: string; kind: "answer"; answer: string; points: number; bonus: number; who: string; mine: boolean }
    | { key: string; kind: "miss"; out: boolean; who: string; mine: boolean }
    | null>(null);
  if (evKey !== seenEv) {
    setSeenEv(evKey);
    if (ev && evKey && playing) {
      const who = players.find((p) => p.user_id === ("user_id" in ev ? ev.user_id : ""));
      const mine = "user_id" in ev && ev.user_id === me;
      if (ev.type === "answer") setMoment({ key: evKey, kind: "answer", answer: ev.answer, points: ev.points, bonus: ev.bonus, who: nameOf(who), mine });
      else if (ev.type === "timeout") setMoment({ key: evKey, kind: "miss", out: ev.out, who: nameOf(who), mine });
    }
  }

  // Sounds for those moments (the audio opens on the first tap anywhere).
  useUnlockAudio();
  useEffect(() => {
    if (!moment) return;
    if (moment.kind === "miss") return sfx.miss(moment.out);
    if (moment.points >= 5) sfx.rare(moment.points); else sfx.pass();
    if (moment.bonus) { const t = setTimeout(sfx.extension, 350); return () => clearTimeout(t); }
  }, [moment]);

  // A new prompt (or the game starting): a chime, just after the pass/miss
  // sound, so a switch is heard as well as seen. Not on page load.
  const lastRound = useRef(round?.id ?? null);
  const promptAt = useRef(0);
  useEffect(() => {
    const id = round?.id ?? null;
    if (id === lastRound.current) return;
    lastRound.current = id;
    if (!id) return;
    promptAt.current = Date.now();
    const t = setTimeout(sfx.newPrompt, 180);
    return () => clearTimeout(t);
  }, [round?.id]);

  // The draft reaches you: shown as a flash, plus a buzz (Android) and the tab title.
  useEffect(() => {
    if (!myTurn) return;
    try { navigator.vibrate?.(150); } catch {}
    // After the pass/miss sound that handed you the draft (and the new-prompt
    // chime, when there is one), so each is heard.
    const t = setTimeout(sfx.yourTurn, Date.now() - promptAt.current < 400 ? 620 : 250);
    // In another tab, the title flashes so the turn is seen from the tab bar.
    const before = document.title;
    const shown = `🔴 Your turn! · ${before}`;
    document.title = shown;
    let on = true;
    const blink = setInterval(() => {
      if (!document.hidden) { document.title = shown; return; }
      on = !on;
      document.title = on ? "🔴 YOUR TURN!" : `⏰ Answer now · ${before}`;
    }, 700);
    return () => { clearTimeout(t); clearInterval(blink); document.title = before; };
  }, [myTurn, round?.turn_started_at]);

  const chat = (
    <ChatPanel messages={messages} players={players} me={me} isHost={isHost} actions={actions} className="h-full" />
  );
  const react = (e: string) => void actions.react(e);

  // Mid-game, leaving puts you out and stopping ends it for everyone: ask first.
  const stillIn = !!meP && meP.seat !== null && !meP.is_out;
  const leaveGame = () => {
    if (stillIn && !confirm(embedded ? "Leave the room? You'll be out of this game." : "Leave the game? You'll be out of this one.")) return;
    void actions.leave();
  };
  const stopGame = async () => {
    if (!confirm("Stop the game for everyone? There's no winner and it won't count.")) return;
    const r = await actions.stop();
    if (!r.ok && r.reason !== "not_playing") alert("Couldn't stop the game. Try again.");
  };

  return (
    <div className="lg:grid lg:grid-cols-[1fr_340px] lg:gap-lg lg:items-start">
      {/* ── The room ── */}
      <div
        style={playing && vh ? { height: vh } : undefined}
        data-myturn={myTurn || undefined}
        className={playing
          ? "dl-desk max-lg:fixed max-lg:inset-x-0 max-lg:top-0 max-lg:z-[60] flex flex-col max-lg:px-md lg:gap-md lg:rounded-2xl lg:border lg:border-outline-variant lg:p-lg"
          : "dl-desk flex flex-col gap-lg rounded-2xl border border-outline-variant px-md py-xl md:px-xl"}
      >
        {playing && round ? (
          <>
            {/* Phone top bar: leave (and stop, for the host), room, chat */}
            <div className="flex items-center justify-between gap-sm py-sm lg:hidden">
              <span className="flex items-center -ml-sm">
                <button type="button" onClick={leaveGame} aria-label="Leave the game" title="Leave the game" className="p-sm text-on-surface-variant hover:text-error cursor-pointer"><LogOut size={18} /></button>
                {isHost && (
                  <button type="button" onClick={() => void stopGame()} aria-label="Stop the game for everyone" title="Stop the game"
                    className="inline-flex items-center gap-xs rounded-full px-sm py-xs text-label-md font-semibold text-error cursor-pointer">
                    <Square size={13} fill="currentColor" aria-hidden="true" />Stop
                  </button>
                )}
              </span>
              <span className="flex items-center gap-xs">
                {!embedded && <span className="font-mono font-bold tracking-widest text-on-surface-variant">{room.code}</span>}
                <SoundToggle />
              </span>
              <ChatButton unread={unread} onClick={() => { setSheet(true); onEvent?.("chat_opened"); }} />
            </div>
            {/* Laptop: leave (and stop, for the host) above the table */}
            <div className="hidden lg:flex items-center justify-between gap-sm">
              <button type="button" onClick={leaveGame} className="inline-flex items-center gap-xs text-label-md text-on-surface-variant hover:text-error cursor-pointer">
                <LogOut size={14} aria-hidden="true" />{embedded ? "Leave room" : "Leave game"}
              </button>
              {isHost && (
                <button type="button" onClick={() => void stopGame()}
                  className="inline-flex items-center gap-xs rounded-full border border-outline-variant px-sm py-xs text-label-md font-semibold text-error hover:bg-error-container cursor-pointer">
                  <Square size={12} fill="currentColor" aria-hidden="true" />Stop game
                </button>
              )}
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto flex flex-col lg:overflow-visible">
              {/* m-auto: centred on a tall phone, still scrolls on a short one */}
              <div className="m-auto w-full flex flex-col gap-md py-sm lg:m-0 lg:py-0">
              <div className="relative">
                <SeatRing players={players} me={me} round={round} hostId={room.host_id} event={room.last_event} reactions={reactions} actions={actions}>
                  <div className="relative">
                    <div key={moment?.kind === "miss" ? moment.key : "clock"} className={moment?.kind === "miss" ? "dl-shake" : ""}>
                      {/* A new prompt pops and glows at once, so the switch is seen even mid-typing. */}
                      <div key={round.id} className="dl-newprompt rounded-[1.25rem]">
                        <PromptClock round={round} offset={offset} mine={myTurn} holderName={nameOf(holder)} typing={typing} phase={phase} holderIsMe={holdsDraft} />
                      </div>
                    </div>
                    {/* On the clock's edges, so the prompt itself stays readable. */}
                    {flash && (
                      <span className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 z-20 whitespace-nowrap" aria-hidden="true">
                        {/* A rubber stamp: Go! in navy, your turn and overtime in red pen, a new prompt in ink. */}
                        <span className="block -rotate-3">
                          <span key={flash.key} className={`dl-flash dl-solid block rounded-md border-[3px] px-lg py-0.5 font-black tracking-[-0.01em] shadow-[0_6px_16px_-6px_rgb(0_0_0/0.35)] ${
                            flash.text === "Go!" ? "border-primary text-primary text-[2.25rem] leading-tight px-xl"
                              : flash.text === "Your turn!" || flash.text === "Overtime!" || flash.text === "Faster!" ? "border-pen text-pen text-headline-md"
                              : "border-on-surface text-on-surface text-headline-md"}`}>
                            {flash.text}
                          </span>
                        </span>
                      </span>
                    )}
                    {moment && (
                      <span className="pointer-events-none absolute left-1/2 bottom-0 -translate-x-1/2 translate-y-1/2 z-20 whitespace-nowrap" aria-hidden="true">
                        {moment.kind === "answer" ? (
                          // The answer lands as a big sticky note in its tier's colour.
                          <span className="block rotate-[-2deg]">
                            <span key={moment.key} className="dl-burst flex flex-col items-center rounded-[3px] px-lg pt-xs pb-1 shadow-[0_8px_20px_-8px_rgb(0_0_0/0.4)]"
                              style={{ background: `linear-gradient(color-mix(in srgb, ${TIERS[moment.points]?.color} 26%, var(--color-surface-container-lowest)), color-mix(in srgb, ${TIERS[moment.points]?.color} 26%, var(--color-surface-container-lowest))), var(--color-background)`, borderTop: `5px solid ${TIERS[moment.points]?.color}` }}>
                              <span className="font-semibold tracking-[-0.02em] text-headline-md leading-tight text-on-surface">
                                {moment.answer} <span className="font-black" style={{ color: TIERS[moment.points]?.color }}>+{moment.points}</span>
                              </span>
                              <span className="text-label-md font-semibold text-on-surface-variant" style={{ color: moment.points >= 5 ? TIERS[moment.points]?.color : undefined }}>
                                {moment.points >= 5 ? `${TIERS[moment.points].label}!` : moment.mine ? "Nice." : moment.who}
                              </span>
                            </span>
                          </span>
                        ) : (
                          <span key={moment.key} className="dl-burst block rounded-lg bg-error text-on-error px-md py-xs text-body-lg font-black shadow-lg">
                            {moment.mine ? (moment.out ? "No extensions left. You're out." : "Deadline missed. Extension used.") : moment.out ? `${moment.who} is out.` : `${moment.who} missed the deadline.`}
                          </span>
                        )}
                      </span>
                    )}
                  </div>
                </SeatRing>
              </div>
              <AnswerChips round={round} players={players} />
              </div>
            </div>
            <div className="flex flex-col gap-xs pt-sm pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:pb-0">
              <AnswerBar roundId={round.id} myTurn={myTurn} upNext={upNext} canPlay={!!meP && meP.seat !== null && !meP.is_out}
                watching={embedded && meP?.seat == null} actions={actions} holderName={nameOf(holder)} onTyping={onTyping} firstUp={holdsDraft && !myTurn} />
              <ReactionBar onReact={react} />
            </div>
          </>
        ) : room.status === "finished" ? (
          <EndScreen state={state} actions={actions} />
        ) : (
          <Lobby state={state} actions={actions} onInvite={() => onEvent?.("invite_copied")} />
        )}

        {/* Phone, lobby and end: chat below, with reactions */}
        {!playing && (
          <section className="lg:hidden flex flex-col gap-sm" aria-label="Room chat">
            <div className="flex items-center justify-center gap-xs">
              <ReactionBar onReact={react} />
              <SoundToggle />
            </div>
            <div className="h-80 rounded-lg border border-outline-variant bg-surface-container-lowest overflow-hidden">{chat}</div>
          </section>
        )}
      </div>

      {/* ── Laptop: chat on the right, every phase ── */}
      <aside data-myturn={myTurn || undefined}
        className="hidden lg:flex flex-col sticky top-md h-[calc(100dvh-8rem)] min-h-[480px] rounded-lg border border-outline-variant bg-surface-container-lowest overflow-hidden" aria-label="Room chat">
        {/* Chatting when the draft arrives: the chat says so too, and one click goes back to the answer box. */}
        {myTurn && (
          <button type="button" onClick={() => document.querySelector<HTMLInputElement>("[data-answer-input]")?.focus()}
            className="m-xs rounded-lg bg-error text-on-error px-md py-xs text-body-md font-bold animate-pulse cursor-pointer">
            ← Your turn! Answer now
          </button>
        )}
        {upNext && (
          <p className="m-xs rounded-lg border-2 border-error text-error px-md py-xs text-center text-label-md font-bold">You&apos;re next, get one ready</p>
        )}
        <div className="flex items-center justify-between pl-md pr-xs pt-xs">
          <p className="font-semibold text-on-surface">{embedded ? "Table chat" : "Room chat"}</p>
          <SoundToggle />
        </div>
        {chat}
        {!playing && <ReactionBar onReact={react} className="border-t border-outline-variant py-xs" />}
      </aside>

      {/* ── The big moments ── */}
      {playing && moment?.kind === "miss" && <div key={moment.key} className="dl-vignette pointer-events-none fixed inset-0 z-[70]" aria-hidden="true" />}
      {playing && moment?.kind === "answer" && moment.points >= 5 && (
        <Confetti key={moment.key} seed={moment.key} count={moment.points >= 7 ? 90 : 36}
          colors={moment.points >= 7 ? ["#d4a017", "#facc15", "#fde68a", "#f59e0b"] : undefined} />
      )}

      {/* ── Phone: chat sheet during the game ── */}
      {playing && <ChatSheet open={sheet} onClose={() => setSheet(false)}>{chat}</ChatSheet>}
    </div>
  );
}
