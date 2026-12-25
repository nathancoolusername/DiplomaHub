import type { CheckQuestion, CheckSubject } from "@/components/home/system/QuickCheck";
import { hintsFor } from "./question-hints";

// The demo at the top of each public question page: Bro takes one real
// question from the page from start to finish. Each handwritten line answers
// one mark on that question's own markscheme, in order, with one realistic
// slip. In `text`, ^{…} and _{…} are raised and lowered.

type DemoLine = { text: string; code: string; got: boolean };
type DemoScript = {
  /** First eight characters of the question's id (it must be on the page). */
  id: string;
  /** Which parts it answers; all of them when left out. */
  parts?: string[];
  lines: DemoLine[];
  /** What Bro says about the mark that was lost. */
  fix: string;
  /** What he writes on the desk note. */
  note: string;
};
export type Demo = Omit<DemoScript, "id" | "parts"> & { question: CheckQuestion; hint: string };

const yes = (code: string, text: string): DemoLine => ({ code, text, got: true });
const no = (code: string, text: string): DemoLine => ({ code, text, got: false });

const DEMOS: DemoScript[] = [
  // Maths AA, one per topic page
  {
    id: "04f8c673",
    lines: [yes("M1", "^{6}C_{r} (x^{2})^{6−r} (2/x)^{r}"), yes("M1", "12 − 3r = 0"), yes("A1", "r = 4"), no("A1", "^{6}C_{4} × 2 = 30")],
    fix: "The 2 gets the power as well. It's 15 × 2⁴ = 240.",
    note: "The number in the bracket gets the power too!",
  },
  {
    id: "02f0aef4",
    parts: ["a"],
    lines: [yes("M1", "y = a(x + 1)^{2} + 4"), yes("A1", "−4 = 4a + 4"), no("A1", "a = 2, so y = 2(x + 1)^{2} + 4")],
    fix: "4a = −8, so a is −2. The curve opens downwards.",
    note: "Vertex above the point? Then a is negative.",
  },
  {
    id: "0eae4e5d",
    lines: [yes("M1", "−π/3 ≤ x − π/3 ≤ 5π/3"), yes("A1", "x − π/3 = −π/3, π/3, 5π/3"), yes("A1", "x = 0, x = 2π/3"), no("A1", "x = 5π/3")],
    fix: "Add π/3 to the last one too. It's 2π, right at the end of the interval.",
    note: "Add it back to EVERY solution.",
  },
  {
    id: "0ade58e9",
    parts: ["a"],
    lines: [yes("A1", "P(0) = 2/5 × 1/4 = 1/10"), yes("A1", "P(2) = 3/5 × 2/4 = 3/10"), no("A1", "P(1) = 3/5 × 2/4 = 3/10")],
    fix: "Red then blue, or blue then red. Two orders, so 6/10.",
    note: "They must add up to 1. If not, I missed an order.",
  },
  {
    id: "0c8a46d7",
    parts: ["b"],
    lines: [yes("M1", "v changes sign at t = π"), yes("A1", "0 to π: 8,  π to 2π: −8"), no("A1", "distance = 8 − 8 = 0")],
    fix: "That's displacement. Distance counts both ways: 8 + 8 = 16 m.",
    note: "Distance ≠ displacement. Never cancel.",
  },
  {
    id: "0d62f849",
    parts: ["b"],
    lines: [yes("M1", "n/2 (22 + 3(n − 1)) = 790"), yes("A1", "3n^{2} + 19n − 1580 = 0"), no("A1", "n = 20 or n = −26.3")],
    fix: "n counts terms, so −26.3 has to go. The answer is n = 20.",
    note: "n is a whole number. Reject the other one.",
  },
  {
    id: "079de71d",
    lines: [yes("✓", "Too warm now where they live"), yes("✓", "Cooler near the poles or up high"), no("✓", "So they move")],
    fix: "Say how. The ones that can spread settle there, while the warm edge dies back.",
    note: "'So they move' = no mark. Say HOW.",
  },
  {
    id: "02e01e70",
    lines: [yes("✓", "n = 1.0 / 64.1 = 0.0156 mol"), yes("✓", "× 6.02 × 10^{23} = 9.40 × 10^{21}"), no("✓", "atoms: × 2 = 1.88 × 10^{22}")],
    fix: "SO₂ is one S and two O, so three atoms. It's 2.82 × 10²².",
    note: "Count every atom. SO₂ = 3, not 2.",
  },
  {
    id: "003a51f3",
    lines: [yes("✓", "18.0 / 10 = 1.80 mm"), yes("✓", "λ = sd / D"), no("✓", "λ = 1.80 × 0.60 / 2.00 = 0.54 m")],
    fix: "The millimetres never became metres. It's 540 nm.",
    note: "mm → m FIRST. Light isn't half a metre long.",
  },
  {
    id: "1ad3a2ef",
    lines: [yes("✓", "Out 11.3, absorbed 5.5"), yes("✓", "Up by 5.8 Gt C"), yes("✓", "5.5 / 11.3 = 49%"), yes("✓", "Warm water holds less CO_{2}"), no("✓", "so less gets absorbed")],
    fix: "That repeats your last point. Give a second one, like acidification.",
    note: "2 marks = 2 different points.",
  },
  {
    id: "151b5700",
    lines: [yes("✓", "Revenue = 4 × 300 = USD 1200"), no("✓", "Consumers pay all USD 4")],
    fix: "The price only went up by USD 1, so that's their part. Producers pay the other 3.",
    note: "Consumers' share = the rise in PRICE.",
  },
  {
    id: "123da3b4",
    lines: [yes("✓", "Raise price if inelastic demand"), yes("✓", "so revenue goes up overall"), yes("✓", "Find cheaper suppliers"), no("✓", "so it's good for the business")],
    fix: "Good how? It cuts the variable cost of each unit. That's the mark.",
    note: "Never end on 'good for the business'.",
  },
  {
    id: "0c21751f",
    lines: [yes("✓", "People buy too much"), yes("✓", "more than needed, so it rots"), yes("✓", "Shops are strict about looks"), no("✓", "which causes waste")],
    fix: "That's the question again. Say it: odd-shaped fruit gets rejected.",
    note: "Don't repeat the question back.",
  },
  {
    id: "575fd14b",
    parts: ["a"],
    lines: [yes("✓", "12000 / 500 = 24 packets"), no("✓", "24 × 500 = 12000 bytes")],
    fix: "The headers are sent too. Add 24 × 20 and it's 12480.",
    note: "Headers count as bytes!",
  },
];

/** The demo for a page: the first one whose question is on it. */
export function demoFor(sheets: CheckSubject[]): Demo | null {
  const hints = hintsFor(sheets);
  const all = sheets.flatMap((s) => s.questions);
  for (const { id, parts, ...demo } of DEMOS) {
    const found = all.find((q) => q.question.id.replace(/^gen-/, "").startsWith(id));
    if (!found) continue;
    const shown = parts ? found.question.parts.filter((p) => parts.includes(p.label)) : found.question.parts;
    const marks = shown.reduce((n, p) => n + p.marks, 0);
    // The bank can change under us: a demo that no longer adds up is left out, not shown wrong.
    if (marks !== demo.lines.length) continue;
    return { ...demo, question: { ...found, question: { ...found.question, parts: shown, totalMarks: marks } }, hint: hints[found.question.id] ?? "" };
  }
  return null;
}
