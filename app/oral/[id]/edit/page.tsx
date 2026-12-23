import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageTitle } from "@/components/design/kit";
import { NotOn, OralPage } from "@/components/oral/pages";
import { SetupForm } from "@/components/oral/SetupForm";
import { requireSignedIn } from "@/components/oral/signed-in";
import { getOral, OralsNotReadyError, pagePictures } from "@/lib/data/supabase/orals";

export const metadata: Metadata = { title: "Edit your oral", robots: { index: false } };

export default async function EditOralPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireSignedIn(`/oral/${id}/edit`);
  const oral = await getOral(id).catch((e) => {
    if (e instanceof OralsNotReadyError) return undefined;
    throw e;
  });
  if (oral === undefined) return <NotOn />;
  if (!oral) notFound();
  return (
    <OralPage back={{ href: `/oral/${id}`, label: "Back to this oral" }}>
      <h1 className={pageTitle}>Edit your oral</h1>
      <SetupForm id={id} start={oral} pictures={await pagePictures(oral)} />
    </OralPage>
  );
}
