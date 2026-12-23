import { speech } from "@/lib/oral/deepgram";
import { broPace, isBroVoice } from "@/lib/oral/voices";

// Dev only: one sentence, spoken (`bro`: at his pace). Raw 24 kHz 16-bit sound, streamed.
export async function POST(request: Request) {
  if (process.env.NODE_ENV === "production") return new Response("Not found", { status: 404 });
  const { text, voice, bro } = (await request.json()) as { text: string; voice: string; bro?: boolean };
  if (!text?.trim() || text.length > 1500 || !isBroVoice(voice)) return new Response("Bad request", { status: 400 });
  try {
    return new Response(await speech(text, voice, request.signal, bro ? broPace(voice) : 1), { headers: { "Content-Type": "application/octet-stream", "Cache-Control": "no-store" } });
  } catch (e) {
    if (!request.signal.aborted) console.error("oral voice:", e instanceof Error ? e.message : e);
    return new Response("No voice", { status: 502 });
  }
}
