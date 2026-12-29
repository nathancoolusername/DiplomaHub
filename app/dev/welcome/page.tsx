import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { WelcomeFlow, type WelcomeProps } from "@/components/welcome/WelcomeFlow";
import { allSubjects, classTopics } from "@/lib/catalog";

export const metadata: Metadata = { title: "Welcome (demo)", robots: { index: false } };

// Dev-only: the new-student screens without signing in. Saves nothing.
//   /dev/welcome                a new account (name and year asked)
//   ?year=DP2                   name and year known already
//   ?at=levels|test|ready|topic       open on a later screen, with six subjects (&eight=1 for eight)
//   ?only=1                     came for something else: just name and year
//   ?wait=1                    as over Home: can look around first
//   ?name=…  ?next=/review      their name; where they were going
export default async function WelcomeDemo({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (process.env.NODE_ENV === "production") notFound();
  const p = await searchParams;
  const filled = p.at === "ready" || p.at === "topic" || p.at === "test" || p.at === "levels";
  return (
    <WelcomeFlow
      demo
      name={p.name ?? "Maya"}
      askName={!p.year}
      askCode
      canWait={!!p.wait}
      year={p.year ?? null}
      setup={!p.only}
      next={p.next ?? null}
      startAt={p.at as WelcomeProps["startAt"]}
      sessions={[
        { id: "may-2027", label: "May 2027", firstExamDate: "2027-04-26" },
        { id: "nov-2027", label: "November 2027", firstExamDate: "2027-10-25" },
        { id: "may-2028", label: "May 2028", firstExamDate: "2028-04-24" },
        { id: "nov-2028", label: "November 2028", firstExamDate: "2028-10-23" },
      ]}
      savedSessionId={null}
      userId="demo"
      initialSubjects={
        filled
          ? [
              { subjectId: "math_aa", level: "HL" },
              { subjectId: "physics", level: "HL" },
              { subjectId: "chemistry", level: "HL" },
              { subjectId: "english_a_langlit", level: "SL" },
              { subjectId: "economics", level: "SL" },
              { subjectId: "french_b", level: "SL" },
              ...(p.eight ? [{ subjectId: "biology", level: "SL" as const }, { subjectId: "custom:latin", level: "SL" as const, name: "Latin" }] : []),
            ]
          : []
      }
      catalog={allSubjects()}
      topics={Object.fromEntries(allSubjects().map((s) => [s.id, classTopics(s.id)]))}
      practiceIds={["math_aa", "math_ai", "physics", "chemistry", "biology", "economics", "business", "geography", "cs", "ess", "english_a_langlit"]}
    />
  );
}
