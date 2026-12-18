// DiplomaHub Wrapped: a year of practice and games as story cards (out every December).
// Shared by the /wrapped viewer, the story images (/wrapped/story) and the
// dev preview, so what a student posts is exactly what they saw. No server
// imports: names are resolved by the data layer before they get here.

export type WrappedTopic = {
  subjectName: string;
  name: string;
  questions: number;
  marks: number;
  maxMarks: number;
};

export type WrappedData = {
  year: number;
  tz: string;
  name: string | null;
  practice: {
    questions: number;
    marks: number;
    maxMarks: number;
    seconds: number;
    days: number;
    subjects: number;
    sets: number;
    points: number;
    streak: number;
    /** Days with practice or any game (what the streak counts); practice.days is practice only. */
    activeDays: number;
  };
  previous: { questions: number; marks: number };
  won: { year: number; total: number };
  comeback: {
    subjectName: string;
    name: string;
    won: number;
    first: { score: number; max: number } | null;
    best: { score: number; max: number } | null;
  } | null;
  top: WrappedTopic[];
  /** Questions by hour of day (24) and day of week (7, Sunday first), in the student's time zone. */
  hours: number[];
  weekdays: number[];
  /** January first: questions answered and marks won back each month. */
  byMonth: { questions: number[]; won: number[] };
  resets: number;
  /** Coursework reviews (IA, EE, TOK) finished this year; counts only, never marks. */
  coursework: {
    reviews: number;
    redrafts: number;
    fixes: number;
    /** "Physics IA", "TOK essay"… */ projects: string[];
  };
  games: {
    /** bestS: time of the best game (highest score, then fastest). */
    fortyFive: {
      games: number;
      total: number;
      best: number;
      perfect: number;
      solved: number;
      fastestS: number | null;
      bestS: number | null;
    };
    /** bestDaily: the best daily sprint (most right, then fastest). */
    flags: {
      sprints: number;
      flags: number;
      bestAll: number;
      bestDaily: { correct: number; total: number; seconds: number } | null;
    };
    deadline: { games: number; wins: number; points: number; answers: number };
  };
  squad: {
    name: string;
    rank: number;
    size: number;
    points: number;
    top: { name: string; points: number; isMe: boolean }[];
  } | null;
  standing: { ahead: number; students: number } | null;
  /** Years with something in them, newest first. */
  years: number[];
};

export type Theme = { bg: string; fg: string; accent: string; blob: string };

const T = {
  ink: { bg: "#1a1446", fg: "#ffffff", accent: "#c6ff3d", blob: "#6d4bff" },
  ember: { bg: "#ff5a36", fg: "#1a0b05", accent: "#fff3b0", blob: "#ffd23f" },
  forest: { bg: "#0d2b25", fg: "#ffffff", accent: "#7dffcf", blob: "#0fa37f" },
  blush: { bg: "#ffe4f1", fg: "#5c0b2e", accent: "#d6246e", blob: "#ff7ab6" },
  paper: { bg: "#f4efe6", fg: "#1f1a14", accent: "#b03a00", blob: "#f2b64c" },
  ocean: { bg: "#002c98", fg: "#ffffff", accent: "#9fd8ff", blob: "#3f7bff" },
  sun: { bg: "#ffd23f", fg: "#231a00", accent: "#b03a00", blob: "#ff8a3d" },
  night: { bg: "#0b1c30", fg: "#ffffff", accent: "#f2b64c", blob: "#006a61" },
  lilac: { bg: "#efe6ff", fg: "#2a1060", accent: "#6d4bff", blob: "#b89cff" },
} satisfies Record<string, Theme>;

export type StoryCard = {
  id: string;
  theme: Theme;
  eyebrow: string;
  foot?: string;
} & (
  | { layout: "big"; big: string; line: string; sub?: string }
  | { layout: "title"; big: string; line: string }
  | { layout: "list"; title?: string; items: { label: string; sub?: string }[] }
  | {
      layout: "stats";
      title: string;
      stats: { value: string; label: string }[];
    }
  | {
      layout: "bars";
      big: string;
      line: string;
      bars: number[];
      lit: number[];
      barLabels: [string, string, string];
    }
);

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** Wrapped comes out on 1 December: from then it's this year's, until then last year's. */
/**
 * Wrapped is off: DiplomaHub is too young for a year in review (decided
 * 18 December 2026). Off hides the Home card and the homepage section, and
 * /wrapped answers 404. Turn it back on for a December with a full year behind it.
 */
export const WRAPPED_ON = false;

export function wrappedYear(now = new Date()): number {
  return now.getMonth() === 11 ? now.getFullYear() : now.getFullYear() - 1;
}

const fmt = (n: number) => n.toLocaleString("en-GB");
const clock = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

/** "Top 0.1%", "Top 3.4%", "Top 12%": one decimal under 10%, never below 0.1%. */
export function topPercent(ahead: number, students: number): string {
  const p = (100 * (ahead + 1)) / Math.max(1, students);
  if (p < 10) return `${Math.max(0.1, Math.ceil(p * 10) / 10).toLocaleString("en-GB")}%`;
  return `${Math.ceil(p)}%`;
}
const pct = (a: number, b: number) => (b > 0 ? Math.round((100 * a) / b) : 0);
const sumOf = (xs: number[], idx: number[]) => idx.reduce((s, i) => s + (xs[i] ?? 0), 0);
const hoursText = (s: number) => {
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))} min`;
  const h = s / 3600;
  return `${h < 10 ? Math.round(h * 10) / 10 : Math.round(h)} hours`;
};

/** Anything worth wrapping? (A year with no practice and no games gets a friendly empty state.) */
export function hasWrapped(d: WrappedData): boolean {
  const g = d.games;
  return d.practice.questions > 0 || g.fortyFive.games > 0 || g.flags.sprints + (g.flags.bestAll > 0 ? 1 : 0) > 0 || g.deadline.games > 0;
}

// What each card needs before it shows, so a thin year never gets a goofy card
// ("3 questions.", "1 day in a row"). What's missing becomes a "more to unlock" card.
export const MIN = {
  practice: 20,
  won: 5,
  comeback: 3,
  personality: 30,
  streak: 3,
  months: 50,
  topicQuestions: 3,
  games: 3,
  standingPct: 30,
};

export type UnlockStep = { label: string; sub: string; href: string };

/** What a student could still do to fill in their Wrapped, most useful first. */
export function unlockSteps(d: WrappedData): UnlockStep[] {
  const p = d.practice;
  const steps: UnlockStep[] = [];
  if (p.questions < MIN.personality)
    steps.push({
      label: p.questions ? `Answer ${MIN.personality - p.questions} more questions` : `Answer ${MIN.personality} questions`,
      sub: "Unlocks your study personality and top topics",
      href: "/practice",
    });
  if (d.won.year < MIN.won)
    steps.push({
      label: d.won.year ? `Win back ${MIN.won - d.won.year} more lost marks` : `Win back ${MIN.won} lost marks`,
      sub: "Redo the topics you dropped marks on. Unlocks your comeback topic",
      href: "/practice",
    });
  if (p.streak < MIN.streak)
    steps.push({
      label: `Show up ${MIN.streak} days in a row`,
      sub: "Practice or any game counts",
      href: "/forty-five",
    });
  const played = gamesPlayed(d);
  if (played < MIN.games)
    steps.push({
      label: played ? `Play ${MIN.games - played} more game${MIN.games - played === 1 ? "" : "s"}` : "Play Forty-Five, Flags or Deadline",
      sub: "Unlocks Game time",
      href: "/games",
    });
  if (!d.squad)
    steps.push({
      label: "Start a squad with friends",
      sub: "See who finishes on top",
      href: "/squads",
    });
  if (!d.coursework.reviews)
    steps.push({
      label: "Get your IA, EE or TOK reviewed",
      sub: "Your first review is free",
      href: "/review",
    });
  return steps;
}

/** Forty-Fives, daily Flags sprints and Deadline games finished this year. */
function gamesPlayed(d: WrappedData): number {
  return d.games.fortyFive.games + d.games.flags.sprints + d.games.deadline.games;
}

function gameTiles(d: WrappedData): { value: string; label: string }[] {
  const ff = d.games.fortyFive;
  const fl = d.games.flags;
  const dl = d.games.deadline;
  const tiles: { value: string; label: string }[] = [];
  if (ff.games > 0) {
    tiles.push({
      value: fmt(ff.games),
      label: `Forty-Five${ff.games === 1 ? "" : "s"} played`,
    });
    tiles.push({
      value: `${ff.best}/45`,
      label: ff.bestS !== null ? `best score · ${clock(ff.bestS)}` : "best score",
    });
  }
  if (fl.flags > 0) tiles.push({ value: fmt(fl.flags), label: "flags named" });
  if (fl.bestDaily)
    tiles.push({
      value: `${fl.bestDaily.correct}/${fl.bestDaily.total}`,
      label: `best sprint · ${clock(fl.bestDaily.seconds)}`,
    });
  if (dl.games > 0) {
    tiles.push({
      value: fmt(dl.games),
      label: `Deadline game${dl.games === 1 ? "" : "s"}`,
    });
    tiles.push({
      value: fmt(dl.wins),
      label: dl.wins === 1 ? "Deadline win" : "Deadline wins",
    });
  }
  return tiles;
}

export type Personality = { name: string; line: string; lit: number[] };

/** One study personality from when and how they practised. */
export function personality(d: WrappedData): Personality | null {
  const q = d.practice.questions;
  if (q < MIN.personality) return null;
  const night = [21, 22, 23, 0, 1, 2, 3];
  const early = [4, 5, 6, 7, 8];
  const afterSchool = [15, 16, 17, 18, 19, 20];
  const school = [9, 10, 11, 12, 13, 14];
  const share = (h: number[]) => sumOf(d.hours, h) / q;
  const weekend = (d.weekdays[0] + d.weekdays[6]) / q;
  const finish = d.practice.sets;

  if (share(night) >= 0.4)
    return {
      name: "The Night Closer",
      line: `${Math.round(share(night) * 100)}% of your questions came after 9pm. When the house goes quiet, you get to work.`,
      lit: night,
    };
  if (share(early) >= 0.3)
    return {
      name: "The Early Bird",
      line: `${Math.round(share(early) * 100)}% of your questions were done before 9am. Most people were still asleep.`,
      lit: early,
    };
  if (weekend >= 0.5)
    return {
      name: "The Weekend Warrior",
      line: `${Math.round(weekend * 100)}% of your practice was on Saturdays and Sundays.`,
      lit: [],
    };
  if (d.practice.days >= 60)
    return {
      name: "The Daily Grinder",
      line: `You practised on ${d.practice.days} different days. Little and often wins.`,
      lit: [],
    };
  if (q / Math.max(1, d.practice.days) >= 25)
    return {
      name: "The Marathoner",
      line: `${Math.round(q / Math.max(1, d.practice.days))} questions a day when you sat down. Big sessions, no half measures.`,
      lit: [],
    };
  if (share(school) >= 0.5)
    return {
      name: "The Free-Period Pro",
      line: `${Math.round(share(school) * 100)}% of your questions were done in school hours. Not a free period wasted.`,
      lit: school,
    };
  if (share(afterSchool) >= 0.5)
    return {
      name: "The After-School Regular",
      line: `${Math.round(share(afterSchool) * 100)}% of your questions came between 3pm and 9pm.`,
      lit: afterSchool,
    };
  return {
    name: "The Steady Climber",
    line: `${fmt(q)} questions across ${d.practice.days} day${d.practice.days === 1 ? "" : "s"}${finish ? ` and ${finish} finished set${finish === 1 ? "" : "s"}` : ""}. No drama, just progress.`,
    lit: [],
  };
}

/** The cards for a year, in order. Cards without enough behind them are left out. */
export function wrappedCards(d: WrappedData, now = new Date()): StoryCard[] {
  const y = String(d.year);
  const p = d.practice;
  const g = d.games;
  const cards: StoryCard[] = [];
  const who = d.name ? `${d.name}'s` : "Your";

  cards.push({
    id: "intro",
    theme: T.ink,
    layout: "title",
    eyebrow: "DiplomaHub",
    big: `${who} ${y}`,
    line: "Wrapped.",
  });

  if (p.questions >= MIN.practice) {
    const more = d.previous.questions > 0 ? pct(p.questions - d.previous.questions, d.previous.questions) : null;
    cards.push({
      id: "practice",
      theme: T.ocean,
      layout: "big",
      eyebrow: `In ${y} you answered`,
      big: fmt(p.questions),
      line: `question${p.questions === 1 ? "" : "s"}.`,
      sub: [`${fmt(p.marks)} marks scored`, p.sets ? `${p.sets} set${p.sets === 1 ? "" : "s"} finished` : null, p.seconds >= 60 ? hoursText(p.seconds) : null]
        .filter(Boolean)
        .join(" · "),
      foot:
        more === null
          ? p.subjects > 1
            ? `Across ${p.subjects} subjects.`
            : undefined
          : more > 0
            ? `${more}% more than last year.`
            : more < 0
              ? `Last year: ${fmt(d.previous.questions)}. Next year's yours.`
              : "Exactly as many as last year. Consistent.",
    });
  }

  if (d.won.year >= MIN.won) {
    const best = d.byMonth.won.indexOf(Math.max(...d.byMonth.won));
    cards.push({
      id: "won",
      theme: T.ink,
      layout: "big",
      eyebrow: `In ${y}`,
      big: fmt(d.won.year),
      line: `mark${d.won.year === 1 ? "" : "s"} won back.`,
      sub: "Marks you'd lost before, earned on a new question that was just as hard.",
      foot: d.byMonth.won.filter((n) => n > 0).length > 1 ? `${MONTHS[best]} was your best: ${fmt(d.byMonth.won[best])}.` : "Every one of them hard-earned.",
    });
  }

  if (d.comeback && d.comeback.won >= MIN.comeback) {
    const c = d.comeback;
    const before = c.first && c.best && c.best.score / c.best.max > c.first.score / c.first.max ? c.first : null;
    cards.push({
      id: "comeback",
      theme: T.ember,
      layout: "big",
      eyebrow: "Your comeback topic",
      big: c.name,
      line:
        before && c.best ? `From ${before.score} of ${before.max} marks to ${c.best.score} of ${c.best.max}.` : `${c.won} mark${c.won === 1 ? "" : "s"} won back here.`,
      foot: `${c.subjectName} never saw it coming.`,
    });
  }

  // Month by month: only worth a card when more than one month had practice.
  const active = d.byMonth.questions.filter((n) => n > 0).length;
  if (active >= 2 && p.questions >= MIN.months) {
    const best = d.byMonth.questions.indexOf(Math.max(...d.byMonth.questions));
    cards.push({
      id: "months",
      theme: T.ocean,
      layout: "bars",
      eyebrow: `Your ${y}, month by month`,
      big: MONTHS[best],
      line: `was your biggest month: ${fmt(d.byMonth.questions[best])} questions. You practised in ${active} months this year.`,
      bars: d.byMonth.questions,
      lit: [best],
      barLabels: ["Jan", "Jun", "Dec"],
    });
  }

  const pers = personality(d);
  if (pers)
    cards.push({
      id: "personality",
      theme: T.forest,
      layout: "bars",
      eyebrow: "Your study personality",
      big: pers.name,
      line: pers.line,
      bars: d.hours,
      lit: pers.lit,
      barLabels: ["midnight", "noon", "11pm"],
    });

  if (p.streak >= MIN.streak)
    cards.push({
      id: "streak",
      theme: T.sun,
      layout: "big",
      eyebrow: "Your longest streak",
      big: `${p.streak}`,
      line: `day${p.streak === 1 ? "" : "s"} in a row.`,
      sub: "Practice or any game: all of them count.",
      foot: `You showed up on ${p.activeDays} day${p.activeDays === 1 ? "" : "s"} in ${y}.${d.resets ? ` ${d.resets} Sunday Reset${d.resets === 1 ? "" : "s"} done.` : ""}`,
    });

  if (d.top.length >= 3 && d.top[2].questions >= MIN.topicQuestions)
    cards.push({
      id: "top",
      theme: T.blush,
      layout: "list",
      eyebrow: `Your top ${d.top.length}`,
      items: d.top.map((t) => ({
        label: t.name,
        sub: `${t.subjectName} · ${t.questions} question${t.questions === 1 ? "" : "s"}${t.maxMarks ? ` · ${pct(t.marks, t.maxMarks)}%` : ""}`,
      })),
      foot: "The topics you kept coming back to.",
    });

  // Game time: Forty-Fives played, the best one with its time, flags named, the best sprint with its time, Deadline games and wins.
  const ff = g.fortyFive;
  const fl = g.flags;
  const games = gameTiles(d);
  if (gamesPlayed(d) >= MIN.games && games.length) {
    const perfectSprint = fl.bestDaily && fl.bestDaily.correct === fl.bestDaily.total;
    cards.push({
      id: "games",
      theme: T.night,
      layout: "stats",
      eyebrow: "Game time",
      title:
        ff.best === 45 && perfectSprint
          ? "45/45 and every flag. Unreal."
          : ff.best === 45
            ? "A perfect Forty-Five. Respect."
            : perfectSprint
              ? `${fl.bestDaily!.total}/${fl.bestDaily!.total} flags. Flawless.`
              : "You played.",
      stats: games,
      foot: ff.perfect > 1 ? `${ff.perfect} perfect Forty-Fives this year.` : ff.games && ff.solved ? `${ff.solved} of ${ff.games} solved.` : undefined,
    });
  }

  if (d.coursework.reviews > 0) {
    const c = d.coursework;
    const names = c.projects.length <= 3 ? c.projects.join(" · ") : `${c.projects.slice(0, 3).join(" · ")} + ${c.projects.length - 3} more`;
    cards.push({
      id: "coursework",
      theme: T.paper,
      layout: "big",
      eyebrow: "Your IA, EE and TOK",
      big: fmt(c.reviews),
      line: `IA/EE/TOK review${c.reviews === 1 ? "" : "s"}.`,
      sub: names || undefined,
      foot: c.fixes
        ? `${fmt(c.fixes)} fix${c.fixes === 1 ? "" : "es"} ticked off${c.redrafts ? ` across ${c.redrafts} redraft${c.redrafts === 1 ? "" : "s"}` : ""}.`
        : c.redrafts
          ? `${c.redrafts} redraft${c.redrafts === 1 ? "" : "s"}, each one better than the last.`
          : "Feedback in, next draft loading.",
    });
  }

  if (d.squad) {
    const s = d.squad;
    cards.push({
      id: "squad",
      theme: T.lilac,
      layout: "list",
      eyebrow: `Your squad · ${s.name}`,
      title: s.rank === 1 ? `#1 of ${s.size}. You carried.` : `#${s.rank} of ${s.size}.`,
      items: s.top.map((m2, i) => ({
        label: `${i + 1}. ${m2.isMe ? "You" : m2.name}`,
        sub: `${fmt(m2.points)} points`,
      })),
      foot: `By practice points in ${y}.`,
    });
  }

  if (d.standing && d.standing.students >= 10) {
    const p = (100 * (d.standing.ahead + 1)) / d.standing.students;
    if (p <= MIN.standingPct)
      cards.push({
        id: "standing",
        theme: T.ember,
        layout: "big",
        eyebrow: "Out of everyone on DiplomaHub",
        big: `Top ${topPercent(d.standing.ahead, d.standing.students)}`,
        line: `of students by practice in ${y}.`,
        foot: `${fmt(d.standing.students)} students practised this year.`,
      });
  }

  // A thin year: what would fill it in, instead of cards that look empty.
  const steps = unlockSteps(d);
  const shown = cards.length - 1;
  const live = d.year === now.getFullYear();
  if (steps.length >= 3 || shown < 4)
    if (steps.length)
      cards.push({
        id: "more",
        theme: T.sun,
        layout: "list",
        eyebrow: live ? `Your ${y} isn't finished` : `Make ${d.year + 1} bigger`,
        title: shown < 3 ? "Just getting started." : "There's more to unlock.",
        items: steps.slice(0, 4).map((st) => ({ label: st.label, sub: st.sub })),
        foot: live ? "Your Wrapped keeps updating until 31 December." : `Next year's Wrapped is all yours.`,
      });

  // Last card: reviews first, then marks, Deadline wins, best Forty-Five and Flags sprint (with times), streak.
  // Anything they didn't do is skipped and the next one moves up; marks won back and personality fill gaps.
  const summary: { value: string; label: string }[] = [];
  if (d.coursework.reviews)
    summary.push({
      value: fmt(d.coursework.reviews),
      label: `IA/EE/TOK review${d.coursework.reviews === 1 ? "" : "s"}`,
    });
  if (p.marks) summary.push({ value: fmt(p.marks), label: "marks scored" });
  if (g.deadline.wins)
    summary.push({
      value: fmt(g.deadline.wins),
      label: g.deadline.wins === 1 ? "Deadline win" : "Deadline wins",
    });
  if (ff.games)
    summary.push({
      value: `${ff.best}/45`,
      label: ff.bestS !== null ? `Forty-Five · ${clock(ff.bestS)}` : "best Forty-Five",
    });
  if (fl.bestDaily)
    summary.push({
      value: `${fl.bestDaily.correct}/${fl.bestDaily.total}`,
      label: `Flags sprint · ${clock(fl.bestDaily.seconds)}`,
    });
  if (p.streak >= MIN.streak) summary.push({ value: `${p.streak}`, label: "day streak" });
  if (d.won.year >= MIN.won) summary.push({ value: fmt(d.won.year), label: "marks won back" });
  if (pers)
    summary.push({
      value: pers.name.replace(/^The /, ""),
      label: "study personality",
    });
  // Two tiles or fewer look bare: the "more to unlock" card ends the story instead.
  if (summary.length >= 3)
    cards.push({
      id: "summary",
      theme: T.ink,
      layout: "stats",
      eyebrow: `${y} · Wrapped`,
      title: d.top[0] ? `Top topic: ${d.top[0].name}` : "That's a wrap.",
      stats: summary.slice(0, 6),
      foot: "Find your lost marks. Win them back. diplomahub.org",
    });

  return cards;
}
