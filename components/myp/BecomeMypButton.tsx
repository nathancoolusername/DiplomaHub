"use client";

import { useState } from "react";
import { becomeMypStudent } from "@/app/lib/actions/myp";
import { md, press } from "@/components/design/kit";
import { Spinner } from "@/components/spinner";

/** Signed-in students who aren't MYP yet: switch their year to MYP and open their MYP page. */
export function BecomeMypButton() {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <div className="flex flex-col gap-xs items-center lg:items-start">
      <button
        type="button"
        disabled={saving}
        onClick={async () => {
          setSaving(true);
          setError(null);
          const res = await becomeMypStudent();
          setSaving(false);
          if (!res.success) return setError(res.error);
          // A full load, so the nav bar picks up the MYP link too.
          window.location.assign("/myp");
        }}
        className={`${press} ${md}`}
      >
        {saving && <Spinner size={14} />} I&apos;m in the MYP
      </button>
      {error && <p className="text-label-md text-error">{error}</p>}
    </div>
  );
}
