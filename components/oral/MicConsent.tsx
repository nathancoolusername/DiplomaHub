import { quiet, solid } from "./ui";

/** Once, before they first speak. The button is the agreement (saved with its version, lib/oral/consent.ts), so its words say so. */
export function MicConsent({ bro = false, onAgree, onType, onBack }: { bro?: boolean; onAgree: () => void; onType: () => void; onBack: () => void }) {
  const points = [
    ["Nothing is recorded.", "Your voice goes to Deepgram (EU servers), which turns it into text."],
    ["The text goes to Anthropic", bro ? "for Bro's answers. It's saved with your chats until you delete it." : "for the examiner's questions and your feedback. It's saved for you until you delete it."],
    ["Under 16?", "A parent or guardian has to agree too."],
  ];
  return (
    <main className="oral-in min-h-full flex flex-col items-center justify-center gap-lg px-md py-xl text-center">
      <h1 className="text-[clamp(1.8rem,4.5vw,2.75rem)] leading-[1.1] font-semibold tracking-[-0.03em] text-balance">{bro ? "Can Bro hear you?" : "Can your examiner hear you?"}</h1>
      <ul className="max-w-[29rem] flex flex-col gap-md text-body-lg text-[#c9ccd6] text-pretty">
        {points.map(([a, b]) => (
          <li key={a}>
            <span className="font-semibold text-[#f3ead8]">{a}</span> {b}
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap justify-center gap-sm">
        <button type="button" autoFocus className={solid} onClick={onAgree}>
          I agree, use my microphone
        </button>
        <button type="button" className={quiet} onClick={onType}>
          Type instead
        </button>
      </div>
      <p className="text-label-md text-[#a7adbd]">
        We only ask once, for mock orals and for talking to Bro. You can take it back on the mock orals page.{" "}
        <a href="/legal/privacy-policy#oral" target="_blank" className="underline hover:text-white">
          Privacy policy
        </a>
      </p>
      <button type="button" className="text-label-md text-[#a7adbd] hover:text-white cursor-pointer" onClick={onBack}>
        Back
      </button>
    </main>
  );
}
