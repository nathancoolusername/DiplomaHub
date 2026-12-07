import type { StoryCard } from "@/lib/wrapped";

// One Wrapped card drawn at story size (1080 × 1920). Inline styles and
// flexbox only, so the same markup renders on the page (scaled down) and in
// next/og for the image a student posts to their story.

export const STORY_W = 1080;
export const STORY_H = 1920;

export type StoryFonts = { serif: string; sans: string };

const box = { display: "flex" } as const;
const col = { display: "flex", flexDirection: "column", gap: 40 } as const;

function bigSize(text: string): number {
  const len = text.length;
  if (len <= 4) return 300;
  if (len <= 6) return 230;
  if (len <= 9) return 170;
  if (len <= 14) return 132;
  if (len <= 22) return 108;
  return 88;
}

export function StoryArt({ card, fonts, index, total }: { card: StoryCard; fonts: StoryFonts; index?: number; total?: number }) {
  const { theme } = card;
  return (
    <div
      style={{
        ...box,
        position: "relative",
        flexDirection: "column",
        width: STORY_W,
        height: STORY_H,
        backgroundColor: theme.bg,
        color: theme.fg,
        fontFamily: fonts.sans,
        overflow: "hidden",
        padding: "150px 96px 120px",
      }}
    >
      {/* Soft colour blobs (radial gradients render the same in the browser and in next/og). */}
      <div style={{ position: "absolute", right: -260, top: -220, width: 900, height: 900, borderRadius: 900, backgroundImage: `radial-gradient(circle, ${theme.blob} 0%, ${theme.bg}00 68%)`, opacity: 0.75 }} />
      <div style={{ position: "absolute", left: -300, bottom: 80, width: 760, height: 760, borderRadius: 760, backgroundImage: `radial-gradient(circle, ${theme.blob} 0%, ${theme.bg}00 66%)`, opacity: 0.45 }} />

      <div style={{ ...box, position: "relative", fontSize: 38, fontWeight: 700, letterSpacing: 8, textTransform: "uppercase", opacity: 0.8 }}>{card.eyebrow}</div>

      <div style={{ ...box, position: "relative", flexDirection: "column", flexGrow: 1, justifyContent: "center", gap: 40 }}>
        {Body({ card, fonts })}
      </div>

      {card.foot ? <div style={{ ...box, position: "relative", fontSize: 44, lineHeight: 1.3, opacity: 0.85, marginBottom: 56 }}>{card.foot}</div> : null}

      <div style={{ ...box, position: "relative", justifyContent: "space-between", alignItems: "center", fontSize: 30, fontWeight: 700, letterSpacing: 6, textTransform: "uppercase", opacity: 0.6 }}>
        <div style={box}>DiplomaHub Wrapped</div>
        {index !== undefined && total ? <div style={box}>{`${index + 1} / ${total}`}</div> : null}
      </div>
    </div>
  );
}

function Body({ card, fonts }: { card: StoryCard; fonts: StoryFonts }) {
  const { theme } = card;
  const serif = { fontFamily: fonts.serif, fontWeight: 900 } as const;

  switch (card.layout) {
    case "title":
      return (
        <div style={col}>
          <div style={{ ...box, ...serif, fontSize: bigSize(card.big) > 132 ? 150 : 128, lineHeight: 1.02 }}>{card.big}</div>
          <div style={{ ...box, ...serif, fontSize: 200, lineHeight: 1, color: theme.accent }}>{card.line}</div>
          <div style={{ ...box, fontSize: 46, opacity: 0.85, marginTop: 20 }}>Tap through your year.</div>
        </div>
      );
    case "big":
      return (
        <div style={col}>
          <div style={{ ...box, ...serif, fontSize: bigSize(card.big), lineHeight: bigSize(card.big) >= 170 ? 0.95 : 1.1, color: theme.accent }}>{card.big}</div>
          <div style={{ ...box, fontSize: 76, fontWeight: 800, lineHeight: 1.1 }}>{card.line}</div>
          {card.sub ? <div style={{ ...box, fontSize: 44, lineHeight: 1.35, opacity: 0.85 }}>{card.sub}</div> : null}
        </div>
      );
    case "bars": {
      const max = Math.max(1, ...card.bars);
      return (
        <div style={col}>
          <div style={{ ...box, ...serif, fontSize: bigSize(card.big), lineHeight: 1, color: theme.accent }}>{card.big}</div>
          <div style={{ ...box, fontSize: 50, lineHeight: 1.35, opacity: 0.92 }}>{card.line}</div>
          <div style={{ ...box, flexDirection: "column", gap: 16, marginTop: 30 }}>
            <div style={{ ...box, alignItems: "flex-end", gap: 10, height: 300 }}>
              {card.bars.map((v, h) => (
                <div
                  key={h}
                  style={{
                    ...box,
                    flexGrow: 1,
                    height: Math.max(10, Math.round((v / max) * 300)),
                    borderRadius: 12,
                    backgroundColor: card.lit.includes(h) ? theme.accent : theme.fg,
                    opacity: card.lit.includes(h) || card.lit.length === 0 ? 1 : 0.28,
                  }}
                />
              ))}
            </div>
            <div style={{ ...box, justifyContent: "space-between", fontSize: 30, opacity: 0.7 }}>
              <div style={box}>{card.barLabels[0]}</div>
              <div style={box}>{card.barLabels[1]}</div>
              <div style={box}>{card.barLabels[2]}</div>
            </div>
          </div>
        </div>
      );
    }
    case "list":
      return (
        <div style={col}>
          {card.title ? <div style={{ ...box, ...serif, fontSize: bigSize(card.title) > 108 ? 120 : 96, lineHeight: 1.05, color: theme.accent }}>{card.title}</div> : null}
          <div style={{ ...box, flexDirection: "column", gap: 44, marginTop: card.title ? 20 : 0 }}>
            {card.items.map((it, i) => (
              <div key={i} style={{ ...box, alignItems: "center", gap: 40 }}>
                {card.title ? null : <div style={{ ...box, ...serif, fontSize: 120, lineHeight: 1, width: 100, color: theme.accent }}>{`${i + 1}`}</div>}
                <div style={{ ...box, flexDirection: "column", flexShrink: 1, gap: 6 }}>
                  <div style={{ ...box, fontSize: it.label.length > 22 ? 56 : 66, fontWeight: 800, lineHeight: 1.1 }}>{it.label}</div>
                  {it.sub ? <div style={{ ...box, fontSize: 38, opacity: 0.75 }}>{it.sub}</div> : null}
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    case "stats":
      return (
        <div style={col}>
          <div style={{ ...box, ...serif, fontSize: card.title.length > 26 ? 84 : 104, lineHeight: 1.08 }}>{card.title}</div>
          <div style={{ ...box, flexWrap: "wrap", gap: 28, marginTop: 30 }}>
            {card.stats.map((s, i) => (
              <div
                key={i}
                style={{
                  ...box,
                  flexDirection: "column",
                  width: 430,
                  padding: "40px 40px 44px",
                  borderRadius: 48,
                  backgroundColor: `${theme.fg}1a`,
                  border: `3px solid ${theme.fg}33`,
                  gap: 10,
                }}
              >
                <div style={{ ...box, ...serif, fontSize: s.value.length > 9 ? 58 : s.value.length > 6 ? 76 : 100, lineHeight: 1, color: theme.accent }}>{s.value}</div>
                <div style={{ ...box, fontSize: 36, fontWeight: 600, opacity: 0.85 }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      );
  }
}
