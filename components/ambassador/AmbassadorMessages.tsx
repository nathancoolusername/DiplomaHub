"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MessageCircle } from "lucide-react";
import { sendAmbassadorMessage } from "@/app/lib/actions/ambassador";
import type { AmbMessage } from "@/lib/ambassador-messages";
import { field, md, press } from "@/components/design/kit";

const INSTAGRAM_DM = "https://ig.me/m/the_diplomahub";
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Dublin" });

/**
 * /ambassador: write to Nathan in the app (he gets it in his bell and in
 * Admin → Ambassadors), see his replies, or DM on Instagram instead.
 * `demo` (the /dev/ambassador preview) shows everything but doesn't send.
 */
export function AmbassadorMessages({ thread, demo = false }: { thread: AmbMessage[]; demo?: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    if (demo) return setStatus({ ok: true, text: "Demo: nothing was sent." });
    setStatus(null);
    start(async () => {
      const res = await sendAmbassadorMessage(text);
      if (!res.success) return setStatus({ ok: false, text: res.error });
      setText("");
      setStatus({ ok: true, text: "Sent. Nathan gets it straight away." });
      router.refresh();
    });
  }

  return (
    <section id="messages" className="scroll-mt-24 rounded-xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-md" aria-labelledby="messages-heading">
      <div className="flex flex-col gap-xs">
        <h2 id="messages-heading" className="font-semibold text-on-surface inline-flex items-center gap-sm">
          <MessageCircle size={18} className="text-primary" aria-hidden="true" /> Message Nathan
        </h2>
        <p className="text-body-md text-on-surface-variant">
          Questions, ideas, what students at your school need: write here and it goes straight to Nathan, who started DiplomaHub. His replies show up here and
          in your notifications.
        </p>
      </div>

      {thread.length > 0 && (
        <ol className="flex flex-col gap-sm max-h-[28rem] overflow-y-auto" aria-label="Your messages with Nathan">
          {thread.map((m) => (
            <li
              key={m.id}
              className={`rounded-lg px-md py-sm flex flex-col gap-0.5 ${m.fromAdmin ? "border-l-2 border-primary bg-primary-fixed/30" : "bg-surface-container"}`}
            >
              <span className="text-label-sm text-on-surface-variant">
                <span className="font-semibold text-on-surface">{m.fromAdmin ? "Nathan" : "You"}</span> · {when(m.at)}
              </span>
              <p className="text-body-md text-on-surface whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</p>
            </li>
          ))}
        </ol>
      )}

      <form onSubmit={send} className="flex flex-col gap-sm">
        <label className="sr-only" htmlFor="amb-message">
          Your message to Nathan
        </label>
        <textarea
          id="amb-message"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="Hi Nathan, …"
          className={`${field} resize-y`}
        />
        <div className="flex flex-wrap items-center justify-between gap-sm">
          <p className="text-label-md text-on-surface-variant">
            Rather use Instagram?{" "}
            <a href={INSTAGRAM_DM} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary hover:underline">
              DM @the_diplomahub
            </a>
          </p>
          <button type="submit" disabled={pending || !text.trim()} className={`${press} ${md}`}>
            {pending ? "Sending…" : "Send"}
          </button>
        </div>
        {status && (
          <p role="status" className={`text-label-md ${status.ok ? "text-primary" : "text-error"}`}>
            {status.text}
          </p>
        )}
      </form>
    </section>
  );
}
