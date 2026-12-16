import { unsubscribe } from "@/lib/email/unsubscribe";

// The mail app's own "Unsubscribe" button (RFC 8058 one-click): a POST from
// the mail provider, without a person on a page. The link in the email itself
// opens /unsubscribe, which asks first.
export async function POST(request: Request) {
  const ok = await unsubscribe(new URL(request.url).searchParams.get("token"));
  return new Response(ok ? "ok" : "invalid link", { status: ok ? 200 : 400 });
}
