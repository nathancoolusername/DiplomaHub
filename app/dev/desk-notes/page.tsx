import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { DeskNotes } from "@/components/desk-notes/DeskNotes";
import { NOTE_COLOURS, freeSpot, type DeskNote } from "@/lib/desk-notes";
import "@/components/design/desk.css";

export const metadata: Metadata = { title: "Desk notes (demo)", robots: { index: false } };

// Dev-only: the desk notes board with sample notes, on the desk. Nothing is
// saved (persist off), so it works without sign-in or migration 20270118120000.
// One note starts pinned on the page; the tall card below gives room to drag.
export default function DeskNotesDemoPage() {
  if (process.env.NODE_ENV === "production") notFound();
  const at = "2026-12-13T10:00:00Z";
  const notes: DeskNote[] = [
    { id: "a1", body: "Bio IA draft to Ms K by Friday!!", colour: "yellow", x: 0.02, y: 0.1, z: 1, author: "me", link: null, pin: null, createdAt: at },
    { id: "b2", body: "Chain rule: don't drop the inner derivative", colour: "blue", x: 0.3, y: 0.55, z: 2, author: "bro", link: null, pin: null, createdAt: at },
    { id: "c3", body: "forgot the minus sign AGAIN", colour: "pink", x: 0.55, y: 0.05, z: 3, author: "me", link: { href: "/practice", label: "Math AA · Calculus · Q4" }, pin: null, createdAt: at },
    { id: "d4", body: "you've got this 💪", colour: "green", x: 0.86, y: 0.7, z: 4, author: "me", link: null, pin: null, createdAt: at },
    // Pinned on the page, outside the box, near the top.
    { id: "e5", body: "mock week starts 11 Jan", colour: "orange", x: 0, y: 0, z: 5, author: "me", link: null, pin: { page: "home", x: 260, y: 96 }, createdAt: at },
  ];
  // More than fit side by side: the box grows more rows.
  const many: DeskNote[] = [];
  for (let i = 0; i < 20; i++)
    many.push({ id: `many-${i}`, body: `Note number ${i + 1}, stuck on in order`, colour: NOTE_COLOURS[i % 6], ...freeSpot(many), z: i + 1, author: "me", link: null, pin: null, createdAt: `2026-12-13T10:${10 + i}:00Z` });
  return (
    <div className="paper-desk min-h-[calc(100vh-4rem)]">
      <div className="max-w-[1200px] mx-auto px-md md:px-xl py-12 flex flex-col gap-xl">
        <DeskNotes initial={notes} page="home" persist={false} />
        {/* An empty box: the slim strip, until the first note. */}
        <DeskNotes initial={[]} page="practice" persist={false} title="Desk notes (empty)" />
        <DeskNotes initial={many} page="hub" persist={false} title="Desk notes (many)" />
        <div className="h-[40rem] rounded-xl border border-outline-variant bg-surface-container-lowest p-lg text-on-surface-variant">
          A tall stand-in for the rest of the page: drag notes down here (the page scrolls near the bottom edge).
        </div>
      </div>
    </div>
  );
}
