import { Shortcuts } from "@/components/shared/Shortcuts";
import { VoiceHost } from "@/components/shared/bro/VoiceHost";
import { Caveat, Figtree } from "next/font/google";
import { startupImages } from "@/lib/startup-images";
import { AppIntro } from "@/components/install/AppIntro";
import { AppOpenPing } from "@/components/install/AppOpenPing";
import type { Metadata, Viewport } from "next";
import { Suspense } from "react";
import "./globals.css";
import "@/components/mobile.css";
import Navbar from "@/components/Navbar";
import { NavigationProgress } from "@/components/NavigationProgress";
import { AuthNav } from "@/components/NavAuth";
import Footer from "@/components/Footer";
import { OpenAtTop } from "@/components/OpenAtTop";
import { TabBar } from "@/components/TabBar";
import { ThemeColorMeta } from "@/components/ThemeColorMeta";
import { DeskScrolling } from "@/components/design/DeskScrolling";
import { RiseOnScroll } from "@/components/design/RiseOnScroll";
import ScrollTopBtn from "@/components/scrollTop";
import { GlobalBro } from "@/components/shared/bro/GlobalBro";
import { JsonLd } from "@/components/JsonLd";
import { Analytics } from "@vercel/analytics/next";
import { RefCapture } from "@/components/shared/RefCapture";
import { ThemeProvider } from "@/components/ThemeProvider";
import { APPEARANCE_SCRIPT } from "@/lib/appearance";

const description =
  "Everything for the IB in one place: exam-style questions marked like the markscheme, a planner for every test, coursework feedback, and free IA and EE exemplars, notes and guides.";

export const metadata: Metadata = {
  // www is the canonical domain — apex 308-redirects to it (see
  // PROJECT_CONTEXT.md's "Deployment & Google OAuth verification" section).
  // Lets Next resolve relative OG image URLs and canonical links.
  metadataBase: new URL("https://www.diplomahub.org"),
  title: {
    default: "DiplomaHub: find your lost marks",
    // Pages that set their own `title` (e.g. "Resources") get it appended
    // automatically: "Resources | DiplomaHub".
    template: "%s | DiplomaHub",
  },
  description,
  // No canonical here: every page without its own would inherit it and tell
  // Google it is a copy of the homepage. Public pages each set their own.
  // No description set here on purpose — Next.js falls back to the
  // page-resolved `description` (root default or whatever a page's own
  // `generateMetadata`/`metadata` sets) as long as openGraph/twitter don't
  // pin their own value, which setting one here would override site-wide.
  openGraph: {
    siteName: "DiplomaHub",
    type: "website",
    locale: "en_US",
  },
  twitter: {
    card: "summary_large_image",
  },
  // Added to the home screen on an iPhone or iPad: opens full screen, named DiplomaHub.
  // "default" keeps the status bar readable on every theme (black-translucent's
  // white text would vanish on the light one).
  appleWebApp: {
    capable: true,
    title: "DiplomaHub",
    statusBarStyle: "default",
    startupImage: startupImages,
  },
  applicationName: "DiplomaHub",
};

const websiteJsonLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "DiplomaHub",
  url: "https://www.diplomahub.org",
  description,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Lets the tab bar reach the bottom edge on iPhones (it pads itself for the home indicator).
  viewportFit: "cover",
  // The browser bar on phones; ThemeColorMeta keeps it on the theme picked on the site.
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fafafb" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0f1a" },
  ],
};

// One family for everything: Figtree, clean like Inter but friendlier. Headings
// (font-serif in the classes, a name kept from the old serif) use it too.
const sans = Figtree({
  subsets: ["latin"],
  variable: "--font-sans",
});
// Handwriting for the examiner's red-pen marks (the `hand` class), used across the site.
const hand = Caveat({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-hand", preload: false });

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${sans.variable} ${hand.variable} h-1/1`}
      suppressHydrationWarning
    >
      <head>
        {/* The accent colour and background, before the page paints (lib/appearance.ts). */}
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_SCRIPT }} />
      </head>
      <body>
        <AppIntro />
        <AppOpenPing />
        <JsonLd data={websiteJsonLd} />
        <ThemeProvider>
          <div className="min-h-[100vh] relative flex flex-col bg-page h-full notranslate">
            {/* useSearchParams needs a Suspense boundary so static pages (the homepage) stay static. */}
            <Suspense fallback={null}>
              <NavigationProgress />
            </Suspense>
            <Navbar authSlot={<AuthNav />} />
            <main>{children}</main>
            <Footer />
            <ScrollTopBtn />
            <TabBar />
            <ThemeColorMeta />
            <DeskScrolling />
            <OpenAtTop />
            <RiseOnScroll />
            {/* Pro students: the Bro button on every page (pages with their own take over). */}
            <GlobalBro />
            <VoiceHost />
            <Shortcuts />
          </div>
        </ThemeProvider>
        <Analytics />
        <RefCapture />
      </body>
    </html>
  );
}
