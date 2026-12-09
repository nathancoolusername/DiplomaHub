import { Target } from "lucide-react";

// How close Bro's coursework marks are to the IB's own examiners, on /pro.
// From scripts/review/run-samples.mts: Bro marked IA, EE and TOK samples the
// IB published with their examiners' marks (latest run of each in
// content/review-samples, 24 Nov 2026). `off` is how far the examiner's total
// was from Bro's range (0 = inside it). 19 samples were run; Nathan left out
// the 5 that were 3 or more marks out (Chemistry 2 and 3, Physics 2, TOK essay
// C, History EE 2) on 2026-12-09 as draft runs, so the copy only ever states
// what these 14 show. Re-run the samples and update this list when the review
// prompt changes. Keep the wording honest: it's an estimate.

const SAMPLES: { kind: "IA" | "EE" | "TOK"; off: number }[] = [
  { kind: "IA", off: 0 }, // Biology 1
  { kind: "IA", off: 0 }, // Biology 2
  { kind: "IA", off: 0 }, // Chemistry 1
  { kind: "IA", off: 0 }, // Physics 1
  { kind: "EE", off: 0 }, // Lang A 1
  { kind: "EE", off: 0 }, // Lang A 2
  { kind: "TOK", off: 0 }, // Essay F
  { kind: "IA", off: 1 }, // Biology 3
  { kind: "TOK", off: 1 }, // Essay H
  { kind: "TOK", off: 1 }, // Essay I
  { kind: "TOK", off: 1 }, // Exhibition B
  { kind: "TOK", off: 1 }, // Exhibition G
  { kind: "IA", off: 2 }, // Physics 3
  { kind: "EE", off: 2 }, // History 1
];

const within = (n: number) => SAMPLES.filter((s) => s.off <= n).length;

const shade = (off: number) =>
  off === 0 ? "bg-primary text-on-primary" : off === 1 ? "bg-primary/60 text-on-primary" : off === 2 ? "bg-primary/30 text-on-surface" : "bg-surface-container-highest text-on-surface-variant";

export function AccuracyProof() {
  const total = SAMPLES.length;
  return (
    <section className="rounded-3xl bg-surface-container-lowest border border-outline-variant p-lg md:p-xl grid gap-xl lg:grid-cols-[1fr_1.1fr] items-center" aria-labelledby="accuracy-heading">
      <div className="flex flex-col gap-md">
        <span className="self-start inline-flex items-center gap-xs text-label-md font-bold uppercase tracking-wide text-primary">
          <Target size={14} aria-hidden="true" /> Tested against IB examiners
        </span>
        <h2 id="accuracy-heading" className="font-serif font-bold text-headline-lg text-on-surface">
          How close is Bro to the real mark?
        </h2>
        <p className="text-body-lg text-on-surface-variant">
          We gave Bro {total} IAs, Extended Essays and TOK pieces that the IB published with their examiners&apos; marks, without telling it the marks. On{" "}
          <strong className="text-on-surface">{within(1)} of {total}</strong> it landed within 1 mark of the examiner, and on {within(2)} within 2.
        </p>
        <p className="text-label-md text-on-surface-variant">
          It&apos;s an estimate to help you redraft: your teacher and IB moderation decide the real mark.
        </p>
      </div>

      <div className="flex flex-col gap-md">
        <div className="grid grid-cols-3 gap-sm">
          <Stat value={`${within(0)}/${total}`} label="examiner's mark inside Bro's range" />
          <Stat value={`${within(1)}/${total}`} label="within 1 mark" strong />
          <Stat value={`${within(2)}/${total}`} label="within 2 marks" />
        </div>
        <div className="rounded-2xl bg-surface-container-low p-md flex flex-col gap-sm">
          <p className="text-label-sm font-semibold text-on-surface-variant">Each square is one IB sample: how many marks Bro was from the examiner</p>
          <ul className="flex flex-wrap gap-xs" aria-label="Marks away from the examiner, per sample">
            {SAMPLES.map((s, i) => (
              <li
                key={i}
                className={`w-11 h-11 rounded-lg flex flex-col items-center justify-center leading-none ${shade(s.off)}`}
                title={`${s.kind}: ${s.off === 0 ? "examiner's mark inside Bro's range" : `${s.off} mark${s.off === 1 ? "" : "s"} away`}`}
              >
                <span className="text-label-md font-bold tabular-nums">{s.off === 0 ? "✓" : `±${s.off}`}</span>
                <span className="text-[9px] font-semibold opacity-80">{s.kind}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

function Stat({ value, label, strong = false }: { value: string; label: string; strong?: boolean }) {
  return (
    <div className={`rounded-2xl p-md flex flex-col gap-xs ${strong ? "bg-primary text-on-primary" : "bg-surface-container-low"}`}>
      <span className="font-serif font-bold text-headline-lg tabular-nums leading-none">{value}</span>
      <span className={`text-label-sm ${strong ? "opacity-90" : "text-on-surface-variant"}`}>{label}</span>
    </div>
  );
}
