"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useTheme } from "next-themes";
import { setThemeAction } from "@/app/actions/viewer";
import { loadViewerPrefs, useAuthKey } from "./shared/use-is-pro";
import { midnightPreview } from "./shared/theme-transition";
import { access } from "@/lib/plans";
import { DEFAULT_APPEARANCE, readStoredAppearance, storeAppearance, type Appearance } from "@/lib/appearance";
import { setAppearanceAction } from "@/app/actions/viewer";

const same = (a: Appearance, b: Appearance) => a.accent === b.accent && a.backdrop === b.backdrop;
const isDefault = (a: Appearance) => same(a, DEFAULT_APPEARANCE);

/**
 * Keeps the theme in step with the account, on load and whenever the sign-in
 * changes (login / logout happen without a full page load):
 * - a saved theme is applied on any device (default for everyone: "system",
 *   i.e. the device's own light/dark setting);
 * - nothing saved yet → this device's current choice is saved;
 * - Midnight without Pro (the plan lapsed, or after signing out) falls back to Dark;
 * - the same for the background (back to Plain); accent colours are free.
 * Signed-out visitors otherwise keep the browser-only choice, as before.
 */
export function ThemePreferenceSync() {
  const { theme, setTheme } = useTheme();
  const authKey = useAuthKey();
  const pathname = usePathname();
  // The sign-in already synced. Until one succeeds, each new page tries again.
  const synced = useRef<string | null>(null);

  useEffect(() => {
    if (!theme || synced.current === authKey) return;
    let live = true;
    void loadViewerPrefs().then((prefs) => {
      // Couldn't be read: leave the theme alone.
      if (!live || !prefs || midnightPreview.active) return;
      synced.current = authKey;
      const stored = readStoredAppearance();
      if (!prefs.signedIn) {
        if (theme === "midnight" && !access("midnight_theme", false).allowed) setTheme("dark");
        if (stored.backdrop !== "plain" && !access("backgrounds", false).allowed) storeAppearance({ ...stored, backdrop: "plain" });
        return;
      }
      const wantedStyle = prefs.appearance ?? stored;
      // Accents are free; a background needs Pro.
      const style = access("backgrounds", prefs.isPro).allowed ? wantedStyle : { ...wantedStyle, backdrop: "plain" as const };
      if (!same(style, stored)) storeAppearance(style);
      if (!(prefs.appearance ? same(style, prefs.appearance) : isDefault(style))) void setAppearanceAction(style).catch(() => {});
      const wanted = prefs.theme ?? theme;
      const allowed = wanted === "midnight" && !access("midnight_theme", prefs.isPro).allowed ? "dark" : wanted;
      if (allowed !== theme) setTheme(allowed);
      if (allowed !== prefs.theme) void setThemeAction(allowed as "system" | "light" | "dark" | "midnight").catch(() => {});
    });
    return () => {
      live = false;
    };
    // On load and on sign-in changes only: later picks are saved by the theme picker itself.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [theme === undefined, authKey, pathname]);

  return null;
}
