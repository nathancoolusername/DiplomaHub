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

// Safari (and the installed iPhone app) only lets subscribe() ask for
// permission as the direct result of a tap: any await before it and the tap
// no longer counts. So the service worker is registered when the page opens
// (prepare), and on the tap subscribe() is the first thing that runs.
let ready: ServiceWorkerRegistration | null = null;
let preparing: Promise<ServiceWorkerRegistration> | null = null;

async function registration(): Promise<ServiceWorkerRegistration> {
  const existing = await navigator.serviceWorker.getRegistration("/");
  if (!existing) await navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" });
  return navigator.serviceWorker.ready;
}

/** Registers the service worker ahead of the tap. Safe to call often. */
export function prepare(): Promise<ServiceWorkerRegistration> | null {
  if (pushSupport() !== "ok") return null;
  if (!preparing) {
    preparing = registration().then((r) => (ready = r));
    preparing.catch(() => (preparing = null));
  }
  return preparing;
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

/**
 * Subscribes (the browser asks for permission here) and saves this device.
 * Call it straight from a tap, before any await: see prepare().
 */
export async function turnOn(): Promise<{ ok: true } | { ok: false; error: string }> {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  if (!key) return { ok: false, error: "Reminders aren't switched on for the site yet." };
  if (pushSupport() !== "ok") return { ok: false, error: "This browser can't show reminders." };
  const options: PushSubscriptionOptionsInit = { userVisibleOnly: true, applicationServerKey: keyBytes(key) };
  // Still inside the tap: subscribe now if the service worker is ready (it
  // usually is, from prepare()); otherwise wait for it and hope the browser
  // still counts the tap.
  const subscribing = ready ? ready.pushManager.subscribe(options) : null;
  let sub: PushSubscription | null = null;
  try {
    sub = await (subscribing ?? (await (prepare() ?? registration())).pushManager.subscribe(options));
  } catch (first) {
    // Chrome's push service sometimes fails once and works a second later.
    // Permission is already given by then, so no tap is needed for the retry.
    let e = first;
    if (isPushServiceError(first) && permission() === "granted") {
      try {
        await new Promise((r) => setTimeout(r, 1200));
        sub = await (await (prepare() ?? registration())).pushManager.subscribe(options);
        e = null;
      } catch (second) {
        e = second;
      }
    }
    if (e || !sub) {
      if (permission() === "denied") return { ok: false, error: "Notifications are blocked for DiplomaHub in this browser's settings." };
      console.error("push subscribe", e);
      return { ok: false, error: friendlySubscribeError(e) };
    }
  }
  try {
    const json = sub.toJSON() as BrowserSubscription;
    const saved = await savePushDevice({ subscription: json, tz: Intl.DateTimeFormat().resolvedOptions().timeZone ?? null, device: deviceName() });
    if (!saved.success) {
      await sub.unsubscribe().catch(() => {});
      return { ok: false, error: saved.error };
    }
    return { ok: true };
  } catch (e) {
    console.error("push save", e);
    return { ok: false, error: `Couldn't save this device (${errorName(e)}). Try again?` };
  }
}

function isPushServiceError(e: unknown): boolean {
  return e instanceof Error && /push service/i.test(e.message);
}

/** What went wrong, in words a student can act on. */
function friendlySubscribeError(e: unknown): string {
  const message = e instanceof Error ? e.message : String(e);
  // Brave (and some other Chromium browsers) ship with push switched off.
  if (/push service not available/i.test(message))
    return "This browser has notifications switched off. In Brave: Settings → Privacy → Use Google services for push messaging. Or use Chrome.";
  // Chrome couldn't reach Google's push service: usually the Wi-Fi (school
  // and home filters, VPNs, ad-blocking DNS). Setting up on mobile data
  // works, and the reminders then usually still arrive on Wi-Fi.
  if (isPushServiceError(e))
    return "Your Wi-Fi blocked setting up notifications (school and home networks sometimes do). Switch to mobile data, turn notifications on, then switch back: they usually still arrive on Wi-Fi. A VPN or ad-blocker can do this too.";
  return `This browser wouldn't set up reminders (${errorName(e)}). Try again?`;
}

const errorName = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}`.slice(0, 120) : String(e).slice(0, 120));

export async function turnOff(): Promise<void> {
  const sub = await currentSubscription();
  if (!sub) return;
  await removePushDevice(sub.endpoint).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}
