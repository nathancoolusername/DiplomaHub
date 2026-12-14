import type { Metadata } from "next";
import { kicker, pageTitle } from "@/components/design/kit";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { RemindersPanel } from "@/components/push/RemindersPanel";

export const metadata: Metadata = {
  title: "Reminders",
  description: "Notifications for your Hub deadlines and practice streak, on your phone or computer.",
  robots: { index: false },
};

export default async function RemindersPage() {
  const userId = await getCurrentUserId();
  return (
    <div className="dh-page-bg bg-surface-container-low min-h-full">
      <div className="max-w-[640px] mx-auto px-md md:px-xl py-10 md:py-16 flex flex-col gap-lg">
        <header className="flex flex-col gap-sm">
          <p className={kicker}>Reminders</p>
          <h1 className={pageTitle}>Know the night before</h1>
          <p className="text-body-lg text-on-surface-variant">A notification when something on your Hub is due tomorrow, and before your streak runs out. Turn them on for each phone or computer you use.</p>
        </header>
        <RemindersPanel signedIn={!!userId} />
      </div>
    </div>
  );
}
