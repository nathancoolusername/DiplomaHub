"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowUp, Square, Brain, RotateCcw, X } from "lucide-react";
import { BroAvatar } from "@/components/shared/BroAvatar";
import { BroMessageList, BroStarters } from "@/components/shared/bro/BroMessages";
import { closeBro, startVoice, useBroOverride, useBroPlacement } from "@/components/shared/bro/bro-visibility";
import { BroChatSidebar, BroChatsMenu } from "@/components/shared/bro/BroChatsMenu";
import { BroLengthWarning } from "@/components/shared/bro/BroLengthWarning";
import { BroPictureButton, BroPictureTray, useBroPictures } from "@/components/shared/bro/BroPictures";
import { isTalkKey, TalkButton, useHasKeyboard } from "@/components/shared/bro/TalkButton";
import { openShortcuts } from "@/components/shared/Shortcuts";
import { isNewChatShortcut, useBroChat } from "@/components/shared/bro/useBroChat";
import { isBroMessageTooLong } from "@/lib/bro/limits";
import type { BroMemoryItem } from "@/lib/data/supabase/bro-memory";
import { MemoryManager } from "./MemoryManager";

// /bro for Pro students: the same chat as the Bro bar, on a full page.
// "Memory" opens What Bro remembers (a column beside the chat on wide
// screens, a drawer on phones); it starts closed. Past chats are a sidebar on
// the left on laptops and wider, and the "Chats" menu on smaller screens.
// Space in the empty box (or the wave button) talks to Bro out loud.
// Enter sends, Shift+Enter starts a new line, Ctrl/⌘ Shift O (or Ctrl/⌘ N
// where the browser allows it) starts a new chat.
export function BroChatPage({ memory, open = null }: { memory: BroMemoryItem[]; /** A chat to open instead of the latest (/bro?c=). */ open?: string | null }) {
  const { messages, setMessages, loaded, phase, busy, remaining, submit, newChat, hasSent, conversationId, chats, openChat, deleteChat, stop, retry, handOver, adopt } =
    useBroChat(null, null, false, open);
  const [input, setInput] = useState("");
  const box = useBroPictures(true);
  const [notice, setNotice] = useState("");
  const keyboard = useHasKeyboard();
  // A voice call runs above the pages (VoiceHost): its chat shows here while it goes, and comes back at the end.
  const { voice, voiceMessages, request } = useBroPlacement();
  const talk = () => {
    if (!busy) startVoice(handOver(), null, true);
  };
  const back = request?.resume;
  useEffect(() => {
    if (!back) return;
    adopt(back);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the call's last word, handed over once
    setNotice(back.notice ?? "");
    closeBro();
  }, [back, adopt]);
  const [memoryOpen, setMemoryOpen] = useState(false);
  // Reload the memory panel when the chat saves, forgets or undoes something.
  const memoryKey = messages.reduce((n, m) => (m.role === "memory" ? n + 1 + (m.undone ? 1 : 0) : n), 0);
  const scrollRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // The floating button would only open a second copy of this chat.
  useBroOverride(true);

  useEffect(() => {
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, voiceMessages]);

  useEffect(() => {
    if (!busy && !voice) inputRef.current?.focus();
  }, [busy, voice]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!isNewChatShortcut(e)) return;
      e.preventDefault();
      newChat();
      setInput("");
      inputRef.current?.focus();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [newChat]);

  // Grow the box with what's typed, up to about eight lines.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input]);

  const startNew = () => {
    newChat();
    setInput("");
    inputRef.current?.focus();
  };

  const send = (text: string) => {
    if ((!text.trim() && !box.pictures.length) || box.busy || busy || isBroMessageTooLong(text)) return;
    setInput("");
    setNotice("");
    submit(text, null, box.pictures);
    box.clear();
  };

  return (
    <div className="max-w-[1440px] w-full mx-auto px-sm sm:px-md flex gap-lg h-[calc(100dvh-4rem)]">
      <BroChatSidebar chats={chats} currentId={conversationId} onOpen={(id) => void openChat(id)} onDelete={(id) => void deleteChat(id)} onNew={startNew} />
    <div className="flex-1 min-w-0 max-w-[900px] mx-auto flex flex-col">
      <header className="flex items-center justify-between gap-md py-md border-b border-outline-variant">
        <div className="flex items-center gap-sm">
          <BroAvatar size={40} state={phase === "thinking" ? "thinking" : phase === "answering" ? "answering" : "idle"} />
          <div>
            <h1 className="font-semibold tracking-[-0.02em] text-headline-sm text-on-surface leading-tight">DiplomaBro</h1>
            <p className="text-label-md text-on-surface-variant">{phase === "thinking" ? "Thinking…" : phase === "answering" ? "Typing…" : "Your study partner"}</p>
          </div>
        </div>
        <div className="flex items-center gap-md">
          {/* On laptops the chats are in the sidebar instead. */}
          <div className="lg:hidden">
            <BroChatsMenu chats={chats} currentId={conversationId} onOpen={(id) => void openChat(id)} onDelete={(id) => void deleteChat(id)} />
          </div>
          <button
            type="button"
            onClick={() => setMemoryOpen((o) => !o)}
            aria-expanded={memoryOpen}
            className={`inline-flex items-center gap-xs text-label-md cursor-pointer hover:text-primary ${memoryOpen ? "text-primary" : "text-on-surface-variant"}`}
          >
            <Brain size={14} /> Memory
          </button>
          {hasSent && (
            <button
              type="button"
              onClick={startNew}
              title="New chat (Ctrl/⌘ Shift O)"
              className="inline-flex lg:hidden items-center gap-xs text-label-md text-on-surface-variant hover:text-primary cursor-pointer"
            >
              <RotateCcw size={14} /> New chat
            </button>
          )}
        </div>
      </header>

      <div ref={scrollRef} aria-live="polite" className="flex-1 min-h-0 overflow-y-auto py-lg px-xs flex flex-col gap-md">
        {(voiceMessages ?? messages).length === 0 ? (
          loaded && (
            <div className="m-auto flex flex-col items-center text-center gap-md max-w-120">
              <BroAvatar size={64} />
              <p className="font-semibold tracking-[-0.02em] text-headline-sm text-on-surface">What are we working on?</p>
              <p className="text-body-md text-on-surface-variant">Bro knows your subjects, your next tests and your weakest topics. Ask it anything about your studies.</p>
              <BroStarters onPick={send} label="" />
            </div>
          )
        ) : (
          <BroMessageList messages={voiceMessages ?? messages} phase={phase} setMessages={setMessages} size="lg" onRetry={retry} />
        )}
      </div>

      <div className="pb-md pt-sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            send(input);
          }}
          {...box.drop}
          className="flex flex-wrap items-end gap-sm rounded-lg bg-surface-raised border border-outline-variant shadow-lg pl-md pr-sm py-sm focus-within:border-primary"
        >
          <BroPictureTray box={box} />
          <textarea
            ref={inputRef}
            value={input}
            rows={1}
            onPaste={box.onPaste}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (!busy && isTalkKey(e, !input && !box.pictures.length)) {
                e.preventDefault();
                return talk();
              }
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send(input);
              }
            }}
            placeholder={busy ? "Bro is answering…" : hasSent ? "Reply to Bro…" : keyboard ? "Ask Bro, or press Space to talk" : "Ask Bro, or tap to talk"}
            aria-label="Message Bro"
            className="flex-1 min-w-0 resize-none bg-transparent outline-none text-body-lg text-on-surface placeholder:text-on-surface-variant py-xs"
          />
          <BroPictureButton box={box} size={20} />
          {!busy && !input.trim() && !box.pictures.length && <TalkButton onClick={talk} size={20} />}
          {busy ? (
            <button
              type="button"
              onClick={stop}
              aria-label="Stop"
              title="Stop"
              className="rounded-[50%] bg-on-surface text-surface p-sm cursor-pointer hover:opacity-90"
            >
              <Square size={14} fill="currentColor" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={(!input.trim() && !box.pictures.length) || box.busy || isBroMessageTooLong(input)}
              aria-label="Send"
              className="rounded-[50%] bg-primary text-on-primary p-sm disabled:opacity-40 cursor-pointer disabled:cursor-default"
            >
              <ArrowUp size={18} />
            </button>
          )}
        </form>
        <BroLengthWarning text={input} className="mt-xs px-xs" />
        {notice && (
          <p role="status" className="text-label-md text-on-surface mt-xs px-xs">
            {notice}
          </p>
        )}
        <p className="text-label-sm text-on-surface-variant mt-xs px-xs">
          {keyboard && (
            <>
              <button type="button" onClick={openShortcuts} className="hover:text-primary hover:underline underline-offset-2 cursor-pointer">
                Press ? for shortcuts
              </button>
              .{" "}
            </>
          )}
          Bro can be wrong: tap &ldquo;This is wrong&rdquo; under a reply to tell us.
          {remaining !== null && remaining <= 10 ? ` ${remaining} message${remaining === 1 ? "" : "s"} left today.` : ""}
        </p>
      </div>
    </div>

      {/* What Bro remembers: a column on wide screens, a drawer on phones and tablets. */}
      <aside
        aria-label="What Bro remembers"
        className={memoryOpen ? "fixed inset-0 z-100 flex lg:static lg:z-auto lg:w-[320px] lg:shrink-0 lg:py-md" : "hidden"}
      >
        <div className="absolute inset-0 bg-scrim/50 lg:hidden" onClick={() => setMemoryOpen(false)} aria-hidden="true" />
        <div className="relative ml-auto h-full w-[min(360px,90vw)] lg:w-full bg-surface lg:bg-transparent border-l border-outline-variant lg:border lg:rounded-lg lg:bg-surface-container-lowest flex flex-col min-h-0">
          <div className="flex items-start justify-between gap-sm p-md border-b border-outline-variant">
            <div>
              <h2 className="font-semibold tracking-[-0.02em] text-body-lg text-on-surface flex items-center gap-xs">
                <Brain size={16} className="text-primary" aria-hidden="true" /> What Bro remembers
              </h2>
              <p className="text-label-sm text-on-surface-variant">Never health, family, religion or where you live. Edit or delete anything.</p>
            </div>
            <button type="button" onClick={() => setMemoryOpen(false)} aria-label="Close" className="text-on-surface-variant hover:text-primary cursor-pointer">
              <X size={18} />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto p-md">
            <MemoryManager initial={memory} compact refreshKey={memoryKey} />
          </div>
        </div>
      </aside>
    </div>
  );
}
