import { NextResponse } from "next/server";
import { getViewerPrefsAction } from "@/app/actions/viewer";

// GET: the viewer's own plan and saved theme (components/shared/use-is-pro.ts).
// A fixed address rather than a server action: actions post to the page you're
// on, so on a page that doesn't exist they fail, and Pro looked switched off.
export async function GET() {
  try {
    return NextResponse.json(await getViewerPrefsAction(), { headers: { "Cache-Control": "private, no-store" } });
  } catch {
    return NextResponse.json({ error: "unavailable" }, { status: 503, headers: { "Cache-Control": "private, no-store" } });
  }
}
