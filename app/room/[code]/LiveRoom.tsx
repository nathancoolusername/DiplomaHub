"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { WifiOff } from "lucide-react";
import { card, md, press } from "@/components/design/kit";
import { RoomBro } from "@/components/room/RoomBro";
import { RoomView } from "@/components/room/RoomView";
import type { RoomState, Setup } from "@/lib/room/types";
import { useLiveRoom } from "@/lib/room/useLiveRoom";

const GONE: Record<string, string> = {
  not_found: "This room has closed.",
  not_member: "You're no longer in this room.",
  kicked: "The host removed you from this room.",
};

/** A live room: the hook keeps the state, chat and clock in step with Supabase. */
export function LiveRoom({ code, initial, mySubjects, preset, isPro = false }: { code: string; initial: RoomState; mySubjects: string[]; preset?: Partial<Setup>; isPro?: boolean }) {
  const { gone, live, ...room } = useLiveRoom(code, initial);
  // "Reconnecting" once the live connection has been down for 3 s (not while it first connects).
  const [down, setDown] = useState(false);
  useEffect(() => {
    if (live) return;
    const t = setTimeout(() => setDown(true), 3000);
    return () => { clearTimeout(t); setDown(false); };
  }, [live]);

  if (gone)
    return (
      <div className={`${card} mx-auto flex max-w-[28rem] flex-col items-start gap-md p-lg`}>
        <p className="text-headline-md font-semibold text-on-surface">{GONE[gone] ?? "This room isn't available."}</p>
        <Link href="/room" className={`${press} ${md}`}>Back to rooms</Link>
      </div>
    );
  return (
    <>
      {down && (
        <p role="status" className="fixed left-1/2 top-sm z-[75] inline-flex -translate-x-1/2 items-center gap-xs rounded-full bg-inverse-surface px-md py-xs text-label-md font-semibold text-inverse-on-surface shadow-lg">
          <WifiOff size={14} aria-hidden="true" />Reconnecting. Your answers still count.
        </p>
      )}
      <RoomView {...room} mySubjects={mySubjects} preset={preset} />
      <RoomBro state={room.state} isPro={isPro} />
    </>
  );
}
