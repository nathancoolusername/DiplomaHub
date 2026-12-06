"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy, Gift, Share2 } from "lucide-react";

const noSubscribe = () => () => {};

/**
 * "Invite a friend, get a free review": the student's invite link, with
 * copy and (on phones) share. Each friend who signs up through it gives one
 * free review, up to `max`.
 */
export function InviteCard({ url, friends, max }: { url: string; friends: number; max: number }) {
  // The code is the end of the link; friends can type it in at sign-up instead.
  const code = url.slice(url.lastIndexOf("/") + 1).toUpperCase();
  const [copied, setCopied] = useState(false);
  // False on the server and in the first render, so both render the same.
  const canShare = useSyncExternalStore(
    noSubscribe,
    () => typeof navigator.share === "function",
    () => false,
  );
  const done = friends >= max;

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: the link is on screen to copy by hand.
    }
  }

  async function share() {
    try {
      await navigator.share({ title: "DiplomaHub", text: `Get your IA, EE or TOK marked against the IB criteria. Your first review is free (my invite code: ${code}):`, url });
    } catch {
      // Closed the share sheet.
    }
  }

  return (
    <section className="rounded-2xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-sm">
      <div className="flex items-start gap-md">
        <span className="w-10 h-10 shrink-0 rounded-xl bg-primary-fixed text-on-primary-fixed flex items-center justify-center" aria-hidden="true">
          <Gift size={18} />
        </span>
        <div className="flex flex-col gap-xs min-w-0">
          <h2 className="font-semibold text-on-surface">{done ? "Thanks for sharing" : "Invite a friend, get a free review"}</h2>
          <p className="text-body-md text-on-surface-variant">
            {done
              ? `${friends} friends signed up with your link, so you've earned all ${max} free reviews.`
              : `Every friend who signs up with your link gives you another free review (up to ${max}). Their first review is free too.`}
          </p>
          <p className="text-label-md text-on-surface-variant tabular-nums">
            {friends} of {max} friends joined
          </p>
        </div>
      </div>
      {!done && (
        <div className="flex flex-wrap items-center gap-sm">
          <code className="min-w-0 flex-1 truncate rounded-lg bg-surface-container px-md py-xs text-label-md text-on-surface select-all">{url}</code>
          <button
            type="button"
            onClick={copy}
            className="inline-flex items-center gap-xs rounded-lg border border-outline-variant px-md py-xs text-label-md font-semibold text-on-surface hover:border-primary"
          >
            {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
            {copied ? "Copied" : "Copy link"}
          </button>
          {canShare && (
            <button
              type="button"
              onClick={share}
              className="inline-flex items-center gap-xs rounded-lg bg-primary text-on-primary px-md py-xs text-label-md font-semibold hover:opacity-90"
            >
              <Share2 size={16} aria-hidden="true" /> Share
            </button>
          )}
          <p className="basis-full text-label-md text-on-surface-variant">
            Or give them your code: <span className="font-mono font-semibold tracking-wider text-on-surface select-all">{code}</span>. They type it in when they sign up.
          </p>
        </div>
      )}
    </section>
  );
}
