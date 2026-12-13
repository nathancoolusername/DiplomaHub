"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { UserRound, X } from "lucide-react";
import { dismissHintAction } from "@/app/onboarding/actions";
import { PROFILE_TIP_ID } from "@/lib/ambassador-tips";

/** /ambassador: the optional "make your profile yours" tip (casual name and photo), until they hide it. */
export function ProfileTip({ demo = false }: { demo?: boolean }) {
  const [hidden, setHidden] = useState(false);
  const [, start] = useTransition();
  if (hidden) return null;
  return (
    <section className="relative rounded-xl bg-surface-container-lowest border border-dashed border-outline-variant p-lg pr-12 flex flex-wrap items-center gap-md" aria-labelledby="profile-tip-heading">
      <span className="w-10 h-10 shrink-0 rounded-[50%] bg-surface-container text-primary flex items-center justify-center" aria-hidden="true">
        <UserRound size={18} />
      </span>
      <div className="flex-1 min-w-[14rem] flex flex-col gap-0.5">
        <h2 id="profile-tip-heading" className="font-semibold text-on-surface">
          Make your profile yours <span className="font-normal text-on-surface-variant">(optional)</span>
        </h2>
        <p className="text-body-md text-on-surface-variant">
          Your name and picture are what students see on the ambassadors page. A casual name (your first name is plenty) and a picture you like (it doesn&apos;t
          have to be you) help people at your school spot you. Totally up to you.
        </p>
      </div>
      <Link href="/profile/edit" className="text-label-lg font-semibold text-primary hover:underline">
        Edit profile →
      </Link>
      <button
        type="button"
        aria-label="Hide this tip"
        title="Hide"
        className="absolute top-sm right-sm p-1 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container cursor-pointer"
        onClick={() => {
          setHidden(true);
          if (!demo) start(() => dismissHintAction(PROFILE_TIP_ID).catch(() => {}));
        }}
      >
        <X size={16} />
      </button>
    </section>
  );
}
