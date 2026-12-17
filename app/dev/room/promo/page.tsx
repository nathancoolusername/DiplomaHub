import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { RoomsHero, RoomsLink } from "@/components/room/RoomsPromo";

export const metadata: Metadata = { title: "Rooms promo (dev)", robots: { index: false } };

// Dev-only: the Rooms card from Home, signed in, with and without an open room.
export default function RoomsPromoDevPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="paper-desk min-h-full">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-xl px-md py-14 md:px-xl">
        <RoomsHero canOpen />
        <RoomsHero canOpen rooms={[{ code: "K7MP", phase: "question", subject_id: "biology", host: "Maya", people: 6, squad: "The Paper 2 Survivors" }]} />
        <RoomsLink />
      </div>
    </div>
  );
}
