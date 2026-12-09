import { Quote } from "lucide-react";
import { Avatar } from "@/components/avatar";
import { getTestimonialAvatars } from "@/lib/data/supabase/testimonials";
import { TESTIMONIALS, type Testimonial } from "./testimonial-quotes";

// Student quotes on /pro: one large featured card and the rest beside it.
// Placeholders show only in development, so the section disappears in
// production until there are real quotes.

const visible = (): Testimonial[] => TESTIMONIALS.filter((t) => !t.placeholder || process.env.NODE_ENV !== "production");

export function hasTestimonials(): boolean {
  return visible().length > 0;
}

export async function Testimonials() {
  const list = visible();
  if (list.length === 0) return null;
  // Their current profile pictures; on an error the cards just show initials.
  const avatars = await getTestimonialAvatars(list.flatMap((t) => (t.userId ? [t.userId] : []))).catch(() => new Map<string, string>());
  const pic = (t: Testimonial) => (t.userId ? (avatars.get(t.userId) ?? null) : null);
  const featured = list.find((t) => t.featured) ?? list[0];
  const rest = list.filter((t) => t !== featured);

  return (
    <section className="flex flex-col gap-lg" aria-labelledby="testimonials-heading">
      <div className="flex flex-col gap-xs items-center text-center">
        <span className="text-label-md font-bold uppercase tracking-wide text-primary">From students using it</span>
        <h2 id="testimonials-heading" className="font-serif font-bold text-headline-lg text-on-surface">
          Don&apos;t take our word for it
        </h2>
      </div>
      <div className={`grid gap-md ${rest.length ? "lg:grid-cols-[1.2fr_1fr]" : ""}`}>
        <figure className="relative overflow-hidden rounded-3xl bg-primary text-on-primary p-lg md:p-xl flex flex-col gap-lg justify-between">
          <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-on-primary/10 blur-2xl" aria-hidden="true" />
          <Quote size={40} className="relative opacity-40" aria-hidden="true" />
          <div className="relative flex flex-col gap-md">
            {featured.highlight && <p className="font-serif font-bold text-headline-md">{featured.highlight}</p>}
            <blockquote className="text-body-lg opacity-95">&ldquo;{featured.quote}&rdquo;</blockquote>
          </div>
          <Who t={featured} src={pic(featured)} inverse />
        </figure>
        {rest.length > 0 && (
          <div className="grid gap-md content-start">
            {rest.map((t) => (
              <figure key={t.name + t.quote} className="rounded-3xl bg-surface-container-lowest border border-outline-variant p-lg flex flex-col gap-md">
                {t.highlight && <p className="font-semibold text-on-surface">{t.highlight}</p>}
                <blockquote className="text-body-md text-on-surface-variant">&ldquo;{t.quote}&rdquo;</blockquote>
                <Who t={t} src={pic(t)} />
              </figure>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function Who({ t, src, inverse = false }: { t: Testimonial; src: string | null; inverse?: boolean }) {
  return (
    <figcaption className="relative flex items-center gap-sm">
      {src ? (
        <Avatar src={src} name="" size={44} className={inverse ? "ring-2 ring-on-primary/40" : "ring-2 ring-outline-variant"} />
      ) : (
        <span
          className={`w-11 h-11 shrink-0 rounded-full flex items-center justify-center font-bold ${inverse ? "bg-on-primary text-primary" : "bg-primary-fixed text-on-primary-fixed"}`}
          aria-hidden="true"
        >
          {t.name.charAt(0).toUpperCase()}
        </span>
      )}
      <span className="flex flex-col">
        <span className="font-semibold">{t.name}</span>
        {t.detail && <span className={`text-label-md ${inverse ? "opacity-80" : "text-on-surface-variant"}`}>{t.detail}</span>}
      </span>
    </figcaption>
  );
}
