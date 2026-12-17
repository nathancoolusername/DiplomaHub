import { notFound } from "next/navigation";
import type { Metadata } from "next";
import type { Kind, Phase } from "@/lib/room/types";
import { RoomPreview } from "./Preview";
import { RoomScene } from "./Scenes";

export const metadata: Metadata = { title: "Room (dev)", robots: { index: false } };

// Dev-only: the live room on a fake engine with 1 to 20 people, no sign-in or
// migration needed. ?n=12&phase=question&host=0&guest=1, and ?act=swap&phase=mark for the other activities. Not served in production.
export default async function RoomDevPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const sp = await searchParams;
  const n = Math.min(20, Math.max(1, Number(sp.n) || 8)), host = sp.host !== "0", guest = sp.guest === "1";
  const act = (["swap", "flags", "forty_five", "deadline"] as Kind[]).find((k) => k === sp.act);
  return (
    <div className="paper-desk min-h-full">
      <div className="mx-auto max-w-[1400px] px-md py-lg md:px-lg">
        {act ? <RoomScene key={`${act}:${sp.phase}`} kind={act} phase={sp.phase as Phase | undefined} n={n} host={host} guest={guest} /> : <RoomPreview n={n} phase={sp.phase} host={host} guest={guest} at={Number(sp.q) || 0} />}
      </div>
    </div>
  );
}
