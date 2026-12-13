import Link from "next/link";
import { Ticket } from "lucide-react";
import { links } from "@/lib/practice/links";
import { pressQuiet, sm } from "@/components/design/kit";

/** The way to /codes from Practice and the Hub: redeem a code, see the ones you've shared. */
export function CodesLink({ className = "" }: { className?: string }) {
  return (
    <Link
      href={links.codes()}
      className={`${pressQuiet} ${sm} ${className}`}
    >
      <Ticket size={16} aria-hidden="true" />
      Codes
    </Link>
  );
}
