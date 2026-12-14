"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { markAmbassadorChatRead, messageAllAmbassadors, replyToAmbassador } from "@/app/lib/actions/admin-ambassadors";
import type { AmbConversation } from "@/lib/ambassador-messages";
import { refreshAdminBadges } from "@/components/admin/admin-tabs";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Dublin",
  });

/** They wrote something you haven't answered or marked as read. */
const waiting = (c: AmbConversation) => c.unread > 0;

/**
 * Admin → Ambassadors → Messages, kept short: the message-everyone box, the
 * chats with unread messages (open, with Reply or "Mark as read"), then
 * everyone as one line each with "Open chat" to read and write. Replying
 * marks a chat read too.
 */
export function AmbassadorMessagesAdmin({ conversations, currentCount }: { conversations: AmbConversation[]; currentCount: number }) {
  const [open, setOpen] = useState<string | null>(null);
  const newOnes = conversations.filter(waiting);
  const rest = conversations.filter((c) => !waiting(c));
  return (
    <div className="flex flex-col gap-md">
      {currentCount > 0 && <MessageAll count={currentCount} />}

      {newOnes.length > 0 && (
        <section className="flex flex-col gap-sm" aria-labelledby="amb-new-heading">
          <h3 id="amb-new-heading" className="text-label-lg font-semibold text-on-surface">
            New messages ({newOnes.length})
          </h3>
          <ul className="flex flex-col gap-sm">
            {newOnes.map((c) => (
              <li key={c.userId} className="rounded-xl border border-primary/50 p-md flex flex-col gap-sm">
                <div className="flex flex-wrap items-center justify-between gap-sm">
                  <Who c={c} />
                  <MarkRead userId={c.userId} />
                </div>
                <Chat c={c} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-xs" aria-labelledby="amb-all-heading">
        <h3 id="amb-all-heading" className="text-label-lg font-semibold text-on-surface">
          {newOnes.length > 0 ? "Everyone else" : "All ambassadors"} ({rest.length})
        </h3>
        <ul className="flex flex-col rounded-xl border border-outline-variant divide-y divide-outline-variant">
          {rest.map((c) => {
            const last = c.messages[c.messages.length - 1];
            const isOpen = open === c.userId;
            return (
              <li key={c.userId} className="flex flex-col">
                <div className="flex items-center gap-sm px-md py-sm min-w-0">
                  <Avatar src={c.avatarUrl} name={c.displayName} size={28} />
                  <span className="flex-1 min-w-0 flex flex-col">
                    <span className="font-semibold text-on-surface truncate">{c.displayName}</span>
                    <span className="text-label-sm text-on-surface-variant truncate">
                      {last ? `${last.fromAdmin ? "You: " : ""}${last.text} · ${when(last.at)}` : "No messages yet"}
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : c.userId)}
                    aria-expanded={isOpen}
                    className="shrink-0 rounded-lg border border-outline-variant px-sm py-xs text-label-md font-semibold text-on-surface hover:border-primary hover:text-primary cursor-pointer"
                  >
                    {isOpen ? "Close" : "Open chat"}
                  </button>
                </div>
                {isOpen && (
                  <div className="px-md pb-md flex flex-col gap-sm">
                    <Chat c={c} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    </div>
  );
}

function Who({ c }: { c: AmbConversation }) {
  return (
    <div className="flex items-center gap-sm">
      <Avatar src={c.avatarUrl} name={c.displayName} size={32} />
      <Link href={`/profile/${c.userId}`} className="font-semibold text-on-surface hover:underline">
        {c.displayName}
      </Link>
      {c.lastAt && <span className="text-label-sm text-on-surface-variant">· last {when(c.lastAt)}</span>}
    </div>
  );
}

/** One conversation and the box to write in it. */
function Chat({ c }: { c: AmbConversation }) {
  // Start at the newest message.
  const list = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [c.messages.length]);
  return (
    <>
      {c.messages.length > 0 && (
        <ol ref={list} className="flex flex-col gap-xs max-h-80 overflow-y-auto">
          {c.messages.map((m) => (
            <li key={m.id} className={`rounded-lg px-md py-xs ${m.fromAdmin ? "border-l-2 border-primary bg-primary-fixed/30" : "bg-surface-container"}`}>
              <span className="text-label-sm text-on-surface-variant">
                <span className="font-semibold text-on-surface">{m.fromAdmin ? "You" : c.displayName}</span> · {when(m.at)}
              </span>
              <p className="text-body-md text-on-surface whitespace-pre-wrap [overflow-wrap:anywhere]">{m.text}</p>
            </li>
          ))}
        </ol>
      )}
      <Reply userId={c.userId} name={c.displayName} first={c.messages.length === 0} />
    </>
  );
}

/** No answer needed: the chat stops counting as new (and leaves the Ambassadors badge). */
function MarkRead({ userId }: { userId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <span className="inline-flex items-center gap-sm">
      {error && <span className="text-label-md text-error">{error}</span>}
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          setError(null);
          start(async () => {
            const res = await markAmbassadorChatRead(userId);
            if (!res.success) return setError(res.error);
            router.refresh();
            refreshAdminBadges();
          });
        }}
        className="shrink-0 rounded-lg border border-outline-variant px-sm py-xs text-label-md font-semibold text-on-surface hover:border-primary hover:text-primary disabled:opacity-60 cursor-pointer"
      >
        {pending ? "Marking…" : "Mark as read"}
      </button>
    </span>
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
          refreshAdminBadges();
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
