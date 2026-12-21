import { NextResponse, type NextRequest } from "next/server";
import { checkRateLimit, getClientIp } from "@/app/lib/ratelimit";
import { REF_COOKIE, cleanRef } from "@/lib/ref";
import { PRO_EVENTS } from "@/lib/pro-events";
import { logRefEvent } from "@/lib/data/supabase/ref-events";

// A visit from a tagged link (?ref=…), sent once per ref per browser by
// components/shared/RefCapture.tsx, or a step towards joining Pro
// (lib/pro-events.ts). Anonymous on purpose: most of these visitors aren't
// signed in yet.

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { ref?: unknown; path?: unknown; kind?: unknown; detail?: unknown } | null;

  const kind = PRO_EVENTS.find((k) => k === body?.kind);
  if (kind) {
    const limited = await checkRateLimit("toggle", `pro-event:${await getClientIp()}`);
    if (!limited.allowed) return NextResponse.json({ ok: false }, { status: 429 });
    const ref = cleanRef(req.cookies.get(REF_COOKIE)?.value) ?? "direct";
    await logRefEvent({ ref, kind, detail: typeof body?.detail === "string" ? body.detail : null });
    return NextResponse.json({ ok: true });
  }

  const ref = cleanRef(body?.ref);
  if (!ref) return NextResponse.json({ ok: false }, { status: 400 });
  const path = typeof body?.path === "string" && body.path.startsWith("/") ? body.path : null;
  await logRefEvent({ ref, kind: "visit", path });
  return NextResponse.json({ ok: true });
}
