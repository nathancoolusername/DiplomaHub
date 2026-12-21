import { Avatar } from "@/components/avatar";
import type { Testimonial } from "./testimonial-quotes";

/** One student's quote (QuoteLine, QuoteSlider). Without a picture, their initial. */
export function QuoteCard({ t, src, className = "" }: { t: Testimonial; src?: string; className?: string }) {
  return (
    <figure className={`h-full rounded-xl bg-surface-container-lowest border border-outline-variant p-md md:p-lg flex flex-col justify-between gap-md text-left ${className}`}>
      <blockquote className="text-body-md text-on-surface">&ldquo;{t.quote}&rdquo;</blockquote>
      <figcaption className="flex items-center gap-sm">
        {src ? (
          <Avatar src={src} name="" size={36} className="ring-2 ring-outline-variant" />
        ) : (
          <span className="w-9 h-9 shrink-0 rounded-full flex items-center justify-center font-bold bg-primary-fixed text-on-primary-fixed" aria-hidden="true">
            {t.name.charAt(0).toUpperCase()}
          </span>
        )}
        <span className="flex flex-col min-w-0">
          <span className="font-semibold text-on-surface">{t.name}</span>
          {t.detail && <span className="text-label-md text-on-surface-variant">{t.detail}</span>}
        </span>
      </figcaption>
    </figure>
  );
}
