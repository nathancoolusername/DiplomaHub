"use client";

import { useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { Check, Moon, Sparkles, Sun } from "lucide-react";
import { ACCENTS, BACKDROPS, readStoredAppearance, storeAppearance, type Appearance } from "@/lib/appearance";
import { setAppearanceAction, setThemeAction } from "@/app/actions/viewer";
import { switchTheme } from "@/components/shared/theme-transition";
import { useStoredAppearance } from "@/components/shared/StylePicker";

// The welcome step's palette: theme, accent and background in one place,
// all unlocked (they've just joined Pro). Saved to the account like the
// menu's picker, so it follows them to other devices.

const THEMES = [
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "midnight", label: "Midnight", Icon: Sparkles },
] as const;

const noop = () => () => {};

export function MakeItYours() {
  const { theme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [picked, setPicked] = useState<string | null>(null);
  const current = useStoredAppearance();
  const activeTheme = picked ?? (mounted ? theme : null);

  const chooseTheme = (value: (typeof THEMES)[number]["value"]) => {
    setPicked(value);
    void switchTheme(setTheme, value).then(() => setPicked(null));
    void setThemeAction(value).catch(() => {});
  };
  const choose = (patch: Partial<Appearance>) => {
    const next = { ...readStoredAppearance(), ...patch };
    storeAppearance(next);
    void setAppearanceAction(next).catch(() => {});
  };

  const ring = (on: boolean) => (on ? "ring-2 ring-on-surface" : "group-hover:ring-2 group-hover:ring-outline");

  return (
    <section aria-labelledby="yours-heading" className="w-full rounded-3xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-lg">
      <div className="flex flex-col gap-xs text-center">
        <h2 id="yours-heading" className="font-semibold text-on-surface">
          Make it yours
        </h2>
        <p className="text-label-md text-on-surface-variant">Change it any time from the palette in the menu bar.</p>
      </div>

      <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-sm">
        {THEMES.map(({ value, label, Icon }) => {
          const on = activeTheme === value;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => chooseTheme(value)}
              className={`rounded-2xl border p-sm flex flex-col items-center gap-xs cursor-pointer transition-colors ${
                on ? "border-primary bg-primary/10 text-on-surface" : "border-outline-variant text-on-surface-variant hover:text-on-surface"
              }`}
            >
              <Icon size={18} aria-hidden="true" />
              <span className="text-label-md font-semibold">{label}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-sm">
        <p className="text-label-md font-semibold text-on-surface">Accent colour</p>
        <div role="radiogroup" aria-label="Accent colour" className="flex flex-wrap justify-center gap-sm">
          {ACCENTS.map((a) => {
            const on = current.accent === a.id;
            return (
              <button
                key={a.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={a.name}
                title={`${a.name} · ${a.blurb}`}
                onClick={() => choose({ accent: a.id })}
                className="flex flex-col items-center gap-0.5 cursor-pointer group w-14"
              >
                <span
                  className={`w-9 h-9 rounded-[50%] flex items-center justify-center ring-offset-2 ring-offset-surface-container-lowest transition-shadow ${ring(on)}`}
                  style={{ background: a.swatch }}
                >
                  {on && <Check size={14} className="text-white" aria-hidden="true" />}
                </span>
                <span className="text-[11px] leading-tight text-on-surface-variant">{a.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col gap-sm">
        <p className="text-label-md font-semibold text-on-surface">Background</p>
        <div role="radiogroup" aria-label="Background" className="grid grid-cols-2 sm:grid-cols-4 gap-sm">
          {BACKDROPS.map((b) => {
            const on = current.backdrop === b.id;
            return (
              <button
                key={b.id}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={b.name}
                onClick={() => choose({ backdrop: b.id })}
                className="flex flex-col items-center gap-0.5 cursor-pointer group"
              >
                <span
                  className={`w-full h-12 rounded-xl border border-outline-variant flex items-center justify-center ring-offset-2 ring-offset-surface-container-lowest ${ring(on)}`}
                  style={{ background: b.preview }}
                >
                  {on && <Check size={14} className="text-[#0b1c30]" aria-hidden="true" />}
                </span>
                <span className="text-[11px] leading-tight text-on-surface-variant">{b.name}</span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
