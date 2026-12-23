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

  // Hung up: once a reply still coming in is saved, the chat opens where they are.
  const [ended, setEnded] = useState<string | null>(null);
  const onClose = useCallback((why = "") => setEnded((e) => e ?? why), []);
  const over = ended ?? (voiceStop ? "" : null);
  useEffect(() => {
    if (over !== null && !chat.busy) openBro({ resume: chat.handOver(over) });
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
