import { findSubtopic, topicTree } from "@/lib/catalog";
import type { BuildSettings, Level, PaperSpec, Subject } from "@/lib/data/types";
import { optionCount, paperTopics } from "@/lib/practice/mock-papers";

// Bro's build_mock: a full mock paper, on the whole syllabus or on some topics.
// The tool and the check of what he sends; runBuildMock (tools.ts) builds it.
// No server-only imports, so scripts/bro/test-mock.mts can run it.

export const BUILD_MOCK_TOOL = {
  name: "build_mock",
  description:
    'Build a full mock paper for the student right now: a timed paper at exam pace with a real paper\'s worth of marks, saved to their sets and shown as a card with Start, Edit and PDF. Use it when they ask for a mock, a past paper, a practice paper or a whole paper; for a few questions on something use build_set. It covers the whole syllabus unless they want it on certain topics ("a Paper 2 on mechanics and waves"): then give those codes, whole topics where they say whole topics, because a full paper needs a lot of questions. Geography Paper 1 is on the options they study (2 at SL, 3 at HL): give their codes (A to G), and ask first if you do not know which. The questions are DiplomaHub\'s own, in the style of the exam, not real IB past papers. To put it in their Hub, wait for its practice_set_id, then propose_hub_items.',
  input_schema: {
    type: "object" as const,
    properties: {
      subject_id: { type: "string", description: "Subject id from the student context" },
      paper: { type: "string", description: 'Which paper: "1", "2" or "3"; in Biology, Chemistry and Physics Paper 1 is "1A" (multiple choice) or "1B" (data-based), so call this twice if they want all of Paper 1' },
      topic_codes: { type: "array", items: { type: "string" }, description: 'Syllabus codes, topics ("B") or subtopics ("B.1"). [] for the whole syllabus. Geography Paper 1: their options, e.g. ["A", "D"].' },
      title: { type: "string", description: 'Short name if they want one, else ""' },
    },
    required: ["subject_id", "paper", "topic_codes", "title"],
    additionalProperties: false,
  },
};

export type MockPlan = { settings: BuildSettings; paper: PaperSpec; ids: string[]; unknown: string[]; hlDropped: string[]; notInPaper: string[]; title: string | null };

/** What Bro sent, checked against the student's subject and level. */
export function planMock(input: Record<string, unknown>, subject: Subject, level: Level): { ok: true; plan: MockPlan } | { ok: false; reason: string } {
  const papers = subject.papers.filter((p) => p.duration[level] !== undefined);
  if (!subject.supportedTypes.includes("mock") || papers.length === 0) return { ok: false, reason: `There are no mock papers for ${subject.shortName} yet.` };
  const want = "P" + String(input.paper ?? "").toUpperCase().replace(/PAPER|[^0-9A-C]/g, "");
  const paper = papers.find((p) => p.code === want);
  if (!paper) {
    const names = papers.map((p) => p.code.slice(1)).join(", ");
    return { ok: false, reason: `${subject.shortName} ${level} has these papers: ${names}. Pick one of them${want === "P" ? "" : ", or ask which they want"}.` };
  }

  const tree = topicTree(subject.id);
  const codes = (Array.isArray(input.topic_codes) ? input.topic_codes : []).filter((c): c is string => typeof c === "string" && !!c.trim()).map((c) => c.trim());
  const ids = new Set<string>();
  const unknown: string[] = [];
  for (const code of codes.slice(0, 60)) {
    const topic = tree.find((t) => t.code === code);
    if (topic) topic.subtopics.forEach((s) => ids.add(s.id));
    else if (findSubtopic(subject.id, code)) ids.add(code);
    else unknown.push(code);
  }
  const name = `${subject.shortName} Paper ${paper.code.slice(1)}`;
  const hlDropped = level === "HL" ? [] : [...ids].filter((id) => findSubtopic(subject.id, id)?.hlOnly);
  hlDropped.forEach((id) => ids.delete(id));
  // Topics this paper never asks about (core units in Geography Paper 1, HL-only topics in a paper shared with SL).
  const covered = paperTopics(paper, level, tree).flatMap((t) => t.subtopics);
  const notInPaper = [...ids].filter((id) => !covered.some((s) => s.id === id));
  notInPaper.forEach((id) => ids.delete(id));
  // Topics were asked for and none is left: never fall back to the whole syllabus without saying so.
  if (codes.length && ids.size === 0)
    return {
      ok: false,
      reason: notInPaper.length
        ? `${name} has no questions on ${notInPaper.join(", ")}${paper.mock?.noHl ? ": it's the same paper at SL and HL, so nothing HL only" : ""}. It covers ${paperTopics(paper, level, tree).map((t) => t.name).join("; ")}. Tell them, and offer the right paper.`
        : hlDropped.length
        ? `${hlDropped.join(", ")}: HL only, not in their SL course. Tell them that.`
        : `None of those topics exist in ${subject.shortName}. Use codes from the syllabus, e.g. "${tree[0]?.code ?? "1"}".`,
    };

  const options = optionCount(paper, level);
  if (options && (ids.size === 0 || ids.size > options)) {
    const list = covered.map((s) => `${s.code} ${s.shortName}`).join("; ");
    return { ok: false, reason: `${name} at ${level} is ${options} options${ids.size ? `, not ${ids.size}` : ""}. Ask which ${options} they study, then call this again with those codes: ${list}.` };
  }

  return {
    ok: true,
    plan: {
      paper,
      ids: [...ids],
      unknown,
      hlDropped,
      notInPaper,
      title: typeof input.title === "string" && input.title.trim() ? input.title.trim().slice(0, 60) : null,
      settings: {
        subtopicIds: [...ids],
        questionType: "mix",
        count: 10, // a mock fills the paper's marks instead
        difficulty: "exam",
        paper: paper.code,
        calculator: paper.calculator,
        includeHl: level === "HL",
        timer: "exam_pace",
        mcqFeedback: "end",
        answerOn: "screen",
      },
    },
  };
}
