import { vars } from "@/components/home/marked/pen";

/** The marks on a line (1 to 10, or 0 to `max` for coursework), with the examiner's pen ringing where this one lands. `ink`: on white paper, whatever the theme. */
export function BandLine({ low, high, delay = 0, ink = false, from = 1, max = 10 }: { low: number | null; high: number | null; delay?: number; ink?: boolean; from?: number; max?: number }) {
  const on = low !== null && high !== null;
  // On a line from 1, a 0 sits with 1.
  const [a, b] = on ? [Math.max(from, low), Math.max(from, high)] : [from, from];
  const count = max - from + 1;
  const step = 100 / count;
  const inBand = (n: number) => on && n >= a && n <= b;
  return (
    <span className="relative grid w-full tabular-nums text-center" style={{ gridTemplateColumns: `repeat(${count}, 1fr)` }} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => i + from).map((n) => (
        <span key={n} className={`py-1.5 text-label-lg ${inBand(n) ? (ink ? "font-bold text-[#171d2c]" : "font-bold text-on-surface") : ink ? "text-[#8b90a0]" : "text-on-surface-variant/70"}`}>
          {n}
        </span>
      ))}
      {on && (
        <svg
          className="pointer-events-none absolute -inset-y-[12%] h-[124%] overflow-visible"
          style={{ left: `${(a - from) * step - 0.6}%`, width: `${(b - a + 1) * step + 1.2}%` }}
          viewBox="0 0 100 60"
          preserveAspectRatio="none"
        >
          <path
            className="dm-draw"
            style={vars({ "--d": `${delay}ms`, "--t": "700ms" })}
            pathLength={1}
            d="M10 34 C 6 12, 40 4, 60 6 C 86 9, 98 20, 95 34 C 92 50, 62 57, 42 55 C 18 53, 2 44, 8 27 C 12 16, 26 9, 40 8"
            fill="none"
            stroke={ink ? "#d93a2f" : "var(--color-pen)"}
            strokeWidth="2.4"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>
      )}
    </span>
  );
}
