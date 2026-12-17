"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { BellOff, BellRing, CalendarClock, Flame, Heart, Mail, Megaphone, MessageCircle, Send } from "lucide-react";
import { getReminderPrefs, sendTestReminder, setReminderPref, type ReminderKind, type ReminderPrefs } from "@/app/lib/actions/push";
import { InstallSteps } from "@/components/install/InstallSteps";
import { press, pressQuiet } from "@/components/design/kit";
import { currentSubscription, permission, prepare, pushSupport, turnOff, turnOn, type PushSupport } from "./push-client";

// Reminders on /reminders: this device on or off, which reminders, a test.

type DeviceState = "loading" | "on" | "off" | "blocked";

const KINDS: { kind: ReminderKind; icon: typeof Flame; title: string; body: string }[] = [
  { kind: "deadlines", icon: CalendarClock, title: "Deadlines", body: "At 18:00 the evening before anything on your Hub is due, and 3 days before a test, mock or IB component." },
  { kind: "streak", icon: Flame, title: "Streaks", body: "In the evening, if a practice, Forty-Five or Flags streak of 2 days or more is about to end. One a day at most." },
  { kind: "messages", icon: MessageCircle, title: "Messages from DiplomaHub", body: "When Nathan messages you (ambassadors, this is your chat) or something changes on your account." },
  { kind: "activity", icon: Heart, title: "Likes and comments", body: "When someone likes or comments on something you shared. One a day at most: the bell has the rest." },
  { kind: "news", icon: Megaphone, title: "News", body: "New features, now and then. In the evening, never more than one a day." },
  { kind: "email", icon: Mail, title: "Study emails", body: "Now and then by email: an unfinished set, or exams coming up. Emails about your account always come." },
];

export function RemindersPanel({ signedIn }: { signedIn: boolean }) {
  const [support, setSupport] = useState<PushSupport | null>(null);
  const [device, setDevice] = useState<DeviceState>("loading");
  const [prefs, setPrefs] = useState<(ReminderPrefs & { ready: boolean }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);

  const refresh = useCallback(async () => {
    const s = pushSupport();
    setSupport(s);
    if (s !== "ok") return setDevice("off");
    if (permission() === "denied") return setDevice("blocked");
    setDevice((await currentSubscription()) ? "on" : "off");
  }, []);

  useEffect(() => {
    // The browser's own state (permission, subscription) only exists on the client.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void refresh();
    if (!signedIn) return;
    void prepare()?.catch(() => {});
    void getReminderPrefs().then((r) => r.success && setPrefs(r.data));
  }, [refresh, signedIn]);

  if (!signedIn)
    return (
      <Card>
        <p className="text-body-md text-on-surface-variant">Reminders go to your account&apos;s devices, so sign in first.</p>
        <Link href="/login?next=/reminders" className={`${press} self-start px-lg py-xs text-body-md`}>
          Log in
        </Link>
      </Card>
    );

  const on = async () => {
    setBusy(true);
    setNote(null);
    const r = await turnOn();
    setBusy(false);
    if (r.ok) {
      setDevice("on");
      setNote({ text: "On. Send yourself a test to see one." });
    } else {
      setNote({ text: r.error, bad: true });
      if (permission() === "denied") setDevice("blocked");
    }
  };
  const off = async () => {
    setBusy(true);
    await turnOff();
    setBusy(false);
    setDevice("off");
    setNote({ text: "Off for this device." });
  };
  const test = async () => {
    const sub = await currentSubscription();
    if (!sub) return setDevice("off");
    setBusy(true);
    const r = await sendTestReminder(sub.endpoint);
    setBusy(false);
    setNote(r.success ? { text: "Sent. It should arrive in a few seconds." } : { text: r.error, bad: true });
  };
  const toggle = async (kind: ReminderKind) => {
    if (!prefs) return;
    const next = !prefs[kind];
    setPrefs({ ...prefs, [kind]: next });
    const r = await setReminderPref(kind, next);
    if (!r.success) {
      setPrefs({ ...prefs, [kind]: !next });
      setNote({ text: r.error, bad: true });
    }
  };

  return (
    <div className="flex flex-col gap-md">
      <Card>
        <div className="flex items-start gap-md">
          <span className={`w-10 h-10 shrink-0 rounded-xl flex items-center justify-center ${device === "on" ? "bg-primary text-on-primary" : "bg-surface-container text-on-surface-variant"}`} aria-hidden="true">
            {device === "on" ? <BellRing size={20} /> : <BellOff size={20} />}
          </span>
          <div className="flex flex-col gap-xs min-w-0 flex-1">
            <p className="text-body-lg font-semibold text-on-surface">This device</p>
            <p className="text-body-md text-on-surface-variant">
              {support === "needs-install"
                ? "On an iPhone or iPad, reminders only work in the app. Add DiplomaHub to your home screen, open it from there and come back here."
                : support === "unsupported"
                  ? "This browser can't show notifications. Chrome, Edge and Safari can."
                  : device === "blocked"
                    ? "Notifications are blocked for DiplomaHub. Allow them in this browser's site settings, then come back."
                    : device === "on"
                      ? "Notifications are on here."
                      : device === "off"
                        ? "Notifications are off here."
                        : "Checking…"}
            </p>
          </div>
        </div>
        {support === "needs-install" && <InstallSteps kind="ios" className="mt-xs" />}
        {support === "ok" && device !== "blocked" && device !== "loading" && (
          <div className="flex flex-wrap items-center gap-sm">
            {device === "off" ? (
              <button type="button" onClick={on} disabled={busy} className={`${press} px-lg py-xs text-body-md disabled:opacity-60`}>
                Turn on notifications
              </button>
            ) : (
              <>
                <button type="button" onClick={test} disabled={busy} className={`${press} px-lg py-xs text-body-md disabled:opacity-60`}>
                  <Send size={16} aria-hidden="true" /> Send a test
                </button>
                <button type="button" onClick={off} disabled={busy} className={`${pressQuiet} px-lg py-xs text-body-md disabled:opacity-60`}>
                  Turn off
                </button>
              </>
            )}
          </div>
        )}
        {note && (
          <p role="status" className={`text-label-md ${note.bad ? "text-error" : "text-on-surface-variant"}`}>
            {note.text}
          </p>
        )}
        {prefs && !prefs.ready && <p className="text-label-md text-on-surface-variant">Reminders aren&apos;t switched on for the site yet.</p>}
      </Card>

      <Card>
        <p className="text-body-lg font-semibold text-on-surface">What to send you</p>
        <ul className="flex flex-col divide-y divide-outline-variant">
          {KINDS.map(({ kind, icon: Icon, title, body }) => {
            const checked = prefs ? prefs[kind] : true;
            return (
              <li key={kind} className="flex items-start gap-md py-sm">
                <Icon size={18} aria-hidden="true" className="mt-0.5 shrink-0 text-primary" />
                <div className="flex flex-col min-w-0 flex-1">
                  <span id={`rem-${kind}`} className="text-body-md font-semibold text-on-surface">
                    {title}
                  </span>
                  <span className="text-label-md text-on-surface-variant">{body}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={checked}
                  aria-labelledby={`rem-${kind}`}
                  disabled={!prefs}
                  onClick={() => toggle(kind)}
                  className={`relative shrink-0 w-11 h-6 rounded-full transition-colors cursor-pointer disabled:opacity-50 ${checked ? "bg-primary" : "bg-surface-container-highest"}`}
                >
                  <span className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${checked ? "translate-x-5" : ""}`} />
                </button>
              </li>
            );
          })}
        </ul>
        <p className="text-label-md text-on-surface-variant">Reminders and news come in the evening, in your own time zone, never after 23:00. Messages arrive when they&apos;re sent.</p>
      </Card>
    </div>
  );
}

function Card({ children }: { children: React.ReactNode }) {
  return <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-lg flex flex-col gap-md">{children}</section>;
}
