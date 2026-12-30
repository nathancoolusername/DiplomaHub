import type { QuestionFigure } from "@/lib/data/types";

// A diagram in words, for Bro: its description, plus the words and numbers
// printed on it, which the description often leaves out. Client-safe.

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&nbsp;": " " };
const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n)}…` : s);

/** The words and numbers drawn on a figure, in the order they're drawn. */
export function figureLabels(svg: string): string[] {
  return [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)]
    .map((m) => m[1].replace(/<[^>]+>/g, "").replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, (e) => ENTITIES[e]).replace(/\s+/g, " ").trim())
    .filter(Boolean);
}

export function figureText(f: QuestionFigure): string {
  const labels = figureLabels(f.svg).join("; ");
  return `${clip(f.alt.trim(), 900)}${labels ? ` Printed on it: ${clip(labels, 900)}` : ""}`;
}
