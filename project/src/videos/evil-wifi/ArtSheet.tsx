// Debug only: every Evil Wi-Fi drawing on one 2D sheet (no WebGL, renders in about a second).
import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";
import { Pen, bodyFront, KID, PARENT } from "../../engine/toon";
import { phoneInHand, wifiMonster, cat, fridge, vacuum, speaker, microwave, router, screenLoading, screenPassword, catVideo, waves, takeover, Mood } from "./art";

type Item = { label: string; w: number; h: number; draw: (p: Pen) => void };
const items: Item[] = [
  ...(["calm", "evil", "grin", "angry", "glitch", "choke", "five", "friendly"] as Mood[]).map((m) => ({ label: m, w: 600, h: 600, draw: (p: Pen) => wifiMonster(p, m, m === "choke" ? 1 : 3, 0.3) })),
  { label: "cat run", w: 600, h: 400, draw: (p) => cat(p, "run", 0.2, true) },
  { label: "cat sit", w: 600, h: 400, draw: (p) => cat(p, "sit") },
  { label: "fridge", w: 400, h: 800, draw: (p) => fridge(p, 0) },
  { label: "fridge locked", w: 400, h: 800, draw: (p) => fridge(p, 1) },
  { label: "vacuum", w: 360, h: 180, draw: (p) => vacuum(p, true, 0.3) },
  { label: "speaker", w: 220, h: 400, draw: (p) => speaker(p, 1) },
  { label: "microwave", w: 500, h: 320, draw: (p) => microwave(p, true, 0.4) },
  { label: "router evil", w: 500, h: 340, draw: (p) => router(p, "evil") },
  { label: "router ok", w: 500, h: 340, draw: (p) => router(p, "ok") },
  { label: "phone 99", w: 500, h: 800, draw: (p) => phoneInHand(p, screenLoading(99)) },
  { label: "phone pw", w: 500, h: 800, draw: (p) => phoneInHand(p, screenPassword) },
  { label: "cat video", w: 128, h: 96, draw: catVideo },
  { label: "waves", w: 300, h: 300, draw: (p) => waves(p, 0.3, "#ffd86b") },
  { label: "takeover", w: 180, h: 180, draw: (p) => takeover(p, 0.5) },
  { label: "kid phone 99", w: 600, h: 1000, draw: (p) => bodyFront(p, KID, { mode: "stand", expr: "shock", prop: "phone", screen: screenLoading(99) }) },
  { label: "parent ears", w: 600, h: 1000, draw: (p) => bodyFront(p, PARENT, { mode: "stand", expr: "pained", ears: true }) },
  { label: "parent plug", w: 600, h: 1000, draw: (p) => bodyFront(p, PARENT, { mode: "stand", expr: "stern", prop: "plug" }) },
  { label: "parent password", w: 600, h: 1000, draw: (p) => bodyFront(p, PARENT, { mode: "stand", expr: "dazed", prop: "phone", screen: screenPassword }) },
];
const Cell: React.FC<{ it: Item }> = ({ it }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => { const g = ref.current!.getContext("2d")!; g.clearRect(0, 0, it.w, it.h); it.draw(new Pen(g)); }, [it]);
  const s = Math.min(240 / it.w, 300 / it.h);
  return (
    <div style={{ width: 250, height: 330, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "flex-end", background: "#cfe3f2", border: "1px solid #9ab" }}>
      <canvas ref={ref} width={it.w} height={it.h} style={{ width: it.w * s, height: it.h * s }} />
      <div style={{ font: "16px sans-serif", padding: 4 }}>{it.label}</div>
    </div>
  );
};
export const ArtSheet: React.FC = () => (
  <AbsoluteFill style={{ background: "#fff", display: "flex", flexWrap: "wrap", alignContent: "flex-start" }}>
    {items.map((it) => <Cell key={it.label} it={it} />)}
  </AbsoluteFill>
);
