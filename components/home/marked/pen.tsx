import type { CSSProperties, ReactNode } from "react";

// The examiner's red pen, the homepage's one accent: it only ever means "marked".
// Strokes draw themselves (.dm-draw in globals.css; off under reduced motion).

export const hand = "font-[family-name:var(--font-hand)]";

const vars = (o: Record<string, string>) => o as CSSProperties;

/** The examiner's tick (or cross), drawn stroke by stroke. */
export function PenMark({ right, size = 26 }: { right: boolean; size?: number }) {
  const stroke = { fill: "none", stroke: "var(--color-pen)", strokeWidth: 3.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      {right ? (
        <path className="dm-draw" style={vars({ "--t": "380ms" })} pathLength={1} d="M7 22 L16 31 L34 8" {...stroke} />
      ) : (
        <>
          <path className="dm-draw" style={vars({ "--t": "220ms" })} pathLength={1} d="M10 10 L30 30" {...stroke} />
          <path className="dm-draw" style={vars({ "--t": "220ms", "--d": "180ms" })} pathLength={1} d="M30 10 L10 30" {...stroke} />
        </>
      )}
    </svg>
  );
}

/** A handwritten mark, e.g. "1/1", that pops in after the tick. */
export function PenScore({ children, delay = 320, className = "" }: { children: ReactNode; delay?: number; className?: string }) {
  return (
    <span className={`dm-pop ${hand} text-pen leading-none ${className}`} style={vars({ "--d": `${delay}ms` })}>
      {children}
    </span>
  );
}

export { vars };
