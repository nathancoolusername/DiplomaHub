import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, FileText, ListChecks, MessageCircle } from "lucide-react";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { getProStatus } from "@/lib/data";
import { DiplomaBroMark } from "@/components/shared/bro/DiplomaBroIcon";
import { MakeItYours } from "@/components/pro/MakeItYours";
import { finishJoin } from "@/lib/stripe/join";
import { campaignEndLabel } from "@/lib/campaign";

export const metadata: Metadata = { title: "Welcome to DiplomaPro", robots: { index: false } };

// Right after saving a card (or paying) on /pro/join: one short, skippable screen with
// the three things worth trying first. Skip (or any card) leaves for good.

const FIRST = [
  { Icon: MessageCircle, title: "Say hi to Bro", text: "Tell it your next test. It plans the week around it.", href: "/bro", cta: "Open Bro" },
  { Icon: FileText, title: "Review a draft", text: "Upload your IA, EE or TOK and get marks per criterion.", href: "/review/new", cta: "Upload a draft" },
  { Icon: ListChecks, title: "Get a set built for you", text: "Ask Bro for “10 questions on my weakest topic, exam level”.", href: "/bro", cta: "Build a set" },
];

export default async function ProWelcomePage({ searchParams }: { searchParams: Promise<{ paid?: string }> }) {
  if (!(await getCurrentUserId())) redirect("/login?next=/pro");
  const status = await getProStatus().catch(() => null);
  if (!status?.isPro) {
    // Paid a second ago and not switched on yet (the page's own call failed): do it here, and only then.
    const { paid } = await searchParams;
    const uid = await getCurrentUserId();
    const r = paid && uid ? await finishJoin(paid, uid).catch(() => "processing" as const) : null;
    redirect(r === "joined" ? "/pro" : r === "processing" ? "/pro?payment=processing" : "/pro");
  }
  // On the launch trial nothing has been charged yet; otherwise they just paid.
  const onTrial = status.plan === "trial";

  return (
    <div className="dh-page-bg bg-surface-container-low min-h-[calc(100vh-4rem)]">
    <div className="max-w-[960px] mx-auto px-md md:px-xl py-12 md:py-14 flex flex-col gap-xl">
      <div className="flex justify-end">
        <Link href="/pro" className="text-label-md font-semibold text-on-surface-variant hover:text-on-surface">
          Skip
        </Link>
      </div>

      <header className="flex flex-col items-center text-center gap-md">
        <div className="relative">
          <div className="relative">
            <DiplomaBroMark size={112} state="done" />
          </div>
        </div>
        <span className="inline-flex items-center rounded-full bg-tertiary-container text-on-tertiary-container px-sm py-px text-label-sm font-bold uppercase tracking-wide">
          DiplomaPro
        </span>
        <h1 className="font-serif font-bold text-headline-lg md:text-display-lg text-on-surface">You&apos;re in.</h1>
        <p className="text-body-lg text-on-surface-variant max-w-140">
          Bro is now on every page. {onTrial ? `Nothing is charged until ${campaignEndLabel}, and you can cancel any time before then.` : "Your payment went through, and you have the full limits from now. Your plan is on the DiplomaPro page."}
        </p>
      </header>

      <section aria-labelledby="first-heading" className="flex flex-col gap-md">
        <h2 id="first-heading" className="text-label-md font-bold uppercase tracking-wide text-on-surface-variant text-center">
          Worth trying first
        </h2>
        <ul className="grid gap-md md:grid-cols-3">
          {FIRST.map(({ Icon, title, text, href, cta }) => (
            <li key={title}>
              <Link
                href={href}
                className="group h-full rounded-3xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-sm hover:border-primary transition-colors"
              >
                <span className="w-10 h-10 rounded-xl bg-primary-fixed text-on-primary-fixed flex items-center justify-center" aria-hidden="true">
                  <Icon size={20} />
                </span>
                <span className="font-semibold text-on-surface">{title}</span>
                <span className="text-body-md text-on-surface-variant flex-1">{text}</span>
                <span className="inline-flex items-center gap-xs text-label-md font-semibold text-primary">
                  {cta} <ArrowRight size={14} className="transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-col items-center gap-md max-w-[640px] w-full mx-auto">
        <MakeItYours />
        <Link href="/pro" className="inline-flex items-center gap-xs rounded-full bg-primary text-on-primary px-xl py-sm font-bold hover:opacity-90">
          Go to DiplomaPro <ArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>
    </div>
    </div>
  );
}
