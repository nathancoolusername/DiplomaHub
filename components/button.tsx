import type { ReactNode } from "react";
import { press } from "./design/kit";

/** The main button (the design kit's navy press button). */
export default function Button({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <button className={`${press} gap-sm px-lg py-sm cursor-pointer ${className}`}>{children}</button>;
}
