import { savePushDevice, removePushDevice, type BrowserSubscription } from "@/app/lib/actions/push";

// The service worker (public/sw.js) calls this when the browser replaces a
// device's push address ("pushsubscriptionchange"): saves the new one for
// whoever is signed in and drops the old one.

export async function POST(request: Request) {
  let body: { old?: string | null; sub?: BrowserSubscription; tz?: string | null };
  try {
    body = await request.json();
  } catch {
    return new Response("bad request", { status: 400 });
  }
  if (!body.sub) return new Response("bad request", { status: 400 });
  const saved = await savePushDevice({ subscription: body.sub, tz: body.tz ?? null, device: null });
  if (!saved.success) return new Response(saved.error, { status: 400 });
  if (typeof body.old === "string" && body.old !== body.sub.endpoint) await removePushDevice(body.old);
  return new Response(null, { status: 204 });
}
