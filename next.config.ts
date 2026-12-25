// next.config.js
/** @type {import('next').NextConfig} */

// No nonce-based CSP here on purpose: nonces require every page to render
// dynamically (Next.js docs — "all pages must be dynamically rendered"),
// which would kill static optimization/ISR for the whole content-heavy
// site (resources/articles/community listings). Using the documented
// "without nonces" fixed-header approach instead — 'unsafe-inline' is
// needed because likeButton.tsx/saveButton.tsx set liked/saved color via
// inline `style` (Tailwind class-order made a plain class unreliable
// there — see PROJECT_CONTEXT.md), and Next injects inline hydration
// scripts. Still meaningfully blocks loading scripts from attacker-
// controlled external origins, restricts framing, form-action, etc.
const isDev = process.env.NODE_ENV === "development";
// Stripe (the DiplomaPro sign-up form, components/pro/JoinPro.tsx): its
// script, the embedded Checkout frames (incl. bank checks) and its API,
// as listed in Stripe's CSP docs.
const stripeScript = "https://js.stripe.com https://*.js.stripe.com";
const stripeFrames = "https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com https://checkout.stripe.com";
const stripeConnect = "https://api.stripe.com https://checkout.stripe.com https://*.stripe.com";
const cspHeader = `
  default-src 'self';
  script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""} ${stripeScript};
  frame-src 'self' ${stripeFrames};
  style-src 'self' 'unsafe-inline';
  img-src 'self' blob: data: https://gmfqdkbghbxdlxffwfca.supabase.co https://*.stripe.com;
  font-src 'self';
  connect-src 'self' https://gmfqdkbghbxdlxffwfca.supabase.co wss://gmfqdkbghbxdlxffwfca.supabase.co https://*.ingest.de.sentry.io https://*.ingest.sentry.io https://*.sentry.io ${stripeConnect} wss://api.eu.deepgram.com${isDev ? " ws://127.0.0.1:3947" : ""};
  object-src 'none';
  base-uri 'self';
  form-action 'self';
  frame-ancestors 'none';
  upgrade-insecure-requests;
`
  .replace(/\s{2,}/g, " ")
  .trim();

const securityHeaders = [
  { key: "Content-Security-Policy", value: cspHeader },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    // The microphone is for mock orals (/oral) and talking to Bro.
    value: "camera=(), microphone=(self), geolocation=()",
  },
];

const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "gmfqdkbghbxdlxffwfca.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
    ],
  },
  // pdf.js reads review drafts on the server (Ask Bro about a comment); load it from node_modules, not bundled.
  serverExternalPackages: ["pdfjs-dist"],
  experimental: {
    // Opening a page queues a scroll to its top. On pages that load their own
    // CSS (desk.css on Home, Hub and Practice) the old handler trips over the
    // stylesheet tag and leaves that scroll waiting, so the first save or
    // refresh afterwards threw the page to the top. This is Next's fix for it.
    appNewScrollHandler: true,
    serverActions: {
      bodySizeLimit: "20mb",
      // VS Code's port-forwarding ("Ports" tab) injects an
      // `x-forwarded-host` of the *.devtunnels.ms tunnel domain on EVERY
      // request through the forwarded port — including ones loaded via
      // plain localhost — while the browser's real `Origin` header stays
      // whatever host the page was actually opened from. Both sides need
      // to be allowed or Server Actions get rejected with
      // "Invalid Server Actions request."
      allowedOrigins: ["**.devtunnels.ms", "localhost:3000"],
    },
  },
  // /community (discussions) was retired in favor of the Hub — every old
  // discussion URL (/community, /community/[id], /community/[id]/edit,
  // /community/write) collapses to one wildcard rule rather than needing
  // four separate ones.
  async redirects() {
    return [
      // A sign-in that landed on the homepage: Supabase falls back to the site's
      // own address when it doesn't accept the return address it was given. Left
      // there, the browser signed them in quietly under a page that still looked
      // signed out until a refresh. The callback finishes it properly.
      { source: "/", has: [{ type: "query", key: "code" }], destination: "/auth/callback", permanent: false },
      // Practice needs an account, so visitors without one get the public questions
      // instead of a login wall. Only Practice itself: a link to a set still asks them to log in.
      {
        source: "/practice",
        missing: [
          { type: "cookie", key: "sb-gmfqdkbghbxdlxffwfca-auth-token" },
          { type: "cookie", key: "sb-gmfqdkbghbxdlxffwfca-auth-token.0" },
        ],
        destination: "/questions",
        permanent: false,
      },
      // The Sunday Reset (removed December 2026): old links open the Hub.
      { source: "/hub/reset", destination: "/hub", permanent: true },
      { source: "/community", destination: "/hub", permanent: true },
      { source: "/community/:path*", destination: "/hub", permanent: true },
    ];
  },
  async headers() {
    return [
      {
        // Excludes Next's own static/image-optimization routes — CSP etc.
        // don't do anything meaningful on those responses, and routing
        // every JS chunk/font/resized-image request through header
        // attachment was a real chunk of Vercel's edge "middleware" CPU
        // usage (next.config.ts headers()/redirects()/rewrites() are
        // implemented via Vercel's edge routing layer even with no
        // middleware.ts file in the repo).
        source: "/((?!_next/static|_next/image|favicon.ico).*)",
        headers: securityHeaders,
      },
      {
        // Flag pictures: without this every browser asked for all ~200 again
        // on each visit to the game. A month, so a corrected flag still
        // arrives; rename the file if one has to change at once.
        source: "/flags/:file(.+\\.svg)",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000" }],
      },
      {
        // The reminders service worker (public/sw.js): always checked for a
        // new version, never served stale from a cache.
        source: "/sw.js",
        headers: [
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Service-Worker-Allowed", value: "/" },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
