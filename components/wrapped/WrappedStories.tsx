"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Download, Loader2, Pause, Play, RotateCcw, Share2 } from "lucide-react";
import type { StoryCard } from "@/lib/wrapped";
import { STORY_H, STORY_W, StoryArt, type StoryFonts } from "./StoryArt";

const FONTS: StoryFonts = { serif: "var(--font-serif)", sans: "var(--font-sans)" };
const SECONDS = 6.5;

/** A card drawn at story size, scaled to whatever width it's given. */
export function ScaledStory({ card, index, total, className = "" }: { card: StoryCard; index?: number; total?: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.3);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => setScale(el.clientWidth / STORY_W);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <div ref={ref} className={`relative w-full overflow-hidden ${className}`} style={{ aspectRatio: `${STORY_W} / ${STORY_H}` }}>
      <div style={{ position: "absolute", left: 0, top: 0, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        <StoryArt card={card} fonts={FONTS} index={index} total={total} />
      </div>
    </div>
  );
}

/**
 * Wrapped as stories: tap the right side (or →) for the next card, the left
 * side (or ←) to go back, hold to pause. "Post to story" shares the card as a
 * 1080 × 1920 image (the phone's share sheet: Instagram, Snapchat, WhatsApp…)
 * or downloads it where sharing files isn't supported.
 */
export function WrappedStories({ cards, imageUrl, autoPlay = true }: { cards: StoryCard[]; /** The story image for a card id. */ imageUrl: (cardId: string) => string; autoPlay?: boolean }) {
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(autoPlay);
  const [held, setHeld] = useState(false);
  const [progress, setProgress] = useState(0);
  const [sharing, setSharing] = useState<"idle" | "busy" | "saved" | "error">("idle");
  const total = cards.length;
  const card = cards[Math.min(i, total - 1)];
  const last = i >= total - 1;

  const progressRef = useRef(0);
  const go = useCallback(
    (to: number) => {
      setI(Math.max(0, Math.min(total - 1, to)));
      progressRef.current = 0;
      setProgress(0);
      setSharing("idle");
    },
    [total],
  );

  // Auto-advance; paused while held, while sharing, on the last card or with the tab hidden.
  useEffect(() => {
    if (!playing || held || sharing === "busy" || last) return;
    let raf = 0;
    let prev = performance.now();
    let p = progressRef.current;
    const tick = (now: number) => {
      if (document.visibilityState === "visible") p += (now - prev) / (SECONDS * 1000);
      prev = now;
      progressRef.current = p;
      if (p >= 1) {
        go(i + 1);
        return;
      }
      setProgress(p);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, held, sharing, last, i, go]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(i + 1);
      else if (e.key === "ArrowLeft") go(i - 1);
      else if (e.key === " ") {
        e.preventDefault();
        setPlaying((p) => !p);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [i, go]);

  // A press under 250 ms is a tap (left third back, the rest forward); longer is a hold (pause).
  const downAt = useRef(0);
  const onPointerDown = () => {
    downAt.current = Date.now();
    setHeld(true);
  };
  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    setHeld(false);
    if (Date.now() - downAt.current > 250) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (e.clientX - rect.left < rect.width / 3) go(i - 1);
    else go(i + 1);
  };

  async function post() {
    setSharing("busy");
    try {
      const res = await fetch(imageUrl(card.id));
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      const file = new File([blob], `diplomahub-wrapped-${card.id}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] })) {
        try {
          await navigator.share({ files: [file], title: "My DiplomaHub Wrapped" });
          setSharing("idle");
        } catch (e) {
          // Closing the share sheet isn't an error.
          setSharing(e instanceof DOMException && e.name === "AbortError" ? "idle" : "error");
        }
        return;
      }
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setSharing("saved");
    } catch {
      setSharing("error");
    }
  }

  return (
    <div className="flex flex-col items-center gap-md w-full">
      <div className="relative w-full max-w-[min(420px,calc((100dvh-20rem)*0.5625))] select-none">
        {/* Progress, one segment per card */}
        <div className="absolute z-10 top-3 left-3 right-3 flex gap-1" aria-hidden="true">
          {cards.map((c, k) => (
            <span key={c.id} className="h-1 flex-1 rounded-full bg-white/35 overflow-hidden">
              <span className="block h-full bg-white" style={{ width: `${k < i ? 100 : k === i ? Math.min(100, progress * 100) : 0}%` }} />
            </span>
          ))}
        </div>
        <div
          role="group"
          aria-roledescription="story"
          aria-label={`Card ${i + 1} of ${total}`}
          className="rounded-[28px] overflow-hidden shadow-2xl cursor-pointer touch-manipulation"
          onPointerDown={onPointerDown}
          onPointerUp={onPointerUp}
          onPointerLeave={() => setHeld(false)}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div key={card.id} className="dh-wrap-in">
            <ScaledStory card={card} />
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-sm">
        <button type="button" onClick={() => go(i - 1)} disabled={i === 0} className="w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20 disabled:opacity-30" aria-label="Previous card">
          <ChevronLeft size={20} />
        </button>
        <button type="button" onClick={() => setPlaying((p) => !p)} className="w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20" aria-label={playing ? "Pause" : "Play"}>
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <button
          type="button"
          onClick={post}
          disabled={sharing === "busy"}
          className="inline-flex items-center gap-sm rounded-full bg-white text-[#1a1446] px-lg h-11 font-semibold hover:bg-white/90 disabled:opacity-70"
        >
          {sharing === "busy" ? <Loader2 size={18} className="animate-spin" aria-hidden="true" /> : <Share2 size={18} aria-hidden="true" />}
          Post to story
        </button>
        {last ? (
          <button type="button" onClick={() => go(0)} className="w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20" aria-label="Watch again">
            <RotateCcw size={18} />
          </button>
        ) : (
          <button type="button" onClick={() => go(i + 1)} className="w-11 h-11 rounded-full bg-white/10 text-white flex items-center justify-center hover:bg-white/20" aria-label="Next card">
            <ChevronRight size={20} />
          </button>
        )}
      </div>
      <p className="text-label-md text-white/70 min-h-5 text-center" aria-live="polite">
        {sharing === "saved" ? (
          <span className="inline-flex items-center gap-xs">
            <Download size={14} aria-hidden="true" /> Saved. Add it to your story from your photos.
          </span>
        ) : sharing === "error" ? (
          "Couldn't make the image just now. Try again in a moment."
        ) : (
          "Tap to go forward · hold to pause"
        )}
      </p>
    </div>
  );
}
