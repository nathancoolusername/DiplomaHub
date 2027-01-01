import { BRO_VOICE_MINUTES, FREE_BRO_TASTE, ORAL_CAPS, PRO_ORALS_PER_MONTH, PRO_PHOTO_MARKS_PER_MONTH, PRO_REVIEWS_PER_MONTH, PRO_TYPED_MARKS_PER_MONTH } from "@/lib/plans";

// What DiplomaHub has, for Bro. He explains, opens and recommends pages from
// this list and nothing else, so a new page or feature goes in here in the same
// change (scripts/bro/test-site-guide.mts fails when a page is missing).
// It's part of his cached prompt: plain facts, no dates, no prices.

export type SitePage = {
  path: string;
  name: string;
  /** What it's for and how it works, as Bro would explain it. */
  about: string;
  /** What DiplomaPro adds, when it does. */
  pro?: string;
};

const pro = ORAL_CAPS.pro;

export const SITE: SitePage[] = [
  { path: "/", name: "Home", about: "Their desk: today's plan, countdown to the next test or final exams, how much of the Diploma is done (a percentage), one suggestion (a few days after losing marks on a topic, it offers 3 questions to win them back), streak, sticky notes. Over the winter break it snows there: snow piles up on the cards, they can brush it off with the cursor or a finger, and the snowflake button at the bottom left turns it off." },
  { path: "/hub", name: "Hub", about: "Their calendar: tests, mocks, deadlines, study blocks, a study timer. \"Sets\" keeps items together (a mock timetable, a revision plan) and can be shared as a code. \"Share a set\" sends a date range as a code, Import brings in a school calendar (.ics), and a calendar feed shows the Hub in Google or Apple Calendar." },
  { path: "/practice", name: "Practice", about: "IB-style questions with full markschemes, one page per subject with a strength map (how strong each subtopic is). \"Build your set\" picks subtopics, question type, number, difficulty and, under \"More options\", paper, calculator, an exam-pace timer, and screen or paper; the switch \"Include exam-style mixed questions\" adds long questions that start from the ticked topics and bring in others, in subjects that have them. In a set, keys 1 to 4 answer a multiple-choice question, options can be crossed out, a wrong answer shows its explanation by itself, and \"Report a problem\" under any question tells the team about a mistake in it. \"Full mock paper\" builds a timed paper (Paper 1, 2, ...) with the sections and marks of the real one at their level, on the whole syllabus or only on the topics they tick; for Geography Paper 1 they pick their options (2 at SL, 3 at HL). Without Pro they mark their own written answers against the markscheme after a set, then the results page shows where the marks went, explains each lost mark, and one tap (\"3 questions on ...\") opens 3 more on that topic; \"Try similar questions\" gives a new question for each one they lost marks on; \"Redo the same\" repeats the exact ones. The streak card gives 3 quick questions in one subject a day: it asks whether they want an old topic or a new one, and old ones stay within the topics they ticked as done in class, which they can change there. The question bank is free without limits.", pro: "Bro builds sets and full mock papers when asked, and explains any question. You also mark their essays and written answers, so they never pick their own marks: \"Grade with Bro\" under a short answer marks it on the spot, and everything typed, essays included, is marked by itself when they finish the set (" + PRO_TYPED_MARKS_PER_MONTH + " sets a month). Essays get a mark for each criterion and a comment; the marks are an estimate. Done on paper? The camera button under a written question (\"Mark it from a photo\") marks that answer on the spot, or they photograph all their pages on the marking page after finishing. Bro reads the handwriting and marks it, with a note on every lost mark: " + PRO_PHOTO_MARKS_PER_MONTH + " sets a month, as many photos of a set as they need." },
  { path: "/practice/sets", name: "My sets", about: "Every set they've saved, and past attempts." },
  { path: "/oral", name: "Mock orals", about: `The individual oral for Language A and Language B, out loud, in English, French, Spanish or German. They add their texts (or a picture for Language B) by photo or PDF, or start from a ready-made one, then talk to an examiner who listens, asks questions back and marks every criterion with written feedback. A full oral is the real 15 minutes; a warm-up is 2 minutes of talking and 2 of questions, with no marks. Free: ${ORAL_CAPS.free.warmup} warm-up.`, pro: `${PRO_ORALS_PER_MONTH} full orals and ${pro.warmup} warm-ups a month.` },
  { path: "/oral/new", name: "New oral", about: "Sets up another oral: their own texts or picture, or one of our ready-made ones to practise on." },
  { path: "/review", name: "Coursework", about: "They upload a PDF draft of an IA, the extended essay or a TOK essay and get it marked against the IB criteria, with comments on the page and what to fix first. Each new draft shows what improved. The first review is free, and friends who join earn more.", pro: `${PRO_REVIEWS_PER_MONTH} reviews a month, and they can ask you about any comment.` },
  { path: "/review/new", name: "New coursework", about: "Starts a review for a new IA, EE or TOK essay." },
  { path: "/progress", name: "Progress", about: "Test results they log (grade, marks or %), a grade chart per subject, their practice score per week, and grade boundaries (their school's if they set them)." },
  { path: "/resources", name: "Resources", about: "Notes, exemplars, guides and templates shared by IB students." },
  { path: "/resources/upload", name: "Share a resource", about: "Uploads their own notes or exemplar for others." },
  { path: "/articles", name: "Articles", about: "Guides and student experiences from across the IB." },
  { path: "/games", name: "Games", about: "All the games, for a break." },
  { path: "/forty-five", name: "Forty-Five", about: "The daily IB word puzzle: 16 words, 4 hidden groups. A good warm-up. Has its own streak." },
  { path: "/forty-five/archive", name: "Forty-Five archive", about: "Every past puzzle." },
  { path: "/flags", name: "Flags", about: "Name flags against the clock: 20 a day, or all 197. Has its own streak." },
  { path: "/play/deadline", name: "Deadline", about: "A fast typing party game with friends: rarer answers score more, last one in wins." },
  { path: "/questions", name: "Free questions", about: "A few questions per topic with their markschemes, in 12 subjects, open to anyone without an account: the page to send a friend who wants to try DiplomaHub. Signed in, Practice has the whole bank." },
  { path: "/room", name: "Rooms", about: "Live with 2 to 20 friends or a whole class: practise the same questions at the same time, mark each other's answers, or play a game. They open a room and send its code." },
  { path: "/squads", name: "Squads", about: "A standing group of friends: a weekly board, sets and resources shared with each other, test dates, and notes on each other's desks. They make one and send the invite link." },
  { path: "/leaderboard", name: "Leaderboard", about: "Practice points for the week and all time, and the games' best scores." },
  { path: "/codes", name: "Codes", about: "Use a code a friend sent (a practice set, a Hub item or a whole plan), or see the ones they've shared. 3 friends who join earn a week of DiplomaPro." },
  { path: "/bro", name: "Bro, full page", about: "This chat on a full page, with their past chats.", pro: `You. They open you with Cmd or Ctrl K anywhere, and can talk to you out loud: Space in the empty box, or the sound button, ${BRO_VOICE_MINUTES} minutes a month. A call goes on while they move around the site. Without Pro: ${FREE_BRO_TASTE} messages a day about the practice question on screen.` },
  { path: "/bro/memory", name: "What Bro remembers", about: "Where they see, edit and delete your memory." },
  { path: "/reminders", name: "Notifications", about: "Turns reminders on for this phone or computer (their browser asks them, so they tap it themselves) and picks which kinds." },
  { path: "/app", name: "Get the app", about: "Puts DiplomaHub on their phone's home screen or their computer. Free, no app store." },
  { path: "/profile/edit", name: "Edit profile", about: "Name, picture and what's public. Password and email are here too." },
  { path: "/pro", name: "DiplomaPro", about: "What Pro has, today's price, joining, and their plan (changing or cancelling it).", pro: "Everything marked Pro in this list, plus Midnight and the backgrounds." },
  { path: "/myp", name: "MYP", about: "For students still in the MYP: a Personal Project countdown and resources." },
  { path: "/feedback", name: "Feedback", about: "Sends an idea or a problem to the person who makes DiplomaHub." },
  { path: "/roadmap", name: "Roadmap", about: "What's being built next." },
  { path: "/ambassadors", name: "Ambassadors", about: "Students who help others find DiplomaHub, and how to apply." },
  { path: "/about", name: "About", about: "Who makes DiplomaHub and why." },
];

/** The newest and best things here, most important first: what Bro leads with when someone asks about DiplomaHub. Keep it to about five, and swap one out when something bigger ships. */
export const HIGHLIGHTS = [
  "Mock orals (new): the individual oral out loud with an examiner who listens, asks questions back and marks every criterion, on their own texts, in English, French, Spanish or German.",
  "Talking to you out loud (new), anywhere on the site, and you do things for them while they talk: build a set, move a test, change a setting, open a page.",
  "Essays and written answers, marked by you (new): typed ones as soon as they finish a practice set, with a mark for each essay criterion. Or they do questions on paper, photograph the pages, and you read the handwriting, with a note on every lost mark. The camera button under any written question marks that one on the spot; or they finish the set and photograph all the pages at once. Timed sets and essays: after finishing.",
  "Coursework reviews: an IA, EE or TOK draft marked against the IB criteria, with comments on the page.",
  "Practice: IB-style questions with full markschemes for their exact syllabus, free without limits, next to a planner that knows their tests.",
];

export const siteGuide = SITE.map((p) => `- ${p.name} (${p.path}): ${p.about}${p.pro ? ` Pro: ${p.pro}` : ""}`).join("\n");
