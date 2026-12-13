import type { ReactNode } from "react";
import { card, lift } from "./kit";

/**
 * A sheet of exam paper: a card with the red margin line down the left. The
 * `margin` slot sits left of the line (a question number, a pen mark);
 * `raised` gives it the soft lift for the one card a section is about.
 */
export function Paper({
  children,
  margin,
  raised = false,
  className = "",
  as: Tag = "div",
  id,
  "aria-labelledby": labelledBy,
}: {
  children: ReactNode;
  margin?: ReactNode;
  raised?: boolean;
  className?: string;
  as?: "div" | "section" | "article" | "figure" | "li";
  id?: string;
  "aria-labelledby"?: string;
}) {
  return (
    <Tag id={id} aria-labelledby={labelledBy} className={`${card} ${raised ? lift : ""} relative pl-14 ${className}`}>
      <span className="absolute top-0 bottom-0 left-10 w-px bg-margin" aria-hidden="true" />
      {margin && <div className="absolute left-0 top-lg w-10 flex flex-col items-center gap-0.5">{margin}</div>}
      {children}
    </Tag>
  );
}
