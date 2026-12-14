import { Bot, Pin, StickyNote } from "lucide-react";

/** The tour's desk-notes step. Everyone sees it; guests keep theirs in the browser until they sign in. */
export default function StepDeskNotes({ touch = false, signedIn = true }: { touch?: boolean; signedIn?: boolean }) {
  const points = [
    {
      icon: StickyNote,
      title: "Sticky notes",
      body: "Reminders, a formula, a pep talk. Tap New note to stick one on. Only you see them.",
    },
    touch
      ? {
          icon: Pin,
          title: "Same notes everywhere",
          body: signedIn
            ? "The box sits on the Hub, Home and Practice. Tap a note to write on it, swipe the row to see them all."
            : "Tap a note to write on it, swipe the row to see them all. Signed in, the same box is on Home and Practice too.",
        }
      : {
          icon: Pin,
          title: "Pin one anywhere",
          body: "Drag a note out of the box to pin it on the page. Drag it back in to take it everywhere again.",
        },
    {
      icon: Bot,
      title: "Notes from Bro",
      body: "Ask Bro to remind you of something and he'll stick a note in your box, signed Bro.",
    },
  ];
  return (
    <div className="flex flex-col gap-lg">
      <div>
        <h2 className="text-headline-md font-semibold tracking-[-0.02em] text-on-surface">Desk notes</h2>
        <p className="text-body-md text-on-surface-variant mt-1">
          {signedIn
            ? "A box of sticky notes at the top of the Hub, for whatever you don't want to forget."
            : "A box of sticky notes at the top of the Hub. Try one now: they stay in this browser, and move to your account when you sign in."}
        </p>
      </div>
      <div className="flex flex-col gap-md">
        {points.map(({ icon: Icon, title, body }) => (
          <div key={title} className="flex items-start gap-sm">
            <span className="p-sm rounded-lg bg-surface-container text-primary shrink-0">
              <Icon size={18} aria-hidden="true" />
            </span>
            <div>
              <p className="text-label-md font-bold text-on-surface">{title}</p>
              <p className="text-body-md text-on-surface-variant">{body}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
