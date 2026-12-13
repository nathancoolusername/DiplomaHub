"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Avatar } from "@/components/avatar";
import { replyToAmbassador } from "@/app/lib/actions/admin-ambassadors";
import type { AmbConversation } from "@/lib/ambassador-messages";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Dublin" });

/** Admin → Ambassadors → Messages: each ambassador who wrote, the conversation, and a reply box. */
export function AmbassadorMessagesAdmin({ conversations }: { conversations: AmbConversation[] }) {
  return (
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
          <Reply userId={c.userId} name={c.displayName} />
        </li>
      ))}
    </ul>
  );
}

function Reply({ userId, name }: { userId: string; name: string }) {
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
          aria-label={`Reply to ${name}`}
          placeholder={`Reply to ${name} (a notification from you)`}
          className="flex-1 min-w-[16rem] border border-outline-variant rounded-lg px-md py-sm bg-surface-container-lowest"
        />
        <button
          type="submit"
          disabled={pending || !text.trim()}
          className="rounded-lg bg-primary text-on-primary px-md py-sm text-label-md font-semibold hover:opacity-90 disabled:opacity-60 cursor-pointer"
        >
          {pending ? "Sending…" : "Reply"}
        </button>
      </div>
      {error && <p className="text-label-md text-error">{error}</p>}
    </form>
  );
}
