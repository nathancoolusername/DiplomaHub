"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { OralAllowance } from "@/lib/data/supabase/orals";
import type { OralOffer } from "@/lib/oral/offer";
import type { OralKind, OralSetup } from "@/lib/oral/types";
import { OralRoom } from "./OralRoom";
import { quiet, solid } from "./ui";

/** The two ways in, and the room itself once one is chosen. */
export function SitOral({ id, setup, pictures, consented, allowance, plans, offer }: { offer: OralOffer | null; pictures: string[][]; id: string; setup: OralSetup; consented: boolean; allowance: OralAllowance; plans: string }) {
  const router = useRouter();
  const [kind, setKind] = useState<OralKind | null>(null);
  const can = (k: OralKind) => allowance[k].cap === null || (allowance[k].left ?? 0) > 0;
  if (kind)
    return (
      <OralRoom
        setup={setup}
        kind={kind}
        pictures={pictures}
        offer={offer}
        oral={{ id, consented }}
        onLeave={() => {
          setKind(null);
          router.refresh();
        }}
      />
    );
  return (
    <div className="flex flex-wrap items-center gap-sm">
      {can("full") ? (
        <button type="button" className={solid} onClick={() => setKind("full")}>
          Sit the full oral
        </button>
      ) : allowance.isPro ? (
        <button type="button" className={solid} disabled>
          No full orals left this month
        </button>
      ) : (
        <Link href={plans} className={solid}>
          Full orals come with DiplomaPro
        </Link>
      )}
      {can("warmup") && (
        <button type="button" className={quiet} onClick={() => setKind("warmup")}>
          {allowance.isPro ? "2-minute warm-up" : "Try a free 2-minute warm-up"}
        </button>
      )}
    </div>
  );
}
