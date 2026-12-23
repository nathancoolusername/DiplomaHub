import "server-only";
import type { IncomingMessage } from "node:http";
import { listenHeaders } from "./deepgram";

// Dev only. While the Deepgram key can't make browser passes, this passes the
// microphone on from the server, so the key still never reaches the browser.
// Reachable from this computer only, and only from the dev site's own pages.

export const RELAY_PORT = 3947;

type Socket = {
  readyState: number;
  on: (ev: string, f: (...a: never[]) => void) => void;
  send: (d: unknown, o?: { binary: boolean }) => void;
  close: () => void;
};
type Ws = {
  new (url: string, o: { headers: Record<string, string> }): Socket;
  WebSocketServer: new (o: { host: string; port: number; verifyClient: (i: { origin: string }) => boolean }) => { on: (ev: string, f: (...a: never[]) => void) => void };
};

const g = globalThis as unknown as { __oralRelay?: Promise<Map<string, string>> };

/** Returns a one-use address that leads to `target`. */
export async function relay(target: string): Promise<string> {
  const tickets = await (g.__oralRelay ??= open());
  const id = crypto.randomUUID();
  tickets.set(id, target);
  setTimeout(() => tickets.delete(id), 30_000);
  return `ws://127.0.0.1:${RELAY_PORT}/${id}`;
}

async function open() {
  // @ts-expect-error Next ships this without types.
  const mod = (await import("next/dist/compiled/ws")) as { default: Ws };
  const WS = mod.default;
  const tickets = new Map<string, string>();
  const server = new WS.WebSocketServer({ host: "127.0.0.1", port: RELAY_PORT, verifyClient: ({ origin }) => /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin ?? "") });
  server.on("error", (e: Error) => console.error("oral relay:", e.message));
  server.on("connection", (page: Socket, req: IncomingMessage) => {
    const id = (req.url ?? "").slice(1);
    const target = tickets.get(id);
    tickets.delete(id);
    if (!target) return page.close();
    const far = new WS(target, { headers: listenHeaders() });
    const early: { d: unknown; binary: boolean }[] = [];
    far.on("open", () => early.splice(0).forEach((m) => far.send(m.d, { binary: m.binary })));
    page.on("message", (d: unknown, binary: boolean) => {
      if (far.readyState === 1) far.send(d, { binary });
      else if (far.readyState === 0) early.push({ d, binary });
    });
    far.on("message", (d: unknown, binary: boolean) => page.readyState === 1 && page.send(d, { binary }));
    far.on("error", (e: Error) => console.error("oral relay:", e.message));
    page.on("error", () => {});
    far.on("close", () => page.close());
    page.on("close", () => far.close());
  });
  return tickets;
}
