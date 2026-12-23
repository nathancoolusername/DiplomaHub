import "./oral.css";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { DiplomaBroMark } from "@/components/shared/bro/DiplomaBroIcon";

/** The way into mock orals from Home and the coursework page: a corner of the oral room. */
export function OralCard({ isPro, className = "" }: { isPro: boolean; className?: string }) {
  return (
    <Link href="/oral" className={`oral-table group px-lg py-md flex items-center gap-md transition-transform hover:-translate-y-px ${className}`}>
      <span className="shrink-0" aria-hidden="true">
        <DiplomaBroMark size={44} />
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-semibold">Sit a mock oral</span>
        <span className="block text-label-md text-[#c3c7d3]">
          {isPro ? "Language A or B, questions on what you said, marked on every criterion." : "Language A or B, out loud, with an examiner who asks questions. Your first warm-up is free."}
        </span>
      </span>
      <ChevronRight size={18} className="text-[#a7adbd] group-hover:text-white" aria-hidden="true" />
    </Link>
  );
}
