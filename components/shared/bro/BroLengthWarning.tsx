import { BRO_MAX_MESSAGE, isBroMessageTooLong } from "@/lib/bro/limits";

/** Under Bro's input when a message is over the limit. The text is never cut: the student decides what to split off. */
export function BroLengthWarning({ text, className = "" }: { text: string; className?: string }) {
  const length = text.trim().length;
  return (
    // Always in the page, so screen readers announce the warning when it appears.
    <div role="status" className={isBroMessageTooLong(text) ? `text-label-md text-error ${className}` : "sr-only"}>
      {isBroMessageTooLong(text) &&
        `Too long for one message: ${length.toLocaleString("en")} of ${BRO_MAX_MESSAGE.toLocaleString("en")} characters. Nothing was cut. Send it in smaller parts.`}
    </div>
  );
}
