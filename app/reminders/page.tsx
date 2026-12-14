import type { Metadata } from "next";
import { kicker, pageTitle } from "@/components/design/kit";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { RemindersPanel } from "@/components/push/RemindersPanel";

export const metadata: Metadata = {
  title: "Notifications",
  description: "Deadline reminders, messages and news on your phone or computer.",
  robots: { index: false },
};

export default async function RemindersPage() {
  const userId = await getCurrentUserId();
  return (
    <div className="dh-page-bg bg-surface-container-low min-h-full">
      <div className="max-w-[640px] mx-auto px-md md:px-xl py-10 md:py-16 flex flex-col gap-lg">
        <header className="flex flex-col gap-sm">
          <p className={kicker}>Notifications</p>
          <h1 className={pageTitle}>Know the night before</h1>
          <p className="text-body-lg text-on-surface-variant">A reminder when something on your Hub is due tomorrow or your streak is about to run out, plus messages and news if you want them. Turn them on for each phone or computer you use, and choose what you get.</p>
        </header>
        <RemindersPanel signedIn={!!userId} />
      </div>
    </div>
  );
}
