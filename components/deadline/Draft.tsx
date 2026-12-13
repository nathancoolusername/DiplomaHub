import "./draft.css";

// The Draft: Deadline's mascot, the sheet of exam paper the players pass round.
// It sits with whoever holds the draft, and its face follows the game:
//   · mood (from the clock, set on the table by PromptClock as data-mood):
//     calm → worried → panic; "excited" while a new prompt is revealed
//   · reactions (an answer or a miss, keyed so each one replays): happy,
//     star (a +5 or better), dizzy (a miss). They show for 1.5 s, then the mood returns.
// It stays still unless something happens (deadpan, not cute: the players are
// 16–19). Every face is drawn here; draft.css shows the right one. Decorative.

export type DraftReaction = { key: string; kind: "happy" | "star" | "dizzy" } | null;

const INK = "#1d2b4f";

function Star({ x, y }: { x: number; y: number }) {
  const pts = Array.from({ length: 10 }, (_, i) => {
    const r = i % 2 ? 1.9 : 4.4;
    const a = (Math.PI / 5) * i - Math.PI / 2;
    return `${(x + r * Math.cos(a)).toFixed(2)},${(y + r * Math.sin(a)).toFixed(2)}`;
  }).join(" ");
  return <polygon points={pts} fill="#d4a017" stroke={INK} strokeWidth="1" strokeLinejoin="round" />;
}


const FACES = {
  calm: (
    <>
      <circle cx="25" cy="34" r="2.6" fill={INK} />
      <circle cx="39" cy="34" r="2.6" fill={INK} />
      <path d="M27 42 Q32 45.5 37 42" />
    </>
  ),
  worried: (
    <>
      <path d="M21 30 L27.5 27.5 M43 30 L36.5 27.5" />
      <circle cx="25" cy="34.5" r="2.6" fill={INK} />
      <circle cx="39" cy="34.5" r="2.6" fill={INK} />
      <path d="M25.5 44 q1.6 -2 3.2 0 q1.6 2 3.2 0 q1.6 -2 3.2 0 q1.6 2 3.2 0" />
    </>
  ),
  panic: (
    <>
      <path d="M20.5 27.5 L27 25 M43.5 27.5 L37 25" />
      <circle cx="25" cy="34" r="4.6" fill="#fff" />
      <circle cx="39" cy="34" r="4.6" fill="#fff" />
      <circle cx="25" cy="34" r="1.5" fill={INK} stroke="none" />
      <circle cx="39" cy="34" r="1.5" fill={INK} stroke="none" />
      <ellipse cx="32" cy="45" rx="3.2" ry="4" fill={INK} />
      <path className="df-sweat" d="M49 21 q3.2 4.4 0 6.4 q-3.2 -2 0 -6.4 z" fill="#7cc4f2" strokeWidth="1.2" />
    </>
  ),
  excited: (
    <>
      <path d="M21 27.5 Q25 25 28.5 27.5 M35.5 27.5 Q39 25 43 27.5" />
      <circle cx="25" cy="34" r="3.1" fill={INK} />
      <circle cx="39" cy="34" r="3.1" fill={INK} />
      <path d="M26 41 Q32 49 38 41 Z" fill={INK} />
    </>
  ),
  happy: (
    <>
      <path d="M21.5 35.5 L25 31.5 L28.5 35.5 M35.5 35.5 L39 31.5 L42.5 35.5" />
      <path d="M25.5 40.5 Q32 50 38.5 40.5 Z" fill={INK} />
    </>
  ),
  star: (
    <>
      <Star x={25} y={33.5} />
      <Star x={39} y={33.5} />
      <path d="M25.5 40.5 Q32 50 38.5 40.5 Z" fill={INK} />
    </>
  ),
  party: (
    <>
      <Star x={25} y={33.5} />
      <Star x={39} y={33.5} />
      <path d="M25.5 40.5 Q32 50 38.5 40.5 Z" fill={INK} />
    </>
  ),
  dizzy: (
    <>
      <path d="M22 31 L28 37 M28 31 L22 37 M36 31 L42 37 M42 31 L36 37" />
      <path d="M26 45 q2 -2.5 4 0 q2 2.5 4 0 q2 -2.5 4 0" />
    </>
  ),
};

/** A mood of its own, away from the table (the lobby, the end screen). At the table, the clock sets it. */
export type DraftMood = "calm" | "party" | "worried";

export function Draft({ reaction = null, mood, size = 56, className = "" }: { reaction?: DraftReaction; mood?: DraftMood; size?: number; className?: string }) {
  const body = (
    <span className={`dl-draft inline-block ${className}`} style={{ width: size, height: size * 1.19 }} aria-hidden="true">
      <svg viewBox="-4 0 72 76" width="100%" height="100%" fill="none" stroke={INK} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" overflow="visible">
        <ellipse className="df-shadow" cx="30" cy="73" rx="18" ry="2.6" fill="#000" stroke="none" opacity="0.18" />
        <g className="df-body">
        <g key={reaction?.key ?? "still"} className={`df-act ${reaction ? `df-do-${reaction.kind}` : ""}`}>
          {/* Arms: down, or up in a panic or a celebration. */}
          <g className="df-arms-down" strokeWidth="2.5">
            <path d="M6 44 q-6 3 -6.5 9" />
            <path d="M54 44 q6 3 6.5 9" />
          </g>
          <g className="df-arms-up" strokeWidth="2.5">
            <path d="M6 40 q-7 -3 -8 -11" />
            <path d="M54 40 q7 -3 8 -11" />
          </g>
          {/* The sheet: folded corner, red margin, ruled lines. */}
          <path d="M10 6 H40 L54 20 V64 Q54 68 50 68 H10 Q6 68 6 64 V10 Q6 6 10 6 Z" fill="#fffdf6" strokeWidth="2.5" />
          <path d="M40 6 V16 Q40 20 44 20 H54" fill="#e9e3d3" strokeWidth="2.5" />
          <line x1="14" y1="8.5" x2="14" y2="66" stroke="#e05a4f" strokeWidth="1.4" opacity="0.7" />
          <path d="M17 54 H49 M17 60 H49" stroke="#b9c6e4" strokeWidth="1.2" />
          <g className="df-moods" data-hide={reaction ? "true" : undefined}>
            {(["calm", "worried", "panic", "excited", "party"] as const).map((m) => (
              <g key={m} className={`df-face df-${m}`}>{FACES[m]}</g>
            ))}
          </g>
          {reaction && <g className={`df-react df-${reaction.kind}`}>{FACES[reaction.kind]}</g>}
        </g>
        </g>
      </svg>
    </span>
  );
  return mood ? <span data-mood={mood} className="inline-block">{body}</span> : body;
}

