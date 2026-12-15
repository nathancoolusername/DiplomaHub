"use client";

import { useEffect, useSyncExternalStore } from "react";

// Free coursework reviews left, for the "2 free" beside Coursework in the top
// bar and in More. The count needs the server, so it's kept in localStorage
// for hours instead of asked for on every page; the coursework pages already
// know it and write it here (SyncNavFreeReviews), so it's right after a review.

const KEY = "dh-free-reviews";
const TTL_MS = 12 * 60 * 60_000;
type Saved = { uid: string; left: number; at: number };
let saved: Saved | null | undefined;
let loading: string | null = null;
/** Whose menu this is; null while signed out or with Pro (which has its own monthly reviews). */
let showFor: string | null = null;
const listeners = new Set<() => void>();

function read(): Saved | null {
  if (saved === undefined) {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as Saved | null;
      saved = v && typeof v.uid === "string" && typeof v.left === "number" && typeof v.at === "number" ? v : null;
    } catch {
      saved = null;
    }
  }
  return saved;
}

function save(uid: string, left: number) {
  saved = { uid, left, at: Date.now() };
  try {
    localStorage.setItem(KEY, JSON.stringify(saved));
  } catch {
    // Private mode: kept for this page load only.
  }
  listeners.forEach((l) => l());
}

/** AuthNav: who is signed in. Fetches their count when there's no recent one. */
export function setNavFreeReviewsFor(uid: string | null) {
  if (showFor !== uid) {
    showFor = uid;
    listeners.forEach((l) => l());
  }
  if (!uid || loading === uid) return;
  const s = read();
  if (s && s.uid === uid && Date.now() - s.at < TTL_MS) return;
  loading = uid;
  fetch("/api/review/free")
    .then((r) => (r.ok ? (r.json() as Promise<{ left: number }>) : null))
    .then((d) => d && save(uid, d.left))
    .catch(() => {})
    .finally(() => {
      loading = null;
    });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Free reviews left to show in the menus (0 = show nothing; 0 on the server). */
export function useNavFreeReviews(): number {
  return useSyncExternalStore(
    subscribe,
    () => {
      const s = showFor ? read() : null;
      return s && s.uid === showFor ? s.left : 0;
    },
    () => 0,
  );
}

/** On the coursework pages: the count the server just worked out. */
export function SyncNavFreeReviews({ uid, left }: { uid: string; left: number }) {
  useEffect(() => save(uid, left), [uid, left]);
  return null;
}
