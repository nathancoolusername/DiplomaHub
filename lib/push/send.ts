import "server-only";

import webpush from "web-push";
import type { PushMessage } from "./copy";

// Sends push messages with the VAPID keys in the environment:
//   NEXT_PUBLIC_VAPID_PUBLIC_KEY (also used by the browser to subscribe)
//   VAPID_PRIVATE_KEY
// Without them nothing is sent (and the switches say reminders aren't set up).

export type Device = { endpoint: string; p256dh: string; auth: string };

let configured: boolean | null = null;
export function pushConfigured(): boolean {
  if (configured !== null) return configured;
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  if (!pub || !priv) return (configured = false);
  webpush.setVapidDetails("https://www.diplomahub.org", pub, priv);
  return (configured = true);
}

/**
 * Sends one message to each device. Returns the push addresses the browser
 * says are gone (404/410: reminders switched off, app deleted), to remove.
 */
export async function sendToDevices(devices: Device[], message: PushMessage): Promise<{ sent: number; gone: string[] }> {
  if (!pushConfigured()) return { sent: 0, gone: [] };
  const body = JSON.stringify(message);
  const gone: string[] = [];
  let sent = 0;
  await Promise.all(
    devices.map(async (d) => {
      try {
        await webpush.sendNotification({ endpoint: d.endpoint, keys: { p256dh: d.p256dh, auth: d.auth } }, body, { TTL: 6 * 60 * 60, urgency: "normal" });
        sent++;
      } catch (e) {
        const status = (e as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) gone.push(d.endpoint);
        else console.error("push send", status, (e as Error).message);
      }
    }),
  );
  return { sent, gone };
}
