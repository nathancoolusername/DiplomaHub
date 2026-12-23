import type { SubjectId } from "@/lib/data/types";

// Words Bro should expect to hear, so "SN2" isn't "essen two". Only the ones a
// listener gets wrong, chosen for each subject: a long list of ordinary words
// makes it hear them where they weren't said.

const BASE = ["Bro", "DiplomaHub", "DiplomaPro", "IB", "TOK", "CAS", "IA", "EE", "HL", "SL", "markscheme", "mock oral", "Forty-Five", "Squad"];

const MATHS = ["derivative", "integral", "logarithm", "binomial", "vectors", "asymptote", "sine", "cosine", "standard deviation", "normal distribution"];
const WORDS: Partial<Record<SubjectId, string[]>> = {
  math_aa: [...MATHS, "integration by parts", "proof by induction", "Maclaurin series"],
  math_ai: [...MATHS, "chi-squared", "Voronoi diagram", "eigenvalue"],
  physics: ["torque", "momentum", "simple harmonic motion", "emf", "Doppler effect", "entropy", "photoelectric effect", "half-life"],
  chemistry: ["enthalpy", "stoichiometry", "moles", "titration", "redox", "electronegativity", "Le Chatelier", "SN2", "isomer", "equilibrium constant"],
  biology: ["mitosis", "meiosis", "osmosis", "enzyme", "allele", "photosynthesis", "ribosome", "homeostasis", "natural selection", "ATP"],
  economics: ["elasticity", "externalities", "monopoly", "GDP", "aggregate demand", "fiscal policy", "opportunity cost", "deadweight loss"],
  history: ["Weimar", "Mussolini", "Mao", "Treaty of Versailles", "appeasement", "Cold War", "OPVL"],
  geography: ["urbanisation", "demographic transition", "coastal erosion", "case study", "resilience", "globalisation"],
  business: ["stakeholders", "SWOT", "break-even", "cash flow", "Ansoff matrix", "marketing mix", "gearing ratio"],
  psychology: ["schema", "neuroplasticity", "ERQ", "SAQ", "conformity", "working memory"],
  cs: ["pseudocode", "algorithm", "recursion", "binary", "SQL", "neural network", "TCP/IP"],
  ess: ["eutrophication", "biodiversity", "trophic level", "carbon footprint", "succession"],
  philosophy: ["utilitarianism", "Kant", "epistemology", "free will", "existentialism"],
  sport_science: ["VO2 max", "aerobic", "biomechanics", "concentric", "eccentric"],
  theatre: ["Stanislavski", "Brecht", "director's notebook", "blocking"],
};
const TEXTS = ["global issue", "Paper 1", "Paper 2", "imagery", "juxtaposition", "metaphor", "individual oral"];

/** Up to 45 (Deepgram's best range is 20 to 50), a few from each subject in turn. */
export function listenTerms(subjects: string[]): string[] {
  const lists = subjects.map((id) => WORDS[id as SubjectId] ?? (/_a_lit|_a_langlit|_b$/.test(id) ? TEXTS : []));
  const out = new Set(BASE);
  for (let i = 0; i < 14; i++) for (const l of lists) if (l[i] && out.size < 45) out.add(l[i]);
  return [...out];
}
