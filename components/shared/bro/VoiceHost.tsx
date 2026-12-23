"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { usePathname } from "next/navigation";
import { BroVoice } from "./BroVoice";
import { endVoice, openBro, setVoiceMessages, useBroPlacement, type BroVoiceCall } from "./bro-visibility";
import { useBroChat } from "./useBroChat";

// The voice call with Bro, in the root layout: moving around the site doesn't
// end it, and he follows along to whatever question is on screen.

export function VoiceHost() {
  const { voice } = useBroPlacement();
  return voice ? <VoiceCall key={voice.n} call={voice} /> : null;
}

function VoiceCall({ call }: { call: BroVoiceCall }) {
  const { from, question: asked, detached } = call;
  const request = useMemo(() => ({ resume: from }), [from]);
  const chat = useBroChat(request, null, true);
  const { hidden, question: onScreen, voiceStop } = useBroPlacement();
  const pathname = usePathname();
  const [askedOn, setAskedOn] = useState({ asked, pathname });
  if (askedOn.asked !== asked) setAskedOn({ asked, pathname });
  const question = detached ? null : (onScreen ?? (askedOn.pathname === pathname ? asked : null));

  // Hung up: once a reply still coming in is saved, the call just goes (it's in Past chats). The chat opens
  // only if they asked to type (or pressed Ctrl/⌘ K), or there's a reason to read. /bro shows it on the page.
  const [ended, setEnded] = useState<{ why: string; toChat: boolean } | null>(null);
  const onClose = useCallback((why = "", type = false) => setEnded((e) => e ?? { why, toChat: type || !!why }), []);
  const over = ended ?? (voiceStop ? { why: "", toChat: true } : null);
  const onChatPage = /^\/bro$/.test(pathname);
  useEffect(() => {
    if (over === null || chat.busy) return;
    if (over.toChat || onChatPage) openBro({ resume: chat.handOver(over.why) });
    else endVoice();
  });

  // No Bro here (a timed set, a mock oral): the call ends too. /bro only hides the button.
  const barred = hidden && !/^\/bro(\/|$)/.test(pathname);
  useEffect(() => {
    if (barred) endVoice();
  }, [barred]);

  const { messages } = chat;
  useEffect(() => setVoiceMessages(messages), [messages]);

  return over === null ? <BroVoice chat={chat} question={question} onClose={onClose} /> : null;
}
