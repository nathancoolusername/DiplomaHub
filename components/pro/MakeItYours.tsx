"use client";

import { useState, useSyncExternalStore } from "react";
import { useTheme } from "next-themes";
import { setThemeAction } from "@/app/actions/viewer";
import { useMarkOnboardingOpen } from "@/components/shared/onboarding-open";
import { Segmented } from "@/components/shared/Segmented";
import { switchTheme } from "@/components/shared/theme-transition";

// The theme, on the page after joining Pro: Midnight has just been unlocked.
// Saved to the account like the menu's picker, which also has the accent
// colours and backgrounds.

const THEMES = [
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
  { value: "midnight", label: "Midnight" },
];

const noop = () => () => {};

export function MakeItYours() {
  useMarkOnboardingOpen(); // tips and news wait until they've left this page
  const { theme, resolvedTheme, setTheme } = useTheme();
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [picked, setPicked] = useState<string | null>(null);
  // "system" shows as the theme it stands for.
  const active = picked ?? (mounted ? (theme === "system" ? resolvedTheme : theme) : null) ?? "";

  const choose = (value: string) => {
    setPicked(value);
    void switchTheme(setTheme, value).then(() => setPicked(null));
    void setThemeAction(value as "light" | "dark" | "midnight").catch(() => {});
  };

  return <Segmented label="Theme" value={active} options={THEMES} onChange={choose} />;
}
