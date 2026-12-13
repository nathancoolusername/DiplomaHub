"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { messageAllAmbassadors, replyToAmbassador } from "@/app/lib/actions/admin-ambassadors";
import type { AmbConversation } from "@/lib/ambassador-messages";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Dublin",
  });

/** Admin → Ambassadors → Messages: a message to everyone, then each ambassador's conversation with a box to write to them. */
export function AmbassadorMessagesAdmin({ conversations, currentCount }: { conversations: AmbConversation[]; currentCount: number }) {
  return (
    <div className="flex flex-col gap-md">
      {currentCount > 0 && <MessageAll count={currentCount} />}
      <ul className="flex flex-col gap-md">
        {conversations.map((c) => (
          <li key={c.userId} className="rounded-xl border border-outline-variant p-md flex flex-col gap-sm">
            <div className="flex items-center gap-sm">
              <Avatar src={c.avatarUrl} name={c.displayName} size={32} />
              <Link href={`/profile/${c.userId}`} className="font-semibold text-on-surface hover:underline">
                {c.displayName}
              </Link>
              {c.lastAt && <span className="text-label-sm text-on-surface-variant">· last {when(c.lastAt)}</span>}
            </div>
            {c.messages.length === 0 && <p className="text-label-md text-on-surface-variant">No messages yet.</p>}
            <ol className="flex flex-col gap-xs max-h-80 overflow-y-auto">
              {c.messages.map((m) => (
                <li key={m.id} className={`rounded-lg px-md py-xs ${m.fromAdmin ? "border-l-2 border-primary bg-primary-fixed/30" : "bg-surface-container"}`}>
                  <span className="text-label-sm text-on-surface-variant">
                    <span className="font-semibold text-on-surface">{m.fromAdmin ? "You" : c.displayName}</span> · {when(m.at)}
                  </span>
                  <p className="text-body-md text-on-surface whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</p>
                </li>
              ))}
            </ol>
            <Reply userId={c.userId} name={c.displayName} first={c.messages.length === 0} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function MessageAll({ count }: { count: number }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="rounded-xl border border-primary/40 bg-primary-fixed/20 p-md flex flex-col gap-xs"
      onSubmit={(e) => {
        e.preventDefault();
        if (!confirm(`Send this to all ${count} current ambassadors? Each gets it in their bell, from you.`)) return;
        setStatus(null);
        start(async () => {
          const res = await messageAllAmbassadors(text);
          if (!res.success) return setStatus({ ok: false, text: res.error });
          setText("");
          setStatus({
            ok: true,
            text: `Sent to ${res.data.sent} ambassadors.`,
          });
          router.refresh();
        });
      }}
    >
      <span className="text-label-md font-semibold text-on-surface">Message every ambassador ({count})</span>
      <div className="flex flex-wrap items-end gap-sm">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          maxLength={2000}
          aria-label="Message to every ambassador"
          placeholder="e.g. Hi everyone, quick update: …"
          className="flex-1 min-w-[16rem] border border-outline-variant rounded-lg px-md py-sm bg-surface-container-lowest"
        />
        <button
          type="submit"
          disabled={pending || !text.trim()}
          className="rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
        >
          {pending ? "Sending…" : "Send to all"}
        </button>
      </div>
      {status && (
        <p role="status" className={`text-label-md ${status.ok ? "text-primary" : "text-error"}`}>
          {status.text}
        </p>
      )}
    </form>
  );
}

function Reply({ userId, name, first }: { userId: string; name: string; first: boolean }) {
  const router = useRouter();
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <form
      className="flex flex-col gap-xs"
      onSubmit={(e) => {
        e.preventDefault();
        setError(null);
        start(async () => {
          const res = await replyToAmbassador(userId, text);
          if (!res.success) return setError(res.error);
          setText("");
          router.refresh();
        });
      }}
    >
      <div className="flex flex-wrap items-end gap-sm">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          maxLength={2000}
          aria-label={`${first ? "Message" : "Reply to"} ${name}`}
          placeholder={`${first ? "Message" : "Reply to"} ${name} (a notification from you)`}
          className="flex-1 min-w-[16rem] border border-outline-variant rounded-lg px-md py-sm bg-surface-container-lowest"
        />
        <button
          type="submit"
          disabled={pending || !text.trim()}
          className="rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
        >
          {pending ? "Sending…" : first ? "Send" : "Reply"}
        </button>
      </div>
      {error && <p className="text-label-md text-error">{error}</p>}
    </form>
  );
}
