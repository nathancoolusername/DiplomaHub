import type { Metadata } from "next";
import { Apple, Laptop, Monitor, Smartphone } from "lucide-react";
import Link from "next/link";
import { kicker, pageTitle, press } from "@/components/design/kit";
import { InstallNow } from "@/components/install/InstallNow";

export const metadata: Metadata = {
  title: "Get the app",
  description: "Put DiplomaHub on your phone's home screen, your Dock or your Start menu. Free, no app store, same account.",
  alternates: { canonical: "/app" },
};

// How to install DiplomaHub on each device. It's the website as an app (a
// PWA): no store, no download, always up to date, the same account.
const DEVICES = [
  {
    icon: Smartphone,
    name: "iPhone and iPad",
    steps: ["Open diplomahub.org in Safari.", "Tap Share (the square with an arrow).", "Choose Add to Home Screen, then Add."],
    where: "On your home screen, next to your other apps. Search \"DiplomaHub\" if you lose it.",
  },
  {
    icon: Smartphone,
    name: "Android",
    steps: ["Open diplomahub.org in Chrome.", "Tap Install when it asks, or open the ⋮ menu.", "Choose Add to Home screen (or Install app)."],
    where: "On your home screen and in your app drawer, like any app from the Play Store.",
  },
  {
    icon: Monitor,
    name: "Windows and Chromebook",
    steps: ["Open diplomahub.org in Chrome or Edge.", "Click the install icon at the right of the address bar.", "Click Install. It opens in its own window."],
    where: "In the Start menu (search \"DiplomaHub\"). Right-click it in the taskbar and choose Pin to taskbar to keep it there.",
  },
  {
    icon: Apple,
    name: "Mac",
    steps: ["In Safari: File, then Add to Dock.", "In Chrome: the install icon at the right of the address bar.", "It opens in its own window."],
    where: "In the Dock and in Launchpad (or Spotlight: ⌘ Space, \"DiplomaHub\"). Chrome also lists it in your Applications folder.",
  },
] as const;

export default function GetTheAppPage() {
  return (
    <div className="dh-page-bg bg-surface-container-low min-h-full">
      <div className="max-w-[880px] mx-auto px-md md:px-xl py-10 md:py-16 flex flex-col gap-xl">
        <header className="flex flex-col gap-sm">
          <p className={kicker}>Get the app</p>
          <h1 className={pageTitle}>DiplomaHub, one tap away</h1>
          <p className="text-body-lg text-on-surface-variant max-w-[40rem]">
            Add DiplomaHub to your home screen, Dock or Start menu. It opens full screen like any other app. It&apos;s free, there&apos;s no app store, it updates itself, and you use the same account.
          </p>
          <InstallNow />
        </header>

        <section aria-label="How to install" className="grid gap-md sm:grid-cols-2">
          {DEVICES.map(({ icon: Icon, name, steps, where }) => (
            <div key={name} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-lg flex flex-col gap-md">
              <div className="flex items-center gap-sm">
                <span className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center" aria-hidden="true">
                  <Icon size={18} />
                </span>
                <h2 className="text-body-lg font-semibold text-on-surface">{name}</h2>
              </div>
              <ol className="flex flex-col gap-xs list-none">
                {steps.map((step, i) => (
                  <li key={step} className="flex items-start gap-sm text-body-md text-on-surface-variant">
                    <span className="w-6 h-6 shrink-0 rounded-full bg-surface-container flex items-center justify-center text-label-sm font-bold text-on-surface">{i + 1}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-auto pt-sm border-t border-outline-variant text-label-md text-on-surface-variant">
                <strong className="text-on-surface">Where it goes: </strong>
                {where}
              </p>
            </div>
          ))}
        </section>

        <section className="rounded-xl border border-outline-variant bg-surface-container-lowest p-lg flex flex-col sm:flex-row sm:items-center gap-md">
          <div className="flex flex-col gap-xs flex-1">
            <h2 className="text-body-lg font-semibold text-on-surface">Then turn on reminders</h2>
            <p className="text-body-md text-on-surface-variant">The evening before something on your Hub is due, and before your streak runs out. On an iPhone, open the app from your home screen first.</p>
          </div>
          <Link href="/reminders" className={`${press} self-start sm:self-center px-lg py-xs text-body-md`}>
            Reminders
          </Link>
        </section>

        <p className="flex items-start gap-sm text-label-md text-on-surface-variant">
          <Laptop size={16} aria-hidden="true" className="shrink-0 mt-0.5" />
          Firefox can&apos;t install web apps; use Chrome, Edge or Safari for this step. On an iPhone the app keeps its own sign-in, so you log in once inside it.
        </p>
      </div>
    </div>
  );
}
