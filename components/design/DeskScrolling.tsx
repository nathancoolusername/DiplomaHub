"use client";

import { useEffect } from "react";

/**
 * Sets data-scrolling on <html> while the page (or anything in it) scrolls,
 * and clears it 150ms after the last scroll. desk.css drops the Midnight glass
 * cards' backdrop blur while it's set: the blur roughly halved the frame rate
 * on fast scrolls, and the faint grid it hides can't be seen through a moving
 * card anyway. Only Midnight has the blur, so other themes skip the work.
 * A data attribute, not a class: ThemeColorMeta watches <html>'s class.
 */
export function DeskScrolling() {
  useEffect(() => {
    const html = document.documentElement;
    let timer = 0;
    const stop = () => {
      timer = 0;
      delete html.dataset.scrolling;
    };
    const onScroll = () => {
      if (html.dataset.theme !== "midnight") return;
      if (timer) clearTimeout(timer);
      else html.dataset.scrolling = "";
      timer = window.setTimeout(stop, 150);
    };
    // Capture, so scrolling areas inside the page (the Hub calendar) count too.
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener("scroll", onScroll, { capture: true });
      if (timer) clearTimeout(timer);
      delete html.dataset.scrolling;
    };
  }, []);
  return null;
}
