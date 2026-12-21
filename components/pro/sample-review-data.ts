// The data behind SampleReview (a real Maths AA HL IA review, shared by its author),
// kept out of the client component so server components (the homepage) can read it too.

export type Kind = "strength" | "issue" | "suggestion";

export const KIND: Record<Kind, { label: string; className: string }> = {
  strength: { label: "Works", className: "bg-primary-fixed text-on-primary-fixed" },
  issue: { label: "Fix", className: "bg-error-container text-on-error-container" },
  suggestion: { label: "Idea", className: "bg-surface-container-high text-on-surface" },
};

export type Criterion = {
  id: string;
  name: string;
  max: number;
  mark: number;
  why: string;
  works: string[];
  raise: string[];
  comments: { page: number; kind: Kind; quote: string; comment: string }[];
};

export const CRITERIA: Criterion[] = [
  {
    id: "A",
    name: "Presentation",
    max: 4,
    mark: 3,
    why: "Well organised, with an introduction, a stated aim, logically ordered sections and a conclusion. Held back from 4 because the aim (“land higher or lower”) is only partly met, the restriction to uphill throws is never stated, and the diagram contradicts the model.",
    works: ["Logical progression: model, range formula, optimisation, sensitivity, conclusion.", "Each section ends with an interpretation that links back to the aim."],
    raise: ["Make the diagram, the equations and the aim describe the same situation, or state clearly that only the uphill case is covered and why."],
    comments: [
      { page: 2, kind: "issue", quote: "9. Appendix", comment: "There is no appendix in the document. Remove this entry or add the content." },
      { page: 3, kind: "issue", quote: "since the object can land higher or lower", comment: "This promises both uphill and downhill landings, but your equations only model the uphill case. Either analyse both or state the restriction clearly." },
    ],
  },
  {
    id: "B",
    name: "Mathematical communication",
    max: 4,
    mark: 3,
    why: "Variables are defined in a table, several representations are used and the deductive layout is clear. A few inconsistencies stop it being consistent throughout: “horizontal” and “vertical” for rotated axes, a missing degree sign, and a Δθ axis labelled in metres.",
    works: ["Clear variables table defining θ, α, v, g, t, x, y and R.", "Step-by-step algebra, with identities stated before they are used."],
    raise: ["Choose one angle convention and fix the unit on the Graph 3 axis.", "State where v = 7 m/s comes from."],
    comments: [
      { page: 5, kind: "issue", quote: "Release speed of the projectile (7 m/s)", comment: "This value appears only in the table and is never justified or mentioned when you plot Graph 1. Where does 7 m/s come from?" },
      { page: 6, kind: "issue", quote: "The first one is for the horizontal motion", comment: "With rotated axes this is motion along the slope, not horizontal motion. The same applies to “vertical” for y." },
      { page: 16, kind: "issue", quote: "We can see how the tolerance window shrinks", comment: "The vertical axis of Graph 3 is labelled in metres, but Δθ is an angle." },
    ],
  },
  {
    id: "C",
    name: "Personal engagement",
    max: 3,
    mark: 2,
    why: "Authentic engagement on a few occasions drives the work forward: the backyard context, the reasoned choice of rotated axes, a self-devised 95% tolerance window. But the core problem is a standard textbook result, and the basketball context never tests or shapes the model.",
    works: ["The 95% tolerance window is an original way to quantify “margin for error”.", "States a prediction and compares it with the result."],
    raise: ["Does maximum range along the slope actually describe a shot at a raised hoop? Adapt the landing condition to a target, or justify why range is a fair proxy."],
    comments: [
      { page: 3, kind: "issue", quote: "my own variant of the compound angle formula", comment: "This is the standard product-to-sum identity. Deriving it is good, but calling it your own variant is inaccurate." },
      { page: 6, kind: "strength", quote: "chose this instead of just keeping the horizontal/vertical axes", comment: "A clear, reasoned modelling choice that makes the landing condition y = 0 simple." },
      { page: 12, kind: "strength", quote: "I will find the angles where the range falls to 95% of the maximum", comment: "An original, concrete way to quantify margin for error that directly addresses your research question." },
    ],
  },
  {
    id: "D",
    name: "Reflection",
    max: 3,
    mark: 2,
    why: "Reflection is meaningful: assumptions come with their consequences, boundary cases are checked, and the conclusion explains how drag would shift θ*. It is rarely critical, though. It doesn't question whether the model answers the basketball question, or notice the missing downhill case.",
    works: ["The boundary checks at α = 0° and α = 90° test the formula against known results.", "The conclusion explains the direction of the error from air resistance, not just that it exists."],
    raise: ["Actually quantify “reduced by a quantifiable amount”, and say whether Δθ decreases linearly."],
    comments: [
      { page: 4, kind: "strength", quote: "max range calculated in this investigation are overestimates", comment: "You state the direction of the error this assumption introduces, not just that it exists." },
      { page: 14, kind: "issue", quote: "for every degree of slope added", comment: "You say the reduction is quantifiable but never quantify it. Is the decrease in Δθ per degree constant? Your table lets you check." },
      { page: 16, kind: "issue", quote: "This explains why shooting a basketball is actually learnable", comment: "A basketball shot aims at a hoop above the ground, not at maximum range along the slope. Does your model support this claim?" },
    ],
  },
  {
    id: "E",
    name: "Use of mathematics",
    max: 6,
    mark: 4,
    why: "Relevant HL mathematics, correct for the uphill model, with the reasoning shown at each step: compound angle identities, optimisation confirmed by the derivative, a general Δθ formula. Not level 5 because the techniques are used in a fairly standard way and several claims lack rigour.",
    works: ["The product-to-sum identity is derived from the compound angle formulae rather than quoted.", "The Δθ derivation is general in α and correctly includes the second solution of the sine equation."],
    raise: ["Fix the sign issue and consider the downhill case: can one formula cover both directions?", "Justify the claims your argument relies on, like the monotonicity of Rmax."],
    comments: [
      { page: 6, kind: "issue", quote: "I resolved gravity into a perpendicular component", comment: "Your diagram shows the ball thrown downhill. In that direction, does the along-slope gravity component slow the ball or speed it up? Compare this with the sign you use in x(t)." },
      { page: 8, kind: "strength", quote: "I can now use the identity", comment: "Deriving the product-to-sum result from the compound angle formulae shows understanding rather than quoting." },
      { page: 11, kind: "suggestion", quote: "decreases monotonically as", comment: "The claim is true but unjustified. What property of sin α on your domain, or which derivative, would prove it?" },
      { page: 14, kind: "issue", quote: "become more asymmetric", comment: "Check this against your formula. For which values of θ is R(θ) zero? Where is the midpoint of those zeros, and how does it compare with θ*?" },
    ],
  },
];

export const PRIORITIES = [
  { title: "Make the model consistent and cover the downhill case", criterion: "E" },
  { title: "Correct and justify your mathematical claims", criterion: "E" },
  { title: "Test the model against your basketball context and reflect critically", criterion: "D" },
];

export const TOTAL = CRITERIA.reduce((s, c) => s + c.mark, 0);
export const MAX = CRITERIA.reduce((s, c) => s + c.max, 0);

// The whole review, counted from the real report. CRITERIA above quotes 15 of
// its comments; the rest are only counted here, as the page each one is on.
export const PAGES = 17;
export const WORDS = "~1,900";
export const COMMENT_PAGES: Record<string, number[]> = {
  A: [2, 3],
  B: [5, 6, 16],
  C: [3, 6, 12, 16],
  D: [4, 14, 16, 17],
  E: [6, 7, 8, 10, 11, 12, 14],
};
export const COMMENT_COUNT = Object.values(COMMENT_PAGES).reduce((n, p) => n + p.length, 0);
