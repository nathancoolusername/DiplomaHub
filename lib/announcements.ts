// One-time announcements, shown once per account as a small card in the
// corner (components/NewsToast.tsx). Ids must look like "news-xxx": the
// database accepts any such id (migration 24), so adding one needs no SQL.
// Newest first; a student sees at most one at a time, and none after `until`
// (so someone who signs up months later isn't told old news).

export type Announcement = {
  id: `news-${string}`;
  title: string;
  body: string;
  /** Where the button goes. */
  href: string;
  cta: string;
  /** Last day it shows (YYYY-MM-DD, inclusive). */
  until: string;
  /** Not for students already using the installed app (counts as seen there). */
  notInApp?: boolean;
  /** Not for MYP students. */
  notMyp?: boolean;
  /**
   * Also sent as a notification to students with notifications and News on
   * (the hourly job, lib/push/run.ts: 17:00–20:59 their time, one news a day,
   * each announcement once, not if they've already dismissed it).
   */
  push?: boolean;
};

export const ANNOUNCEMENTS: Announcement[] = [
  {
    // Mock orals (migrations 20270210120000 to 20270214120000): goes out with the release that turns them on.
    id: "news-orals",
    title: "Your oral, before the real one",
    body: "Put your texts or your picture on the table and talk. An examiner listens and asks about what you actually said. Language A and B, in English, French, Spanish and German. Your first 2-minute warm-up is free.",
    href: "/oral",
    cta: "Try a warm-up",
    until: "2027-02-28",
    notMyp: true,
    push: true,
  },
  {
    // The installable app and push reminders (2026-12-14, PRs #114–#117).
    id: "news-app",
    title: "DiplomaHub is now an app",
    body: "Put it on your iPhone, iPad or Android home screen, or in your Mac Dock or Windows taskbar: it opens full screen like any other app, and it's free with the same account. It can also remind you the evening before a deadline. On a phone it's under More → Get the app; on a computer, in your profile menu. No app store needed.",
    href: "/app",
    cta: "Get the app",
    until: "2027-02-28",
    notInApp: true,
  },
  {
    // Desk notes (migration 20270118120000, 2026-12-13).
    id: "news-desk-notes",
    title: "New: sticky notes on your desk",
    body: "Leave yourself notes on Home, the Hub and Practice. Pick a colour, drag them anywhere on the page, or stick one on a practice question you want to redo. Pro students can ask Bro to leave one too. Only you see them.",
    href: "/hub",
    cta: "Open the Hub",
    until: "2027-01-31",
  },
  {
    // Ambassador recruiting, with the Instagram carousel (2026-12-13).
    id: "news-ambassadors",
    title: "Wanted: one student at every IB school",
    body: "Become a DiplomaHub ambassador: DiplomaPro free, the Ambassador badge, and something real for CAS and your uni applications. Apply on the site or DM @the_diplomahub.",
    href: "/ambassadors",
    cta: "See how it works",
    until: "2027-01-31",
  },
  {
    // The launch campaign moved from 14 December to 4 January (lib/campaign.ts, 2026-12-09).
    id: "news-launch-extended",
    title: "DiplomaPro launch extended to 4 January",
    body: "Start free today and pay nothing until 4 January, at a launch price that drops as more students join. Already joined? Your free trial now runs until 4 January too.",
    href: "/pro?ref=news#plans",
    cta: "See DiplomaPro",
    until: "2027-01-03",
  },
  {
    id: "news-forty-five",
    title: "New: Forty-Five, the daily puzzle",
    body: "16 words from across the IB hide 4 groups of 4. One free puzzle a day at 00:00 UTC, with a daily leaderboard. Can you score 45?",
    href: "/forty-five",
    cta: "Play today's puzzle",
    until: "2027-01-31",
  },
  {
    id: "news-codes",
    title: "Share with one code",
    body: "Send a friend a practice set, a Hub deadline or your whole revision plan with a short code. Share with 3 students and get a week of Pro.",
    href: "/codes",
    cta: "Open Codes",
    until: "2027-01-31",
  },
  {
    id: "news-chemistry",
    title: "Chemistry is here",
    body: "Chemistry questions are now in Practice, for Paper 1A, Paper 1B and Paper 2, SL and HL.",
    href: "/practice/chemistry",
    cta: "Try Chemistry",
    until: "2026-12-31",
  },
];

/** The newest announcement this student hasn't dismissed and that hasn't expired. */
export function pendingAnnouncement(dismissed: readonly string[], myp = false, today = new Date().toISOString().slice(0, 10)): Announcement | null {
  return ANNOUNCEMENTS.find((a) => a.until >= today && !(myp && a.notMyp) && !dismissed.includes(a.id)) ?? null;
}

/** The one-time profile tip's id (dismissed_hints accepts any "news-…" id). */
export const PROFILE_NEWS_ID = "news-profile";

/**
 * The profile tip as a news card, for students still on the sign-up picture or
 * their email as a name (lib/data getProfileDefaults). Optional by design: many
 * students are under 18, so it asks for a nickname and "a picture you like",
 * never a photo of themselves.
 */
export function profileAnnouncement(p: { defaultPhoto: boolean; defaultName: boolean; name: string }): Announcement {
  const body = p.defaultName
    ? `Friends and leaderboards see you as "${p.name || "your email name"}", taken from your email. A first name or nickname is friendlier${p.defaultPhoto ? ", and you can add a picture you like (it doesn't have to be you)" : ""}. Totally optional.`
    : "The blue default picture is gone, so friends now see your initials. Want your own? Add any picture you like, it doesn't have to be you.";
  return { id: PROFILE_NEWS_ID, title: p.defaultPhoto && !p.defaultName ? "Add a profile picture?" : "Make your profile yours", body, href: "/profile/edit", cta: p.defaultPhoto && !p.defaultName ? "Add a picture" : "Edit profile", until: "2099-12-31" };
}
