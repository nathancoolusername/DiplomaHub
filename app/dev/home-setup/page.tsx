import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Greeting } from "@/components/shared/Greeting";
import { SetupCard } from "@/components/home/pro-home/SetupCard";
import { ReviewCard } from "@/components/home/pro-home/ReviewCard";
import { GamesCard } from "@/components/home/pro-home/GamesCard";
import { Snow } from "@/components/snow/Snow";
import { kicker } from "@/components/design/kit";
import "@/components/design/desk.css";

export const metadata: Metadata = { title: "Home before setup (demo)", robots: { index: false } };

// Dev-only: the top of Home for an account that hasn't set up yet.
export default function HomeSetupDemo() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="paper-desk">
      <div className="max-w-[1200px] mx-auto px-md md:px-xl py-12 md:py-14 flex flex-col gap-xl">
        <header className="flex flex-col gap-1">
          <p className={kicker}>Home</p>
          <Greeting firstName="Maya" />
        </header>
        <SetupCard exams={{ label: "May 2027", days: 131 }} />
        <ReviewCard isPro={false} freeLeft={1} />
        <GamesCard />
      </div>
      <Snow />
    </div>
  );
}
