"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Whether the element is in view. By default it stays true once seen; with
 * `replay`, it turns false again once the element has fully left the screen,
 * so an animation keyed on it runs again the next time it scrolls in.
 */
export function useSeen<T extends HTMLElement>(threshold = 0.35, replay = false) {
  const ref = useRef<T>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && e.intersectionRatio >= threshold) {
          setSeen(true);
          if (!replay) io.disconnect();
        } else if (replay && !e.isIntersecting) setSeen(false);
      },
      { threshold: [0, threshold] },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [threshold, replay]);
  return [ref, seen] as const;
}

/**
 * 0 → 1 as the element scrolls from `start` to `end` (fractions of the viewport
 * height, for its top edge), plus `open`: true from 0.97, false again only
 * below 0.8, so anything keyed on it doesn't flicker at the edge. Under reduced
 * motion it is simply open.
 */
export function useScrollProgress<T extends HTMLElement>(start = 0.95, end = 0.4) {
  const ref = useRef<T>(null);
  const [state, setState] = useState({ p: 0, open: false });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      const raw = reduced ? 1 : (start * vh - el.getBoundingClientRect().top) / ((start - end) * vh);
      const p = Math.round(Math.min(1, Math.max(0, raw)) * 1000) / 1000;
      setState((s) => {
        const open = p >= 0.97 ? true : p < 0.8 ? false : s.open;
        return s.p === p && s.open === open ? s : { p, open };
      });
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [start, end]);
  return [ref, state.p, state.open] as const;
}
