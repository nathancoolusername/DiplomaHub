"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Crown, PenLine, ThumbsUp } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { flagCodeOf, subjectLabel, TIERS } from "@/lib/deadline/config";
import { sfx } from "@/lib/deadline/sound";
import { turnProgress } from "@/lib/deadline/clock";
import type { Reaction, RoomActions, RoomEvent, RoomPlayer, RoomRound, SubmitResult, TypingStore } from "@/lib/deadline/types";
import { Extensions, nameOf, Points, WinsBadge } from "./bits";
import { Bubbles } from "./Reactions";
import { PlayerMenu } from "./PlayerMenu";
import { playerColors, seatAvatarClass } from "./fx";
import type { TurnPhase } from "@/lib/deadline/useTurnPhase";
import "./reveal.css";
import { Draft, type DraftReaction } from "./Draft";

/** The prompt, inside the clock: the border closes in and the tint deepens. No number. */
const NO_TYPING: TypingStore = { subscribe: () => () => {}, get: () => ({}) };

/** The holder's answer as they type it (others see it live; the holder has their own box). */
function HolderTyping({ store, holderId, holderName }: { store: TypingStore; holderId: string; holderName: string }) {
  const text = useSyncExternalStore(store.subscribe, () => store.get()[holderId] ?? "", () => "");
  return (
    <p className="min-h-7 text-body-lg font-mono text-on-surface" aria-live="off">
      {text ? (
        <>
          <span className="sr-only">{holderName} is typing: </span>
          {text}<span className="inline-block w-0.5 h-5 align-middle bg-on-surface animate-pulse ml-0.5" aria-hidden="true" />
        </>
      ) : (
        <span className="text-on-surface-variant/60 font-sans text-body-md">…</span>
      )}
    </p>
  );
}

export function PromptClock({ round, offset, mine, holderName, typing = NO_TYPING, phase = "live", holderIsMe = false, className = "" }: {
  round: RoomRound; offset: number; mine: boolean; holderName: string; typing?: TypingStore; className?: string;
  /** A new prompt's reveal: "new" covers the card with "New prompt", "ready" shows the prompt and waits for Go. */
  phase?: TurnPhase;
  /** The viewer goes first on this prompt (for the "ready" line). */
  holderIsMe?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let raf = 0;
    const frame = () => {
      const el = ref.current;
      if (el) {
        const p = turnProgress(round, offset);
        el.style.setProperty("--dl-p", p.toFixed(3));
        const hot = p > 1 - 3000 / round.turn_ms && p < 1 ? "true" : "false";
        if (el.dataset.hot !== hot) el.dataset.hot = hot;
        // The Draft's mood, on the table so the mascot (wherever it sits) can read it.
        const table = el.closest<HTMLElement>("[data-dl-table]");
        const mood = p > 1 - 3000 / round.turn_ms ? "panic" : p > 0.45 ? "worried" : "calm";
        if (table && table.dataset.mood !== mood) table.dataset.mood = mood;
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [round, offset]);
  useEffect(() => {
    const table = ref.current?.closest<HTMLElement>("[data-dl-table]");
    if (table) table.dataset.phase = phase;
  }, [phase]);

  const flag = flagCodeOf(round.subject, round.prompt);
  const where = `${round.subject === "mixed" ? "Mixed" : subjectLabel(round.subject)} · ${flag ? "Flag" : "Prompt"} ${round.prompt_no}`;
  return (
    <div ref={ref} data-mine={mine} className={`dl-clock dl-sheet px-lg py-lg md:py-xl flex flex-col items-center text-center gap-sm ${className}`}>
      {/* The reveal's first beat: the whole card turns navy and says so. */}
      {phase === "new" && (
        <div className="dl-reveal-in absolute -inset-px z-10 rounded-[1.1rem] bg-primary text-on-primary flex flex-col items-center justify-center gap-xs" role="status">
          <span className="text-label-md font-semibold opacity-80">{where}</span>
          <span className="font-semibold tracking-[-0.03em] text-[2.5rem] md:text-[3.25rem] leading-none">{flag ? "New flag" : "New prompt"}</span>
        </div>
      )}
      <div className="flex flex-wrap items-center justify-center gap-xs text-label-sm text-on-surface-variant">
        <span>{round.subject === "mixed" ? "Mixed" : subjectLabel(round.subject)}</span>
        <span aria-hidden="true">·</span>
        <span>{flag ? "Flag" : "Prompt"} {round.prompt_no}</span>
        {round.overtime && <span className="rounded-full bg-error text-on-error px-sm py-0.5 font-bold normal-case tracking-normal">Overtime</span>}
      </div>
      {flag ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- static SVG from public/flags */}
          <img key={flag} src={`/flags/${flag}.svg`} alt="A flag: name its country" className={`${phase === "ready" ? "dl-reveal-rise" : "dl-chip"} w-40 md:w-56 aspect-[4/3] object-cover rounded-lg border border-outline-variant shadow-md`} />
          <h2 className="font-semibold tracking-[-0.02em] text-headline-md text-on-surface">Name the country</h2>
        </>
      ) : (
        <h2 className={`font-semibold tracking-[-0.02em] text-headline-md md:text-[2rem] md:leading-tight text-on-surface text-balance ${phase === "ready" ? "dl-reveal-rise" : ""}`}>{round.prompt}</h2>
      )}
      {phase !== "live" ? (
        <div className="flex flex-col items-center gap-xs" aria-live="polite">
          <span className="dl-ready-dots flex gap-1.5" aria-hidden="true">
            <span className="w-2.5 h-2.5 rounded-[50%]" /><span className="w-2.5 h-2.5 rounded-[50%]" /><span className="w-2.5 h-2.5 rounded-[50%]" />
          </span>
          <p className="text-body-md font-semibold text-primary">{holderIsMe ? "Get ready: you go first" : `Get ready · ${holderName} goes first`}</p>
        </div>
      ) : (
      <p className={`text-body-md font-semibold ${mine ? "text-error" : "text-on-surface-variant"}`} aria-live="polite">
        {mine ? "Your turn!" : `${holderName} has the draft`}
        {round.fail_count > 0 && (
          <span className="font-normal text-on-surface-variant">
            {flag ? " · nobody's got it yet: it goes round once" : " · one more miss and the prompt changes"}
          </span>
        )}
      </p>
      )}
      {!mine && phase === "live" && <HolderTyping store={typing} holderId={round.holder_id} holderName={holderName} />}
    </div>
  );
}

type Fx = { key: string; kind: "points" | "boom" | "out" | "bonus"; points?: number; bonus?: number };

/** One seat: avatar, name, extensions, points, wins, plus pops and reactions. */
function Seat({ p, me, isHolder, isHost, fx, reactions, color, style, amHost, actions }: {
  p: RoomPlayer; me: string; isHolder: boolean; isHost: boolean; fx: Fx | null; reactions: Reaction[]; color: string; style?: React.CSSProperties;
  /** The viewer is the host: other players' icons open Mute / Remove. */
  amHost: boolean; actions: Pick<RoomActions, "kick" | "mute">;
}) {
  const mine = p.user_id === me;
  return (
    <li style={{ ...style, "--seat": color } as React.CSSProperties} data-holder={isHolder || undefined}
      className={`relative shrink-0 w-20 lg:w-24 flex flex-col items-center gap-0.5 text-center lg:absolute lg:left-(--x) lg:top-(--y) lg:-translate-x-1/2 lg:-translate-y-1/2 transition-[opacity,scale] duration-300 ${isHolder ? "scale-110" : ""} ${p.is_out ? "opacity-40 grayscale" : ""}`}
      aria-label={`${nameOf(p)}${mine ? " (you)" : ""}${isHolder ? ", has the draft" : ""}${p.is_out ? ", out" : ""}, ${p.points} points`}>
      <span className={`relative rounded-full ${isHolder ? "dl-holder" : ""}`}>
        <PlayerMenu player={p} enabled={amHost && !mine} actions={actions}>
          <Avatar src={p.avatar_url} name={nameOf(p)} size={44}
            className={`${seatAvatarClass} ${isHolder ? "ring-4 ring-error ring-offset-2 ring-offset-surface-container-lowest" : `ring-2 ring-(--seat) ${mine ? "ring-offset-2 ring-offset-surface-container-lowest" : ""}`}`} />
        </PlayerMenu>
        {isHolder && <span className="lg:hidden absolute -right-1 -bottom-1 rounded-full bg-error text-on-error p-0.5"><PenLine size={11} aria-hidden="true" /></span>}
        {isHost && <span className="absolute -left-1 -top-1 rounded-full bg-tertiary-container text-on-tertiary-container p-0.5" title="Host"><Crown size={10} aria-hidden="true" /></span>}
        {fx?.kind === "boom" && <span key={fx.key} className="dl-boom absolute inset-0 rounded-full bg-error" aria-hidden="true" />}
        <Bubbles reactions={reactions} />
        {fx && (fx.kind === "points" || fx.kind === "bonus") && (
          <span className="pointer-events-none absolute inset-x-0 -top-3 flex justify-center" aria-hidden="true">
            <span key={fx.key} className="dl-pop text-headline-md font-black drop-shadow-sm" style={{ color: TIERS[fx.points ?? 1]?.color }}>
              +{fx.points}
              {fx.points === 7 && <span className="block text-label-md whitespace-nowrap">{TIERS[7].label}!</span>}
              {fx.bonus ? <span className="block text-label-sm text-primary">+1 extension</span> : null}
            </span>
          </span>
        )}
      </span>
      <span className="max-w-full truncate text-label-md font-semibold text-on-surface">
        <span className="inline-block w-2 h-2 rounded-full bg-(--seat) mr-1 align-middle" aria-hidden="true" />{mine ? "You" : nameOf(p)}
      </span>
      {p.guest && <span className="-mt-0.5 text-label-sm text-on-surface-variant">guest</span>}
      <span className="flex items-center gap-xs">
        {p.is_out ? <span className="text-label-sm font-bold text-error">Out</span> : <Extensions n={p.extensions} />}
        <span className="text-label-sm tabular-nums text-on-surface-variant">{p.points}</span>
      </span>
      <WinsBadge wins={p.wins} />
    </li>
  );
}

/**
 * Seats round the prompt on a laptop (an ellipse with your own seat at the
 * bottom, nearest your answer bar; watchers see the first seat at the top),
 * a scrolling row above it on a phone. The prompt card is the ring's centre.
 */
export function SeatRing({ players, me, round, hostId, event, reactions, actions, children }: {
  players: RoomPlayer[]; me: string; round: RoomRound; hostId: string; event: RoomEvent | null; reactions: Reaction[];
  actions: Pick<RoomActions, "kick" | "mute">; children: React.ReactNode;
}) {
  const seated = players.filter((p) => p.seat !== null).sort((a, b) => a.seat! - b.seat!);
  const fxFor = (uid: string): Fx | null => {
    if (!event || !("user_id" in event) || event.user_id !== uid) return null;
    if (event.type === "answer") return { key: event.at, kind: "points", points: event.points, bonus: event.bonus };
    if (event.type === "timeout") return { key: event.at, kind: "boom" };
    return null;
  };
  const n = seated.length;
  const colors = playerColors(players.map((p) => p.user_id));
  // Turned so your seat sits at the bottom; play order still runs clockwise.
  const mine = seated.findIndex((p) => p.user_id === me);
  const angle = (i: number) => (mine >= 0 ? 90 + (360 * (i - mine)) / n : -90 + (360 * i) / n) * (Math.PI / 180);
  const hi = seated.findIndex((p) => p.user_id === round.holder_id);
  // The Draft reacts to what just happened: delighted, starry-eyed (+5 or more), or dizzy after a miss.
  const reaction: DraftReaction =
    event?.type === "answer" ? { key: event.at, kind: event.points >= 5 ? "star" : "happy" } : event?.type === "timeout" ? { key: event.at, kind: "dizzy" } : null;

  // Phone: keep the holder's seat in view in the scrolling row.
  const row = useRef<HTMLOListElement>(null);
  useEffect(() => {
    const ol = row.current;
    const li = ol?.querySelector<HTMLElement>("[data-holder]");
    if (!ol || !li || ol.scrollWidth <= ol.clientWidth) return;
    ol.scrollTo({ left: li.offsetLeft - (ol.clientWidth - li.offsetWidth) / 2, behavior: "smooth" });
  }, [round.holder_id]);

  return (
    <div data-dl-table="" className="relative flex flex-col gap-md lg:block lg:aspect-[16/10] lg:min-h-[430px]">
      <ol ref={row} className="flex gap-xs overflow-x-auto pt-md pb-xs -mx-md px-md lg:contents" aria-label="Players">
        {seated.map((p, i) => (
          <Seat key={p.user_id} p={p} me={me} isHolder={p.user_id === round.holder_id} isHost={p.user_id === hostId}
            fx={fxFor(p.user_id)} reactions={reactions.filter((r) => r.user_id === p.user_id)} color={colors.get(p.user_id)!}
            amHost={hostId === me} actions={actions}
            style={{ "--x": `${50 + 44 * Math.cos(angle(i))}%`, "--y": `${52 + 38 * Math.sin(angle(i))}%` } as React.CSSProperties} />
        ))}
      </ol>
      {/* Laptop: the Draft itself, walking from seat to seat. */}
      {hi >= 0 && (
        <span aria-hidden="true" className="dl-token hidden lg:block absolute z-10 -translate-x-1/2 -translate-y-1/2"
          style={{
            // Beside the holder's seat, a step in towards the card (not on their avatar).
            left: `calc(${50 + 44 * Math.cos(angle(hi))}% - ${(66 * Math.cos(angle(hi))).toFixed(1)}px)`,
            top: `calc(${52 + 38 * Math.sin(angle(hi))}% - ${(58 * Math.sin(angle(hi))).toFixed(1)}px)`,
          }}>
          <Draft reaction={reaction} size={60} />
        </span>
      )}
      <div className="relative lg:absolute lg:left-1/2 lg:top-1/2 lg:-translate-x-1/2 lg:-translate-y-1/2 lg:w-[58%]">
        {children}
        {/* Phone: the Draft sits on the prompt card. */}
        <span className="lg:hidden pointer-events-none absolute -top-11 right-2 z-20"><Draft reaction={reaction} size={40} /></span>
      </div>
    </div>
  );
}

/** The answers already taken on this prompt, newest first, in tier colours. */
export function AnswerChips({ round, players }: { round: RoomRound; players: RoomPlayer[] }) {
  if (!round.answers.length) return <p className="text-label-md text-on-surface-variant text-center">No answers yet on this prompt.</p>;
  const byId = new Map(players.map((p) => [p.user_id, p]));
  const n = round.answers.length;
  return (
    <ul className="flex flex-wrap justify-center gap-sm px-xs" aria-label="Answers so far">
      {[...round.answers].reverse().map((a, i) => {
        const color = TIERS[a.points]?.color ?? "#9ca3af";
        // A steady tilt per note (by its place in the order given), so notes don't jiggle as more arrive.
        const tilt = [-2.5, 1.5, -1, 2.5, -1.8, 1][(n - 1 - i) % 6];
        return (
          <li key={`${a.answer}-${n - 1 - i}`} title={`${nameOf(byId.get(a.user_id))}: +${a.points}`}
            className="dl-note inline-flex items-baseline gap-xs rounded-[3px] px-sm pt-1.5 pb-1 text-label-lg font-semibold text-on-surface shadow-[0_2px_5px_rgb(0_0_0/0.16)]"
            style={{ "--tilt": `${tilt}deg`, background: `linear-gradient(color-mix(in srgb, ${color} 24%, var(--color-surface-container-lowest)), color-mix(in srgb, ${color} 24%, var(--color-surface-container-lowest))), var(--color-background)`, borderTop: `4px solid ${color}` } as React.CSSProperties}>
            {a.answer} <Points n={a.points} className="text-label-md" />
          </li>
        );
      })}
    </ul>
  );
}

const SAY: Partial<Record<SubmitResult["result"], string>> = {
  wrong: "Not on the list.",
  ambiguous: "Too close to two answers. Be more specific.",
  denied: "Not this one.",
  not_your_turn: "Not your turn yet.",
  too_late: "Too late!",
  too_early: "Wait for Go!",
  rate_limited: "Slow down.",
  error: "Didn't send. Check your connection and try again.",
};

/**
 * The answer bar: anyone can type, only the holder can submit (Enter or the
 * button). It is never re-mounted (not for a new prompt, not for a wrong
 * answer), so the keyboard and focus stay put. Wrong → shake, text kept and
 * focused for a quick fix; a rejected answer can be flagged "That's right!".
 * While it's your turn, what you type is shared live (onTyping).
 */
export function AnswerBar({ roundId, myTurn, upNext = false, firstUp = false, canPlay, watching = false, actions, holderName, onTyping }: {
  roundId: string; myTurn: boolean; canPlay: boolean; actions: Pick<RoomActions, "submit" | "appeal">; holderName: string;
  /** The draft comes to you next (the following seat that's still in): get one ready. */
  upNext?: boolean;
  /** A new prompt's reveal, and you go first: read it, your turn starts at Go. */
  firstUp?: boolean;
  /** In the room without a seat (the final of a room's Deadline). */
  watching?: boolean;
  onTyping?: (text: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const row = useRef<HTMLDivElement>(null);
  const [text, setText] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [appeal, setAppeal] = useState<{ id: number; text: string; sent: boolean } | null>(null);
  const [busy, setBusy] = useState(false);

  // A new prompt: start fresh (same input element, so focus stays).
  const [seenRound, setSeenRound] = useState(roundId);
  if (seenRound !== roundId) {
    setSeenRound(roundId);
    setText("");
    setMsg(null);
    setAppeal(null);
  }

  // The turn arrives: an old "Not your turn yet." / "Too late!" no longer applies.
  const [seenTurn, setSeenTurn] = useState(myTurn);
  if (seenTurn !== myTurn) {
    setSeenTurn(myTurn);
    if (myTurn) setMsg(null);
  }

  // Your turn: the answer bar gets the keyboard and shares what's already
  // typed. Turn over: share nothing (only the holder's typing is ever shown).
  useEffect(() => {
    if (myTurn) input.current?.focus({ preventScroll: true });
    onTyping?.(myTurn ? input.current?.value ?? "" : "");
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the turn arrives
  }, [myTurn]);

  function shake() {
    const el = row.current;
    if (!el) return;
    el.classList.remove("dl-shake");
    void el.offsetWidth; // restart the animation without re-mounting anything
    el.classList.add("dl-shake");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const t = text.trim();
    input.current?.focus({ preventScroll: true });
    // Out of turn: no message, the answer stays typed so Enter sends it once the draft arrives.
    if (!t || !myTurn || busy) return;
    setBusy(true);
    const r = await actions.submit(t);
    setBusy(false);
    if (r.result === "ok") {
      setText("");
      setMsg(null);
      setAppeal(null);
      onTyping?.("");
      return;
    }
    if (r.result === "taken") setMsg(`${r.answer} is already taken.`);
    else setMsg(SAY[r.result] ?? null);
    if (r.result === "wrong" || r.result === "ambiguous" || r.result === "denied" || r.result === "taken") {
      shake();
      sfx.wrong();
      if (r.result !== "taken" && r.reject_id) setAppeal({ id: r.reject_id, text: t, sent: false });
      // Stay in the box with the text, caret at the end, ready to fix and press Enter again.
      const el = input.current;
      if (el) { el.focus({ preventScroll: true }); el.setSelectionRange(el.value.length, el.value.length); }
    }
  }

  if (!canPlay) {
    return <p className="text-center text-body-md text-on-surface-variant py-sm">{watching ? "You're watching this one." : "You're out this game. Cheer them on 👀"}</p>;
  }
  return (
    <form onSubmit={submit} className="flex flex-col gap-xs">
      {/* Whose turn, right where you type: loud when it's yours. */}
      <p className="text-center" aria-hidden="true">
        {myTurn ? (
          <span className="dl-yourturn inline-block font-[family-name:var(--font-hand)] font-bold text-[1.75rem] leading-none text-pen">Your turn, answer now!</span>
        ) : firstUp ? (
          <span className="inline-block font-[family-name:var(--font-hand)] font-bold text-[1.5rem] leading-none text-primary">You go first · answer at Go</span>
        ) : upNext ? (
          <span className="inline-block font-[family-name:var(--font-hand)] font-bold text-[1.5rem] leading-none text-pen/85">
            You&apos;re next, get one ready{text.trim() ? " · Enter sends it" : ""}
          </span>
        ) : (
          <span className="text-label-md text-on-surface-variant">{holderName}&apos;s turn{text.trim() ? " · press Enter when it's yours" : ""}</span>
        )}
      </p>
      <div ref={row} className="flex items-center gap-xs">
        <label className="flex-1">
          <span className="sr-only">Your answer</span>
          <input ref={input} value={text} onChange={(e) => { const v = e.target.value.slice(0, 120); setText(v); setMsg(null); if (myTurn) onTyping?.(v); }}
            placeholder={myTurn ? "Type an answer…" : firstUp ? "Read the prompt, you go first…" : upNext ? "Type one now, you're next…" : `Get one ready while ${holderName} thinks…`}
            autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false} enterKeyHint="send" data-answer-input=""
            className={`w-full rounded-lg border-2 bg-surface-container-lowest px-md py-sm text-body-lg text-on-surface outline-none transition-colors ${
              myTurn ? "border-error focus:border-error" : upNext ? "border-error/50 focus:border-error" : "border-outline-variant focus:border-primary"}`} />
        </label>
        {/* Pressing Go doesn't take focus from the box (the phone keyboard stays open). */}
        <button type="submit" disabled={!myTurn || !text.trim() || busy} onPointerDown={(e) => e.preventDefault()}
          className="rounded-lg bg-error text-on-error px-lg py-sm text-body-lg font-semibold shadow-[0_2px_0_rgb(0_0_0/0.28)] active:translate-y-px active:shadow-none disabled:bg-surface-container-high disabled:text-on-surface-variant disabled:shadow-none cursor-pointer">
          Go
        </button>
      </div>
      <div className="min-h-6 flex flex-wrap items-center justify-center gap-sm text-label-md">
        {msg && <span className="text-error font-semibold" role="status">{msg}</span>}
        {appeal && !appeal.sent && (
          <button type="button" onClick={() => { void actions.appeal(appeal.id); setAppeal({ ...appeal, sent: true }); }}
            className="inline-flex items-center gap-xs rounded-lg border border-outline-variant px-sm py-0.5 text-on-surface-variant hover:text-primary cursor-pointer"
            title={`Flag “${appeal.text}” as a real answer we're missing`}>
            <ThumbsUp size={12} aria-hidden="true" />“{appeal.text}” is right!
          </button>
        )}
        {appeal?.sent && <span className="text-on-surface-variant">Thanks, we&apos;ll check “{appeal.text}”.</span>}
      </div>
    </form>
  );
}
