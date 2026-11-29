import type { ReactNode } from "react";

// Building blocks for the legal pages (terms, privacy policy), so the text
// reads like text in the source.

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-lg max-w-[800px] mx-auto px-margin py-[60px]">
      <h1 className="font-serif text-headline-lg font-bold">{title}</h1>
      <p className="text-on-surface-variant text-body-lg">{updated}</p>
      {children}
    </div>
  );
}

export function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="flex flex-col gap-sm scroll-mt-24">
      <h2 className="font-bold text-headline-md">{title}</h2>
      {children}
    </section>
  );
}

export function Sub({ children }: { children: ReactNode }) {
  return <h3 className="font-bold text-body-lg mt-xs">{children}</h3>;
}

export function P({ children, bold = false }: { children: ReactNode; bold?: boolean }) {
  return <p className={`text-body-md${bold ? " font-bold" : ""}`}>{children}</p>;
}

export function UL({ children }: { children: ReactNode }) {
  return <ul className="list-disc pl-lg flex flex-col gap-xs text-body-md">{children}</ul>;
}

export function OL({ children }: { children: ReactNode }) {
  return <ol className="list-decimal pl-lg flex flex-col gap-xs text-body-md">{children}</ol>;
}

export function B({ children }: { children: ReactNode }) {
  return <span className="font-bold">{children}</span>;
}

export function Mail() {
  return (
    <a href="mailto:info@diplomahub.org" className="text-primary hover:underline">
      info@diplomahub.org
    </a>
  );
}

export function Box({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-outline-variant bg-surface-container-low p-md flex flex-col gap-sm">{children}</div>;
}
