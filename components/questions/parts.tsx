import type { ReactNode } from "react";
import Link from "next/link";
import { h2, md, press } from "@/components/design/kit";
import { JsonLd } from "@/components/JsonLd";

// Small pieces the /questions pages share.

export type Crumb = { name: string; href: string };

/** Where this page sits: links above the title, and the same trail for Google. */
export function Crumbs({ trail }: { trail: Crumb[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-label-md text-on-surface-variant">
      <ol className="flex flex-wrap gap-xs">
        {trail.map((c, i) => (
          <li key={c.href} className="flex gap-xs">
            {i > 0 && <span aria-hidden="true">/</span>}
            {i < trail.length - 1 ? (
              <Link href={c.href} className="hover:text-primary hover:underline">
                {c.name}
              </Link>
            ) : (
              <span aria-current="page">{c.name}</span>
            )}
          </li>
        ))}
      </ol>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: trail.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.name, item: `https://www.diplomahub.org${c.href}` })),
        }}
      />
    </nav>
  );
}

export function SignUpBand({ title, body }: { title: string; body: string }) {
  return (
    <section className="px-md py-20 bg-surface-container-low">
      <div className="max-w-180 mx-auto flex flex-col items-center text-center gap-md">
        <h2 className={h2}>{title}</h2>
        <p className="text-body-lg text-on-surface-variant">{body}</p>
        <Link href="/signup" className={`${press} ${md}`}>
          Start practising free
        </Link>
        <p className="text-label-md text-on-surface-variant">
          Already have an account?{" "}
          <Link href="/login?next=/practice" className="font-semibold text-primary hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </section>
  );
}

export const Disclaimer = () => (
  <p className="text-label-sm text-on-surface-variant">Written for DiplomaHub in the style of IB papers. Not affiliated with the IB.</p>
);

/** Everything the player above shows, written out: for search engines, printing, and anyone who'd rather read. */
export function Fold({ label, children }: { label: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="cursor-pointer text-label-lg font-semibold text-primary hover:underline">{label}</summary>
      <div className="pt-lg flex flex-col gap-xl">{children}</div>
    </details>
  );
}
