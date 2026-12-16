"use client";

import Link from "next/link";
import { useState, type ComponentProps } from "react";

/**
 * A Link that preloads its page only once someone points at, touches or tabs
 * to it. Next's default preloads every link on screen, at 2–5 CDN requests a
 * link: for links that are on every page (top bar, tab bar, logo) that was
 * most of the site's requests on Vercel (December 2026).
 */
export function HoverLink({ onMouseEnter, onTouchStart, onFocus, ...props }: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [wanted, setWanted] = useState(false);
  return (
    <Link
      {...props}
      prefetch={wanted ? null : false}
      onMouseEnter={(e) => {
        setWanted(true);
        onMouseEnter?.(e);
      }}
      onTouchStart={(e) => {
        setWanted(true);
        onTouchStart?.(e);
      }}
      onFocus={(e) => {
        setWanted(true);
        onFocus?.(e);
      }}
    />
  );
}
