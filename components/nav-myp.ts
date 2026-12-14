"use client";

import { useSyncExternalStore } from "react";

// Whether the signed-in student is in the MYP, for the nav bar's MYP link.
// AuthNav learns it from the profile row it already loads (no extra query)
// and sets it here; the Navbar reads it. Remembered in localStorage so the
// link is there on the first paint of the next page load, not a moment later.

const KEY = "dh-myp";
let value: boolean | null = null;
const listeners = new Set<() => void>();

function read(): boolean {
  if (value === null) {
    try {
      value = localStorage.getItem(KEY) === "1";
    } catch {
      value = false;
    }
  }
  return value;
}

export function setNavMyp(next: boolean) {
  if (read() === next) return;
  value = next;
  try {
    if (next) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: the link still shows, just not before AuthNav loads.
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** True for MYP students (false on the server and while signed out). */
export function useNavMyp(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
