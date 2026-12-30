import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { approvalNeeded, chargeReminder } from "@/lib/email/billing-copy";
import { renderStudyEmail, studyEmail, type StudyEmailInput, type StudyEmailKind } from "@/lib/email/study-copy";

export const metadata: Metadata = { title: "Emails (demo)", robots: { index: false } };

const base: StudyEmailInput = { name: "Maya", setUp: true, unfinished: null, weakest: null, session: { label: "May 2027", days: 111 }, freeReview: false };
const weakest = { subjectId: "physics", subject: "Physics", code: "A.1", topic: "Kinematics" };
const SAMPLES: { title: string; kind: StudyEmailKind; input: StudyEmailInput }[] = [
  { title: "Next day · never set up", kind: "next-day", input: { ...base, name: "", setUp: false } },
  { title: "Next day · left a set open", kind: "next-day", input: { ...base, unfinished: { setId: "00000000-0000-0000-0000-000000000000", title: "First look: Physics" } } },
  { title: "Next day · weakest topic", kind: "next-day", input: { ...base, weakest } },
  { title: "Next day · set up, no questions yet", kind: "next-day", input: base },
  { title: "January · DP2 with a free review", kind: "back-to-school", input: { ...base, weakest, freeReview: true } },
  { title: "January · DP1", kind: "back-to-school", input: { ...base, session: { label: "May 2028", days: 475 } } },
];

const reminder = { name: "Maya", amount: "€9.99", months: null, method: "Visa ·· 4242", chargeDay: "4 January", cancelBy: "3 January" };
const approval = { name: "Maya", amount: "€9.99", method: "Visa ·· 4242", declined: false, approveBy: "6 January" };
const BILLING = [
  { title: "Payment coming · monthly", mail: chargeReminder(reminder).email },
  { title: "Payment coming · until exams, no name or card details", mail: chargeReminder({ ...reminder, name: "", amount: "€39.96", months: 5, method: null }).email },
  { title: "Payment · the bank wants approval", mail: approvalNeeded(approval).email },
  { title: "Payment · declined", mail: approvalNeeded({ ...approval, declined: true }).email },
];

// Dev-only: every version of the emails with made-up students. Sends nothing.
export default function EmailsDemo() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <div className="max-w-[1200px] mx-auto px-md py-10 grid md:grid-cols-2 gap-xl">
      {[...BILLING.map((b) => ({ ...b, unsubscribeUrl: null })), ...SAMPLES.map((s) => ({ title: s.title, mail: studyEmail(s.kind, s.input), unsubscribeUrl: "https://www.diplomahub.org/unsubscribe" }))].map((s) => {
        const mail = s.mail;
        return (
          <section key={s.title} className="flex flex-col gap-xs">
            <h2 className="text-body-lg font-semibold text-on-surface">{s.title}</h2>
            <p className="text-label-md text-on-surface-variant">Subject: {mail.subject}</p>
            <iframe title={s.title} srcDoc={renderStudyEmail(mail, { origin: "https://www.diplomahub.org", unsubscribeUrl: s.unsubscribeUrl }).html} className="w-full h-[560px] rounded-xl border border-outline-variant bg-white" />
          </section>
        );
      })}
    </div>
  );
}
