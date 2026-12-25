"use client";

import { useEffect, useRef, useSyncExternalStore } from "react";
import { Snowflake } from "lucide-react";

/** The last day of snow is Sunday 10 January 2027 (Irish time, UTC in winter). After it this renders nothing and can be deleted. */
const SNOW_ENDS_AT = Date.parse("2027-01-11T00:00:00Z");
const KEY = "dh-snow";
const CHANGED = "dh-snow-changed";

type State = "none" | "on" | "off";

// Read in the browser, never on the server: the signed-out homepage is cached for everyone.
function read(): State {
  if (Date.now() >= SNOW_ENDS_AT) return "none";
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return "none";
  try {
    return localStorage.getItem(KEY) === "off" ? "off" : "on";
  } catch {
    return "on";
  }
}

function subscribe(onChange: () => void) {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  motion.addEventListener("change", onChange);
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => {
    motion.removeEventListener("change", onChange);
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGED, onChange);
  };
}

function save(next: "on" | "off") {
  try {
    localStorage.setItem(KEY, next);
  } catch {
    // Private windows can refuse storage: the button does nothing there.
  }
  window.dispatchEvent(new Event(CHANGED));
}

/**
 * Winter-break snow on Home, signed in and out: it settles on the cards and
 * can be brushed off (engine.ts, loaded only when it's snowing).
 */
export function Snow() {
  const state = useSyncExternalStore<State>(subscribe, read, () => "none");
  if (state === "none") return null;
  const on = state === "on";
  const label = on ? "Turn the snow off" : "Turn the snow on";
  return (
    <>
      {on && <SnowLayers />}
      <button
        type="button"
        onClick={() => save(on ? "off" : "on")}
        aria-label={label}
        title={label}
        className="fixed left-md z-40 bottom-[calc(var(--tabbar-h)+1.75rem)] grid place-items-center size-9 rounded-full border border-outline-variant bg-surface glass text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer print:hidden"
      >
        <Snowflake size={17} aria-hidden="true" className={on ? "text-primary" : "opacity-60"} />
      </button>
    </>
  );
}

function SnowLayers() {
  const sky = useRef<HTMLCanvasElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const ground = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let stop: (() => void) | undefined;
    let gone = false;
    import("./engine")
      .then(({ startSnow }) => {
        if (gone || !sky.current || !layer.current || !ground.current) return;
        stop = startSnow({ sky: sky.current, layer: layer.current, ground: ground.current });
      })
      .catch(() => {}); // No snow is fine.
    return () => {
      gone = true;
      stop?.();
    };
  }, []);

  return (
    <div aria-hidden="true" className="print:hidden">
      {/* Piles on the cards: in the page, so they scroll with it. */}
      <div ref={layer} className="absolute left-0 top-0 size-0 z-30 pointer-events-none" />
      <canvas ref={ground} className="fixed left-0 bottom-[var(--tabbar-h)] z-30 pointer-events-none" />
      <canvas ref={sky} className="fixed inset-0 size-full z-30 pointer-events-none" />
    </div>
  );
}
