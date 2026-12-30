"use client";

import { useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import type { ViewerPrefs } from "@/app/actions/viewer";

// Plan and saved theme, shared by every caller and asked again whenever the
// sign-in changes (login and logout redirect without a full page load, so a
// once-per-load answer went stale until a refresh). Only asked when there's a
// Supabase sign-in cookie, so signed-out visitors never trigger a server call.

const SIGNED_OUT: ViewerPrefs = { signedIn: false, isPro: false, theme: null, appearance: null, midnightTip: false, styleTip: false, news: null };
let cached: { key: string; prefs: Promise<ViewerPrefs | null> } | null = null;

/** The Supabase auth cookies as one string: "" when signed out; changes on sign-in, sign-out or account switch. */
function authKey(): string {
  if (typeof document === "undefined") return "";
  return document.cookie
    .split(";")
    .map((c) => c.trim())
    .filter((c) => {
      const name = c.split("=")[0];
      return name.startsWith("sb-") && name.includes("auth-token");
    })
    .sort()
    .join(";");
}

async function fetchViewerPrefs(): Promise<ViewerPrefs> {
  const res = await fetch("/api/viewer", { cache: "no-store" });
  if (!res.ok) throw new Error(`Viewer prefs: ${res.status}`);
  return res.json();
}

/**
 * null when it couldn't be read. That is not "signed out": nobody should lose
 * Midnight over a failed request. A failure isn't kept, so the next caller asks again.
 */
export function loadViewerPrefs(): Promise<ViewerPrefs | null> {
  const key = authKey();
  if (!cached || cached.key !== key) {
    const entry: NonNullable<typeof cached> = {
      key,
      prefs: key
        ? fetchViewerPrefs().catch(() => {
            if (cached === entry) cached = null;
            return null;
          })
        : Promise.resolve(SIGNED_OUT),
    };
    cached = entry;
  }
  return cached.prefs;
}

/** Re-read after every navigation; only changes when the sign-in does. */
export function useAuthKey(): string {
  const pathname = usePathname();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- pathname is the trigger: cookies can't be subscribed to
  return useMemo(() => authKey(), [pathname]);
}

/** null while loading, or while it can't be read (asked again on the next page). */
export function useViewerPrefs(): ViewerPrefs | null {
  const key = useAuthKey();
  const pathname = usePathname();
  const [prefs, setPrefs] = useState<ViewerPrefs | null>(null);
  useEffect(() => {
    let live = true;
    void loadViewerPrefs().then((p) => {
      if (live) setPrefs(p);
    });
    return () => {
      live = false;
    };
  }, [key, pathname]);
  return prefs;
}

/** null while loading, then whether the visitor has DiplomaPro. */
export function useIsPro(): boolean | null {
  return useViewerPrefs()?.isPro ?? null;
}
