import { AlarmClockCheck, CalendarDays, CalendarPlus, Hand, MousePointerClick, Move, MoveHorizontal, Pointer } from "lucide-react";

const ALL_DAY = { Icon: AlarmClockCheck, title: "All-day deadlines", text: "Something due that day, like an IA draft, shows above the calendar instead of in a time slot." };

const POINTS = [
  { Icon: CalendarPlus, title: "Click an empty slot", text: "Adds a task, test or study block right there, on that day and time." },
  { Icon: MousePointerClick, title: "Click a task", text: "Opens its details — due date, notes, stages, and a link to start a focus session." },
  { Icon: Hand, title: "Drag to reschedule", text: "Move a task to a new day or time by dragging it." },
  { Icon: Move, title: "Drag the bottom edge", text: "Resize a task to change how long it's blocked out for." },
  ALL_DAY,
];

// Phones get the day list, not the week grid: tap and swipe, nothing to drag.
const TOUCH_POINTS = [
  { Icon: CalendarDays, title: "Tap a day", text: "The strip along the top shows the week. Tap a day to see what's on it." },
  { Icon: MoveHorizontal, title: "Swipe for another week", text: "Or use the arrows and Today. Week and Month switch the view." },
  { Icon: Pointer, title: "Tap a task", text: "Opens its details: due date, notes, stages, the time, and a focus session." },
  ALL_DAY,
];

export default function StepCalendar({ touch = false }: { touch?: boolean }) {
  const points = touch ? TOUCH_POINTS : POINTS;
  return (
    <div className="flex flex-col gap-lg">
      <div>
        <h2 className="text-headline-md font-semibold tracking-[-0.02em] text-on-surface">How the calendar works</h2>
        <p className="text-body-md text-on-surface-variant mt-1">
          {touch ? "Your week, one day at a time. Here's how to get around." : "Just a normal week view — here is what you can do with it."}
        </p>
      </div>
      <div className="flex flex-col gap-md">
        {points.map(({ Icon, title, text }) => (
          <div key={title} className="flex items-start gap-sm">
            <span className="p-sm rounded-lg bg-surface-container text-primary shrink-0">
              <Icon size={18} />
            </span>
            <div>
              <p className="text-label-md font-bold text-on-surface">{title}</p>
              <p className="text-body-md text-on-surface-variant">{text}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
