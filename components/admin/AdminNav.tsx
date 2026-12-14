"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ADMIN_BADGES_EVENT, ADMIN_GROUPS, ADMIN_TABS } from "@/components/admin/admin-tabs";
import { getAdminBadges } from "@/app/lib/actions/admin-inbox";

/** Which top-level tab a path belongs to (the longest match, so /admin isn't everything). */
function activeHref(pathname: string): string | undefined {
  return ADMIN_TABS.filter((t) => (t.exact ? pathname === t.href : pathname === t.href || pathname.startsWith(`${t.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
}

const isTyping = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/**
 * Every admin tab: a sidebar on wide screens; on phones and iPads one sticky
 * bar with the current tab that opens a sheet of them all (as the app's More
 * does). Badges count open to-dos. Keys: [ and ] move to the previous and next
 * tab, Alt+1–9 jump to the first nine.
 */
export function AdminNav({ badges: initial = {} }: { badges?: Record<string, number> }) {
  const pathname = usePathname();
  const router = useRouter();
  const current = activeHref(pathname);
  const [badges, setBadges] = useState(initial);
  const [sheetOpen, setSheetOpen] = useState(false);
  // A new tab closes the sheet (adjusted while rendering, React's pattern for state that follows a prop).
  const [sheetPath, setSheetPath] = useState(pathname);
  if (sheetPath !== pathname) {
    setSheetPath(pathname);
    setSheetOpen(false);
  }

  // The sheet: no page scrolling behind it, Escape closes it.
  useEffect(() => {
    if (!sheetOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSheetOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [sheetOpen]);

  // Recount on every tab change, so a queue you just cleared loses its badge.
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    let cancelled = false;
    getAdminBadges().then((b) => !cancelled && setBadges(b)).catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  // And when a page says it cleared something (refreshAdminBadges).
  useEffect(() => {
    let live = true;
    const recount = () => getAdminBadges().then((b) => live && setBadges(b)).catch(() => {});
    window.addEventListener(ADMIN_BADGES_EVENT, recount);
    return () => {
      live = false;
      window.removeEventListener(ADMIN_BADGES_EVENT, recount);
    };
  }, []);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || document.querySelector("dialog[open]")) return;
      const i = ADMIN_TABS.findIndex((t) => t.href === current);
      let next: number | null = null;
      if (!e.altKey && (e.key === "]" || e.key === "[")) next = (i + (e.key === "]" ? 1 : -1) + ADMIN_TABS.length) % ADMIN_TABS.length;
      // e.code, not e.key: on a Mac Alt+1 types "¡".
      else if (e.altKey && /^Digit[1-9]$/.test(e.code)) next = Number(e.code.slice(5)) - 1;
      if (next === null || !ADMIN_TABS[next]) return;
      e.preventDefault();
      router.push(ADMIN_TABS[next].href);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [current, router]);

  const currentTab = ADMIN_TABS.find((t) => t.href === current) ?? ADMIN_TABS[0];
  const currentGroup = ADMIN_GROUPS.find((g) => g.tabs.includes(currentTab))?.label;
  const toDo = Object.entries(badges).reduce((sum, [href, count]) => (href === currentTab.href ? sum : sum + count), 0);
  const CurrentIcon = currentTab.Icon;
  const badgePill = (count: number, onPrimary = false) =>
    count > 0 && (
      <span
        className={`min-w-5 rounded-full px-1.5 text-center text-label-sm font-bold leading-5 tabular-nums ${
          onPrimary ? "bg-on-primary/20 text-on-primary" : "bg-error text-on-error"
        }`}
      >
        <span className="sr-only">, </span>
        {count > 99 ? "99+" : count}
        <span className="sr-only"> to do</span>
      </span>
    );

  let n = 0;
  return (
    <>
      {/* Phones and iPads: the current tab, sticky under the top bar; tap for every tab. */}
      <div className="lg:hidden sticky top-[calc(env(safe-area-inset-top,0px)+3.5rem)] sm:top-[calc(env(safe-area-inset-top,0px)+4rem)] z-30 -mx-md md:-mx-xl px-md md:px-xl py-sm bg-surface-container-low/85 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setSheetOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={sheetOpen}
          className="w-full flex items-center gap-md rounded-2xl border border-outline-variant bg-surface-container-lowest px-md py-sm text-left shadow-sm active:bg-surface-container cursor-pointer"
        >
          <span className="w-9 h-9 shrink-0 rounded-xl bg-primary text-on-primary flex items-center justify-center" aria-hidden="true">
            <CurrentIcon size={18} />
          </span>
          <span className="flex flex-col min-w-0 flex-1">
            <span className="text-label-sm text-on-surface-variant">{currentGroup}</span>
            <span className="text-body-md font-semibold text-on-surface truncate">{currentTab.label}</span>
          </span>
          {toDo > 0 && (
            <span className="flex items-center gap-xs text-label-sm text-on-surface-variant">
              {badgePill(toDo)}
              <span className="hidden sm:inline">to do elsewhere</span>
            </span>
          )}
          <span className="flex items-center gap-1 text-label-md font-semibold text-primary">
            All
            <ChevronDown size={16} aria-hidden="true" />
          </span>
        </button>
      </div>

      {sheetOpen && (
        <div className="lg:hidden fixed inset-0 z-[45]" role="dialog" aria-modal="true" aria-label="Admin sections">
          <button type="button" aria-label="Close" onClick={() => setSheetOpen(false)} className="absolute inset-0 bg-black/40 animate-[tabsheet-fade_160ms_ease-out]" />
          <div className="absolute inset-x-0 bottom-(--tabbar-h) max-h-[80vh] overflow-y-auto overscroll-contain rounded-t-3xl bg-surface-raised border-t border-outline-variant shadow-xl px-md pt-sm pb-[calc(var(--bottom-safe)+1rem)] animate-[tabsheet-up_220ms_cubic-bezier(0.2,0.8,0.2,1)]">
            <div className="mx-auto mb-sm h-1 w-10 rounded-full bg-outline-variant" aria-hidden="true" />
            <div className="flex items-center justify-between mb-sm">
              <p className="text-body-lg font-semibold text-on-surface">Admin</p>
              <button
                type="button"
                onClick={() => setSheetOpen(false)}
                aria-label="Close"
                className="w-9 h-9 -mr-xs rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex flex-col gap-md">
              {ADMIN_GROUPS.map((group) => (
                <section key={group.label} aria-label={group.label} className="flex flex-col gap-xs">
                  <p className="px-xs text-label-sm font-semibold text-on-surface-variant">{group.label}</p>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-sm">
                    {group.tabs.map(({ href, label, Icon }) => {
                      const active = href === current;
                      const badge = badges[href] ?? 0;
                      return (
                        <Link
                          key={href}
                          href={href}
                          onClick={() => setSheetOpen(false)}
                          aria-current={active ? "page" : undefined}
                          className={`relative flex flex-col items-center justify-center gap-xs rounded-2xl border px-xs py-md text-label-md font-medium text-center transition-colors ${
                            active ? "border-primary/40 bg-primary-fixed/40 text-primary" : "border-outline-variant bg-surface text-on-surface active:bg-surface-container"
                          }`}
                        >
                          <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                          <span className="max-w-full truncate">{label}</span>
                          {badge > 0 && <span className="absolute top-1.5 right-1.5">{badgePill(badge)}</span>}
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>
      )}

    <nav aria-label="Admin" className="hidden lg:block lg:sticky lg:top-md lg:self-start">
      <ul className="flex flex-col gap-md">
        {ADMIN_GROUPS.map((group) => (
          <li key={group.label} className="flex flex-col gap-px">
            <p className="px-sm pb-xs text-label-sm font-semibold text-on-surface-variant">{group.label}</p>
            <ul aria-label={group.label} className="flex flex-col gap-px">
              {group.tabs.map(({ href, label, Icon }) => {
                const index = ++n;
                const active = href === current;
                const badge = badges[href] ?? 0;
                return (
                  <li key={href}>
                    <Link
                      href={href}
                      aria-current={active ? "page" : undefined}
                      aria-keyshortcuts={index <= 9 ? `Alt+${index}` : undefined}
                      title={index <= 9 ? `Alt+${index}` : undefined}
                      className={`flex items-center gap-sm rounded-lg px-sm py-1.5 text-body-md font-semibold transition-colors ${
                        active ? "bg-primary text-on-primary" : "text-on-surface-variant hover:text-primary hover:bg-surface-container"
                      }`}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span className="flex-1">{label}</span>
                      {badgePill(badge, active)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
      <p className="mt-lg px-sm text-label-sm text-on-surface-variant">
        <kbd className="font-semibold">[</kbd> <kbd className="font-semibold">]</kbd> previous / next tab
        <br />
        <kbd className="font-semibold">Alt</kbd>+<kbd className="font-semibold">1–9</kbd> jump to a tab
        <br />
        <kbd className="font-semibold">⌘K</kbd> or <kbd className="font-semibold">/</kbd> search
      </p>
    </nav>
    </>
  );
}
