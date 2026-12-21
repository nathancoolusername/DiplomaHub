import { getTestimonialAvatars } from "@/lib/data/supabase/testimonials";
import { QuoteLine } from "./QuoteLine";
import { TESTIMONIALS } from "./testimonial-quotes";

/** The student quotes with their current profile pictures (homepage, /pro, /review); on an error, initials. */
export async function Testimonials() {
  const avatars = await getTestimonialAvatars(TESTIMONIALS.flatMap((t) => (t.userId ? [t.userId] : []))).catch(() => new Map<string, string>());
  return <QuoteLine avatars={avatars} />;
}
