"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { ArrowRight, Plus } from "lucide-react";
import { joinRoomByCodeAction, openRoomAction } from "@/app/room/actions";
import { card, field, md, press, pressQuiet, sm } from "@/components/design/kit";
import { CODE_ALPHABET } from "@/lib/codes";

/** Open a room, or join one with its 4-character code. Opening needs an account; joining doesn't. */
export function RoomStart({ canOpen, bare = false }: { canOpen: boolean; /** Without its own card, side by side (on Home and Games). */ bare?: boolean }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className={bare ? "flex flex-wrap items-end gap-x-lg gap-y-md" : `${card} flex flex-col gap-md p-lg`}>
      {canOpen ? (
        <button type="button" disabled={pending} onClick={() => start(async () => { const r = await openRoomAction(null); if (r?.error) setError(r.error); })} className={`${press} ${md} self-start cursor-pointer`}>
          <Plus size={18} aria-hidden="true" />{pending ? "One moment…" : "Open a room"}
        </button>
      ) : (
        <div className="flex flex-col gap-xs">
          <Link href="/signup?next=/room" className={`${press} ${md} self-start`}>Sign up free to open a room</Link>
          <p className="text-label-md text-on-surface-variant">You can join a friend&apos;s room without an account.</p>
        </div>
      )}
      <form onSubmit={(e) => { e.preventDefault(); start(async () => { const r = await joinRoomByCodeAction(code); if (r?.error) setError(r.error); }); }} className={`flex flex-col gap-xs ${bare ? "" : "border-t border-outline-variant pt-md"}`}>
        <label htmlFor="rm-code" className={bare ? "text-label-md text-on-surface-variant" : "text-label-lg font-semibold text-on-surface"}>Or join with a code</label>
        <div className="flex gap-xs">
          <input id="rm-code" value={code} autoCapitalize="characters" autoComplete="off" spellCheck={false} placeholder="K7MP"
            onChange={(e) => { setCode(e.target.value.toUpperCase().split("").filter((c) => CODE_ALPHABET.includes(c)).join("").slice(0, 4)); setError(null); }}
            className={`${field} max-w-40 font-mono text-headline-sm uppercase tracking-[0.3em]`} />
          <button type="submit" disabled={code.length !== 4 || pending} aria-label="Join the room" className={`${press} px-md cursor-pointer`}><ArrowRight size={18} /></button>
        </div>
      </form>
      {error && <p className="w-full text-body-md text-error" role="alert">{error}</p>}
    </div>
  );
}

/** "Open a room" for a squad: it shows on the squad's page for everyone in it. */
export function SquadRoomButton({ squadId, preset, label = "Open a room", quiet = false }: { squadId: string; preset?: { subject: string; topic?: string }; label?: string; quiet?: boolean }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col gap-xs">
      <button type="button" disabled={pending} onClick={() => start(async () => { const r = await openRoomAction(squadId, preset); if (r?.error) setError(r.error); })} className={`${quiet ? pressQuiet : press} ${sm} cursor-pointer`}>
        <Plus size={14} aria-hidden="true" />{pending ? "Opening…" : label}
      </button>
      {error && <span className="text-label-sm text-error">{error}</span>}
    </span>
  );
}
