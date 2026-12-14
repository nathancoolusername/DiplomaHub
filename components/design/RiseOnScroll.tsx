"use client";

import { useEffect } from "react";

/**
 * Cards across the site rise as they come into view, with the signed-out
 * homepage's rise (dm-rise): played once, always to the end, so nothing is
 * left half faded when the scroll stops. Fast scrolls too: cards are held
 * two screens ahead, so even a quick flick reaches them ready to rise
 * rather than popping in.
 *
 * Done with element.animate(), not classes or attributes, so React's
 * hydration never sees anything it didn't render. Only cards within two
 * screens of the bottom edge are held back, so long pages don't keep dozens of
 * animations waiting. A card counts if it's a desk/page card (or has
 * data-rise); not nested cards, dialogs, fixed layers, skeletons, the
 * homepage's own animated pieces, or anything under data-no-rise.
 */
const CARD = ":is(.bg-surface-container-lowest.border, [data-rise]):is(.rounded-lg, .rounded-xl, .rounded-2xl, [data-rise])";
const NOT_ITSELF = ".dm-motion, .rise, [data-bone], [style*='transform']";
const NOT_INSIDE = ":is(.bg-surface-container-lowest.border, [role='dialog'], dialog, .fixed, .dm-motion, [data-no-rise]) *";
const KEYFRAMES: Keyframe[] = [
  { opacity: 0, transform: "translateY(14px)" },
  { opacity: 1, transform: "none" },
];
const TIMING: KeyframeAnimationOptions = { duration: 600, easing: "cubic-bezier(0.2, 0.8, 0.2, 1)", fill: "backwards" };

function isCard(el: Element) {
  return el.matches(CARD) && !el.matches(NOT_ITSELF) && !el.matches(NOT_INSIDE) && !!el.closest("main") && !el.querySelector("[role='dialog'], dialog[open]");
}

export function RiseOnScroll() {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined" || !("animate" in Element.prototype)) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const seen = new WeakSet<Element>();
    const held = new Map<Element, Animation>();

    // A held card coming into view: it rises.
    const reveal = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const anim = held.get(e.target);
        reveal.unobserve(e.target);
        held.delete(e.target);
        anim?.play();
      }
    });

    // Within two screens of the bottom edge: hold it at the start of the rise.
    const near = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          near.unobserve(e.target);
          // Already on screen (or above it): leave it as it is.
          if (e.boundingClientRect.top <= window.innerHeight) continue;
          const anim = e.target.animate(KEYFRAMES, TIMING);
          anim.pause();
          held.set(e.target, anim);
          reveal.observe(e.target);
        }
      },
      { rootMargin: "0px 0px 200% 0px" },
    );

    const scan = (root: Element) => {
      const found = root.matches(CARD) ? [root] : [];
      found.push(...root.querySelectorAll(CARD));
      for (const el of found) {
        if (seen.has(el)) continue;
        seen.add(el);
        if (isCard(el)) near.observe(el);
      }
    };

    // New pages and streamed sections: look at what was added, once a frame.
    let pending: Element[] = [];
    let frame = 0;
    const flush = () => {
      frame = 0;
      const roots = pending;
      pending = [];
      for (const r of roots) if (r.isConnected) scan(r);
      for (const [el, anim] of held) {
        if (el.isConnected) continue;
        anim.cancel();
        held.delete(el);
        reveal.unobserve(el);
      }
    };
    const mo = new MutationObserver((records) => {
      for (const r of records) for (const n of r.addedNodes) if (n instanceof Element) pending.push(n);
      if (pending.length && !frame) frame = requestAnimationFrame(flush);
    });

    const main = document.querySelector("main");
    if (main) scan(main);
    mo.observe(document.body, { childList: true, subtree: true });

    return () => {
      mo.disconnect();
      near.disconnect();
      reveal.disconnect();
      if (frame) cancelAnimationFrame(frame);
      for (const anim of held.values()) anim.cancel();
      held.clear();
    };
  }, []);
  return null;
}
