import "server-only";

import Anthropic from "@anthropic-ai/sdk";
import { getAnchors } from "./anchors";
import type { CriteriaSet } from "./criteria";
import { ERROR_CHECK_MODERATION, MODERATION_TASK, REVIEW_MODEL, REVIEW_SYSTEM, reviewTask, type ReviewInput } from "./prompt";
import { REPORT_SCHEMA, REPORT_SCHEMA_WITH_ERRORS, sanitizeReport, type ErrorCheck, type Report } from "./report";

// The marking itself, with no database: one PDF in, a report out. Used by the
// review pipeline (run.ts) and by scripts/review/run-samples.mts.

export type Tokens = { input: number; output: number; cacheRead: number; cacheWrite: number };

let client: Anthropic | null = null;
export const anthropic = () =>
  (client ??= new Anthropic(process.env.ANTHROPIC_WORKSPACE_ID ? { defaultHeaders: { "anthropic-workspace-id": process.env.ANTHROPIC_WORKSPACE_ID } } : {}));

export function addUsage(t: Tokens, u: Anthropic.Beta.BetaUsage | Anthropic.Usage): void {
  t.input += u.input_tokens ?? 0;
  t.output += u.output_tokens ?? 0;
  t.cacheRead += u.cache_read_input_tokens ?? 0;
  t.cacheWrite += u.cache_creation_input_tokens ?? 0;
}

function textOf(msg: Anthropic.Beta.BetaMessage | Anthropic.Message): string {
  return msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
}

/**
 * Marks a PDF (base64) against a criteria set: a first marking at high effort,
 * then a moderation pass that re-checks it. Both passes start with the same
 * system prompt, document and task, so the second reads them from the cache.
 */
export async function markPdf(pdf: string, set: CriteriaSet, input: ReviewInput, tokens: Tokens): Promise<{ report: Report; first: Report; errors: ErrorCheck[] }> {
  // Reference work marked by IB examiners (TOK essay so far), first so one cache
  // entry serves every review of that kind.
  const anchors = await getAnchors(set.id);
  const reference: Anthropic.Beta.BetaContentBlockParam[] = anchors.length
    ? [
        {
          type: "text",
          text: `Before the student's work, here ${anchors.length === 1 ? "is one piece" : `are ${anchors.length} pieces`} of real ${set.label} work already marked by IB examiners in a real session, with the mark awarded. They show where IB actually sets the levels: use them to calibrate your marking, so work of the same quality gets the same mark. Never mention, quote or compare against them in the review: the student can't see them.`,
        },
        ...anchors.flatMap((a, i): Anthropic.Beta.BetaContentBlockParam[] => [
          { type: "text", text: `Reference ${i + 1}: awarded ${a.mark}/${a.max} by the IB examiner. ${a.note}` },
          {
            type: "document",
            source: { type: "base64", media_type: "application/pdf", data: a.pdf },
            title: `Reference ${i + 1} (IB mark ${a.mark}/${a.max})`,
            ...(i === anchors.length - 1 ? { cache_control: { type: "ephemeral", ttl: "1h" } } : {}),
          },
        ]),
        { type: "text", text: "End of the reference work. The student's work to mark follows." },
      ]
    : [];
  const shared: Anthropic.Beta.BetaContentBlockParam[] = [
    ...reference,
    { type: "document", source: { type: "base64", media_type: "application/pdf", data: pdf }, title: "Student's work" },
    { type: "text", text: await reviewTask(set, input), cache_control: { type: "ephemeral" } },
  ];

  const run = async (extra: string | null, effort: "high" | "medium") => {
    const stream = anthropic().beta.messages.stream({
      model: REVIEW_MODEL,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      max_tokens: 32000,
      output_config: { effort, format: { type: "json_schema", schema: (set.errorCheck ? REPORT_SCHEMA_WITH_ERRORS : REPORT_SCHEMA) as unknown as Record<string, unknown> } },
      system: [{ type: "text", text: REVIEW_SYSTEM, cache_control: { type: "ephemeral", ttl: "1h" } }],
      messages: [{ role: "user", content: extra ? [...shared, { type: "text", text: extra }] : shared }],
    });
    const msg = await stream.finalMessage();
    addUsage(tokens, msg.usage);
    if (msg.stop_reason === "refusal") throw new Error("The review couldn't be completed for this file");
    if (msg.stop_reason === "max_tokens") throw new Error("The review ran too long");
    return JSON.parse(textOf(msg)) as Report & { error_check?: ErrorCheck[] };
  };

  const first = await run(null, "high");
  const final = await run((set.errorCheck ? ERROR_CHECK_MODERATION : "") + MODERATION_TASK + JSON.stringify(first), "medium");
  const maxById = Object.fromEntries(set.criteria.map((c) => [c.id, c.max]));
  // The error check is the marker's working, not part of what the student sees.
  const errors = final.error_check ?? [];
  delete final.error_check;
  delete first.error_check;
  const report = sanitizeReport(final, maxById);
  if (report.criteria.length !== set.criteria.length) throw new Error("The review missed a criterion");
  // `first` is cleaned the same way, so its marks compare like-for-like with the final ones.
  return { report, first: sanitizeReport(first, maxById), errors };
}
