import { NextResponse } from "next/server";
import { cleanRef } from "@/lib/ref";
import { logRefEvent } from "@/lib/data/supabase/ref-events";

// A visit from a tagged link (?ref=…), sent once per ref per browser by
// components/shared/RefCapture.tsx. Anonymous on purpose: most of these
// visitors aren't signed in yet.

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { ref?: unknown; path?: unknown } | null;
  const ref = cleanRef(body?.ref);
  if (!ref) return NextResponse.json({ ok: false }, { status: 400 });
  const path = typeof body?.path === "string" && body.path.startsWith("/") ? body.path : null;
  await logRefEvent({ ref, kind: "visit", path });
  return NextResponse.json({ ok: true });
}
