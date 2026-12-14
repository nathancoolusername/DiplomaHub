"use client";

import { useEffect, useState } from "react";
import { ProCta } from "./ProCta";

// On phones, the join button follows once the hero's own button has scrolled
// away, and steps aside while Midnight, the plans or the closing button are on screen
// (they have their own).

export function StickyCta({ href, label, note }: { href: string; label: string; note: string }) {
  const [show, setShow] = useState(false);

  useEffect(() => {
    const ids = ["join", "midnight", "plans", "final-cta"];
    const inView = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) inView.set(e.target.id, e.isIntersecting);
        const heroGone = inView.get("join") === false;
        setShow(heroGone && !inView.get("midnight") && !inView.get("plans") && !inView.get("final-cta"));
      },
      { threshold: 0.1 },
    );
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el) io.observe(el);
    }
    return () => io.disconnect();
  }, []);

  return (
    <div
      className={`md:hidden fixed inset-x-0 bottom-(--tabbar-h) z-40 border-t border-outline-variant bg-surface-container-lowest/95 backdrop-blur px-md pt-sm pb-[max(var(--bottom-safe),0.75rem)] flex flex-col gap-xs transition-transform duration-300 ${
        show ? "translate-y-0" : "translate-y-full"
      }`}
      aria-hidden={!show}
      inert={!show}
    >
      <ProCta href={href} label={label} className="w-full" />
      <p className="text-label-sm text-on-surface-variant text-center">{note}</p>
    </div>
  );
}
