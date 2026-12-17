"use client";

import Link from "next/link";
import { useState, useRef, useEffect } from "react";
import { Bell, BookOpen, ChevronDown, Download, DoorOpen, LogOut, Megaphone, Ticket, TrendingUp, Trophy, UserRound, Users, type LucideIcon } from "lucide-react";
import { DiplomaProBadge } from "@/components/DiplomaProBadge";
import { canInstall, promptInstall, useInstallApp } from "@/components/install-app";

const item = "flex min-w-0 items-center gap-sm rounded-lg px-sm py-2 text-body-md text-on-surface transition-colors hover:bg-surface-container hover:text-primary";

export default function ProfileDropdown({
  display_name,
  points,
  is_pro,
  sign_out,
  id,
  isAdmin,
  isAmbassador,
}: {
  display_name: string;
  id: string;
  points: number;
  is_pro: boolean;
  sign_out: () => void;
  isAdmin?: boolean;
  /** A current ambassador: links to their ambassador page. */
  isAmbassador?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(false);
  // "Install app": the browser's prompt on Chrome and Edge, the steps page elsewhere.
  const install = useInstallApp();
  const ref = useRef<HTMLDivElement>(null);
  const close = () => setIsOpen(false);

  type Item = { label: string; Icon: LucideIcon } & ({ href: string } | { onClick: () => void });
  const links: Item[] = [
    { label: "Rooms", href: "/room", Icon: DoorOpen },
    { label: "Squads", href: "/squads", Icon: Users },
    { label: "Progress", href: "/progress", Icon: TrendingUp },
    { label: "Leaderboard", href: "/leaderboard", Icon: Trophy },
    { label: "Articles", href: "/articles", Icon: BookOpen },
    { label: "Codes", href: "/codes", Icon: Ticket },
    { label: "Notifications", href: "/reminders", Icon: Bell },
    ...(isAmbassador ? [{ label: "Ambassador", href: "/ambassador", Icon: Megaphone }] : []),
    ...(canInstall(install.kind)
      ? [install.kind === "prompt" ? { label: "Install app", onClick: () => void promptInstall(), Icon: Download } : { label: install.kind === "mac" ? "Add to Dock" : "Install app", href: "/app", Icon: Download }]
      : []),
  ];

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative w-full" ref={ref}>
      <div className="flex flex-row items-center gap-sm w-full justify-between">
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="flex flex-row cursor-pointer text-body-md text-on-surface hover:border-primary transition-colors flex-1 min-w-0 justify-between"
        >
          <span className="text-body-md sm:text-body-lg text-primary font-bold font-serif flex flex-col min-w-0">
            <span className="block max-w-[9rem] truncate sm:max-w-[14rem] lg:max-w-[9rem] min-[85rem]:max-w-[14rem]">{display_name}</span>
            {is_pro && (
              <DiplomaProBadge className="hidden sm:block text-on-primary-fixed-variant text-label-md self-start font-bold" />
            )}
          </span>
          <ChevronDown
            className={`w-4 h-4 sm:w-[22px] sm:h-[22px] shrink-0 text-on-primary-fixed-variant font-bold transition-transform ${isOpen ? "rotate-180" : ""}`}
          />
        </button>
        <Link
          href="/leaderboard"
          prefetch={false}
          className="hidden sm:inline lg:hidden xl:inline text-label-md text-on-surface-variant hover:text-primary hover:underline shrink-0 whitespace-nowrap"
        >
          {points}pts
        </Link>
      </div>
      {isOpen && (
        <div className="absolute right-0 top-full mt-xs w-[19rem] max-w-[calc(100vw-1.5rem)] bg-surface-raised glass border border-outline-variant rounded-xl shadow-md z-10 overflow-hidden">
          <Link href={`/profile/${id}`} prefetch={false} onClick={close} className="flex items-center gap-sm px-md py-sm transition-colors hover:bg-surface-container">
            <UserRound size={18} className="shrink-0 text-primary" aria-hidden="true" />
            <span className="min-w-0">
              <span className="block text-body-md font-semibold text-primary">See profile</span>
              {/* Phones don't show the points beside the name. */}
              <span className="block text-label-md text-on-surface-variant sm:hidden">{points} pts</span>
            </span>
          </Link>
          {/* Two columns of short links, so the menu stays short. */}
          <div className="grid grid-cols-2 gap-0.5 border-t border-outline-variant p-xs">
            {links.map((l) =>
              "href" in l ? (
                <Link key={l.label} href={l.href} prefetch={false} onClick={close} className={item}>
                  <l.Icon size={16} className="shrink-0 text-on-surface-variant" aria-hidden="true" />
                  <span className="truncate">{l.label}</span>
                </Link>
              ) : (
                <button key={l.label} type="button" onClick={() => { close(); l.onClick(); }} className={`${item} cursor-pointer text-left`}>
                  <l.Icon size={16} className="shrink-0 text-on-surface-variant" aria-hidden="true" />
                  <span className="truncate">{l.label}</span>
                </button>
              ),
            )}
          </div>
          <div className="flex items-center justify-between gap-sm border-t border-outline-variant px-md py-xs">
            {isAdmin ? (
              <Link href="/admin" prefetch={false} onClick={close} className="text-label-lg font-semibold text-primary hover:underline">
                Admin
              </Link>
            ) : (
              <span />
            )}
            <button
              type="button"
              onClick={() => {
                close();
                sign_out();
              }}
              className="flex items-center gap-1.5 py-xs text-label-lg font-semibold text-error hover:underline cursor-pointer"
            >
              <LogOut size={15} aria-hidden="true" />
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
