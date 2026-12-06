import { NextResponse } from "next/server";
import { resolveOrigin } from "@/app/lib/resolveOrigin";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { INVITE_CODE_RE, INVITE_COOKIE, INVITE_COOKIE_MAX_AGE } from "@/lib/review/free";

// /invite/<code>: a student's invite link. Remembers the code in a cookie for
// 30 days and sends the visitor to sign up (the code also rides in the URL and
// fills the sign-up form's code box, so it survives a switch of browser, e.g.
// out of Instagram's, where Google sign-in is blocked), then to their free review. The
// inviter is credited when the account is made (app/auth/actions.ts and the
// OAuth callback), never for an account that already existed.
export async function GET(request: Request, ctx: { params: Promise<{ code: string }> }) {
  const origin = resolveOrigin(request.headers);
  const code = decodeURIComponent((await ctx.params).code).trim().toLowerCase();
  if (await getCurrentUserId()) return NextResponse.redirect(`${origin}/review`);
  if (!INVITE_CODE_RE.test(code)) return NextResponse.redirect(`${origin}/signup`);
  const res = NextResponse.redirect(`${origin}/signup?next=${encodeURIComponent("/review")}&invited=1&i=${code}`);
  res.cookies.set(INVITE_COOKIE, code, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    maxAge: INVITE_COOKIE_MAX_AGE,
    path: "/",
  });
  return res;
}
