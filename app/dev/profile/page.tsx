import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Resource } from "@/app/lib/types";
import { EditProfile } from "@/components/profile/EditProfile";
import { ProfileView } from "@/components/profile/ProfileView";
import { allSubjects, subjectById } from "@/lib/catalog";
import type { ProfileRecord } from "@/lib/data";
import type { UserSubject } from "@/lib/data/types";

export const metadata: Metadata = { title: "Profile (demo)", robots: { index: false } };

// Dev-only: profiles and Edit profile with made-up students.
//   /dev/profile                a student who practises and plays, seen by others
//   ?self=1                     the same, seen by themselves
//   ?who=new | author | hidden  nothing yet; shares a lot; hidden from leaderboards
//   ?edit=1                     Edit profile (&pro=1, &unconfirmed=1, &year=MYP)
export default async function ProfileDemo({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = await searchParams;

  if (p.edit) {
    const core: [string, "HL" | "SL"][] = [["math_aa", "HL"], ["physics", "HL"], ["chemistry", "HL"], ["english_a_langlit", "SL"], ["economics", "SL"], ["french_b", "SL"]];
    return (
      <EditProfile
        demo
        userId="demo"
        name="Maya"
        photo={null}
        colour="#2c6e4f"
        year={(p.year as "DP2" | undefined) ?? "DP2"}
        email="maya@example.com"
        emailConfirmed={!p.unconfirmed}
        sessions={[
          { id: "may-2027", label: "May 2027", firstExamDate: "2027-04-26" },
          { id: "nov-2027", label: "November 2027", firstExamDate: "2027-10-25" },
          { id: "may-2028", label: "May 2028", firstExamDate: "2028-04-24" },
          { id: "nov-2028", label: "November 2028", firstExamDate: "2028-10-23" },
        ]}
        sessionId="may-2027"
        subjects={p.who === "new" ? [] : core.flatMap(([id, level]): UserSubject[] => { const subject = subjectById(id); return subject ? [{ subject, level, levelSet: true, isCore: true }] : []; })}
        catalog={allSubjects()}
        practiceIds={null}
        hidden={false}
        pro={p.pro ? { badgeHidden: false, until: "You have Pro until 4 January 2027." } : null}
      />
    );
  }

  const none: ProfileRecord = { streak: 0, gameStreaks: { fortyFive: 0, flags: 0 }, practicePoints: 0, flags: null, fortyFive: null, deadline: { games: 0, wins: 0, bestStreak: 0 }, shareUses: 0 };
  const author = p.who === "author";
  const empty = p.who === "new" || p.who === "hidden";
  const name = author ? "Sample Author" : "Maya";
  const resource = (i: number, title: string) =>
    ({
      id: `demo-${i}`, title, description: "Two sides of A4 with the definitions, the standard diagrams and where marks are lost.", subject_tag: "Economics", level_tag: "HL", type_tag: "Notes",
      download_count: 120 + i, like_count: 8 + i, created_at: "2026-10-02T10:00:00Z", author_id: "demo", file_url: null, link_url: null, published: true,
      author: { display_name: name, is_pro: true, ib_year: "DP2", avatar_url: null },
    }) as unknown as Resource;
  return (
    <ProfileView
      user={{ id: "demo", display_name: p.name ?? name, avatar_url: "", bio: null, ib_year: p.who === "new" ? null : "DP2", points: author ? 2140 : 0, is_pro: author, created_at: "2026-10-02T10:00:00Z", hide_from_leaderboard: p.who === "hidden" }}
      self={!!p.self}
      record={empty ? none : { streak: 12, gameStreaks: { fortyFive: 4, flags: 6 }, practicePoints: 348, flags: { correct: 171, total: 195, seconds: 402 }, fortyFive: { games: 14, average: 37.6 }, deadline: { games: 9, wins: 4, bestStreak: 2 }, shareUses: author ? 31 : 0 }}
      rank={author ? 3 : null}
      downloads={author ? 4312 : 0}
      likes={author ? 96 : 0}
      ambassador={author ? { school: null, country: null } : null}
      resources={author ? ["Market failure in one page", "Elasticities: every diagram", "Paper 1 (b) answers that scored 15", "Macro policies compared", "Development: the case studies", "Trade and tariffs", "Exchange rates"].map((t, i) => resource(i, t)) : []}
      articles={[]}
      comments={author ? [{ id: "c1", user_id: "demo", resource_id: "demo-1", article_id: null, content: "The second diagram helped, thanks.", created_at: "2026-12-10T10:00:00Z", resource: { title: "Elasticities: every diagram" }, article: null }] : []}
      drafts={[]}
      saved={p.self && author ? { resources: [resource(9, "Physics data booklet, annotated")], articles: [] } : null}
    />
  );
}
