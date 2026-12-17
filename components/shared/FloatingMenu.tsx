"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";

const EDGE = 8; // kept free on every side of the screen
const GAP = 6; // between the button and the menu

/**
 * A small menu next to the button that opened it, always fully on screen: it
 * slides sideways when it would cross an edge and opens upwards when there's no
 * room below. Use this for any menu whose button can sit anywhere (a chat
 * message, a seat). Portalled to <body>, so nothing can clip it; it follows its
 * button when the page, the chat or a phone's keyboard moves it.
 */
export function FloatingMenu({ anchor, onClose, label, children }: {
  anchor: React.RefObject<HTMLElement | null>;
  onClose: () => void;
  label: string;
  children: React.ReactNode;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });

  // After every render: the words inside can change its size.
  useLayoutEffect(() => {
    const place = () => {
      const a = anchor.current?.getBoundingClientRect(), m = menu.current;
      if (!a || !m) return;
      const v = window.visualViewport;
      const x0 = v?.offsetLeft ?? 0, y0 = v?.offsetTop ?? 0;
      const w = v?.width ?? window.innerWidth, h = v?.height ?? window.innerHeight;
      const clamp = (n: number, min: number, max: number) => Math.max(min, Math.min(n, max));
      const below = a.bottom + GAP, above = a.top - GAP - m.offsetHeight;
      const top = below + m.offsetHeight <= y0 + h - EDGE ? below : above;
      m.style.maxWidth = `${w - 2 * EDGE}px`;
      m.style.left = `${clamp(a.left + a.width / 2 - m.offsetWidth / 2, x0 + EDGE, x0 + w - EDGE - m.offsetWidth)}px`;
      m.style.top = `${clamp(top, y0 + EDGE, y0 + h - EDGE - m.offsetHeight)}px`;
    };
    place();
    const v = window.visualViewport;
    window.addEventListener("scroll", place, true);
    window.addEventListener("resize", place);
    v?.addEventListener("resize", place);
    v?.addEventListener("scroll", place);
    return () => {
      window.removeEventListener("scroll", place, true);
      window.removeEventListener("resize", place);
      v?.removeEventListener("resize", place);
      v?.removeEventListener("scroll", place);
    };
  });

  useEffect(() => {
    const outside = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!menu.current?.contains(t) && !anchor.current?.contains(t)) close.current();
    };
    // Only the menu closes, not the chat sheet under it.
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); close.current(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", esc, true);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", esc, true);
    };
  }, [anchor]);

  return createPortal(
    // Above the phone's chat sheet (z-70).
    <div ref={menu} role="menu" aria-label={label} style={{ top: 0, left: 0 }}
      className="fixed z-[80] w-max min-w-40 rounded-xl border border-outline-variant bg-surface-container-lowest shadow-lg py-xs text-label-md text-left">
      {children}
    </div>,
    document.body,
  );
}

/** One line of a FloatingMenu: big enough for a thumb. */
export function FloatingItem({ onClick, disabled, danger, children }: { onClick: () => void; disabled?: boolean; danger?: boolean; children: React.ReactNode }) {
  return (
    <button role="menuitem" type="button" onClick={onClick} disabled={disabled}
      className={`flex min-h-10 w-full items-center gap-xs px-md py-xs text-left break-words hover:bg-surface-container disabled:opacity-50 cursor-pointer ${danger ? "text-error" : "text-on-surface"}`}>
      {children}
    </button>
  );
}
