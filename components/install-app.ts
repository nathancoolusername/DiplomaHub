"use client";

import { useSyncExternalStore } from "react";

// Installing DiplomaHub as an app. Chrome, Edge and Android fire
// beforeinstallprompt, which we keep so the More sheet can show the real
// prompt. iPhones and iPads never fire it: there we explain Share → Add to
// Home Screen, and Safari on a Mac gets File → Add to Dock. Firefox can't
// install it ("none"). Nothing shows once it runs as the installed app.

type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

export type InstallKind = "installed" | "prompt" | "ios" | "mac" | "none";
export type InstallState = { kind: InstallKind };

let deferred: InstallPrompt | null = null;
let installed = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

// Listen from the moment this module loads: the event can fire before the sheet ever mounts.
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // our own button instead of the browser's mini bar
    deferred = e as InstallPrompt;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    installed = true;
    deferred = null;
    emit();
  });
}

function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

function isIos() {
  const ua = navigator.userAgent;
  // iPadOS reports itself as a Mac: tell it apart by touch.
  return /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

/** Safari on a Mac (14+ adds web apps to the Dock); not Chrome, Edge or Firefox, which all say "Safari" too. */
function isMacSafari() {
  const ua = navigator.userAgent;
  return /Macintosh/.test(ua) && navigator.maxTouchPoints <= 1 && /Version\/\d+.*Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox|FxiOS|CriOS/.test(ua);
}

let cached: InstallState = { kind: "none" };
function snapshot(): InstallState {
  const kind: InstallKind = installed || isStandalone() ? "installed" : deferred ? "prompt" : isIos() ? "ios" : isMacSafari() ? "mac" : "none";
  if (cached.kind !== kind) cached = { kind };
  return cached;
}

/** Whether this browser can install it in some way we can help with. */
export const canInstall = (kind: InstallKind) => kind === "prompt" || kind === "ios" || kind === "mac";

const SERVER: InstallState = { kind: "none" };

export function useInstallApp(): InstallState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    snapshot,
    () => SERVER,
  );
}

/** Shows the browser's install prompt (Chrome, Edge, Android). True if they installed. */
export async function promptInstall(): Promise<boolean> {
  const e = deferred;
  if (!e) return false;
  deferred = null; // a prompt can only be shown once
  emit();
  await e.prompt();
  const { outcome } = await e.userChoice;
  return outcome === "accepted";
}
