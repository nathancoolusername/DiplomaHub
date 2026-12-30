import type { PushMessage } from "../push/copy";
import type { StudyEmail } from "./study-copy";

// The two messages about the launch campaign's charge: "your payment is
// coming" and "your payment needs you". No server imports, so /dev/emails and
// the tests can build them too. "The saved card", never "your card": it may
// be a parent's.

export type ReminderInput = {
  name: string;
  /** "€9.99": today's price for their plan. The final one can still change with the counter. */
  amount: string;
  /** Months an until-your-exams payment covers, or null for monthly. */
  months: number | null;
  /** "Visa ·· 4242", "PayPal", or null when Stripe can't say. */
  method: string | null;
  /** "4 January", and the last day to cancel: "3 January". */
  chargeDay: string;
  cancelBy: string;
};

export type ApprovalInput = {
  name: string;
  amount: string;
  method: string | null;
  /** The bank said no (or something else failed), rather than asking for approval. */
  declined: boolean;
  /** "6 January" */
  approveBy: string;
};

export type BillingMessage = { email: StudyEmail; push: PushMessage };

const from = (method: string | null) => method ?? "the saved card";

export function chargeReminder(i: ReminderInput): BillingMessage {
  const what = i.months ? `one payment for ${i.months} month${i.months === 1 ? "" : "s"}, until your exams are over. It doesn't renew.` : "the first month, then the same each month until you cancel.";
  return {
    email: {
      subject: `Your DiplomaPro payment is on ${i.chargeDay}`,
      preview: `${i.amount} at today's price. Cancel by ${i.cancelBy} and you pay nothing.`,
      heading: `Your free trial ends on ${i.chargeDay}${i.name ? `, ${i.name}` : ""}`,
      paragraphs: [
        `That day we charge ${from(i.method)}. At today's price it's ${i.amount}: ${what}`,
        "Want to keep DiplomaPro? There's nothing to do.",
        `Don't want it? Cancel on your Pro page by 23:59 UTC on ${i.cancelBy}, and you pay nothing.`,
      ],
      button: { label: "See my plan", path: "/pro" },
    },
    push: { title: `DiplomaPro payment on ${i.chargeDay}`, body: `${i.amount} at today's price. Cancel by ${i.cancelBy} and you pay nothing.`, url: "/pro", tag: "pro-charge" },
  };
}

export function approvalNeeded(i: ApprovalInput): BillingMessage {
  const subject = i.declined ? "Your DiplomaPro payment didn't go through" : "Your bank wants you to approve your DiplomaPro payment";
  return {
    email: {
      subject,
      preview: `Sort it out by ${i.approveBy} to keep DiplomaPro.`,
      heading: `${i.declined ? "Your payment didn't go through" : "Your payment needs your approval"}${i.name ? `, ${i.name}` : ""}`,
      paragraphs: [
        i.declined ? `We tried to charge ${i.amount} to ${from(i.method)}, and it was declined. You can try again or use another card.` : `We tried to charge ${i.amount} to ${from(i.method)}. The bank wants you to approve it first.`,
        `Do it on your Pro page by 23:59 UTC on ${i.approveBy}. After that we cancel the payment: DiplomaPro stops, and you aren't charged.`,
        "If it's a parent's card, do it together: the bank may send the code to them.",
      ],
      button: { label: i.declined ? "Fix my payment" : "Approve my payment", path: "/pro" },
    },
    push: { title: i.declined ? "Your payment didn't go through" : "Approve your DiplomaPro payment", body: `${i.amount}. Sort it out by ${i.approveBy} to keep DiplomaPro.`, url: "/pro", tag: "pro-approval" },
  };
}
