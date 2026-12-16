"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { visitSource } from "@/lib/signup-source";
import { REF_COOKIE, REF_MAX_AGE_S, cleanRef } from "@/lib/ref";

// On any page opened from a tagged link (?ref=groupchat): remember the ref
// for checkout (cookie, 30 days), and log the visit once per ref per browser.
// Reads location directly, so static pages (the cached homepage) stay static.

export function RefCapture() {
  const pathname = usePathname();
  // How this visit started, kept in memory until a sign-up (lib/signup-source.ts).
  useEffect(() => void visitSource(), []);
  useEffect(() => {
    const ref = cleanRef(new URLSearchParams(window.location.search).get("ref"));
    if (!ref) return;
    document.cookie = `${REF_COOKIE}=${ref}; path=/; max-age=${REF_MAX_AGE_S}; samesite=lax`;
    const seen = `dp-ref-seen-${ref}`;
    try {
      if (localStorage.getItem(seen)) return;
      localStorage.setItem(seen, "1");
    } catch {
      // storage off: log it anyway
    }
    void fetch("/api/ref", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ref, path: pathname }), keepalive: true }).catch(() => {});
  }, [pathname]);
  return null;
}
