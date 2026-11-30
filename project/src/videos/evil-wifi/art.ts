// EVIL WI-FI: the episode's own drawings, in the house style (flat fills, plum ink, thick-thin outlines).
// Everything here is a flat card: characters' props and gadgets stand in the 3D world like the characters do.
import { Pen, INK, mul, mix, rrect } from "../../engine/toon";

type P2 = [number, number];
const rad = (d: number) => (d * Math.PI) / 180;
const arcPts = (cx: number, cy: number, r: number, a0: number, a1: number, n = 32): P2[] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = rad(a0 + ((a1 - a0) * i) / n); return [cx + r * Math.cos(a), cy + r * Math.sin(a)] as P2; });

// ---------------- the villain ----------------
export type Mood = "calm" | "evil" | "grin" | "angry" | "glitch" | "five" | "choke" | "friendly";
const MOOD_COL: Record<Mood, string> = {
  calm: "#4aa8ff", friendly: "#4aa8ff", evil: "#e8343a", grin: "#e8343a", angry: "#d61f2c", glitch: "#e8343a", choke: "#e8564a", five: "#8a4dff",
};
/** the Wi-Fi symbol as a character, on a 600 x 600 canvas: three arcs (its "crown") over a round head (the dot).
 *  bars = how many arcs are lit (0..3); t = 0..1 animation phase (glitch slice offsets, choke wobble). */
export const wifiMonster = (p: Pen, mood: Mood, bars = 3, t = 0) => {
  const col = MOOD_COL[mood], dark = mul(col, [0.62, 0.62, 0.7]), off = "#c9cbd6";
  const cx = 300, cy = 420;
  const draw = (dx: number) => {
    // arcs: thick bands on a 90-degree wedge, centred on the head
    [[150, 0], [235, 1], [320, 2]].forEach(([r, k]) => {
      const lit = k < bars, c = lit ? col : off;
      const outer = arcPts(cx + dx, cy, r + 30, -135, -45), inner = arcPts(cx + dx, cy, r - 30, -45, -135);
      const pts = [...outer, ...inner];
      p.poly(pts, c, 14);
      if (lit) p.clip(pts, () => p.poly(arcPts(cx + dx, cy, r - 30, -45, -135).concat(arcPts(cx + dx, cy, r - 12, -135, -45)), dark, 0));
    });
    // head
    const hr = 92;
    p.ell(cx + dx, cy, hr, hr, col, 14);
    p.clip(arcPts(cx + dx, cy, hr, 0, 360), () => p.ell(cx + dx + 30, cy + 34, hr, hr, dark, 0));
    p.ell(cx + dx, cy, hr, hr, null, 14);
    face(p, cx + dx, cy, mood, t);
  };
  if (mood === "glitch") {
    // horizontal slices drawn with alternating offsets (a broken signal), plus colour ghosts
    const g = p.g;
    for (let i = 0; i < 8; i++) {
      const y0 = 60 + i * 64, dx = (((i * 37 + Math.floor(t * 9) * 23) % 7) - 3) * 14;
      g.save(); g.beginPath(); g.rect(0, y0, 600, 64); g.clip();
      g.globalAlpha = 0.45; draw(dx - 12); g.globalAlpha = 1; draw(dx);
      g.restore();
    }
    return;
  }
  if (mood === "choke") { const g = p.g; g.save(); g.translate(300, 420); g.rotate(rad(6 * Math.sin(t * 40))); g.translate(-300, -420); draw(0); g.restore(); return; }
  draw(0);
  if (mood === "five") {
    // the 5 GHz upgrade: a big "5" badge on the crown
    p.ell(300, 120, 62, 62, "#ffd23f", 12);
    const g = p.g; g.fillStyle = INK; g.font = "900 96px 'Arial Black', 'Inter', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("5", 300, 126);
  }
};
const face = (p: Pen, cx: number, cy: number, mood: Mood, t: number) => {
  const eye = (x: number, y: number, r: number) => { p.ell(x, y, r, r * 1.15, "#ffffff", 7); p.dot(x + 4, y + 4, r * 0.45); };
  if (mood === "calm" || mood === "friendly") {
    // round happy eyes + small smile
    p.dot(cx - 30, cy - 12, 11); p.dot(cx + 30, cy - 12, 11);
    p.arc(cx, cy + 14, 28, 22, 20, 160, 9);
    return;
  }
  // angry slanted brows over white eyes
  eye(cx - 32, cy - 14, 20); eye(cx + 32, cy - 14, 20);
  p.poly([[cx - 62, cy - 52], [cx - 10, cy - 32], [cx - 12, cy - 20], [cx - 60, cy - 38]], INK, 0);
  p.poly([[cx + 62, cy - 52], [cx + 10, cy - 32], [cx + 12, cy - 20], [cx + 60, cy - 38]], INK, 0);
  if (mood === "grin" || mood === "five") {
    // wide toothy grin
    const m = [...arcPts(cx, cy + 18, 52, 10, 170, 20)].concat([[cx - 50, cy + 26], [cx + 50, cy + 26]] as P2[]);
    p.poly(m, "#5a1e28", 7);
    p.clip(m, () => { for (let i = -3; i <= 3; i++) p.poly([[cx + i * 14 - 6, cy + 24], [cx + i * 14 + 6, cy + 24], [cx + i * 14, cy + 40]], "#ffffff", 0); });
    p.poly(m, null, 7);
  } else if (mood === "angry" || mood === "choke") {
    // shouting: open mouth, wobbling with t
    const o = 1 + 0.15 * Math.sin(t * 30);
    p.ell(cx, cy + 40, 30 * o, 22, "#5a1e28", 7);
    p.ell(cx, cy + 50, 18, 8, "#e86e78", 0);
  } else {
    // evil: flat smirk
    p.stroke([[cx - 30, cy + 32], [cx + 8, cy + 36], [cx + 34, cy + 22]], 9);
  }
};

// ---------------- the cat ----------------
/** orange cat, side view facing right, on a 600 x 400 canvas, feet at y = 380. run phase 0..1; scared = fur up, wide eyes */
export const cat = (p: Pen, pose: "run" | "sit", phase = 0, scared = false) => {
  const fur = "#f0953a", dark = "#c96f1e", belly = "#fbe0bf";
  const two = Math.PI * 2, bob = pose === "run" ? 10 * Math.sin(two * phase * 2) : 0;
  const bx = 280, by = (pose === "run" ? 250 : 240) - bob;
  // tail (up and bristled when scared)
  const tail: P2[] = pose === "run" ? [[bx - 110, by - 10], [bx - 175, by - 70 - 20 * Math.sin(two * phase)], [bx - 160, by - 150]] : [[bx - 90, by + 60], [bx - 170, by + 90], [bx - 200, by + 40]];
  p.line(tail, scared ? dark : fur, scared ? 36 : 26);
  // legs
  if (pose === "run") {
    const legs: [number, number][] = [[bx - 70, 0], [bx - 40, 0.5], [bx + 60, 0.25], [bx + 90, 0.75]];
    for (const [lx, ph] of legs) {
      const a = Math.sin(two * (phase + ph)), fx = lx + 45 * a, fy = 380 - Math.max(0, Math.cos(two * (phase + ph))) * 30;
      p.line([[lx, by + 30], [(lx + fx) / 2, (by + 30 + fy) / 2 + 10], [fx, fy]], fur, 22);
    }
  } else {
    for (const lx of [bx + 40, bx + 70]) p.line([[lx, by + 40], [lx, 375]], fur, 24);
  }
  // body
  const rx = pose === "run" ? 130 : 105, ry = pose === "run" ? 62 : 85;
  const body: P2[] = Array.from({ length: 49 }, (_, i) => [bx + Math.cos((i / 48) * two) * rx, by + Math.sin((i / 48) * two) * ry] as P2);
  p.poly(body, fur, 12);
  p.clip(body, () => { p.ell(bx + 10, by + 55, 90, 40, belly, 0); for (let k = 0; k < 3; k++) p.stroke([[bx - 70 + k * 40, by - 60], [bx - 55 + k * 40, by - 20]], 10, dark); });
  p.poly(body, null, 12);
  // head
  const hx = pose === "run" ? bx + 150 : bx + 95, hy = pose === "run" ? by - 50 : by - 110;
  for (const s of [-1, 1]) p.poly([[hx + s * 18 - 30, hy - 50], [hx + s * 18 - 10 + s * 30, hy - 110 - (scared ? 15 : 0)], [hx + s * 18 + 26, hy - 50]], fur, 10);
  p.ell(hx, hy, 72, 62, fur, 12);
  p.ell(hx + 22, hy + 22, 34, 22, belly, 0);
  if (scared) { p.ell(hx + 8, hy - 12, 17, 20, "#ffffff", 6); p.ell(hx + 46, hy - 12, 17, 20, "#ffffff", 6); p.dot(hx + 12, hy - 10, 7); p.dot(hx + 50, hy - 10, 7);
    p.ell(hx + 34, hy + 30, 12, 14, "#5a1e28", 5); }
  else { p.arc(hx + 10, hy - 8, 12, 9, 200, 340, 7); p.arc(hx + 48, hy - 8, 12, 9, 200, 340, 7); p.dot(hx + 34, hy + 18, 6, "#e86e78"); }
  for (const s of [-1, 1]) p.stroke([[hx + 60, hy + 14 + s * 6], [hx + 100, hy + 6 + s * 16]], 4);
};

// ---------------- gadgets ----------------
/** fridge on a 400 x 800 canvas (base at y = 790). lock 0..1 pops a padlock + chain across the doors */
export const fridge = (p: Pen, lock = 0) => {
  const body = rrect(40, 20, 360, 790, 30);
  p.gradFill(body, "#f4f6fa", "#c7cfe0", rad(-150), 0.4);
  p.poly(body, null, 12);
  p.stroke([[40, 300], [360, 300]], 10);
  for (const [y0, y1] of [[90, 240], [360, 600]]) p.band([[320, y0], [320, y1]], "#9aa3b5", 14, 5, "round");
  p.poly(rrect(70, 330, 170, 380, 10), "#3a7bd5", 6); // little smart screen
  p.dot(95, 355, 6, lock > 0.5 ? "#e8343a" : "#7ee081");
  if (lock > 0) {
    const s = Math.min(1, lock * 1.4) * (1 + 0.12 * Math.max(0, 1 - Math.abs(lock - 0.75) * 6));
    const g = p.g; g.save(); g.translate(200, 330); g.scale(s, s); g.translate(-200, -330);
    p.line([[30, 250], [200, 330], [370, 250]], "#9aa0ab", 18);
    p.line([[30, 420], [200, 330], [370, 420]], "#9aa0ab", 18);
    p.arc(200, 310, 34, 40, 180, 360, 14, "#9aa0ab");
    p.poly(rrect(150, 300, 250, 390, 14), "#ffd23f", 10);
    p.dot(200, 340, 10); p.stroke([[200, 345], [200, 368]], 8);
    g.restore();
  }
};
/** robot vacuum, 3/4 front view on a 360 x 180 canvas (floor at y = 170). evil = red eye + brows */
export const vacuum = (p: Pen, evil = true, t = 0) => {
  p.ell(180, 115, 165, 55, "#3b3f4b", 12);
  p.ell(180, 95, 160, 48, "#5a6070", 12);
  p.ell(180, 88, 70, 20, "#2b2e37", 8);
  const glow = evil ? "#ff3b3b" : "#5ad1ff";
  // one big visor eye on the front rim, with angry brows standing up off the top when evil
  p.ell(180, 122, 44, 17, INK, 0);
  p.ell(180, 122, 36, 11, glow, 0);
  p.dot(192, 122, 6, "#ffffff");
  if (evil) { p.poly([[118, 72], [176, 98], [172, 110], [112, 86]], INK, 0); p.poly([[242, 72], [184, 98], [188, 110], [248, 86]], INK, 0); }
  // brushes spinning
  for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
    const a = t * 20 * s + (k * Math.PI * 2) / 3; p.stroke([[180 + s * 140, 150], [180 + s * 140 + 26 * Math.cos(a), 150 + 9 * Math.sin(a)]], 5);
  }
};
/** smart speaker on a 220 x 400 canvas (base y = 390). blast 0..1 squashes it with the beat */
export const speaker = (p: Pen, blast = 0) => {
  const g = p.g; g.save(); g.translate(110, 390); g.scale(1 + 0.06 * blast, 1 - 0.06 * blast); g.translate(-110, -390);
  const b = rrect(25, 60, 195, 390, 70);
  p.gradFill(b, "#4a4f5e", "#2b2e37", rad(-150), 0.3); p.poly(b, null, 11);
  p.clip(b, () => { for (let y = 120; y < 370; y += 22) for (let x = 45 + ((y / 22) % 2) * 11; x < 190; x += 22) p.dot(x, y, 4, "#22252d"); });
  p.ell(110, 70, 82, 22, "#2b2e37", 9);
  p.ell(110, 70, 70, 16, blast > 0 ? "#ff3b3b" : "#5ad1ff", 0);
  g.restore();
};
/** microwave on a 500 x 320 canvas (base y = 310). on = humming: lit window, turning plate, "2.4" sticker */
export const microwave = (p: Pen, on = true, t = 0) => {
  const b = rrect(20, 30, 480, 300, 22);
  p.gradFill(b, "#eef0f4", "#b9c0cf", rad(-150), 0.4); p.poly(b, null, 11);
  const w = rrect(55, 65, 330, 265, 14);
  p.poly(w, on ? "#ffd86b" : "#3d4150", 9);
  if (on) p.clip(w, () => {
    p.ell(192, 225, 110, 22, "#f3c04f", 0);
    const a = t * 5; p.ell(192 + 30 * Math.cos(a), 205, 46, 26, "#f6f1e8", 6); p.ell(192 + 30 * Math.cos(a), 197, 30, 12, "#d9653b", 4); // a plate of leftovers
  });
  p.poly(rrect(355, 70, 450, 120, 8), "#1f2a44", 6);
  const gx = p.g; gx.fillStyle = on ? "#7ee081" : "#3b4b6a"; gx.font = "bold 34px 'Inter', sans-serif"; gx.textAlign = "center"; gx.textBaseline = "middle"; gx.fillText(on ? "2:00" : "--:--", 402, 96);
  for (let i = 0; i < 6; i++) p.ell(375 + (i % 3) * 28, 160 + Math.floor(i / 3) * 34, 11, 11, "#c9ccd6", 4);
  p.poly(rrect(365, 232, 440, 262, 6), "#ffd23f", 5);
  gx.fillStyle = INK; gx.font = "900 20px 'Inter', sans-serif"; gx.fillText("2.4 GHz", 402, 248);
};
/** router on a 500 x 340 canvas (base y = 330). leds: "evil" (red), "off", "boot" (amber), "ok" (green) */
export const router = (p: Pen, leds: "evil" | "off" | "boot" | "ok", t = 0) => {
  for (const x of [120, 250, 380]) { p.band([[x, 200], [x + (x - 250) * 0.25, 30]], "#2b2e37", 18, 6, "round"); }
  const b = rrect(40, 190, 460, 320, 26);
  p.gradFill(b, "#e9ebf1", "#aab1c2", rad(-150), 0.4); p.poly(b, null, 11);
  const col = leds === "evil" ? "#ff3b3b" : leds === "ok" ? "#7ee081" : leds === "boot" ? "#ffb340" : "#5a5f6c";
  for (let i = 0; i < 5; i++) {
    const on = leds !== "off" && (leds !== "boot" || Math.floor(t * 8 + i) % 2 === 0);
    p.ell(110 + i * 70, 262, 14, 14, on ? col : "#5a5f6c", 5);
  }
};

// ---------------- phone screens (drawn into a 100 x 180 box) ----------------
/** a phone held up in a hand, filling a 500 x 800 canvas (for inserts): thumb on the right edge */
export const phoneInHand = (p: Pen, screen: (p: Pen) => void) => {
  const skin = "#ffe2c2";
  p.poly([[90, 800], [120, 560], [190, 520], [330, 520], [420, 600], [440, 800]], skin, 12); // palm + wrist
  const b = rrect(90, 40, 410, 690, 38);
  p.poly(b, "#2b2d36", 12);
  const g = p.g, sx = 112, sy = 84, sw = 276, sh = 560;
  p.poly(rrect(sx, sy, sx + sw, sy + sh, 14), "#e9f1fb", 0);
  g.save(); p.path(rrect(sx, sy, sx + sw, sy + sh, 14), true); g.clip(); g.translate(sx, sy + 60); g.scale(sw / 100, sw / 100); screen(p); g.restore();
  p.poly(rrect(205, 58, 295, 70, 6), "#111318", 0); // speaker slot
  for (const [x, y, r] of [[96, 450, 46], [108, 560, 50]] as const) p.ell(x, y, r * 0.7, r, skin, 10); // fingers wrapping the left edge
  p.ell(418, 470, 40, 70, skin, 10, 0, 360, -20); // thumb
};
export const screenLoading = (pct: number) => (p: Pen) => {
  const g = p.g;
  g.fillStyle = "#e9f1fb"; g.fillRect(0, 0, 100, 180);
  g.fillStyle = INK; g.font = "900 26px 'Inter', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText(`${Math.floor(pct)}%`, 50, 72);
  p.poly(rrect(10, 96, 90, 112, 7), "#ffffff", 3);
  p.poly(rrect(10, 96, 10 + 80 * Math.min(1, pct / 100), 112, 7), pct >= 99 ? "#e8343a" : "#3a7bd5", 0);
  p.poly(rrect(10, 96, 90, 112, 7), null, 3);
};
/** a cat video frozen mid-play: dimmed frame, spinner, progress bar stuck at 90 % (u 0..1 = spinner phase) */
export const screenBuffering = (u: number) => (p: Pen) => {
  const g = p.g;
  g.fillStyle = "#111318"; g.fillRect(-10, -80, 120, 320); // whole screen dark (the box starts below the phone's top edge)
  // the video: a cat mid-leap over a sofa (the best part), dimmed
  g.fillStyle = "#9fd0ef"; g.fillRect(0, 30, 100, 100); g.fillStyle = "#c25a5a"; g.fillRect(0, 108, 100, 22);
  g.save(); g.translate(50, 70); g.scale(0.13, 0.13); g.translate(-300, -250); cat(p, "run", 0.35, false); g.restore();
  g.fillStyle = "rgba(10,10,16,0.62)"; g.fillRect(0, 30, 100, 100);
  // the spinner: a thick ring of 10 bars, the bright head going round
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2, k = (i / 10 - u + 1) % 1, c = Math.cos(a), s2 = Math.sin(a);
    p.stroke([[50 + 12 * c, 80 + 12 * s2], [50 + 22 * c, 80 + 22 * s2]], 5.5, `rgba(255,255,255,${0.15 + 0.85 * (1 - k)})`);
  }
  // progress bar stuck at 90 %
  g.fillStyle = "#555a66"; g.fillRect(16, 140, 70, 4); g.fillStyle = "#e8343a"; g.fillRect(16, 140, 63, 4); p.dot(79, 142, 4.5, "#e8343a");
  g.fillStyle = "#ffffff"; g.font = "900 10px 'Inter', sans-serif"; g.textAlign = "center"; g.fillText("0:58 / 1:04", 50, 160);
};
export const screenPassword = (p: Pen) => {
  const g = p.g;
  g.fillStyle = "#e9f1fb"; g.fillRect(0, 0, 100, 180);
  // Wi-Fi glyph
  for (const [r, w] of [[34, 7], [22, 7]] as const) p.arc(50, 70, r, r, -135, -45, w, "#3a7bd5");
  p.dot(50, 70, 6, "#3a7bd5");
  g.fillStyle = INK; g.font = "900 12.5px 'Inter', sans-serif"; g.textAlign = "center"; g.textBaseline = "middle";
  g.fillText("PASSWORD?", 50, 98);
  p.poly(rrect(12, 110, 88, 130, 5), "#ffffff", 3);
  g.fillStyle = "#3a7bd5"; g.fillRect(18, 113, 2.5, 14); // blinking caret
};

// ---------------- effects ----------------
/** a data packet flying into the monster: a little play-button video card with a cat face (128 x 96) */
export const catVideo = (p: Pen) => {
  p.poly(rrect(6, 6, 122, 90, 12), "#ffffff", 6);
  const cx = 64, cy = 50;
  for (const s of [-1, 1]) p.poly([[cx + s * 10 - 12, cy - 12], [cx + s * 24, cy - 34], [cx + s * 26 + 2, cy - 8]], "#f0953a", 4);
  p.ell(cx, cy, 30, 26, "#f0953a", 5);
  p.arc(cx - 11, cy - 4, 6, 5, 200, 340, 4); p.arc(cx + 11, cy - 4, 6, 5, 200, 340, 4); p.dot(cx, cy + 7, 3.5, "#e86e78");
  p.poly([[100, 70], [116, 78], [100, 86]], "#e8343a", 3);
};
/** sound / microwave waves: k nested arcs opening to the right, u 0..1 travel phase (300 x 300) */
export const waves = (p: Pen, u: number, col = "#ffffff", k = 3) => {
  for (let i = 0; i < k; i++) {
    const f = (u + i / k) % 1, r = 40 + 220 * f, a = 1 - f;
    const g = p.g; g.globalAlpha = Math.max(0, a);
    p.arc(20, 150, r, r, -40, 40, 22, INK); p.arc(20, 150, r, r, -40, 40, 12, col);
    g.globalAlpha = 1;
  }
};
/** a red "no signal" X burst over things the monster takes over (180 x 180) */
export const takeover = (p: Pen, u: number) => {
  const s = Math.min(1, u * 3) * (1 + 0.15 * Math.sin(u * 20) * (1 - u));
  const g = p.g; g.save(); g.translate(90, 90); g.scale(s, s); g.translate(-90, -90);
  for (const [r, w] of [[58, 14], [36, 14]] as const) p.arc(90, 110, r, r, -135, -45, w + 8, INK);
  for (const [r, w] of [[58, 14], [36, 14]] as const) p.arc(90, 110, r, r, -135, -45, w, "#e8343a");
  p.ell(90, 110, 11, 11, "#e8343a", 5);
  g.restore();
};
export { mix };
