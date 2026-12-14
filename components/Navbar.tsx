"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "./Logo";
import { ThemeSwitcher } from "./ThemeSwitcher";
import { MidnightTip } from "./MidnightTip";
import { StyleTip } from "./StyleTip";
import { NewsToast } from "./NewsToast";
import { useNavMyp } from "./nav-myp";

// /hub is the only route with a loading.tsx, which makes it the one dynamic
// route Next prefetches automatically — and without a client cache for it,
// so a navbar link visible on every page meant an extra server render of
// the layout + loading shell on nearly every page view. Navigating there
// still shows the loading skeleton; it just isn't fetched ahead of time.
const NO_PREFETCH = new Set(["/hub"]);

// `also`: other routes that light up this item (Pro covers Bro and reviews; Games covers every game).
const NAV_LINKS: { label: string; href: string; also?: string[] }[] = [
  { label: "Hub", href: "/hub" },
  { label: "Practice", href: "/practice" },
  { label: "Pro", href: "/pro", also: ["/bro", "/review"] },
  { label: "Progress", href: "/progress" },
  { label: "Games", href: "/games", also: ["/forty-five", "/play", "/flags"] },
  { label: "Resources", href: "/resources" },
  { label: "Articles", href: "/articles" },
  // The logo is the way home. Roadmap and About live in the footer.
];

function isActiveLink(link: (typeof NAV_LINKS)[number], pathname: string): boolean {
  if (link.href === "/") return pathname === "/";
  return [link.href, ...(link.also ?? [])].some((h) => pathname === h || pathname.startsWith(`${h}/`));
}

// MYP students: their MYP page comes first.
const MYP_LINK = { label: "MYP", href: "/myp" };

export default function Navbar({ authSlot }: { authSlot: React.ReactNode }) {
  const pathname = usePathname();
  const isMyp = useNavMyp();
  const navLinks = isMyp ? [MYP_LINK, ...NAV_LINKS] : NAV_LINKS;

  return (
    <>
      {/* Outside the header: its backdrop blur would pin a fixed child to the header. */}
      <NewsToast />
      <header className="sticky top-0 z-50 bg-surface glass border-b border-outline-variant pt-[env(safe-area-inset-top)] print:static">
        {/* Phones and iPads: logo and account only; the links are in the tab bar along the bottom (TabBar). */}
        <div className="max-w-[2000px] px-md sm:px-lg xl:mx-lg h-14 sm:h-16 flex items-center justify-between gap-md">
          <div className="flex items-center gap-lg xl:gap-xl min-w-0">
            <Logo />
            <nav className="hidden lg:flex gap-md xl:gap-lg">
              {navLinks.map((link) => {
                const isActive = isActiveLink(link, pathname);
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    prefetch={NO_PREFETCH.has(link.href) ? false : undefined}
                    aria-current={isActive ? "page" : undefined}
                    className={`text-body-md transition-colors ${
                      isActive ? "text-on-surface font-semibold" : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="relative flex items-center gap-sm sm:gap-md shrink-0">
            {/* Phones: points at More in the tab bar (on computers it's in the theme picker, on the palette). */}
            <div className="lg:hidden">
              <StyleTip />
            </div>
            <MidnightTip />
            {/* On phones and iPads the theme picker lives under More in the tab bar. */}
            <div className="hidden lg:block">
              <ThemeSwitcher tip compact />
            </div>
            {authSlot}
          </div>
        </div>
      </header>
    </>
  );
}
