import { isLang } from "@/lib/oral/langs";
import { listenPass, listenUrl } from "@/lib/oral/deepgram";
import { relay } from "@/lib/oral/dev-relay";

// Dev only: where the browser should send the microphone.
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const { terms, lang } = (await request.json()) as { terms: string[]; lang?: string };
  const url = listenUrl(terms, isLang(lang) ? lang : "en");
  const pass = await listenPass();
  return Response.json(pass ? { url, protocols: ["bearer", pass] } : { url: await relay(url), protocols: [] }, { headers: { "Cache-Control": "no-store" } });
}
