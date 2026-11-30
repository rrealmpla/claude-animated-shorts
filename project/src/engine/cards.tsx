// On-screen title cards (the "1 HOUR LATER" timestamps of a what-if short). HTML over the 3D canvas, so they stay
// razor sharp at any render scale. Font: Inter Black, bundled in public/fonts (OFL), loaded before the first frame.
// Position: ~18 % from the top, below TikTok / Reels / Shorts' top bar; never in the bottom 30 % (captions + buttons).
import React, { useEffect, useState } from "react";
import { AbsoluteFill, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";

export type Card = { f: number; text: string; hold?: number; sub?: string };

let fontP: Promise<void> | null = null;
const loadFont = () => fontP ??= new FontFace("CardFont", `url(${staticFile("fonts/Inter-Black.otf")})`, { weight: "900" })
  .load().then((ff) => { (document.fonts as unknown as { add: (f: FontFace) => void }).add(ff); }).catch((e) => console.warn("card font", e));

/** pop in (5 f, overshoot), hold, pop out (4 f). hold defaults to 66 f (2.2 s) */
export const CardOverlay: React.FC<{ cards: Card[] }> = ({ cards }) => {
  const f = useCurrentFrame();
  const [ready, setReady] = useState(false);
  const [h] = useState(() => delayRender("card font"));
  useEffect(() => { loadFont().then(() => { setReady(true); continueRender(h); }); }, [h]);
  if (!ready) return null;
  const c = cards.find((c) => f >= c.f && f < c.f + (c.hold ?? 66) + 4);
  if (!c) return null;
  const k = f - c.f, hold = c.hold ?? 66;
  const pop = [0.55, 1.12, 1.18, 1.04, 0.98][k] ?? 1;
  const out = k >= hold ? 1 - (k - hold + 1) / 5 : 1;
  const s = (k < 5 ? pop : 1) * (0.6 + 0.4 * out), rot = k < 5 ? [-6, -3, -1.5, -0.5, 0][k] : 0;
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      <div style={{ position: "absolute", top: "15%", width: "100%", textAlign: "center", transform: `scale(${s}) rotate(${rot}deg)`, opacity: out }}>
        <div style={{
          display: "inline-block", fontFamily: "CardFont, sans-serif", fontWeight: 900, fontSize: 112, lineHeight: 1.0, letterSpacing: 1,
          color: "#ffffff", WebkitTextStroke: "26px #141018", paintOrder: "stroke fill", padding: "0 40px",
          filter: "drop-shadow(0 10px 0 rgba(20,16,24,0.55))",
        }}>{c.text}</div>
        {c.sub && <div style={{ marginTop: 18, fontFamily: "CardFont, sans-serif", fontSize: 54, color: "#ffd23f", WebkitTextStroke: "16px #141018", paintOrder: "stroke fill" }}>{c.sub}</div>}
      </div>
    </AbsoluteFill>
  );
};
