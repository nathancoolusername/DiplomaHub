"use client";

import { useState } from "react";
import { Check, MoonStar } from "lucide-react";
import { BroAvatar } from "@/components/shared/BroAvatar";
import { MidnightPreviewButton } from "@/components/shared/MidnightPreview";
import { Paper } from "@/components/design/Paper";
import { PenMark, PenScore } from "@/components/home/marked/pen";
import { ProCta, ctaSecondaryClass } from "./ProCta";

// Midnight on /pro, shown rather than described. data-theme="midnight"
// scopes Midnight's real tokens to this section, so it looks like Midnight
// whatever theme the student is on, and stays right when the theme changes.
// The tiles repaint the section with each Pro background's Midnight version
// (the same gradients as [data-bg=…][data-theme="midnight"] in globals.css):
// every background is its own layer, so picking one crossfades instead of
// jumping. "Try it" previews the whole site for 3 seconds.

const BACKGROUNDS = [
  {
    id: "plain",
    name: "Midnight",
    css: "radial-gradient(120% 140% at 50% 130%, rgba(30, 80, 230, 0.55) 0%, rgba(0, 44, 152, 0.35) 40%, transparent 75%), linear-gradient(180deg, #02040c 0%, #020a2a 50%, #001650 100%)",
  },
  {
    id: "dawn",
    name: "Dawn",
    css: "radial-gradient(120% 90% at 50% 120%, rgba(255, 130, 90, 0.38) 0%, rgba(170, 50, 120, 0.3) 40%, transparent 75%), linear-gradient(180deg, #03040c 0%, #120a2a 50%, #2a0f3a 100%)",
  },
  {
    id: "aurora",
    name: "Aurora",
    css: "radial-gradient(70% 80% at 20% 115%, rgba(43, 200, 160, 0.38) 0%, transparent 70%), radial-gradient(70% 80% at 80% 115%, rgba(60, 110, 255, 0.4) 0%, transparent 70%), linear-gradient(180deg, #02040c 0%, #021428 50%, #01283a 100%)",
  },
  {
    id: "dusk",
    name: "Dusk",
    css: "radial-gradient(120% 90% at 50% 120%, rgba(140, 90, 255, 0.42) 0%, rgba(60, 40, 170, 0.32) 40%, transparent 75%), linear-gradient(180deg, #04030c 0%, #0e0a2e 50%, #1d1450 100%)",
  },
] as const;

type Bg = (typeof BACKGROUNDS)[number]["id"];

// A faint, fixed star field (decorative; no animation, so nothing to switch off).
const STARS = [
  [8, 14, 1.5], [17, 62, 1], [24, 30, 2], [33, 8, 1], [41, 48, 1.5], [52, 18, 1], [58, 72, 1], [63, 36, 2], [71, 10, 1.5],
  [78, 54, 1], [86, 24, 1.5], [92, 66, 1], [12, 84, 1], [47, 90, 1.5], [96, 40, 1], [29, 76, 1],
] as const;
const starField = STARS.map(([x, y, r]) => `radial-gradient(${r}px ${r}px at ${x}% ${y}%, rgba(255,255,255,0.7), transparent)`).join(", ");

export function MidnightShowcase({ ctaHref, ctaLabel }: { ctaHref: string; ctaLabel: string }) {
  const [bg, setBg] = useState<Bg>("plain");

  return (
    <section
      id="midnight"
      data-theme="midnight"
      className="relative isolate overflow-hidden rounded-xl bg-[#02040c] p-lg md:p-[3.5rem] grid grid-cols-1 lg:grid-cols-[1fr_1.05fr] gap-xl lg:gap-[3.5rem] items-center text-on-surface"
      aria-labelledby="midnight-heading"
    >
      {/* The backgrounds, stacked: only the picked one is visible, so switching crossfades. */}
      {BACKGROUNDS.map((b) => (
        <div
          key={b.id}
          aria-hidden="true"
          className={`absolute inset-0 -z-10 transition-opacity duration-700 ease-out ${b.id === bg ? "opacity-100" : "opacity-0"}`}
          style={{ background: b.css }}
        />
      ))}
      <div aria-hidden="true" className="absolute inset-0 -z-10 opacity-70" style={{ background: starField }} />

      <div className="flex flex-col gap-lg min-w-0">
        <div className="flex flex-col gap-sm">
          <p className="inline-flex items-center gap-xs text-label-md font-medium text-on-surface-variant">
            <MoonStar size={14} aria-hidden="true" /> Only in Pro
          </p>
          <h2 id="midnight-heading" className="font-semibold tracking-[-0.03em] text-headline-lg md:text-[2.75rem] md:leading-[1.08]">
            Study after dark, in style.
          </h2>
          <p className="text-body-lg text-on-surface-variant">
            Midnight: deep navy, frosted paper and ice-blue accents that are easy on the eyes at 11pm. This whole section is the real theme. Pick a background.
          </p>
        </div>

        <div role="radiogroup" aria-label="Background" className="grid grid-cols-4 gap-sm max-w-[26rem]">
          {BACKGROUNDS.map((b) => {
            const on = b.id === bg;
            return (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setBg(b.id)}
                className="group flex flex-col items-center gap-xs cursor-pointer"
              >
                <span
                  className={`relative w-full aspect-[4/5] rounded-lg border transition-[transform,box-shadow,border-color] duration-200 group-hover:-translate-y-0.5 ${
                    on ? "border-white/70 shadow-[0_0_0_3px_rgba(255,255,255,0.12)]" : "border-white/15"
                  }`}
                  style={{ background: b.css }}
                  aria-hidden="true"
                >
                  {on && (
                    <span className="absolute right-1.5 top-1.5 w-5 h-5 rounded-[50%] bg-white text-[#02040c] flex items-center justify-center">
                      <Check size={12} strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span className={`text-label-md ${on ? "font-semibold text-on-surface" : "text-on-surface-variant group-hover:text-on-surface"}`}>{b.name}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-sm">
          <ProCta href={ctaHref} label={ctaLabel} className="w-full sm:w-auto" />
          <MidnightPreviewButton className={`${ctaSecondaryClass} w-full sm:w-auto cursor-pointer disabled:opacity-60`} label="Try it on the whole site" />
        </div>
      </div>

      <MockSheet />
    </section>
  );
}

/** A marked practice question on Midnight's frosted paper, floating. Decorative. */
function MockSheet() {
  return (
    <div className="min-w-0 [perspective:1400px]" aria-hidden="true">
      <div className="dm-float">
        <div className="[transform:rotateY(-8deg)_rotateX(4deg)] [transform-style:preserve-3d]">
          <Paper
            raised
            margin={
              <>
                <span className="text-label-md font-semibold text-on-surface-variant">3</span>
                <PenMark right size={24} />
              </>
            }
            className="pr-lg py-lg flex flex-col gap-md shadow-[0_40px_80px_-30px_rgba(0,0,0,0.8)]"
          >
            <div className="flex items-center justify-between gap-sm">
              <p className="text-label-sm font-semibold text-on-surface-variant">Physics HL · Thermal physics · [1 mark]</p>
              <PenScore className="text-[1.6rem]">1/1</PenScore>
            </div>
            <p className="text-body-md text-on-surface">A gas is compressed at constant temperature. What happens to the average kinetic energy of its molecules?</p>
            <ul className="grid grid-cols-1 gap-xs">
              {["It increases", "It stays the same", "It decreases"].map((t, i) => (
                <li
                  key={t}
                  className={`rounded-lg border px-md py-2 text-label-md flex items-center justify-between ${
                    i === 1 ? "border-primary text-on-surface font-semibold" : "border-outline-variant text-on-surface-variant"
                  }`}
                >
                  {t}
                  {i === 1 && <Check size={14} strokeWidth={3} className="text-primary" />}
                </li>
              ))}
            </ul>
            <div className="flex items-start gap-sm border-t border-outline-variant pt-md">
              <BroAvatar size={24} className="shrink-0 mt-0.5" />
              <p className="text-label-md text-on-surface-variant">
                Right: temperature sets the average kinetic energy, so it doesn&apos;t change. The pressure is what goes up.
              </p>
            </div>
          </Paper>
        </div>
      </div>
    </div>
  );
}
