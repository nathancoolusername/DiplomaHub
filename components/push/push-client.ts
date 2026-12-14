"use client";

import { removePushDevice, savePushDevice, type BrowserSubscription } from "@/app/lib/actions/push";

// The browser half of reminders: can this browser get them, register the
// service worker (public/sw.js), subscribe and save the device, or undo it.

export type PushSupport = "ok" | "needs-install" | "unsupported";

function isIosDevice() {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}
function isStandalone() {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

export function pushSupport(): PushSupport {
  if (typeof window === "undefined") return "unsupported";
  const has = "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
  // iPhones and iPads only allow notifications in the installed app (iOS 16.4+).
  if (isIosDevice() && !isStandalone()) return "needs-install";
  return has ? "ok" : "unsupported";
}

export function permission(): NotificationPermission {
  return typeof Notification === "undefined" ? "denied" : Notification.permission;
}

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (existing) return existing;
  await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  return navigator.serviceWorker.ready;
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== "ok") return null;
  const reg = await navigator.serviceWorker.getRegistration("/");
  return (await reg?.pushManager.getSubscription()) ?? null;
}

function keyBytes(base64url: string): Uint8Array<ArrayBuffer> {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

export function deviceName(): string {
  const ua = navigator.userAgent;
  const what = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? "Android" : /CrOS/.test(ua) ? "Chromebook" : /Macintosh/.test(ua) ? "Mac" : /Windows/.test(ua) ? "Windows" : /Linux/.test(ua) ? "Linux" : "Browser";
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "";
  return isStandalone() ? `${what} app` : browser ? `${what}, ${browser}` : what;
}

/** Asks for permission (must follow a tap), subscribes, and saves this device. */
export async function turnOn(): Promise<{ ok: true } | { ok: false; error: string }> {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!key) return { ok: false, error: "Reminders aren't switched on for the site yet." };
  if (pushSupport() !== "ok") return { ok: false, error: "This browser can't show reminders." };
  const asked = await Notification.requestPermission();
  if (asked !== "granted") return { ok: false, error: asked === "denied" ? "Notifications are blocked for DiplomaHub in this browser's settings." : "No reminders, then. You can turn them on any time." };
  try {
    const reg = await registration();
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) }));
    const json = sub.toJSON() as BrowserSubscription;
    const saved = await savePushDevice({ subscription: json, tz: Intl.DateTimeFormat().resolvedOptions().timeZone ?? null, device: deviceName() });
    if (!saved.success) {
      await sub.unsubscribe().catch(() => {});
      return { ok: false, error: saved.error };
    }
    return { ok: true };
  } catch (e) {
    console.error("push subscribe", e);
    return { ok: false, error: "This browser wouldn't set up reminders. Try again?" };
  }
}

export async function turnOff(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await removePushDevice(sub.endpoint).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}
