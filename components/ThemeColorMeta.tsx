"use client";

import { useEffect } from "react";

// Phones tint the browser bar (and an installed app's status bar) with the
// page's theme-color. The theme is picked on the site, not only by the system,
// so this follows the html class and sets the colour of the background in use.
export function ThemeColorMeta() {
  useEffect(() => {
    const html = document.documentElement;
    const sync = () => {
      const bg = getComputedStyle(html).getPropertyValue("--color-background").trim();
      if (!bg) return;
      // Next renders the light/dark pair (layout viewport); both take the colour in use.
      const metas = document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]');
      if (metas.length === 0) {
        const meta = document.createElement("meta");
        meta.name = "theme-color";
        meta.content = bg;
        document.head.appendChild(meta);
      }
      metas.forEach((m) => (m.content = bg));
    };
    sync();
    const obs = new MutationObserver(sync);
    obs.observe(html, { attributes: true, attributeFilter: ["class", "style", "data-theme"] });
    return () => obs.disconnect();
  }, []);
  return null;
}
