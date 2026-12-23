"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/** Still at the top for this many frames: it held. */
const HELD = 12;
const GIVE_UP_MS = 1500;

/**
 * Phones and iPads: a page opened from a link starts at its top. Next scrolls
 * there once, but a page that's still gliding from a flick carries on after
 * that and ends up at the bottom of the new one. This holds the top until it
 * stays. Going back keeps the place they were at, and touching the screen
 * hands the scroll over to them.
 */
export function OpenAtTop() {
  const pathname = usePathname();
  const last = useRef(pathname);
  const wentBack = useRef(false);

  useEffect(() => {
    const back = () => void (wentBack.current = true);
    const click = () => void (wentBack.current = false);
    window.addEventListener("popstate", back);
    document.addEventListener("click", click, true);
    return () => {
      window.removeEventListener("popstate", back);
      document.removeEventListener("click", click, true);
    };
  }, []);

  useLayoutEffect(() => {
    if (last.current === pathname) return;
    last.current = pathname;
    const back = wentBack.current;
    wentBack.current = false;
    // /pro?ask=… goes to the plans itself (PlanCards).
    if (back || location.hash || /[?&]ask=/.test(location.search) || !navigator.maxTouchPoints) return;

    const until = performance.now() + GIVE_UP_MS;
    let held = 0;
    let frame = 0;
    const stop = () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("touchstart", stop);
      window.removeEventListener("wheel", stop);
      window.removeEventListener("keydown", stop);
    };
    const hold = () => {
      if (window.scrollY > 0) {
        held = 0;
        window.scrollTo({ top: 0, behavior: "instant" });
      } else held++;
      if (held >= HELD || performance.now() > until) return stop();
      frame = requestAnimationFrame(hold);
    };
    window.addEventListener("touchstart", stop, { passive: true });
    window.addEventListener("wheel", stop, { passive: true });
    window.addEventListener("keydown", stop);
    hold();
    return stop;
  }, [pathname]);

  return null;
}
