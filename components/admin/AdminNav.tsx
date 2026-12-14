"use client";

import { useEffect, useRef, useState } from "react";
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
 * Every admin tab at once: a sidebar on wide screens, wrapped chips on narrow
 * ones (no sideways scrolling). Badges count open to-dos. Keys: [ and ] move to
 * the previous and next tab, Alt+1–9 jump to the first nine.
 */
export function AdminNav({ badges: initial = {} }: { badges?: Record<string, number> }) {
  const pathname = usePathname();
  const router = useRouter();
  const current = activeHref(pathname);
  const [badges, setBadges] = useState(initial);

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

  let n = 0;
  return (
    <nav aria-label="Admin" className="lg:sticky lg:top-md lg:self-start">
      <ul className="flex flex-wrap gap-x-md gap-y-sm lg:flex-col lg:gap-md">
        {ADMIN_GROUPS.map((group) => (
          <li key={group.label} className="flex flex-col gap-px">
            <p className="hidden lg:block px-sm pb-xs text-label-sm font-semibold text-on-surface-variant">{group.label}</p>
            <ul aria-label={group.label} className="flex flex-wrap gap-xs lg:flex-col lg:gap-px">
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
                      className={`flex items-center gap-sm rounded-full lg:rounded-lg px-md lg:px-sm py-1.5 text-body-md font-semibold transition-colors ${
                        active
                          ? "bg-primary text-on-primary"
                          : "bg-surface-container-lowest lg:bg-transparent text-on-surface-variant hover:text-primary hover:bg-surface-container"
                      }`}
                    >
                      <Icon size={16} aria-hidden="true" />
                      <span className="flex-1">{label}</span>
                      {badge > 0 && (
                        <span
                          className={`min-w-5 rounded-full px-1.5 text-center text-label-sm font-bold leading-5 tabular-nums ${
                            active ? "bg-on-primary/20 text-on-primary" : "bg-error text-on-error"
                          }`}
                        >
                          <span className="sr-only">, </span>
                          {badge > 99 ? "99+" : badge}
                          <span className="sr-only"> to do</span>
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </li>
        ))}
      </ul>
      <p className="hidden lg:block mt-lg px-sm text-label-sm text-on-surface-variant">
        <kbd className="font-semibold">[</kbd> <kbd className="font-semibold">]</kbd> previous / next tab
        <br />
        <kbd className="font-semibold">Alt</kbd>+<kbd className="font-semibold">1–9</kbd> jump to a tab
        <br />
        <kbd className="font-semibold">⌘K</kbd> or <kbd className="font-semibold">/</kbd> search
      </p>
    </nav>
  );
}
