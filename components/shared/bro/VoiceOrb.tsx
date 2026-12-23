"use client";

import { useEffect, useRef } from "react";
import { DiplomaBroMark } from "./DiplomaBroIcon";

export type OrbWho = "you" | "thinking" | "bro" | "muted";

/** Drawn in a square this big, shown at `size`. */
const SIZE = 168;
const POINTS = 72;
/** Three strands, each with its own wobble: bumps round the ring, speed, thickness, strength. */
const STRANDS = [
  { bumps: 3, speed: 0.9, width: 2.6, alpha: 0.95 },
  { bumps: 5, speed: -1.3, width: 1.8, alpha: 0.6 },
  { bumps: 7, speed: 1.9, width: 1.2, alpha: 0.4 },
];

/** Bro with a ring of light around him: it takes your voice's shape while you talk, his while he does, and circles while he thinks. */
export function VoiceOrb({ size = SIZE, who, mine, his }: { size?: number; who: OrbWho; mine?: () => number; his?: () => number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const face = useRef<HTMLSpanElement>(null);
  const live = useRef({ who, mine, his });
  useEffect(() => void (live.current = { who, mine, his }));

  useEffect(() => {
    const el = canvas.current;
    const g = el?.getContext("2d");
    if (!el || !g) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    el.width = el.height = Math.round(size * dpr);
    const scale = el.width / SIZE;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // Bro's own light, which follows the accent colour (DiplomaBroIcon.module.css).
    const icon = face.current?.querySelector("svg");
    let level = 0;
    let think = 0;
    let warm = 0;
    let light = "#3ee0ff";
    let frames = 0;
    let raf = 0;

    const draw = (ms: number) => {
      raf = requestAnimationFrame(draw);
      const { who: w, mine: m, his: h } = live.current;
      const t = still ? 0 : ms / 1000;
      if (frames++ % 60 === 0 && icon) light = getComputedStyle(icon).getPropertyValue("--bro-cyan").trim() || light;
      const target = w === "bro" ? (h?.() ?? 0) : w === "you" ? (m?.() ?? 0) : 0;
      // Quick to rise, slower to settle, the way a voice does.
      level += (target - level) * (target > level ? 0.35 : 0.1);
      think += ((w === "thinking" ? 1 : 0) - think) * 0.08;
      warm += ((w === "you" ? 1 : 0) - warm) * 0.1;
      if (face.current) face.current.style.scale = String(1 + (w === "bro" ? level * 0.07 : 0));

      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.clearRect(0, 0, SIZE, SIZE);
      g.globalCompositeOperation = "lighter";
      const c = SIZE / 2;
      const dim = w === "muted" ? 0.25 : 1;
      STRANDS.forEach((s, i) => {
        const wobble = 1.4 + level * (13 - i * 2);
        const r0 = 58 + level * 6 + Math.sin(t * 1.2 + i) * 0.8;
        // Yours is lamplight, his is his own colour; in between, both.
        [[light, 1 - warm], ["#ffd9a0", warm]].forEach(([colour, amount]) => {
          if ((amount as number) < 0.02) return;
          g.strokeStyle = colour as string;
          g.lineWidth = s.width;
          const at = (q: number) => {
            const a = (q / POINTS) * Math.PI * 2;
            const r = r0 + wobble * 0.5 * (Math.sin(a * s.bumps + t * s.speed * 2) + 0.6 * Math.sin(a * (s.bumps + 2) - t * s.speed * 3));
            return [c + Math.cos(a) * r, c + Math.sin(a) * r] as const;
          };
          if (think < 0.03) {
            // One smooth line; in pieces, the joins would show as beads.
            g.globalAlpha = dim * s.alpha * (amount as number);
            g.beginPath();
            for (let p = 0; p < POINTS; p++) g.lineTo(...at(p));
            g.closePath();
            return g.stroke();
          }
          for (let p = 0; p < POINTS; p++) {
            // Thinking: a bright head with a long tail runs round the ring.
            const chase = ((((p / POINTS - t * 0.55 * (i % 2 ? -1 : 1) - i / 3) % 1) + 1) % 1) ** 3;
            g.globalAlpha = dim * s.alpha * (amount as number) * (1 - think + think * chase);
            g.beginPath();
            g.moveTo(...at(p));
            g.lineTo(...at(p + 1));
            g.stroke();
          }
        });
      });
      g.globalAlpha = 1;
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [size]);

  return (
    <span className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
      <span ref={face}>
        <DiplomaBroMark size={Math.round(size * 0.55)} state={who === "thinking" ? "thinking" : who === "bro" ? "answering" : "idle"} />
      </span>
    </span>
  );
}
