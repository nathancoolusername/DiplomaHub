import Link from "next/link";
import { ChevronRight } from "lucide-react";

// These labels are page-level "where am I" nav, not document headings — a
// real heading for the page follows elsewhere in the markup.
export function Breadcrumb({
  parentLabel,
  parentHref,
  currentLabel,
  currentClassName = "text-on-surface",
}: {
  parentLabel: string;
  parentHref: string;
  currentLabel: string | null;
  currentClassName?: string;
}) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-row gap-xs items-center text-label-lg font-semibold">
      <Link href={parentHref} className="text-on-surface-variant hover:text-primary transition-colors">
        {parentLabel}
      </Link>
      <ChevronRight size={16} className="text-on-surface-variant" aria-hidden="true" />
      <span className={currentClassName}>{currentLabel}</span>
    </nav>
  );
}
