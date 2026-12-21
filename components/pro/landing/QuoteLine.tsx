import "./quotes.css";
import { QuoteCard } from "./QuoteCard";
import { TESTIMONIALS } from "./testimonial-quotes";

/**
 * The student quotes as one line of cards that drifts right to left on a loop.
 * It stops under the pointer or a finger; with reduced motion it stands still
 * and scrolls by hand. `avatars` (user id → picture) comes from Testimonials.
 * Narrow spots use QuoteSlider instead, which shows one whole card at a time.
 */
export function QuoteLine({ avatars }: { avatars?: Map<string, string> }) {
  const list = TESTIMONIALS.filter((t) => !t.placeholder);
  if (list.length === 0) return null;
  return (
    <div className="quotes" role="group" aria-label="What students say" data-no-rise>
      <div className="quotes-track">
        {/* The second copy follows the first, so the loop has no gap. */}
        {[0, 1].map((copy) => (
          <ul key={copy} className="quotes-copy" aria-hidden={copy === 1 || undefined}>
            {list.map((t) => (
              <li key={t.name}>
                <QuoteCard t={t} src={t.userId ? avatars?.get(t.userId) : undefined} className="w-[17.5rem] md:w-[20rem]" />
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}
