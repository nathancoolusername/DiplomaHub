"use client";

import { useSyncExternalStore } from "react";
import { AudioLines } from "lucide-react";

const QUERY = "(hover: hover) and (pointer: fine)";
/** A mouse, so almost certainly a keyboard: show shortcuts. False on phones and on the server. */
export function useHasKeyboard(): boolean {
  return useSyncExternalStore(
    (l) => {
      const m = window.matchMedia(QUERY);
      m.addEventListener("change", l);
      return () => m.removeEventListener("change", l);
    },
    () => window.matchMedia(QUERY).matches,
    () => false,
  );
}

/** Space in the empty Bro box starts talking. */
export const isTalkKey = (e: React.KeyboardEvent, empty: boolean) => empty && e.key === " " && !e.repeat && !e.shiftKey && !e.metaKey && !e.ctrlKey && !e.altKey && !e.nativeEvent.isComposing;

export function TalkButton({ onClick, size = 18 }: { onClick: () => void; size?: number }) {
  return (
    <button type="button" onClick={onClick} aria-label="Talk to Bro" title="Talk to Bro (Space in the empty box)" className="rounded-[50%] p-sm text-primary bg-primary/10 hover:bg-primary/20 cursor-pointer">
      <AudioLines size={size} aria-hidden="true" />
    </button>
  );
}
