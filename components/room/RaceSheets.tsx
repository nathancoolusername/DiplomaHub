"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Shuffle, SkipForward, X } from "lucide-react";
import { softHyphens, SolvedRow, tileFont } from "@/components/forty-five/tiles";
import { field, press, pressQuiet, sm } from "@/components/design/kit";
import { BY_CODE, flagSrc } from "@/lib/flags/countries";
import { match } from "@/lib/flags/match";
import type { RoomActions, RoomState } from "@/lib/room/types";
import { Countdown } from "./Countdown";

type Props = { state: RoomState; offset: number; actions: Pick<RoomActions, "flag" | "guess"> };
const PLACE = ["", "First", "Second", "Third"];
export const placeWord = (n: number) => PLACE[n] ?? `${n}th`;

/** Ticks while the countdown to the start runs, then says go. */
function useStarted(at: string | null | undefined, offset: number) {
  const left = useCallback(() => (at ? Math.ceil((Date.parse(at) - (Date.now() + offset)) / 1000) : 0), [at, offset]);
  const [s, setS] = useState(left);
  useEffect(() => {
    const t = setInterval(() => setS(left()), 100);
    return () => clearInterval(t);
  }, [left]);
  return s;
}

function Head({ state, offset, title, started, children }: { state: RoomState; offset: number; title: string; started: boolean; children?: React.ReactNode }) {
  const { phase_at: at, phase_ends: ends } = state.activity!;
  return (
    <header className="flex items-center justify-between gap-md">
      <p className="min-w-0 text-label-lg text-on-surface-variant"><span className="font-semibold text-on-surface">{title}</span>{children}</p>
      {started && at && ends && <Countdown key={ends} openedAt={at} seconds={Math.round((Date.parse(ends) - Date.parse(at)) / 1000)} offset={offset} />}
    </header>
  );
}

function StartsIn({ s, children }: { s: number; children: React.ReactNode }) {
  return (
    <div className="flex min-h-64 flex-col items-center justify-center gap-sm text-center" role="timer" aria-live="assertive">
      <span key={s} className="rm-sheet text-[5rem] font-black leading-none tabular-nums text-primary">{s}</span>
      <p className="max-w-[34ch] text-body-lg text-on-surface">{children}</p>
    </div>
  );
}

function Finished({ state, total, n }: { state: RoomState; total: number; n: number }) {
  const me = state.players.find((p) => p.user_id === state.me);
  const racing = state.players.filter((p) => p.here && !p.answered).length;
  return (
    <div className="flex min-h-40 flex-col items-center justify-center gap-xs text-center">
      <p className="text-headline-lg font-semibold tracking-[-0.02em] text-on-surface">{me?.place ? `${placeWord(me.place)}.` : `All ${total === n ? total : "done"}.`}</p>
      <p className="text-body-md text-on-surface-variant">{racing ? `${racing} still going.` : "That's everyone."}</p>
    </div>
  );
}

// ── Flags: the same 20, first to name them all ───────────────────────────
export function FlagsSheet({ state, offset, actions }: Props) {
  const { codes, named: saved } = state.flags ?? { codes: [], named: [] };
  const s = useStarted(state.activity!.phase_at, offset);
  const [named, setNamed] = useState<string[]>(saved);
  const [focus, setFocus] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [last, setLast] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const started = s <= 0;
  useEffect(() => { if (started) input.current?.focus(); }, [started]);

  const open = useMemo(() => codes.filter((c) => !named.includes(c)), [codes, named]);
  const current = focus && !named.includes(focus) ? focus : open[0] ?? null;
  const after = (from: string | null, left: string[]) => {
    const i = from ? codes.indexOf(from) : -1;
    return [...codes.slice(i + 1), ...codes.slice(0, i + 1)].find((c) => left.includes(c)) ?? null;
  };
  // Names go up one at a time, and try again on a bad connection: a lost one would cost the race.
  const queue = useRef<string[]>([]);
  const sending = useRef(false);
  async function send() {
    if (sending.current) return;
    sending.current = true;
    for (let tries = 0; queue.current.length && tries < 8;) {
      const r = await actions.flag(queue.current[0]);
      if (r.ok || (r.reason !== "error" && r.reason !== "too_early")) { queue.current.shift(); tries = 0; }
      else { tries++; await new Promise((f) => setTimeout(f, 600)); }
    }
    sending.current = false;
  }
  function type(v: string) {
    setText(v);
    if (!current || !match(v, new Set([current])).code) return;
    const left = open.filter((c) => c !== current);
    setNamed((n) => [...n, current]);
    setFocus(after(current, left));
    setLast(current);
    setText("");
    queue.current.push(current);
    void send();
  }
  const skip = () => { setFocus(after(current, open)); setText(""); input.current?.focus(); };
  useEffect(() => { if (current) document.getElementById(`rm-flag-${current}`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [current]);

  if (!started) return <div><Head state={state} offset={offset} title="Flags race" started={false} /><StartsIn s={s}>Twenty flags, the same for everyone. Type the country under the ringed flag. Skip any you don&apos;t know and come back.</StartsIn></div>;
  return (
    <div className="flex flex-col gap-md">
      <Head state={state} offset={offset} title="Flags race" started><span className="tabular-nums"> · {named.length} of {codes.length}</span></Head>
      {!open.length ? <Finished state={state} total={codes.length} n={named.length} /> : (
        <form className="sticky top-0 z-10 flex gap-xs bg-surface-container-lowest pb-xs" onSubmit={(e) => { e.preventDefault(); skip(); }}>
          <input ref={input} value={text} onChange={(e) => type(e.target.value)} onKeyDown={(e) => { if (e.key === "Tab" && !e.shiftKey) { e.preventDefault(); skip(); } }}
            placeholder="Name the ringed flag" aria-label="Name the ringed flag" autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false} enterKeyHint="next" className={`${field} min-w-0 flex-1 text-body-lg`} />
          <button type="submit" title="Skip (Tab or Enter)" className={`${pressQuiet} ${sm} cursor-pointer`}><SkipForward size={14} aria-hidden="true" />Skip</button>
        </form>
      )}
      <ul className="grid grid-cols-5 gap-1.5 sm:gap-sm">
        {codes.map((c, i) => {
          const done = named.includes(c), on = c === current;
          return (
            <li key={c} id={`rm-flag-${c}`} className="scroll-mt-20">
              <button type="button" disabled={done} onClick={() => { setFocus(c); setText(""); input.current?.focus(); }} aria-label={done ? BY_CODE.get(c)?.name : `Flag ${i + 1}${on ? ", ringed" : ""}`}
                className={`block w-full overflow-hidden rounded-md border bg-surface-container-low ${on ? "border-primary ring-2 ring-primary ring-offset-2 ring-offset-surface-container-lowest" : "border-outline-variant"} ${done ? "opacity-55" : "cursor-pointer"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element -- small local SVGs, as in Flags */}
                <img src={flagSrc(c)} alt="" className="aspect-[3/2] w-full object-contain" />
                <span className={`block truncate px-1 py-0.5 text-center text-[11px] leading-tight ${c === last ? "font-semibold text-primary" : "text-on-surface"}`}>{done ? BY_CODE.get(c)?.name : " "}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ── Forty-Five: a past puzzle against the clock ──────────────────────────
export function FortyFiveSheet({ state, offset, actions }: Props) {
  const puzzle = state.puzzle;
  const s = useStarted(state.activity!.phase_at, offset);
  const [order, setOrder] = useState<string[]>(puzzle?.words ?? []);
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [shake, setShake] = useState(false);
  const [lockedUntil, setLocked] = useState<string | null>(puzzle?.locked_until ?? null);
  const wait = useStarted(lockedUntil, offset);
  const locked = !!lockedUntil && wait > 0;
  if (!puzzle) return <p className="py-xl text-center text-on-surface-variant">Getting the puzzle…</p>;
  if (s > 0)
    return (
      <div>
        <Head state={state} offset={offset} title="Forty-Five race" started={false} />
        <StartsIn s={s}>{puzzle.knew ? "You've played this one before, so you can race but not place." : "Sixteen words, four groups of four. A wrong guess locks you out for ten seconds."}</StartsIn>
      </div>
    );
  const groups = puzzle.groups;
  const left = order.filter((w) => !groups.some((g) => g.words.includes(w)));

  async function check() {
    setBusy(true);
    const r = await actions.guess(picked);
    setBusy(false);
    if (!r.ok) {
      if (r.locked_until) setLocked(r.locked_until);
      setNote(r.reason === "locked" ? null : r.reason === "closed" ? "Too late: the race is over." : "That didn't send. Try again.");
    } else if (r.result === "correct") { setPicked([]); setNote(null); }
    else {
      setLocked(r.locked_until ?? null);
      setNote(r.result === "one_away" ? "One away." : "Not a group.");
      setShake(true);
      setTimeout(() => setShake(false), 400);
    }
  }

  return (
    <div className="flex flex-col gap-md">
      <Head state={state} offset={offset} title="Forty-Five race" started><span className="tabular-nums"> · {groups.length} of 4</span></Head>
      <div className="flex flex-col gap-xs empty:hidden" aria-live="polite">{groups.map((g) => <SolvedRow key={g.difficulty} group={{ ...g, explanation: "" }} animate />)}</div>
      {left.length === 0 ? <Finished state={state} total={4} n={4} /> : (
        <>
          <div className={`grid grid-cols-4 gap-1.5 sm:gap-sm ${shake ? "ff-shake" : ""}`} role="group" aria-label="Words">
            {left.map((w) => {
              const on = picked.includes(w);
              return (
                <button key={w} type="button" aria-pressed={on} aria-label={w} lang="en" style={{ "--tile-fs": tileFont(w) } as React.CSSProperties}
                  onClick={() => setPicked((p) => (on ? p.filter((x) => x !== w) : p.length < 4 ? [...p, w] : p))}
                  className={`min-h-16 cursor-pointer select-none break-words rounded-xl px-0.5 py-sm sm:px-1.5 text-(length:--tile-fs) font-bold leading-snug transition-colors sm:text-body-md ${on ? "scale-[0.97] bg-primary text-on-primary" : "bg-surface-container-high text-on-surface hover:bg-surface-container-highest"}`}>
                  {softHyphens(w)}
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-center justify-center gap-sm">
            <button type="button" onClick={() => setOrder((o) => [...o].sort(() => Math.random() - 0.5))} className={`${pressQuiet} ${sm} cursor-pointer`}><Shuffle size={14} aria-hidden="true" />Shuffle</button>
            <button type="button" disabled={!picked.length} onClick={() => setPicked([])} className={`${pressQuiet} ${sm} cursor-pointer`}><X size={14} aria-hidden="true" />Clear</button>
            <button type="button" disabled={picked.length !== 4 || busy || locked} onClick={() => void check()} className={`${press} ${sm} cursor-pointer tabular-nums`}><Check size={14} aria-hidden="true" />{locked ? `Wait ${wait}` : busy ? "Checking…" : "Check"}</button>
          </div>
          <p className="h-5 text-center text-label-lg font-semibold text-on-surface" aria-live="assertive">{note}</p>
        </>
      )}
    </div>
  );
}
