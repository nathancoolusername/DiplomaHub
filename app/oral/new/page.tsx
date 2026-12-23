import type { Metadata } from "next";
import { requireSignedIn } from "@/components/oral/signed-in";
import { pageLede, pageTitle } from "@/components/design/kit";
import { OralPage } from "@/components/oral/pages";
import { getUserSubjects } from "@/lib/data";
import { likelyOral } from "@/lib/oral/langs";
import { NewOral } from "@/components/oral/NewOral";

export const metadata: Metadata = { title: "Set up your oral", robots: { index: false } };

export default async function NewOralPage() {
  await requireSignedIn("/oral/new");
  return (
    <OralPage back={{ href: "/oral", label: "Mock orals" }}>
      <header className="flex flex-col gap-sm">
        <h1 className={pageTitle}>Put your oral on the table</h1>
        <p className={pageLede}>Bring your own, or borrow texts and pictures you haven&apos;t prepared: good training for the questions. Check with your teacher what you may practise before the real one.</p>
      </header>
      <NewOral likely={likelyOral((await getUserSubjects()).map((x) => ({ id: x.subject.id, level: x.level })))} />
    </OralPage>
  );
}
