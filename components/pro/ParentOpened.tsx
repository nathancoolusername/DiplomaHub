"use client";

import { useEffect } from "react";
import { trackPro } from "@/lib/pro-events";

/** Counts a parent opening the link. In the browser, so WhatsApp's link previews don't count. */
export function ParentOpened({ plan }: { plan: string | null }) {
  useEffect(() => trackPro("parent_open", plan, true), [plan]);
  return null;
}
