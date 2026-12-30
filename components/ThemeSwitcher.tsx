"use client";

import { useTheme } from "next-themes";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Monitor, Moon, Palette, Sparkles, Sun } from "lucide-react";
import { StylePicker } from "./shared/StylePicker";
import { StyleTip } from "./StyleTip";
import { switchTheme } from "./shared/theme-transition";
import { setThemeAction } from "@/app/actions/viewer";
import { loadViewerPrefs, useIsPro } from "./shared/use-is-pro";
import { UpgradePopover } from "./shared/ProUpsell";
import { MidnightPreviewButton } from "./shared/MidnightPreview";
import { access } from "@/lib/plans";

// Theme picker in the nav: System, Light, Dark and Midnight, then the
// palette button for accent colours and backgrounds (StylePicker). Midnight is a
// DiplomaPro theme (lib/plans.ts "midnight_theme"): everyone sees it, but
// for free users it opens the upsell with a 3-second preview instead.
// While Pro is coming soon, access() makes it free for everyone.
// `compact` (the desktop nav): one button showing the current theme, which
// opens the same row underneath, so the bar stays quiet.
const OPTIONS = [
  { value: "system", label: "System", Icon: Monitor },
  { value: "light", label: "Light", Icon: Sun },
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "midnight", label: "Midnight", Icon: Sparkles },
] as const;

const subscribe = () => () => {};

export function ThemeSwitcher({
  popoverAlign = "right",
  tip = false,
  compact = false,
}: {
  popoverAlign?: "left" | "right";
  tip?: boolean;
  compact?: boolean;
}) {
  const { theme, setTheme } = useTheme();
  // The saved theme is only known on the client; render a neutral state on
  // the server so hydration matches.
  const mounted = useSyncExternalStore(subscribe, () => true, () => false);
  const isPro = useIsPro();
  const hasMidnight = access("midnight_theme", isPro === true).allowed;
  // Highlight the pressed option immediately, before the animated switch.
  const [pressed, setPressed] = useState<string | null>(null);
  const [upsell, setUpsell] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [styles, setStyles] = useState(false);
  const current = pressed ?? theme;
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  // The compact row closes on a click outside or Escape.
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", away);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", away);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const shown = mounted && OPTIONS.some((o) => o.value === current) ? current : "system";

  const choose = async (value: string) => {
    if (value === "midnight" && !hasMidnight) {
      // Plan not known yet: ask before showing the upsell to someone who has Pro.
      const known = isPro ?? (await loadViewerPrefs())?.isPro;
      if (known === false) {
        setOpen(false);
        setUpsell(true);
        return;
      }
    }
    setPressed(value);
    void switchTheme(setTheme, value).then(() => setPressed(null));
    // Saved to the account so it follows them to other devices (signed-in only).
    void loadViewerPrefs().then((p) => {
      if (p?.signedIn) void setThemeAction(value as "system" | "light" | "dark" | "midnight").catch(() => {});
    });
  };

  const row = (
      <div
        role="radiogroup"
        aria-label="Theme"
        className={`flex items-center gap-0.5 p-0.5 rounded-full border border-outline-variant ${
          compact ? "bg-surface-raised shadow-lg absolute top-full right-0 mt-sm z-50" : "bg-surface-container-low"
        }`}
      >
        {OPTIONS.map(({ value, label, Icon }) => {
          const active = mounted && current === value;
          const locked = value === "midnight" && isPro === false && !hasMidnight;
          return (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={locked ? `${label} (DiplomaPro)` : label}
              title={locked ? `${label} · DiplomaPro` : label}
              onClick={() => void choose(value)}
              className={`relative p-1.5 rounded-[50%] cursor-pointer transition-colors ${
                active ? "bg-primary text-on-primary" : "text-on-surface-variant hover:text-primary"
              }`}
            >
              <Icon size={16} aria-hidden="true" />
              {locked && <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-[50%] bg-tertiary" aria-hidden="true" />}
            </button>
          );
        })}
        <span className="w-px h-4 bg-outline-variant mx-0.5" aria-hidden="true" />
        <button
          type="button"
          onClick={() => {
            setUpsell(false);
            setOpen(false);
            setStyles((v) => !v);
          }}
          aria-label="Colours and backgrounds"
          aria-expanded={styles}
          title="Colours and backgrounds"
          className={`p-1.5 rounded-[50%] cursor-pointer transition-colors ${styles ? "bg-primary text-on-primary" : "text-on-surface-variant hover:text-primary"}`}
        >
          <Palette size={16} aria-hidden="true" />
        </button>
      </div>
  );

  return (
    <div className="relative" ref={box}>
      {compact ? (
        <>
          <button
            type="button"
            onClick={() => {
              setStyles(false);
              setUpsell(false);
              setOpen((v) => !v);
            }}
            aria-label="Theme and colours"
            aria-expanded={open}
            title="Theme and colours"
            className={`p-2 rounded-[50%] cursor-pointer transition-colors ${
              open ? "bg-surface-container text-on-surface" : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
            }`}
          >
            {OPTIONS.map(({ value, Icon }) => (value === shown ? <Icon key={value} size={20} aria-hidden="true" /> : null))}
          </button>
          {open && row}
        </>
      ) : (
        row
      )}
      {/* The one-time "Make it yours" tip, its arrow on the palette button (the nav's desktop picker only). */}
      {tip && !styles && <StyleTip arrowClass="right-[9px]" />}
      {styles && (
        <StylePicker isPro={isPro} onClose={() => setStyles(false)} className={`absolute top-full mt-sm ${popoverAlign === "right" ? "right-0" : "left-0"}`} />
      )}
      {upsell && (
        <UpgradePopover
          feature="Midnight"
          description="A calm, deep-navy theme with frosted cards and ice-blue accents."
          // Stays open while the preview runs, so it can switch back.
          onClose={() => !previewing && setUpsell(false)}
          className={`absolute top-full mt-sm ${popoverAlign === "right" ? "right-0" : "left-0"}`}
          extra={
            <MidnightPreviewButton
              onStart={() => setPreviewing(true)}
              onDone={() => setPreviewing(false)}
              className="rounded-lg border border-primary text-primary px-md py-xs text-label-md font-semibold hover:bg-primary-fixed disabled:opacity-60 cursor-pointer"
            />
          }
        />
      )}
    </div>
  );
}
