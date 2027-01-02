import type { MetadataRoute } from "next";

// The installable app (Add to Home Screen / Install). No service worker: the
// app is always the live site, so nothing is cached and every update is there
// at once. Icons are made from the logo's blues (public/icons, app/apple-icon.png).
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "DiplomaHub",
    short_name: "DiplomaHub",
    description: "Everything for the IB in one place: exam-style questions, a planner for every test, coursework feedback and student-made resources.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // The splash screen while it opens (Android): the icon on the brand blue.
    background_color: "#002c98",
    // Before the page loads; ThemeColorMeta then matches the theme picked on the site.
    theme_color: "#fafafb",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    // Long-press the app icon (Android, and Chrome on computers).
    shortcuts: [
      { name: "Hub", url: "/hub", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Practice", url: "/practice", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "Games", url: "/games", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
