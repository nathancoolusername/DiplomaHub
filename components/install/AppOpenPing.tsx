"use client";

import { useEffect } from "react";
import { logAppOpen } from "@/app/lib/actions/app-opens";

// In the installed app only: tells Admin → App this device opened it today
// (a random id kept on the device; once a day).

const ID_KEY = "dh-device-id";
const DAY_KEY = "dh-app-open-day";

function platform(): string {
  const ua = navigator.userAgent;
  if (/iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return "ipad";
  if (/iPhone|iPod/.test(ua)) return "iphone";
  if (/Android/.test(ua)) return "android";
  if (/CrOS/.test(ua)) return "chromebook";
  if (/Macintosh/.test(ua)) return "mac";
  if (/Windows/.test(ua)) return "windows";
  if (/Linux/.test(ua)) return "linux";
  return "other";
}

export function AppOpenPing() {
  useEffect(() => {
    const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!standalone) return;
    try {
      const today = new Date().toISOString().slice(0, 10);
      if (localStorage.getItem(DAY_KEY) === today) return;
      let id = localStorage.getItem(ID_KEY);
      if (!id) {
        id = crypto.randomUUID();
        localStorage.setItem(ID_KEY, id);
      }
      localStorage.setItem(DAY_KEY, today);
      void logAppOpen(id, platform()).catch(() => {});
    } catch {
      // storage blocked: not counted
    }
  }, []);
  return null;
}
