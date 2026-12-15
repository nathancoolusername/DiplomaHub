import { NextResponse } from "next/server";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { canUseFree, getFreeReviews } from "@/lib/review/free";

// GET: how many free coursework reviews the signed-in student can use now, for
// the "2 free" beside Coursework in the menus (components/nav-free-reviews.ts
// keeps the answer for hours, so this is rarely called).
export async function GET() {
  const headers = { "Cache-Control": "private, no-store" };
  const uid = await getCurrentUserId();
  if (!uid) return NextResponse.json({ error: "signed out" }, { status: 401, headers });
  const free = await getFreeReviews(uid).catch(() => null);
  if (!free) return NextResponse.json({ error: "unavailable" }, { status: 503, headers });
  return NextResponse.json({ left: canUseFree(free) ? free.left : 0 }, { headers });
}
