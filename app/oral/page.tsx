import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getCurrentUserId } from "@/app/lib/get-current-user";
import { md, pageLede, pageTitle, press } from "@/components/design/kit";
import { TakeBackConsent } from "@/components/oral/buttons";
import { OralPanel } from "@/components/oral/OralPanel";
import { allowanceText, NotOn, OralPage } from "@/components/oral/pages";
import { NewOral } from "@/components/oral/NewOral";
import { getUserSubjects, getViewer } from "@/lib/data";
import { getOralAllowance, getOrals, hasOralConsent, OralsNotReadyError, pagePictures } from "@/lib/data/supabase/orals";
import { getOralOffer } from "@/lib/oral/offer";
import { likelyOral } from "@/lib/oral/langs";
import { links } from "@/lib/practice/links";
import { OralList, ReadyMade, SignedOut } from "./parts";

export const metadata: Metadata = {
  title: "Mock individual oral for IB Language A and B",
  description: "Sit your IB individual oral out loud in English, French, Spanish or German, Language A or B. Add your texts or a picture, answer an examiner who listened, and get it marked on every criterion.",
  alternates: { canonical: "/oral" },
};

export default async function OralsPage() {
  const uid = await getCurrentUserId();
  if (!uid) return <SignedOut />;

  let orals, allowance, consented, viewer, subjects;
  try {
    [orals, allowance, consented, viewer, subjects] = await Promise.all([getOrals(), getOralAllowance(), hasOralConsent(), getViewer(), getUserSubjects()]);
  } catch (e) {
    if (e instanceof OralsNotReadyError) return <NotOn />;
    throw e;
  }
  const latest = orals[0];
  const likely = likelyOral(subjects.map((x) => ({ id: x.subject.id, level: x.level })));

  if (!latest)
    return (
      <OralPage>
        <header className="flex flex-col gap-sm">
          <h1 className={pageTitle}>Put your oral on the table</h1>
          <p className={pageLede}>Take a photo of your texts, or of a picture for Language B, and you&apos;re ready to talk. An examiner listens, asks questions and marks it.</p>
          <p className="text-label-md text-on-surface-variant">{allowanceText(allowance)}. Check with your teacher what you may practise before the real one.</p>
        </header>
        <NewOral likely={likely} />
        {consented && <TakeBackConsent />}
      </OralPage>
    );

  return (
    <OralPage>
      <header className="flex flex-wrap items-end justify-between gap-md">
        <h1 className={pageTitle}>Mock orals</h1>
        <Link href="/oral/new" className={`${press} ${md}`}>
          <Plus size={18} aria-hidden="true" /> New oral
        </Link>
      </header>
      <OralPanel oral={latest} name={viewer.firstName || "there"} consented={consented} allowance={allowance} plans={links.plans()} offer={await getOralOffer(uid, allowance.isPro)} pictures={await pagePictures(latest)} open={`/oral/${latest.id}`} />

      <OralList orals={orals} />
      <div className="pt-md">
        <ReadyMade canUse lang={likely.lang} />
      </div>
      {consented && <TakeBackConsent />}
    </OralPage>
  );
}
