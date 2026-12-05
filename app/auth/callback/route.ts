// app/auth/callback/route.ts
import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { resolveOrigin } from "@/app/lib/resolveOrigin";
import { isSafeNext } from "@/app/lib/isSafeNext";
import { INVITE_COOKIE, recordInvite } from "@/lib/review/free";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = resolveOrigin(request.headers);
  const code = searchParams.get("code");
  const safeNext = isSafeNext(searchParams.get("next"));

  if (code) {
    const cookieStore = await cookies();
    const response = NextResponse.redirect(`${origin}/`); // default target, overwritten below

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return cookieStore.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              response.cookies.set(name, value, options);
            });
          },
        },
      },
    );

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (error || !data.user) {
      return NextResponse.redirect(`${origin}/login?error=oauth_failed`);
    }

    // A brand-new Google account that came through a friend's invite link:
    // the friend gets a free review. (Only for an account made just now.)
    const invite = cookieStore.get(INVITE_COOKIE)?.value;
    if (invite) {
      if (Date.now() - new Date(data.user.created_at).getTime() < 10 * 60_000) await recordInvite(data.user.id, invite);
      response.cookies.delete(INVITE_COOKIE);
    }

    // check if this user still needs to finish their profile
    const { data: profile } = await supabase
      .from("users")
      .select("ib_year")
      .eq("id", data.user.id)
      .single();

    const destination = profile?.ib_year
      ? (safeNext ?? "/")
      : `/profile/edit${safeNext ? `?next=${encodeURIComponent(safeNext)}` : ""}`; // keeps e.g. /pro/join after the profile

    return NextResponse.redirect(`${origin}${destination}`, {
      headers: response.headers, // carry over the session cookies we set above
    });
  }

  return NextResponse.redirect(`${origin}/login?error=no_code`);
}
