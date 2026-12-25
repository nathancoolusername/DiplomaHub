import { ImageResponse } from "next/og";

// What a link to DiplomaHub shows in a message (WhatsApp, iMessage, Instagram):
// the homepage's headline and a marked question. Used by every page without
// an image of its own.

export const alt = "DiplomaHub: Find your lost marks. Win them back.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const INK = "#0c1222";
const PEN = "#e0483a";
const LINE = "#d9dee8";

export default function Image() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", background: "#fafafb", color: INK, padding: "60px 70px", gap: 50, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%", width: 620 }}>
          <div style={{ display: "flex", fontSize: 38, fontWeight: 700 }}>
            Diploma<span style={{ color: "#002c98" }}>Hub</span>
          </div>
          <div style={{ display: "flex", flexDirection: "column", fontSize: 88, fontWeight: 700, lineHeight: 1.08, letterSpacing: "-0.035em" }}>
            <div style={{ display: "flex" }}>Find your</div>
            <div style={{ display: "flex", position: "relative" }}>
              lost marks.
              <svg width="452" height="118" viewBox="0 0 200 60" preserveAspectRatio="none" style={{ position: "absolute", left: -22, top: -8 }}>
                <path d="M14 33 C 12 14, 72 6, 112 8 C 160 10, 194 18, 190 33 C 186 49, 128 56, 90 54 C 46 52, 8 46, 12 30 C 14 22, 32 15, 54 12" fill="none" stroke={PEN} strokeWidth="1.6" strokeLinecap="round" />
              </svg>
            </div>
            <div style={{ display: "flex", color: "#7b8496" }}>Win them back.</div>
          </div>
          <div style={{ display: "flex", fontSize: 27, color: "#4a5366" }}>Free IB practice, marked like the markscheme</div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", position: "relative", width: 390, height: 440, borderRadius: 18, border: `2px solid ${LINE}`, background: "#ffffff", padding: "34px 30px 34px 92px", transform: "rotate(3deg)", boxShadow: "0 24px 50px rgba(12,18,34,0.14)" }}>
          <div style={{ display: "flex", position: "absolute", left: 68, top: 0, bottom: 0, width: 2, background: "#f0a9a2" }} />
          <div style={{ display: "flex", fontSize: 24, color: "#5b6475" }}>Maths AA · Calculus</div>
          {[230, 200, 236, 150].map((w, i) => (
            <div key={i} style={{ display: "flex", width: w, height: 14, borderRadius: 7, background: "#e6e9f0", marginTop: i === 0 ? 34 : 22 }} />
          ))}
          <div style={{ display: "flex", flexDirection: "column", marginTop: 40, gap: 14, fontSize: 30, fontWeight: 700 }}>
            {[["M1", true], ["A1", true], ["A1", false]].map(([code, got], i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 18, color: got ? INK : PEN }}>
                {code as string}
                <svg width="34" height="34" viewBox="0 0 40 40">
                  <path d={got ? "M7 22 L16 31 L34 8" : "M10 10 L30 30 M30 10 L10 30"} fill="none" stroke={PEN} strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
            ))}
          </div>
          <div style={{ display: "flex", position: "absolute", right: 34, bottom: 40, fontSize: 64, fontWeight: 700, color: PEN, transform: "rotate(-6deg)" }}>2/3</div>
        </div>
      </div>
    ),
    size,
  );
}
