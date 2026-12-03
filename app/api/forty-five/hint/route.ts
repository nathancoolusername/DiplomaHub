import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { checkRateLimit, getClientIp } from "@/app/lib/ratelimit";
import { hintGuest, hintSigned } from "@/lib/forty-five/server";
import { isLog, sameOriginJson } from "@/lib/forty-five/request";
import type { HintResponse } from "@/lib/forty-five/types";

// A Forty-Five hint: the IB subject (never the name or words) of the easiest group not found
// yet, for FORTY_FIVE.hintPenalty points off the final score. Signed in: kept
// in the play's move log (body: puzzleId, expected). Guest: nothing stored; the
// browser sends its log and adds [] to it.
export async function POST(req: Request) {
  if (!sameOriginJson(req)) return NextResponse.json({ ok: false, reason: "error" } satisfies HintResponse, { status: 403 });
  let body: { puzzleId?: unknown; expected?: unknown; log?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, reason: "invalid" } satisfies HintResponse, { status: 400 });
  }
  const { puzzleId } = body;
  if (typeof puzzleId !== "string" || puzzleId.length > 64) return NextResponse.json({ ok: false, reason: "invalid" } satisfies HintResponse, { status: 400 });

  const userId = await getCurrentUserId();
  const limit = await checkRateLimit("game", userId ? `ff:${userId}` : `ff-ip:${await getClientIp()}`);
  if (!limit.allowed) return NextResponse.json({ ok: false, reason: "rate_limited" } satisfies HintResponse, { status: 429 });

  try {
    let r: HintResponse;
    if (userId) {
      r = await hintSigned(userId, puzzleId, Number.isInteger(body.expected) ? (body.expected as number) : -1);
    } else {
      const log = body.log ?? [];
      if (!isLog(log)) return NextResponse.json({ ok: false, reason: "invalid" } satisfies HintResponse, { status: 400 });
      r = await hintGuest(puzzleId, log);
    }
    return NextResponse.json(r, { headers: { "Cache-Control": "no-store" } });
  } catch (e) {
    console.error("forty-five hint", e);
    return NextResponse.json({ ok: false, reason: "error" } satisfies HintResponse, { status: 500 });
  }
}
