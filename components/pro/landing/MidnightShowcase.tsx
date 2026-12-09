"use client";

import { useState } from "react";
import { Check, Sparkles } from "lucide-react";
import { BroAvatar } from "@/components/shared/BroAvatar";
import { MidnightPreviewButton } from "@/components/shared/MidnightPreview";
import { ProCta, ctaSecondaryClass } from "./ProCta";

// Midnight on /pro, shown rather than described. data-theme="midnight"
// scopes Midnight's real tokens to this section, so it looks like Midnight
// whatever theme the student is on, and stays right when the theme changes.
// The swatches repaint the section with each Pro background's Midnight
// version (the same gradients as [data-bg=…][data-theme="midnight"] in
// globals.css); "Try it" previews the whole site for 3 seconds.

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

export function MidnightShowcase({ ctaHref, ctaLabel }: { ctaHref: string; ctaLabel: string }) {
  const [bg, setBg] = useState<(typeof BACKGROUNDS)[number]>(BACKGROUNDS[0]);

  return (
    <section
      id="midnight"
      data-theme="midnight"
      style={{ background: bg.css }}
      className="relative overflow-hidden rounded-[2rem] p-lg md:p-[3.5rem] grid grid-cols-1 lg:grid-cols-[1fr_1.1fr] gap-xl items-center text-on-surface transition-[background] duration-500"
      aria-labelledby="midnight-heading"
    >
      <div className="flex flex-col gap-lg min-w-0">
        <div className="flex flex-col gap-sm">
          <span className="self-start inline-flex items-center gap-xs rounded-full bg-primary-container text-on-primary-container px-sm py-px text-label-sm font-bold uppercase tracking-wide">
            <Sparkles size={12} aria-hidden="true" /> Only in Pro
          </span>
          <h2 id="midnight-heading" className="font-serif font-bold text-headline-lg md:text-[2.5rem] md:leading-[1.2]">
            Study after dark, in style
          </h2>
          <p className="text-body-lg text-on-surface-variant">
            Midnight: deep navy, frosted cards and ice-blue accents that are easy on the eyes at 11pm. This whole section is the real theme. Pick a background to go with
            it.
          </p>
        </div>

        <div role="radiogroup" aria-label="Background" className="flex flex-wrap gap-sm">
          {BACKGROUNDS.map((b) => {
            const on = b.id === bg.id;
            return (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={on}
                onClick={() => setBg(b)}
                className={`inline-flex items-center gap-sm rounded-full border pl-xs pr-md py-xs text-label-md font-semibold cursor-pointer transition ${
                  on ? "border-primary bg-primary-fixed text-on-surface" : "border-outline-variant text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
                }`}
              >
                <span className="relative w-6 h-6 rounded-full border border-white/20" style={{ background: b.css }} aria-hidden="true">
                  {on && <Check size={12} strokeWidth={3} className="absolute inset-0 m-auto text-white" />}
                </span>
                {b.name}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-sm">
          <ProCta href={ctaHref} label={ctaLabel} className="w-full sm:w-auto" />
          <MidnightPreviewButton className={`${ctaSecondaryClass} w-full sm:w-auto cursor-pointer disabled:opacity-60`} label="Try it on the whole site" />
        </div>
      </div>

      <MockScreen />
    </section>
  );
}

/** A small practice screen in Midnight: a question, its options and Bro. Decorative. */
function MockScreen() {
  return (
    <div className="min-w-0 rounded-3xl border border-outline-variant bg-surface-container-low shadow-2xl shadow-black/40 overflow-hidden" aria-hidden="true">
      <div className="flex items-center gap-xs px-md py-sm border-b border-outline-variant">
        <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
        <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
        <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
        <span className="ml-sm text-label-sm text-on-surface-variant truncate">Practice · Physics HL · Thermal physics</span>
      </div>
      <div className="p-md md:p-lg flex flex-col gap-md">
        <div className="flex items-center gap-sm">
          <div className="flex-1 h-1.5 rounded-full bg-surface-container-highest overflow-hidden">
            <div className="h-full w-3/5 rounded-full bg-primary" />
          </div>
          <span className="text-label-sm text-on-surface-variant tabular-nums">3 / 5</span>
        </div>
        <div className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-md flex flex-col gap-sm">
          <p className="text-label-sm font-semibold text-on-surface-variant">Question 3 · 1 mark</p>
          <p className="text-body-md text-on-surface">A gas is compressed at constant temperature. What happens to the average kinetic energy of its molecules?</p>
          <ul className="flex flex-col gap-xs">
            {["It increases", "It stays the same", "It decreases"].map((t, i) => (
              <li
                key={t}
                className={`rounded-xl border px-md py-sm text-label-md flex items-center justify-between ${
                  i === 1 ? "border-primary bg-primary-fixed text-on-surface font-semibold" : "border-outline-variant text-on-surface-variant"
                }`}
              >
                {t}
                {i === 1 && <Check size={14} strokeWidth={3} className="text-primary" />}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex items-start gap-sm">
          <BroAvatar size={26} className="shrink-0 mt-0.5" />
          <p className="rounded-2xl bg-surface-container px-md py-sm text-label-md text-on-surface">
            Right: temperature is what sets average kinetic energy, so it doesn&apos;t change. The pressure is what goes up.
          </p>
        </div>
      </div>
    </div>
  );
}
