"use client";

import { useEffect, useState, type RefObject } from "react";
import { loadStripe, type Appearance } from "@stripe/stripe-js";

// Stripe's forms (Payment Element, Express Checkout) drawn in DiplomaHub's
// own theme: shared by sign-up (/pro/join), approving a payment and changing
// the card (/pro).

const publishableKey = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY;
export const stripePromise = publishableKey ? loadStripe(publishableKey) : null;

/**
 * No web fonts in Stripe's frames: loading Inter from Google Fonts there would
 * send the student's IP address to Google (a GDPR problem in Germany). The
 * site's own fonts are self-hosted by next/font; Stripe uses the system font.
 */
export const STRIPE_FONTS: never[] = [];

// ── Theme → Stripe appearance ─────────────────────────────────────────
// Stripe's form draws in its own frame, so it needs solid colours. Midnight
// (and the glass dialogs) use see-through surfaces, so every colour is
// blended over what's really on screen behind the form: the element's own
// background stacked on its ancestors' down to the page.

type RGBA = [number, number, number, number];

function parse(c: string): RGBA | null {
  const m = c.match(/^rgba?\((\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?),\s*(\d+(?:\.\d+)?)(?:,\s*([\d.]+))?\)$/);
  return m ? [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])] : null;
}

/** `top` over the solid `under`. */
function over(top: RGBA, under: RGBA): RGBA {
  const a = top[3];
  return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1];
}

const css = (c: RGBA) => `rgb(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])})`;

/** The solid colour actually showing behind `el`. */
function backdropOf(el: Element | null): RGBA {
  const layers: RGBA[] = [];
  for (let node: Element | null = el ?? document.body; node; node = node.parentElement) {
    const bg = parse(getComputedStyle(node).backgroundColor);
    if (bg && bg[3] > 0) {
      layers.push(bg);
      if (bg[3] >= 1) break;
    }
  }
  // Nothing solid at all: assume the scheme's usual page colour.
  let result: RGBA = layers.length && layers[layers.length - 1][3] >= 1 ? layers.pop()! : matchMedia("(prefers-color-scheme: dark)").matches ? [11, 15, 25, 1] : [255, 255, 255, 1];
  for (let i = layers.length - 1; i >= 0; i--) result = over(layers[i], result);
  return result;
}

/** A theme token, made solid over `under`. */
function token(name: string, under: RGBA): RGBA | null {
  const probe = document.createElement("span");
  probe.style.color = `var(${name})`;
  document.body.appendChild(probe);
  const c = parse(getComputedStyle(probe).color);
  probe.remove();
  return c ? over(c, under) : null;
}

const isDark = (c: RGBA) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2] < 128;

function readAppearance(base: Element | null): Appearance {
  const bg = backdropOf(base);
  const dark = isDark(bg);
  const input = token("--color-surface-container-low", bg) ?? bg;
  const text = token("--color-on-surface", bg) ?? (dark ? [240, 240, 245, 1] : [20, 20, 20, 1]);
  const muted = token("--color-on-surface-variant", bg) ?? text;
  const border = token("--color-outline-variant", bg) ?? muted;
  const primary = token("--color-primary", bg) ?? [0, 44, 152, 1];
  const danger = token("--color-error", bg) ?? [186, 26, 26, 1];
  return {
    theme: dark ? "night" : "stripe",
    labels: "above",
    variables: {
      colorPrimary: css(primary),
      colorBackground: css(input),
      colorText: css(text),
      colorTextSecondary: css(muted),
      colorTextPlaceholder: css(muted),
      colorDanger: css(danger),
      fontFamily: "system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif",
      fontSizeBase: "15px",
      borderRadius: "10px",
      spacingUnit: "4px",
    },
    rules: {
      ".Input": { border: `1px solid ${css(border)}`, boxShadow: "none" },
      ".Input:focus": { border: `1px solid ${css(primary)}`, boxShadow: `0 0 0 1px ${css(primary)}` },
      ".Tab": { border: `1px solid ${css(border)}`, boxShadow: "none" },
      ".Tab--selected": { borderColor: css(primary), boxShadow: `0 0 0 1px ${css(primary)}` },
      ".Label": { fontWeight: "600", color: css(text) },
      ".Block": { border: `1px solid ${css(border)}`, boxShadow: "none" },
      ".AccordionItem": { border: `1px solid ${css(border)}`, boxShadow: "none", backgroundColor: css(bg) },
    },
  };
}

/**
 * Stripe's appearance for a form sitting in `ref` (its wrapper), following
 * the theme as it changes. Null until the first read after mount.
 */
export function useThemeAppearance(ref?: RefObject<HTMLElement | null>): Appearance | null {
  const [appearance, setAppearance] = useState<Appearance | null>(null);
  useEffect(() => {
    // After paint, so the theme's (and the dialog's) colours are applied.
    const update = () => requestAnimationFrame(() => setAppearance(readAppearance(ref?.current ?? null)));
    update();
    // The theme switcher changes classes/attributes on <html>.
    const obs = new MutationObserver(update);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme", "data-accent", "data-backdrop", "style"] });
    return () => obs.disconnect();
  }, [ref]);
  return appearance;
}
