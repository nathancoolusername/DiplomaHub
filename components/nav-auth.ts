"use client";

import { useSyncExternalStore } from "react";

// Whether someone is signed in, for the phone/iPad tab bar (Hub vs Home, the
// More sheet's Log in). AuthNav already reads the session and sets it here.
// Remembered in localStorage so the right tabs are there on first paint.

const KEY = "dh-in";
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

export function setNavSignedIn(next: boolean) {
  if (read() === next) return;
  value = next;
  try {
    if (next) localStorage.setItem(KEY, "1");
    else localStorage.removeItem(KEY);
  } catch {
    // Private mode: the tabs still switch once AuthNav loads.
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** True while signed in (false on the server). */
export function useNavSignedIn(): boolean {
  return useSyncExternalStore(subscribe, read, () => false);
}
