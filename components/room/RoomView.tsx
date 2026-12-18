"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { LogOut } from "lucide-react";
import { BroAvatar } from "@/components/shared/BroAvatar";
import { openBro } from "@/components/shared/bro/bro-visibility";
import { ChatButton, ChatPanel, ChatSheet } from "@/components/deadline/Chat";
import { ReactionBar } from "@/components/deadline/Reactions";
import { card, lift, press, pressQuiet, sm } from "@/components/design/kit";
import type { ChatMessage, Reaction } from "@/lib/deadline/types";
import { BUSY_PHASES, type Phase, type RoomActions, type RoomState, type Setup } from "@/lib/room/types";
import { liveTable, LiveTable, TablesSheet } from "./DeadlineTables";
import { FlagsSheet, FortyFiveSheet } from "./RaceSheets";
import { MarkSheet, ReviewSheet, WriteSheet } from "./SwapSheets";
import { LobbySheet } from "./LobbySheet";
import { QuestionSheet } from "./QuestionSheet";
import { ResultsSheet } from "./ResultsSheet";
import { Strip, Table } from "./Table";

const WIDE = "(min-width: 1024px)";
/** The host's button, by step. */
const NEXT: Partial<Record<Phase, string>> = { question: "Show the answer", write: "Stop writing, start marking", mark: "Stop marking, give them back" };
const CLOSED: Partial<Record<Phase, string>> = { question: "Chat opens with the answer", write: "Chat opens when everything's marked", mark: "Chat opens when everything's marked", race: "Chat opens after the race" };

/** One layout at a time (not both, hidden with CSS): the sheet holds what you've typed and tapped. */
function useWide() {
  return useSyncExternalStore((cb) => { const m = window.matchMedia(WIDE); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
    () => window.matchMedia(WIDE).matches, () => true);
}

/**
 * A live room. Laptop: everyone round a table with the activity in the middle,
 * chat on the right. Phone: the people as a strip along the top and the
 * activity below; full screen while a round is on.
 */
export function RoomView({ state, offset, messages, reactions, actions, mySubjects = [], preset }: {
  state: RoomState;
  offset: number;
  messages: ChatMessage[];
  reactions: Reaction[];
  actions: RoomActions;
  /** The host's own subjects: the first with multiple choice is chosen to start with. */
  mySubjects?: string[];
  /** What's chosen to start with (a room opened from a planned session or a hard topic). */
  preset?: Partial<Setup>;
}) {
  const { room, players, me, activity } = state;
  const wide = useWide();
  const isHost = room.host_id === me;
  const playing = room.phase !== "lobby" && room.phase !== "results";
  const busyPhase = BUSY_PHASES.includes(room.phase);
  /** The round is one step per question (so the host moves it on), not a race or a game. */
  const steps = playing && (activity?.kind === "practice" || activity?.kind === "swap");
  const [setup, setSetup] = useState<Partial<Setup>>(preset ?? {});
  const [sheet, setSheet] = useState(false);
  const [busy, setBusy] = useState(false);
  const [read, setRead] = useState(messages.length);
  if (sheet && read !== messages.length) setRead(messages.length);
  const unread = messages.slice(read).filter((m) => m.user_id !== me).length;

  const chat = <ChatPanel messages={messages} players={players} me={me} isHost={isHost} actions={actions} className="h-full"
    closed={busyPhase ? CLOSED[room.phase] : undefined} />;
  const react = <ReactionBar onReact={(e) => void actions.react(e)} />;

  const leave = () => { if (!playing || confirm("Leave the room? What you've answered still counts.")) void actions.leave(); };
  const stop = () => { if (confirm(steps ? "End the round here? Everyone gets results for what's done so far." : "End it here for everyone? The places stand as they are now.")) void actions.stop(); };
  const next = async () => { setBusy(true); await actions.next(room.phase, activity!.position); setBusy(false); };

  const key = `${activity?.id}:${activity?.position}:${room.phase}`;
  const sheetProps = { state, offset, actions };
  const body = !activity || room.phase === "lobby" ? <LobbySheet state={state} actions={actions} setup={setup} setSetup={setSetup} mySubjects={mySubjects} />
    : room.phase === "results" ? <ResultsSheet state={state} actions={actions} />
    : room.phase === "write" ? <WriteSheet key={key} {...sheetProps} />
    : room.phase === "mark" ? <MarkSheet key={key} {...sheetProps} />
    : room.phase === "review" ? <ReviewSheet key={key} {...sheetProps} />
    : room.phase === "race" ? (activity.kind === "flags" ? <FlagsSheet key={key} {...sheetProps} /> : <FortyFiveSheet key={key} {...sheetProps} />)
    : room.phase === "tables" || room.phase === "final" ? <TablesSheet key={key} state={state} offset={offset} />
    : <QuestionSheet state={state} offset={offset} actions={actions} />;

  // The host's one button: close the question, then go on.
  const last = activity && activity.position + 1 >= activity.total;
  const hostButton = isHost && steps && (
    <button type="button" disabled={busy} onClick={() => void next()} className={`${room.phase === "write" || room.phase === "mark" ? pressQuiet : press} ${sm} cursor-pointer`}>
      {NEXT[room.phase] ?? (last ? "See the results" : "Next question")}
    </button>
  );
  // Between questions, Bro can help with the one just done (components/room/RoomBro.tsx attaches it).
  const askBro = !state.me_guest && !!state.question && (room.phase === "answer" || room.phase === "review") && (
    <button type="button" onClick={() => openBro()} className="inline-flex items-center gap-xs rounded-full border border-outline-variant px-sm py-1 text-label-md font-semibold text-on-surface hover:border-primary hover:text-primary cursor-pointer">
      <BroAvatar size={16} />Ask Bro about it
    </button>
  );
  const waiting = !isHost && (room.phase === "answer" || room.phase === "review") && <span className="text-label-md text-on-surface-variant">{players.find((p) => p.user_id === room.host_id)?.name ?? "The host"} moves on when you&apos;re ready.</span>;
  const leaveButton = <button type="button" onClick={leave} className="inline-flex items-center gap-xs text-label-md text-on-surface-variant hover:text-error cursor-pointer"><LogOut size={14} aria-hidden="true" />Leave</button>;
  const stopButton = isHost && playing && <button type="button" onClick={stop} className="text-label-md font-semibold text-on-surface-variant hover:text-error cursor-pointer">{steps ? "End round" : "End it here"}</button>;
  // A squad's room: its name links to the squad (a new tab, so nobody leaves the room by accident).
  const title = room.squad && !room.saved ? (
    <Link href={`/squads/${room.squad.id}`} target="_blank" className="font-semibold text-primary hover:underline">{room.squad.name}</Link>
  ) : null;

  // At a Deadline table (or watching the final): that game takes the whole page, with its own chat.
  const table = liveTable(state);
  if (table)
    return (
      <div className="flex flex-col gap-sm">
        <div className="flex items-center justify-between gap-md text-label-md text-on-surface-variant max-lg:hidden">
          <span>{table.round === 2 ? (table.playing ? "The final" : "Watching the final") : (activity?.tables?.length ?? 0) > 1 ? `Table ${table.n}. The winner goes to the final.` : "Deadline"}</span>
          {stopButton}
        </div>
        <LiveTable key={table.code} code={table.code} watching={!table.playing} onLeave={() => void actions.leave()} />
      </div>
    );

  if (wide)
    return (
      <div className="grid grid-cols-[minmax(0,1fr)_280px] items-start gap-lg xl:grid-cols-[minmax(0,1fr)_330px]">
        <div className="flex min-w-0 flex-col gap-md">
          <div className="flex items-center justify-between gap-md">
            <span className="flex items-center gap-md">{leaveButton}{stopButton}</span>
            <span className="flex items-baseline gap-sm text-label-md text-on-surface-variant">
              {title}<span className="font-mono text-body-md font-bold tracking-widest text-on-surface">{room.code}</span>
            </span>
          </div>
          <Table state={state} reactions={reactions} actions={actions}>
            <div className={`${card} ${lift} relative py-lg pl-14 pr-lg`}>
              <span className="absolute bottom-0 left-10 top-0 w-px bg-margin" aria-hidden="true" />
              {body}
              {(hostButton || waiting || askBro) && <div className="mt-md flex flex-wrap items-center gap-md">{hostButton}{waiting}{askBro}</div>}
            </div>
          </Table>
        </div>
        <aside className="sticky top-md flex h-[calc(100dvh-8rem)] min-h-[480px] flex-col overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest" aria-label="Room chat">
          <p className="px-md pt-sm font-semibold text-on-surface">Room chat</p>
          <div className="min-h-0 flex-1">{chat}</div>
          <div className="border-t border-outline-variant py-xs">{react}</div>
        </aside>
      </div>
    );

  return (
    <>
      <div className={playing ? "rm-full fixed inset-0 z-[60] flex flex-col" : "flex flex-col gap-lg"}>
        <div className={`flex items-center justify-between gap-sm ${playing ? "px-md pt-[max(0.5rem,env(safe-area-inset-top))]" : ""}`}>
          <span className="flex items-center gap-md">{leaveButton}{stopButton}</span>
          <span className="flex items-center gap-sm">
            <span className="font-mono font-bold tracking-widest text-on-surface-variant">{room.code}</span>
            {playing && <ChatButton unread={unread} onClick={() => setSheet(true)} />}
          </span>
        </div>
        <div className={playing ? "px-md pb-sm pt-sm" : ""}><Strip compact={playing} state={state} reactions={reactions} actions={actions} /></div>
        <div className={playing ? "min-h-0 flex-1 overflow-y-auto px-sm pb-sm" : ""}>
          <div className={`${card} ${lift} p-md ${playing ? "dl-solid" : ""}`}>{body}</div>
        </div>
        {playing && (hostButton || room.phase === "answer" || room.phase === "review") && (
          <div className="flex flex-col items-center gap-xs border-t border-outline-variant bg-surface-container-lowest px-md pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-sm">
            <div className="flex flex-wrap items-center justify-center gap-sm">{hostButton || waiting}{askBro}</div>
            {!busyPhase && react}
          </div>
        )}
        {!playing && (
          <section className="flex flex-col gap-sm" aria-label="Room chat">
            {react}
            <div className="h-80 overflow-hidden rounded-lg border border-outline-variant bg-surface-container-lowest">{chat}</div>
          </section>
        )}
      </div>
      {playing && <ChatSheet open={sheet} onClose={() => setSheet(false)}>{chat}</ChatSheet>}
    </>
  );
}
