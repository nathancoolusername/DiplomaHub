import "server-only";

import type Anthropic from "@anthropic-ai/sdk";
import { estimateCost } from "@/lib/bro/pricing";
import { BRO_CHAT_MODEL } from "@/lib/bro/prompt";
import { addUsage, anthropic, type Tokens } from "@/lib/review/mark";
import { nextQuestion, oralBrief, oralPrompt } from "./prompt";
import type { OralAsk, OralTurn } from "./types";

const spoken = (turns: OralTurn[]) => turns.map((t): Anthropic.Beta.BetaMessageParam => ({ role: t.who === "examiner" ? "assistant" : "user", content: t.text }));

/** What the examiner (or Bro, afterwards) says next, streamed as plain text. `onCost` hears what it cost in dollars. */
export function examinerWords(body: OralAsk, signal: AbortSignal, onCost?: (usd: number) => Promise<unknown>): Response {
  const messages: Anthropic.Beta.BetaMessageParam[] = [
    { role: "user", content: [{ type: "text", text: oralBrief(body), cache_control: { type: "ephemeral" } }] },
  ];
  if (body.mode === "question") {
    messages.push(...spoken(body.turns), { role: "user", content: nextQuestion(body) });
  } else {
    const discussion = body.turns.map((t) => `${t.who === "examiner" ? "Examiner" : "Student"}: ${t.text}`).join("\n");
    messages.push({ role: "user", content: `<discussion>\n${discussion || "(none)"}\n</discussion>\n\nThe recording is off. Talk to them.` }, ...spoken(body.after));
  }

  const stream = anthropic().beta.messages.stream(
    {
      model: BRO_CHAT_MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: [{ type: "text", text: oralPrompt(body.mode, body.setup.lang, body.setup.course), cache_control: { type: "ephemeral" } }],
      messages,
    },
    { signal },
  );

  const enc = new TextEncoder();
  return new Response(
    new ReadableStream({
      async start(controller) {
        try {
          for await (const ev of stream) {
            if (ev.type === "content_block_delta" && ev.delta.type === "text_delta") controller.enqueue(enc.encode(ev.delta.text));
          }
          const t: Tokens = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };
          addUsage(t, (await stream.finalMessage()).usage);
          await onCost?.(estimateCost([{ model: BRO_CHAT_MODEL, input: t.input, output: t.output, cache_read: t.cacheRead, cache_write: t.cacheWrite }]));
          controller.close();
        } catch (e) {
          if (signal.aborted) return;
          console.error("oral:", e instanceof Error ? e.message : e);
          controller.error(e);
        }
      },
      cancel: () => stream.abort(),
    }),
    { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" } },
  );
}
