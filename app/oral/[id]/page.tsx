import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { hand } from "@/components/home/marked/pen";
import { Paper } from "@/components/design/Paper";
import { card, h2, h3 } from "@/components/design/kit";
import { DeleteOral } from "@/components/oral/buttons";
import { OralPanel } from "@/components/oral/OralPanel";
import { NotOn, OralPage, sittingName, sittingState } from "@/components/oral/pages";
import { requireSignedIn } from "@/components/oral/signed-in";
import { getViewer } from "@/lib/data";
import { getOral, getOralAllowance, hasOralConsent, OralsNotReadyError, pagePictures } from "@/lib/data/supabase/orals";
import { getOralOffer } from "@/lib/oral/offer";
import { isB } from "@/lib/oral/types";
import { links } from "@/lib/practice/links";

export const metadata: Metadata = { title: "Your oral", robots: { index: false } };

export default async function OralDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireSignedIn(`/oral/${id}`);
  let oral, allowance, consented, viewer;
  try {
    [oral, allowance, consented, viewer] = await Promise.all([getOral(id), getOralAllowance(), hasOralConsent(), getViewer()]);
  } catch (e) {
    if (e instanceof OralsNotReadyError) return <NotOn />;
    throw e;
  }
  if (!oral) notFound();
  const { extracts, outline } = oral;
  const [pictures, offer] = await Promise.all([pagePictures(oral), getOralOffer(viewer.id, allowance.isPro)]);

  return (
    <OralPage back={{ href: "/oral", label: "Mock orals" }}>
      <OralPanel oral={oral} name={viewer.firstName || "there"} consented={consented} allowance={allowance} plans={links.plans()} offer={offer} pictures={pictures} heading="h1" />

      {oral.sittings.length > 0 && (
        <section className="flex flex-col gap-md" aria-labelledby="sittings">
          <h2 id="sittings" className={h2}>
            How it&apos;s gone
          </h2>
          <ul className={`${card} divide-y divide-outline-variant overflow-hidden`}>
            {oral.sittings.map((s) => (
              <li key={s.id}>
                <Link href={`/oral/feedback/${s.id}`} className="flex items-center justify-between gap-md px-lg py-md hover:bg-surface-container-low">
                  <span className="text-body-md font-semibold text-on-surface">{sittingName(s)}</span>
                  <span className={s.report ? `${hand} text-pen text-[2rem] leading-none tabular-nums` : "text-label-md text-on-surface-variant"}>{sittingState(s)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="flex flex-col gap-md" aria-labelledby="texts">
        <div className="flex flex-wrap items-baseline justify-between gap-md">
          <h2 id="texts" className={h2}>
            On the table
          </h2>
          <Link href={`/oral/${id}/edit`} className="text-label-lg font-semibold text-primary hover:underline">
            {isB(oral.course) ? "Edit" : "Edit texts and outline"}
          </Link>
        </div>
        <div className={`grid gap-md items-start ${extracts.length > 1 ? "md:grid-cols-2" : ""}`}>
          {extracts.map((e, i) => (
            <article key={i} className={`${card} p-lg flex flex-col gap-xs min-w-0`}>
              <h3 className={h3}>{e.title}</h3>
              <p className="text-label-md text-on-surface-variant">{[e.by, e.wider].filter(Boolean).join(". ")}</p>
              {pictures[i].length > 0 && (
                <span className="pt-sm flex gap-sm">
                  {pictures[i].map((src, k) => (
                    <a key={src} href={src} target="_blank" rel="noreferrer" className="block">
                      {/* eslint-disable-next-line @next/next/no-img-element -- the student's own page, from a private address */}
                      <img src={src} alt={oral.course === "b_sl" ? e.title : `Your page ${k + 1}`} className={`${oral.course === "b_sl" ? "max-h-[22rem]" : "h-28"} w-auto rounded border border-outline-variant`} />
                    </a>
                  ))}
                </span>
              )}
              {(oral.course !== "b_sl" || !pictures[i].length) && <p className="pt-sm text-body-md leading-relaxed text-on-surface whitespace-pre-line break-words">{e.text}</p>}
            </article>
          ))}
        </div>
        {outline.length > 0 && (
          <Paper as="section" className="py-lg pr-lg">
            <h3 className={h3}>{isB(oral.course) ? "Notes" : "Outline"}</h3>
            <ul className={`${hand} pt-sm text-[1.4rem] leading-snug text-on-surface`}>
              {outline.map((o, i) => (
                <li key={i}>{o}</li>
              ))}
            </ul>
          </Paper>
        )}
      </section>
      <DeleteOral id={id} />
    </OralPage>
  );
}
