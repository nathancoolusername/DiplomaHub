import type { Metadata } from "next";
import Link from "next/link";
import { Paper } from "@/components/design/Paper";
import { h2, md, press } from "@/components/design/kit";
import { readUnsubscribeToken } from "@/lib/email/unsubscribe";
import { unsubscribeAction } from "./actions";

export const metadata: Metadata = { title: "Emails", robots: { index: false }, referrer: "no-referrer" };

// "Stop these emails" in an email's footer. Works without logging in. Opening
// the page changes nothing (mail scanners open every link): the button does.
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ token?: string; done?: string; failed?: string }> }) {
  const { token, done, failed } = await searchParams;
  const valid = !!readUnsubscribeToken(token);
  return (
    <div className="w-full px-md py-14 md:py-20">
      <Paper raised className="pr-lg md:pr-xl py-xl flex flex-col gap-lg w-full max-w-[30rem] mx-auto">
        {done ? (
          <>
            <h1 className={h2}>Done. No more study emails.</h1>
            <p className="text-body-md text-on-surface-variant">You&apos;ll still get emails about your account, like a password reset.</p>
          </>
        ) : valid && !failed ? (
          <>
            <h1 className={h2}>Stop study emails?</h1>
            <p className="text-body-md text-on-surface-variant">These are the ones about unfinished sets and exams coming up. Emails about your account, like a password reset, still come.</p>
            <form action={unsubscribeAction}>
              <input type="hidden" name="token" value={token} />
              <button type="submit" className={`${press} ${md} cursor-pointer`}>
                Stop them
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 className={h2}>{failed ? "That didn't work." : "This link isn't complete."}</h1>
            <p className="text-body-md text-on-surface-variant">
              Switch &quot;Study emails&quot; off under{" "}
              <Link href="/reminders" className="font-semibold text-primary hover:underline">
                Notifications
              </Link>
              , or write to info@diplomahub.org and we&apos;ll do it.
            </p>
          </>
        )}
      </Paper>
    </div>
  );
}
