import { useCallback, useEffect, useRef, type PointerEvent } from "react";

const MARK = "dhBro";
const marked = () => !!(window.history.state as Record<string, unknown> | null)?.[MARK];

/**
 * Closing the Bro panel the way phones do it: swipe its handle down, or go
 * back (the button or the edge swipe), which used to leave the page instead.
 * While it's open on a touch screen there's one extra step in the history,
 * and going back only undoes that. `dismiss` closes it by any other means.
 */
export function useSheet(onClose: () => void) {
  const closing = useRef(onClose);
  useEffect(() => void (closing.current = onClose));

  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) return;
    // Next's own state goes along, so going back is the same page and nothing reloads.
    if (!marked()) window.history.pushState({ ...window.history.state, [MARK]: true }, "");
    const back = () => {
      if (!marked()) closing.current();
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, []);

  const dismiss = useCallback(() => {
    if (marked()) window.history.back();
    closing.current();
  }, []);

  const from = useRef<{ y: number; at: number; sheet: HTMLElement } | null>(null);
  const end = (e: PointerEvent<HTMLElement>) => {
    const f = from.current;
    from.current = null;
    if (!f) return;
    const moved = e.clientY - f.y;
    const quick = moved > 30 && moved / (performance.now() - f.at) > 0.5;
    if (e.type === "pointerup" && (moved > 90 || quick)) return dismiss();
    f.sheet.style.transition = "transform 180ms ease-out";
    f.sheet.style.transform = "";
  };
  const drag = {
    onPointerDown: (e: PointerEvent<HTMLElement>) => {
      const sheet = e.currentTarget.parentElement;
      if (!sheet || (e.target as HTMLElement).closest("button")) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      sheet.style.transition = "none";
      from.current = { y: e.clientY, at: performance.now(), sheet };
    },
    onPointerMove: (e: PointerEvent<HTMLElement>) => {
      const f = from.current;
      if (f) f.sheet.style.transform = `translateY(${Math.max(0, e.clientY - f.y)}px)`;
    },
    onPointerUp: end,
    onPointerCancel: end,
  };
  return { dismiss, drag };
}
