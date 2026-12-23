"use client";

import Link from "next/link";
import { HoverLink } from "@/components/HoverLink";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import {
  Mic,
  Bell,
  BarChart3,
  BookOpen,
  CalendarDays,
  FileCheck2,
  FileText,
  Gamepad2,
  GraduationCap,
  House,
  Info,
  LayoutGrid,
  LogIn,
  PencilLine,
  Smartphone,
  Sparkles,
  Ticket,
  Trophy,
  Users,
  UsersRound,
  X,
} from "lucide-react";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { useNavMyp } from "./nav-myp";
import { useNavSignedIn } from "./nav-auth";
import { useNavFreeReviews } from "./nav-free-reviews";
import { canInstall, promptInstall, useInstallApp } from "./install-app";
import { InstallSteps } from "./install/InstallSteps";

// Phones and iPads (below lg): an app-style tab bar along the bottom in place
// of the old menu button. Computers keep the links in the top bar.

type Tab = { label: string; href: string; icon: typeof House; also?: string[] };

// Focus pages run full screen, or have their own bottom bar: no tabs there.
const HIDDEN_ON = [
  /^\/practice\/sets\/[^/]+(\/(play|mark|pdf))?$/,
  /^\/practice\/attempts\/[^/]+$/,
  /^\/wrapped(\/|$)/,
  /^\/play\/deadline\/[^/]+$/,
  /^\/room\/[^/]+$/,
  /^\/(login|signup|forgot-password|reset-password|onboarding)(\/|$)/,
  /^\/pro\/(join|pay|welcome)(\/|$)/,
  /^\/articles\/(write|[^/]+\/edit)$/,
  /^\/resources\/(upload|[^/]+\/edit)$/,
  /^\/review\/new$/,
  // The player preview (dev), like the real player.
  /^\/dev\/practice$/,
];

const MORE_LINKS: { label: string; href: string; icon: typeof House; signedIn?: boolean }[] = [
  { label: "Progress", href: "/progress", icon: BarChart3 },
  { label: "Resources", href: "/resources", icon: BookOpen },
  { label: "Articles", href: "/articles", icon: FileText },
  { label: "Leaderboard", href: "/leaderboard", icon: Trophy },
  { label: "Squads", href: "/squads", icon: UsersRound, signedIn: true },
  { label: "Notifications", href: "/reminders", icon: Bell, signedIn: true },
  { label: "Codes", href: "/codes", icon: Ticket },
  { label: "About", href: "/about", icon: Info },
];

function matches(pathname: string, hrefs: string[]) {
  return hrefs.some((h) => (h === "/" ? pathname === "/" : pathname === h || pathname.startsWith(`${h}/`)));
}

export function TabBar() {
  const pathname = usePathname();
  const signedIn = useNavSignedIn();
  const isMyp = useNavMyp();
  const freeReviews = useNavFreeReviews();
  const [moreOpen, setMoreOpen] = useState(false);
  const hidden = HIDDEN_ON.some((re) => re.test(pathname));

  // Fixed bars, toasts and the Bro button read --tabbar-h (globals.css) to sit above the tabs.
  useEffect(() => {
    document.documentElement.classList.toggle("has-tabbar", !hidden);
    return () => document.documentElement.classList.remove("has-tabbar");
  }, [hidden]);

  // A new page closes the sheet (adjusted while rendering, React's pattern for state that follows a prop).
  const [sheetPath, setSheetPath] = useState(pathname);
  if (sheetPath !== pathname) {
    setSheetPath(pathname);
    setMoreOpen(false);
  }

  // The sheet: no page scrolling behind it, Escape closes it.
  useEffect(() => {
    if (!moreOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setMoreOpen(false);
    document.addEventListener("keydown", esc);
    return () => {
      document.body.style.overflow = prev;
      document.removeEventListener("keydown", esc);
    };
  }, [moreOpen]);

  if (hidden) return null;

  // Home and Hub for everyone (signed out, Hub and Practice lead to sign-in first). Coursework and Pro sit at the top of More.
  const tabs: Tab[] = [
    { label: "Home", href: "/", icon: House },
    { label: "Hub", href: "/hub", icon: CalendarDays },
    { label: "Practice", href: "/practice", icon: PencilLine },
    { label: "Games", href: "/games", icon: Gamepad2, also: ["/forty-five", "/play", "/flags"] },
  ];
  // MYP students get their own page there instead of Coursework (it only marks DP work).
  const featured: { label: string; sub: string; href: string; icon: typeof House; also?: string[]; badge?: string }[] = [
    isMyp
      ? { label: "MYP", sub: "Personal Project, criteria, resources", href: "/myp", icon: GraduationCap }
      : {
          label: "Coursework",
          sub: "IA, EE and TOK marked",
          href: "/review",
          icon: FileCheck2,
          badge: freeReviews > 0 ? `${freeReviews} free` : undefined,
        },
    ...(isMyp ? [] : [{ label: "Mock oral", sub: "Language A or B, out loud", href: "/oral", icon: Mic }]),
    { label: "Rooms", sub: "Practise with friends, live", href: "/room", icon: Users },
    { label: "DiplomaPro", sub: "More reviews, DiplomaBro, Midnight", href: "/pro", icon: Sparkles, also: ["/bro"] },
  ];
  const onTab = tabs.some((t) => matches(pathname, [t.href, ...(t.also ?? [])]));
  const moreActive =
    moreOpen || (!onTab && matches(pathname, [...MORE_LINKS.map((l) => l.href), ...featured.flatMap((f) => [f.href, ...(f.also ?? [])])]));

  const tabClass = (active: boolean) =>
    `flex-1 min-w-0 flex flex-col items-center justify-center gap-0.5 pt-1.5 pb-1 text-[11px] leading-none font-medium transition-colors select-none [-webkit-tap-highlight-color:transparent] ${
      active ? "text-primary" : "text-on-surface-variant active:text-on-surface"
    }`;

  return (
    <>
      {moreOpen && (
        <div className="lg:hidden fixed inset-0 z-[45]" role="dialog" aria-modal="true" aria-label="More">
          <button
            type="button"
            aria-label="Close"
            onClick={() => setMoreOpen(false)}
            className="absolute inset-0 bg-black/40 animate-[tabsheet-fade_160ms_ease-out]"
          />
          <div className="absolute inset-x-0 bottom-(--tabbar-h) max-h-[75vh] overflow-y-auto rounded-t-3xl bg-surface-raised border-t border-outline-variant shadow-xl px-md pt-sm pb-md animate-[tabsheet-up_220ms_cubic-bezier(0.2,0.8,0.2,1)]">
            <div className="mx-auto mb-sm h-1 w-10 rounded-full bg-outline-variant" aria-hidden="true" />
            <div className="flex items-center justify-between mb-sm">
              <p className="text-body-lg font-semibold text-on-surface">More</p>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close"
                className="w-9 h-9 -mr-xs rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="flex flex-col gap-sm mb-sm">
              {featured.map((f) => {
                const Icon = f.icon;
                return (
                  <Link
                    key={f.href}
                    href={f.href}
                    prefetch={false}
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-md rounded-2xl bg-primary text-on-primary px-md py-md shadow-[0_2px_0_rgb(0_0_0/0.2)] active:translate-y-px"
                  >
                    <span className="w-10 h-10 shrink-0 rounded-xl bg-on-primary/15 flex items-center justify-center" aria-hidden="true">
                      <Icon size={20} />
                    </span>
                    <span className="flex flex-col min-w-0">
                      <span className="text-body-md font-semibold">{f.label}</span>
                      <span className="text-label-md opacity-85 truncate">{f.sub}</span>
                    </span>
                    {f.badge && (
                      <span className="ml-auto shrink-0 rounded-full bg-on-primary text-primary px-sm py-0.5 text-label-md font-semibold whitespace-nowrap">{f.badge}</span>
                    )}
                  </Link>
                );
              })}
            </div>
            <nav className="grid grid-cols-3 sm:grid-cols-4 gap-sm">
              {MORE_LINKS.filter((l) => !l.signedIn || signedIn).map((l) => {
                const active = matches(pathname, [l.href]);
                const Icon = l.icon;
                return (
                  <Link
                    key={l.href}
                    href={l.href}
                    prefetch={false}
                    onClick={() => setMoreOpen(false)}
                    className={`flex flex-col items-center justify-center gap-xs rounded-2xl border px-xs py-md text-label-md font-medium transition-colors ${
                      active
                        ? "border-primary/40 bg-primary-fixed/40 text-primary"
                        : "border-outline-variant bg-surface text-on-surface active:bg-surface-container"
                    }`}
                  >
                    <Icon size={22} strokeWidth={1.8} aria-hidden="true" />
                    {l.label}
                  </Link>
                );
              })}
            </nav>
            <InstallRow />
            <div className="mt-md flex items-center justify-between gap-md rounded-2xl border border-outline-variant bg-surface px-md py-sm">
              <span className="text-body-md text-on-surface">Theme</span>
              <ThemeSwitcher popoverAlign="right" />
            </div>
            {!signedIn && (
              <div className="mt-md grid grid-cols-2 gap-sm">
                <Link
                  href="/login"
                  prefetch={false}
                  onClick={() => setMoreOpen(false)}
                  className="inline-flex items-center justify-center gap-xs rounded-xl border border-outline-variant bg-surface py-sm text-body-md font-semibold text-on-surface"
                >
                  <LogIn size={16} aria-hidden="true" /> Log in
                </Link>
                <Link
                  href="/signup"
                  prefetch={false}
                  onClick={() => setMoreOpen(false)}
                  className="inline-flex items-center justify-center rounded-xl bg-primary text-on-primary py-sm text-body-md font-semibold"
                >
                  Start free
                </Link>
              </div>
            )}
          </div>
        </div>
      )}

      <nav
        aria-label="Main"
        className="lg:hidden fixed inset-x-0 bottom-0 z-[46] bg-surface glass border-t border-outline-variant pb-[env(safe-area-inset-bottom)] print:hidden"
      >
        <div className="mx-auto flex h-15 max-w-[40rem] items-stretch px-xs">
          {tabs.map((t) => {
            const active = !moreOpen && matches(pathname, [t.href, ...(t.also ?? [])]);
            const Icon = t.icon;
            return (
              <HoverLink
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                onClick={(e) => {
                  // Tapping the tab you're on goes back to the top, like an app.
                  if (pathname === t.href) {
                    e.preventDefault();
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }
                }}
                className={tabClass(active)}
              >
                <Icon size={22} strokeWidth={active ? 2.2 : 1.8} aria-hidden="true" />
                <span className="truncate max-w-full">{t.label}</span>
              </HoverLink>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            className={`${tabClass(moreActive)} cursor-pointer`}
          >
            <LayoutGrid size={22} strokeWidth={moreActive ? 2.2 : 1.8} aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </>
  );
}

/** "Get the app" in More: the install prompt where the browser has one, the steps where it hasn't. */
function InstallRow() {
  const install = useInstallApp();
  const [steps, setSteps] = useState(false);
  if (!canInstall(install.kind)) return null;
  return (
    <div className="mt-md rounded-2xl border border-outline-variant bg-surface px-md py-sm">
      <div className="flex items-center gap-md">
        <span className="w-9 h-9 shrink-0 rounded-xl bg-primary text-on-primary flex items-center justify-center" aria-hidden="true">
          <Smartphone size={18} />
        </span>
        <span className="flex flex-col min-w-0 flex-1">
          <span className="text-body-md font-semibold text-on-surface">Get the app</span>
          <span className="text-label-md text-on-surface-variant">DiplomaHub on your home screen, full screen.</span>
        </span>
        <button
          type="button"
          onClick={() => (install.kind === "prompt" ? void promptInstall() : setSteps((v) => !v))}
          aria-expanded={install.kind === "prompt" ? undefined : steps}
          className="shrink-0 rounded-xl bg-primary text-on-primary px-md py-xs text-label-md font-semibold cursor-pointer active:translate-y-px"
        >
          {install.kind === "prompt" ? "Install" : steps ? "Hide" : "How"}
        </button>
      </div>
      {steps && <InstallSteps kind={install.kind} className="mt-sm" />}
    </div>
  );
}
