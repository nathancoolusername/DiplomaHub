// app/auth/callback/route.ts
import { createServerClient } from "@supabase/ssr";
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { resolveOrigin } from "@/app/lib/resolveOrigin";
import { NEXT_COOKIE, isSafeNext } from "@/app/lib/isSafeNext";
import { welcomeUrl } from "@/lib/welcome";
import { recordSignupSource } from "@/lib/signup-source-record";
import { INVITE_COOKIE, recordInvite } from "@/lib/review/free";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = resolveOrigin(request.headers);
  const code = searchParams.get("code");
  const cookieStore = await cookies();
  const safeNext = isSafeNext(cookieStore.get(NEXT_COOKIE)?.value);
  // Trying again after a failure still ends up where they were going.
  const retry = safeNext ? `&next=${encodeURIComponent(safeNext)}` : "";

  if (code) {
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
      return NextResponse.redirect(`${origin}/login?error=oauth_failed${retry}`);
    }

    response.cookies.delete(NEXT_COOKIE);

    // A brand-new Google account that came through a friend's invite link:
    // the friend gets a free review. (Only for an account made just now.)
    const isNew = Date.now() - new Date(data.user.created_at).getTime() < 10 * 60_000;
    if (isNew) await recordSignupSource(data.user.id, searchParams.get("src"));
    const invite = cookieStore.get(INVITE_COOKIE)?.value;
    if (invite) {
      if (isNew) await recordInvite(data.user.id, invite);
      response.cookies.delete(INVITE_COOKIE);
    }

    // does this account still have to say which year they're in?
    const { data: profile } = await supabase
      .from("users")
      .select("ib_year")
      .eq("id", data.user.id)
      .single();

    // New here (or never finished): Welcome asks their year, then opens `next`.
    const destination = profile?.ib_year ? (safeNext ?? "/") : welcomeUrl(safeNext);

    return NextResponse.redirect(`${origin}${destination}`, {
      headers: response.headers, // carry over the session cookies we set above
    });
  }

  return NextResponse.redirect(`${origin}/login?error=no_code${retry}`);
}
