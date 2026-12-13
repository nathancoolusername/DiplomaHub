// The marked-paper design system: the class strings every page shares, so the
// homepage, /pro, the auth pages and the app all look like one product.
// Navy ink for actions, the examiner's red pen (text-pen, bg-margin) only for
// marking, flat paper cards with a hairline border, Figtree throughout.
// Pieces with markup live beside this file: Paper.tsx, and the pen marks in
// components/home/marked (PenCircle, PenMark, PenScore).

/** Page width for content sections. */
export const wrap = "max-w-[1120px] mx-auto";
/** Page width for browsing pages full of cards (Resources, Articles): more room per card. */
export const wrapWide = "max-w-[1400px] mx-auto";
/** A standard section: generous vertical rhythm. Add `tint` on every other one. */
export const section = "px-md py-20";
export const tint = "bg-surface-container-low";

/** The page's one big headline. */
export const h1 = "text-[clamp(2.5rem,4.8vw,3.9rem)] leading-[1.05] font-semibold tracking-[-0.035em] text-on-surface";
/** The title at the top of an inner page (Resources, Games, Leaderboard...). */
export const pageTitle = "text-[clamp(2.25rem,4vw,3.25rem)] leading-[1.08] font-semibold tracking-[-0.03em] text-on-surface text-balance";
/** The paragraph under a page title. */
export const pageLede = "text-body-lg text-on-surface-variant max-w-[42rem]";
/** A section headline. */
export const h2 = "font-semibold text-headline-lg tracking-[-0.02em] text-on-surface";
/** A card or list heading. */
export const h3 = "font-semibold text-headline-md tracking-[-0.01em] text-on-surface";
/** A quiet label above a heading (no capitals, no colour). */
export const eyebrow = "text-label-md font-medium text-on-surface-variant";
/** A coloured label above an inner page's title (Games, Resources, Roadmap...). */
export const kicker = "text-label-md font-semibold text-primary";
/** The paragraph under a headline. */
export const lede = "text-body-lg text-on-surface-variant";

/** A flat sheet of paper: hairline border, no shadow. */
export const card = "rounded-xl bg-surface-container-lowest border border-outline-variant";
/** The soft lift for the one card a section is about. */
export const lift = "shadow-[0_18px_40px_-24px_rgb(12_18_34/0.25)]";

/** The main button: navy, with a 2px edge that presses down. */
export const press =
  "inline-flex items-center justify-center gap-xs whitespace-nowrap rounded-lg bg-primary text-on-primary font-semibold shadow-[0_2px_0_rgb(0_0_0/0.28)] transition-transform hover:bg-primary/92 active:translate-y-px active:shadow-none disabled:opacity-60 disabled:pointer-events-none";
/** The second button: paper, same press. */
export const pressQuiet =
  "inline-flex items-center justify-center gap-xs whitespace-nowrap rounded-lg border border-outline-variant bg-surface-container-lowest text-on-surface font-semibold shadow-[0_2px_0_var(--color-outline-variant)] transition-transform hover:border-on-surface-variant active:translate-y-px active:shadow-none disabled:opacity-60 disabled:pointer-events-none";
/** Button sizes. */
export const md = "px-lg py-2.5 text-body-md";
export const sm = "px-md py-1.5 text-label-lg";

/** A text link with an arrow, e.g. "See everything in Pro →". */
export const more = "text-label-lg font-semibold text-primary hover:underline";

/** A form field. */
export const field =
  "w-full rounded-lg border border-outline-variant bg-surface-container-lowest px-sm py-2 text-body-md text-on-surface placeholder:text-on-surface-variant/70 outline-none transition-colors focus:border-primary focus:ring-2 focus:ring-primary/15";
