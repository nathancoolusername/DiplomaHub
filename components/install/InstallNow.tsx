"use client";

import { useState } from "react";
import { CheckCircle2, Download } from "lucide-react";
import { canInstall, promptInstall, useInstallApp } from "@/components/install-app";
import { press } from "@/components/design/kit";
import { InstallSteps } from "./InstallSteps";

/** The /app page's own button: Install where the browser offers it, the steps for this device elsewhere. */
export function InstallNow() {
  const install = useInstallApp();
  const [steps, setSteps] = useState(false);
  if (install.kind === "installed")
    return (
      <p className="mt-sm inline-flex items-center gap-xs text-body-md font-semibold text-primary">
        <CheckCircle2 size={18} aria-hidden="true" /> You&apos;re using the app.
      </p>
    );
  if (!canInstall(install.kind)) return null;
  return (
    <div className="mt-sm flex flex-col gap-sm items-start">
      <button
        type="button"
        onClick={() => (install.kind === "prompt" ? void promptInstall() : setSteps((v) => !v))}
        className={`${press} px-lg py-sm text-body-md cursor-pointer`}
      >
        <Download size={18} aria-hidden="true" />
        {install.kind === "prompt" ? "Install DiplomaHub" : install.kind === "mac" ? "Add to your Dock" : "Add to your home screen"}
      </button>
      {steps && <InstallSteps kind={install.kind} className="rounded-xl border border-outline-variant bg-surface-container-lowest p-md" />}
    </div>
  );
}
