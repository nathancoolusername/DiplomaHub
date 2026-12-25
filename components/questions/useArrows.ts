import { useEffect, useRef, type RefObject } from "react";

/** Left and right arrow keys, while the box is on screen and nobody is typing or moving a desk note. */
export function useArrows(box: RefObject<HTMLElement | null>, back: () => void, next: () => void) {
  const act = useRef({ back, next });
  useEffect(() => {
    act.current = { back, next };
  });
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      if (e.defaultPrevented || e.repeat || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.target instanceof Element && e.target.closest("input, textarea, select, [contenteditable='true'], [role='group'], [role='dialog']")) return;
      const at = box.current?.getBoundingClientRect();
      if (!at || at.bottom < 80 || at.top > window.innerHeight - 80) return;
      e.preventDefault();
      act.current[e.key === "ArrowLeft" ? "back" : "next"]();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [box]);
}
