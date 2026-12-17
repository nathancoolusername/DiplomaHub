"use client";

import { useRef, useState } from "react";
import { UserX, VolumeX } from "lucide-react";
import type { RoomActions, RoomPlayer } from "@/lib/deadline/types";
import { FloatingItem, FloatingMenu } from "@/components/shared/FloatingMenu";
import { nameOf } from "./bits";

/**
 * For the host: a player's icon becomes a button that opens Mute and Remove
 * from room (in the game's seats and on the end screen). For everyone else,
 * and on your own icon, it's just the icon.
 */
export function PlayerMenu({ player, enabled, actions, children }: {
  player: Pick<RoomPlayer, "user_id" | "name" | "muted"> | undefined;
  enabled: boolean;
  actions: Pick<RoomActions, "kick" | "mute">;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);

  if (!enabled || !player) return <>{children}</>;
  const name = nameOf(player);

  return (
    <>
      <button ref={button} type="button" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} title={`Options for ${name}`}
        className="relative rounded-full cursor-pointer focus-visible:outline-2 focus-visible:outline-primary">
        {children}
      </button>
      {open && (
        <FloatingMenu anchor={button} onClose={() => setOpen(false)} label={`Options for ${name}`}>
          <p className="max-w-60 px-md pb-xs mb-xs border-b border-outline-variant font-semibold text-on-surface truncate">{name}</p>
          <FloatingItem onClick={() => { void actions.mute(player.user_id, !player.muted); setOpen(false); }}>
            <VolumeX size={13} className="shrink-0" aria-hidden="true" />{player.muted ? "Unmute in chat" : "Mute in chat"}
          </FloatingItem>
          <FloatingItem danger onClick={() => { setOpen(false); if (confirm(`Remove ${name} from the room? They can't come back in.`)) void actions.kick(player.user_id); }}>
            <UserX size={13} className="shrink-0" aria-hidden="true" />Remove from room
          </FloatingItem>
        </FloatingMenu>
      )}
    </>
  );
}
