import { getTestimonialAvatars } from "@/lib/data/supabase/testimonials";
import { QuoteLine } from "./QuoteLine";
import { QuoteSlider } from "./QuoteSlider";
import { TESTIMONIALS } from "./testimonial-quotes";

/** The student quotes with their current profile pictures (homepage, /pro, /review); on an error, initials. */
export async function Testimonials() {
  const avatars = await getTestimonialAvatars(TESTIMONIALS.flatMap((t) => (t.userId ? [t.userId] : []))).catch(() => new Map<string, string>());
  return (
    <>
      <div className="hidden md:block min-w-0">
        <QuoteLine avatars={avatars} />
      </div>
      {/* On a phone the moving line shows half a card at a time: one whole card instead. */}
      <div className="md:hidden min-w-0">
        <QuoteSlider avatars={avatars} />
      </div>
    </>
  );
}
