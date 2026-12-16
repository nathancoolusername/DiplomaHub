import { Maximize2, Play, Timer } from "lucide-react";

const POINTS = [
  { Icon: Timer, title: "25 minutes on one thing", text: "The bar at the bottom of the Hub. It stays in view while a session is going." },
  { Icon: Play, title: "Start it from a task", text: "Open any task and start a focus session on it, or press Start here." },
  { Icon: Maximize2, title: "Full screen", text: "Focus mode hides everything but the clock and the task." },
];

export default function StepTimer() {
  return (
    <div className="flex flex-col gap-lg">
      <div>
        <h2 className="text-headline-md font-semibold tracking-[-0.02em] text-on-surface">Focus timer</h2>
        <p className="text-body-md text-on-surface-variant mt-1">For when you&apos;re ready to sit down and work.</p>
      </div>
      <div className="flex flex-col gap-md">
        {POINTS.map(({ Icon, title, text }) => (
          <div key={title} className="flex items-start gap-sm">
            <span className="p-sm rounded-lg bg-surface-container text-primary shrink-0">
              <Icon size={18} aria-hidden="true" />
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
