import type { ReactNode } from "react";
import Link from "next/link";
import { Paper } from "./Paper";
import { h2 } from "./kit";
import { QuoteSlider } from "@/components/pro/landing/QuoteSlider";

/**
 * Log in, sign up and the password pages: the form on a sheet of exam paper
 * on the right, and on its left what real students say (on phones, under the
 * form). Works in client components: no data fetching here.
 */
export function AuthShell({
  title,
  sub,
  children,
}: {
  title: ReactNode;
  sub?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="w-full px-md py-14 md:py-20">
      <div
        className="max-w-[1000px] mx-auto grid lg:grid-cols-[1fr_minmax(0,30rem)] gap-xl lg:gap-[5rem] items-center justify-center"
      >
        <Paper raised className="pr-lg md:pr-xl py-xl flex flex-col gap-lg w-full max-w-[30rem] mx-auto lg:order-last">
          <div className="flex flex-col gap-xs">
            <h1 className={h2}>{title}</h1>
            {sub && <p className="text-body-md text-on-surface-variant">{sub}</p>}
          </div>
          {children}
        </Paper>

        <aside className="flex flex-col gap-lg min-w-0 w-full max-w-[30rem] mx-auto lg:max-w-none">
          <p className="hidden lg:block text-[2.4rem] leading-[1.1] font-semibold tracking-[-0.03em] text-on-surface text-balance">
            Made by IB students.
            <br />
            <span className="text-on-surface-variant">For IB students.</span>
          </p>
          <QuoteSlider />
          <p className="hidden lg:block text-label-md text-on-surface-variant">
            Free practice, a Hub for every subject, and the library.{" "}
            <Link href="/about" className="font-semibold text-on-surface hover:text-primary">
              Our story →
            </Link>
          </p>
        </aside>
      </div>
    </div>
  );
}

/** A labelled form field, the kit's way. */
export function Field({ label, htmlFor, hint, children }: { label: ReactNode; htmlFor: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={htmlFor} className="text-label-lg font-semibold text-on-surface">
        {label}
      </label>
      {children}
      {hint}
    </div>
  );
}
