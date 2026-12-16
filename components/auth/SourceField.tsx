"use client";

import { useSyncExternalStore } from "react";
import { visitSource } from "@/lib/signup-source";

const never = () => () => {};

/** Hidden field: how this visit started, saved only if an account is made (lib/signup-source.ts). */
export function SourceField() {
  const src = useSyncExternalStore(never, visitSource, () => "");
  return src ? <input type="hidden" name="src" value={src} /> : null;
}
