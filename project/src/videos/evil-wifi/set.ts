// EVIL WI-FI: the town square (the monster floats behind its north row), the family's room, and who does what per shot.
import * as THREE from "three";
import { StageWorld, quadUp } from "../../engine/world";
import { Batch, Kit, V, lam, prop, boxGeo } from "../../engine/build";
import { cobbleHD, grassHD, stoneHD, planksHD, ctex, rep, rng } from "../../engine/paint";
import { houseRow, hills, scatter, TREES } from "../../engine/sets";
import { Stage, CamInfo, newStage, beginStage, person, blob, fx, lidAt, viewOf, FRONT, LEAD, q, Who, cardPlace } from "../../engine/cast";
import { KID, PARENT, townsfolk, fxBurst, fxNote, Expr, Pen, rrect } from "../../engine/toon";
import { hh, clamp01, V3 } from "../../engine/camera";
import { C, F, T, MON, MON_SIZE, MON_HEAD, HERO, R, FRIDGE, COUNTER_Y, MICRO, SPEAKER, ROUTER, PARENT_FRIDGE, PARENT_SPEAKER, PARENT_ROUTER, catX, vacX, parentWalkX } from "./story";
import { wifiMonster, Mood, cat, fridge, vacuum, speaker, microwave, router, phoneInHand, screenLoading, screenPassword, screenBuffering, catVideo, waves, takeover } from "./art";

const FOLK = [0, 1, 2, 3, 4, 5].map((v) => townsfolk(v));
const kidWho: Who = { i: 1, o: KID, okey: "kid" }, parentWho: Who = { i: 2, o: PARENT, okey: "parent" };
/** roof tops of the four house rows (for the takeover icons and the data streams) */
const ROOFS: V3[] = [];
for (let x = -30; x <= 30; x += 8) { ROOFS.push([x, 13, -27]); ROOFS.push([x, 13, 27]); }
for (let z = -14; z <= 14; z += 8) { ROOFS.push([-27, 13, z]); ROOFS.push([27, 13, z]); }
/** where the microwave stands go in the square (shot 12): three staggered rows */
const STANDS: [number, number][] = [];
for (let r = 0; r < 3; r++) for (let k = 0; k < 5 - (r % 2); k++) STANDS.push([-8 + k * 4 + (r % 2) * 2, -2 + r * 3.2]);

/** a microwave on a little table, for the square (500 x 620 canvas, base y = 610) */
const microStand = (on: boolean, t: number) => (p: Pen) => {
  p.band([[150, 330], [130, 608]], "#8a5a3c", 16, 5); p.band([[350, 330], [370, 608]], "#8a5a3c", 16, 5);
  p.poly(rrect(60, 312, 440, 344, 8), "#a8724a", 8);
  const g = p.g; g.save(); g.translate(50, 0); g.scale(0.8, 0.8); g.translate(0, 72); microwave(p, on, t); g.restore();
};
const wallpaper = () => ctex("wallpaperEW", 512, 512, (g) => {
  g.fillStyle = "#f3d9b5"; g.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 64) { g.fillStyle = "#ecc9a0"; g.fillRect(x, 0, 26, 512); }
  for (let y = 32; y < 512; y += 128) for (let x = 45; x < 512; x += 64) { g.fillStyle = "#e3a77c"; g.beginPath(); g.arc(x, y + (x % 128 ? 64 : 0), 6, 0, Math.PI * 2); g.fill(); }
});
const painting = () => ctex("paintingEW", 256, 192, (g) => {
  g.fillStyle = "#7a4b2a"; g.fillRect(0, 0, 256, 192); g.fillStyle = "#9fd0ef"; g.fillRect(14, 14, 228, 164);
  g.fillStyle = "#6aab4f"; g.beginPath(); g.moveTo(14, 178); g.quadraticCurveTo(110, 80, 242, 150); g.lineTo(242, 178); g.fill();
  g.fillStyle = "#ffd23f"; g.beginPath(); g.arc(190, 55, 18, 0, Math.PI * 2); g.fill();
});

export class EvilWifiWorld extends StageWorld {
  constructor(kit: Kit) { super(C, kit); }

  protected build() {
    const b = new Batch(), r = rng(7);
    // ---- the town square (same plan as the template) ----
    const grass = lam("grassHD", () => ({ map: grassHD() })), cob = lam("cobbleHD", () => ({ map: cobbleHD() }));
    b.add(quadUp(-900, 900, -900, 900, 450, 450, -0.01), grass);
    b.add(quadUp(-22, 22, -22, 22, 11, 11, 0.0), cob);
    houseRow(b, r, { from: [-34, -26], dir: [1, 0], length: 68, facing: 0 });
    houseRow(b, r, { from: [-34, 26], dir: [1, 0], length: 68, facing: Math.PI });
    houseRow(b, r, { from: [-26, -18], dir: [0, 1], length: 36, facing: Math.PI / 2 });
    houseRow(b, r, { from: [26, -18], dir: [0, 1], length: 36, facing: -Math.PI / 2 });
    for (const [x, z] of [[-18, -18], [18, -18], [-18, 18], [18, 18], [-12, 12], [12, 12]]) prop(b, this.kit, "lantern", x, 0, z, 2.8);
    prop(b, this.kit, "stall-red", -13, 0, -16, 3.2);
    prop(b, this.kit, "stall-green", 14, 0, -16.5, 3.2, 0.2);
    scatter(b, this.kit, r, TREES, 120, { x0: -260, x1: 260, z0: -260, z1: 260, h0: 7, h1: 11, skip: (x, z) => Math.abs(x) < 40 && Math.abs(z) < 40 });
    hills(b, r);
    // ---- the family's room, far from the town (x R-4..R+4, z -4..4.5, open toward +z, no ceiling) ----
    const wall = lam("wallpaperEW", () => ({ map: rep(wallpaper(), 3, 1.5) }));
    const floor = lam("planksHD", () => ({ map: planksHD() })), wood = lam("woodEW", () => ({ color: "#a8724a" }));
    const top = lam("counterTopEW", () => ({ color: "#e9e4da" })), white = lam("whiteEW", () => ({ color: "#f2efe8" }));
    b.add(quadUp(R - 4.2, R + 4.2, -4.2, 4.6, 4, 4, 0.004), floor);
    b.add(quadUp(R - 1.6, R + 3.4, -1.6, 2.2, 1, 1, 0.008), lam("rugEW", () => ({ color: "#c25a5a" })));
    b.add(boxGeo(V(R - 4.2, 0, -4.25), V(R + 4.2, 3.8, -4.0), 2), wall);
    b.add(boxGeo(V(R - 4.25, 0, -4.25), V(R - 4.0, 3.8, 4.6), 2), wall);
    b.add(boxGeo(V(R + 4.0, 0, -4.25), V(R + 4.25, 3.8, 4.6), 2), wall);
    b.add(boxGeo(V(R - 4.0, 0, -4.0), V(R + 4.0, 0.12, -3.97)), white); // skirting
    b.add(boxGeo(V(R - 2.1, 0, -4.0), V(R + 0.5, COUNTER_Y - 0.05, -3.3)), wood); // kitchen counter
    b.add(boxGeo(V(R - 2.15, COUNTER_Y - 0.05, -4.0), V(R + 0.55, COUNTER_Y, -3.25)), top);
    b.add(boxGeo(V(SPEAKER[0] - 0.45, 0, SPEAKER[2] - 0.4), V(SPEAKER[0] + 0.45, SPEAKER[1], SPEAKER[2] + 0.4)), wood); // side table
    b.add(boxGeo(V(ROUTER[0] - 0.5, 0, ROUTER[2] - 0.45), V(ROUTER[0] + 0.5, ROUTER[1], ROUTER[2] + 0.45)), wood); // router cabinet
    b.add(boxGeo(V(R + 0.6, 1.5, -4.0), V(R + 1.9, 2.45, -3.95)), lam("paintingEW", () => ({ map: painting() })));
    b.build(this.root);
    this.addSmoke([-14, 16, -30], 6);
  }

  protected stage(id: number, f: number, t: number, cam: CamInfo): Stage {
    const out = newStage();
    beginStage(C.shot(id).light, cam);
    switch (id) {
      case 1: this.monster(out, f < F.evil - LEAD * 30 ? "calm" : "evil"); this.townsfolk(out, cam, t, "look"); break;
      case 2: out.places.push(cardPlace(cam, `phone${this.pct(f)}`, (p) => phoneInHand(p, screenLoading(this.pct(f))), 500, 800, 800, 0.78, HERO[0], 0.66, HERO[2], { near: true })); break;
      case 3: this.monster(out, "grin"); break;
      case 4: this.monster(out, "evil"); this.takeovers(out, cam, f); this.townsfolk(out, cam, t, "look"); break;
      case 5: this.fridgeGag(out, cam, f, t); break;
      case 6: this.chase(out, cam, f, t); break;
      case 7: this.speakerGag(out, cam, f, t); break;
      case 8: this.monster(out, f < F.angrier - 2 ? "evil" : "angry", 3, f, this.swell(f)); this.dataStream(out, f, t); break;
      case 9: this.idea(out, cam, f, t); break;
      case 10: this.microCU(out, cam, f, t); break;
      case 11: this.monster(out, "glitch", 3, f); break;
      case 12: this.planet(out, cam, f, t); this.monster(out, f < F.chokes - 2 ? "glitch" : "choke", f < F.chokes - 2 ? 2 : 1, f); break;
      case 13: this.fiveGhz(out, cam, f, t); break;
      case 14: this.routerGag(out, cam, f, t); break;
      case 15: this.monster(out, "friendly"); this.townsfolk(out, cam, t, "cheer"); break;
      case 16: out.places.push(cardPlace(cam, "phonePW", (p) => phoneInHand(p, screenPassword), 500, 800, 800, 0.78, PARENT_ROUTER[0], 0.8, PARENT_ROUTER[2], { near: true })); break;
      case 17: this.family(out, cam, f, t); break;
      case 18: this.monster(out, "friendly"); this.townsfolk(out, cam, t, f < F.almost - 2 ? "calm" : "look"); break;
      case 19: { const u = q((T(f) * 1.5) % 1, 8); out.places.push(cardPlace(cam, `phoneBuf${u}`, (p) => phoneInHand(p, screenBuffering(u)), 500, 800, 800, 0.78, HERO[0], 0.66, HERO[2], { near: true })); break; }
      case 20: this.monster(out, f < F.onPurpose2 + 4 ? "friendly" : "grin"); break;
    }
    return out;
  }

  // ---------------- pieces ----------------
  private pct = (f: number) => Math.round(Math.min(99, 91 + 8 * clamp01((f - 70) / (110 - 70))));
  private swell = (f: number) => 1 + 0.28 * clamp01((f - F.angrier + LEAD * 30) / 12);

  /** the villain: an unlit card (it IS a light), with a soft glow disc behind */
  private monster(out: Stage, mood: Mood, bars = 3, f = 0, scale = 1) {
    const s = MON_SIZE * scale, ph = q((f % 30) / 30, 30);
    const glow = mood === "five" ? "#b08cff" : mood === "calm" || mood === "friendly" ? "#9fd3ff" : "#ff8a7a";
    fx(out, `glow${glow}`, 256, 256, (p) => { const g = p.g, gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
      gr.addColorStop(0, glow + "99"); gr.addColorStop(1, glow + "00"); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); },
      MON_HEAD[0], MON_HEAD[1] + 2, MON_HEAD[2] - 0.5, s * 1.25, s * 1.25, { soft: true });
    fx(out, `mon|${mood}|${bars}|${mood === "glitch" || mood === "choke" ? ph : 0}`, 1200, 1200, (p) => { p.g.scale(2, 2); wifiMonster(p, mood, bars, ph); },
      MON[0], MON[1] + (scale - 1) * s * 0.2, MON[2], s, s);
  }

  /** townsfolk in the square: "look" = staring up, nervous; "cheer" = waving + hopping */
  private townsfolk(out: Stage, cam: CamInfo, t: number, mode: "look" | "cheer" | "calm") {
    const spots: [number, number][] = [[-5, 4], [-2.5, 7], [4.5, 6], [7, 3], [-7.5, 8.5], [1, 10], [6, 10], [-4, 1], [9, 8]];
    spots.forEach(([x, z], i) => {
      // nobody right under a wide lens: a face cut by the frame's bottom edge reads as a mistake
      if (Math.hypot(cam.pos.x - x, cam.pos.z - z) < 7) return;
      const who: Who = { i: i + 10, o: FOLK[i % 6], okey: `f${i % 6}` };
      const on = mode === "cheer";
      const hop = on && i % 3 !== 1 ? Math.max(0, Math.sin(t * 7 + i)) * 0.15 : 0;
      const expr: Expr = on ? (["laugh", "grin", "smile"] as Expr[])[i % 3] : mode === "calm" ? (["smile", "smile_closed", "neutral"] as Expr[])[i % 3] : (["nervous", "shock", "nervous"] as Expr[])[i % 3];
      out.places.push(person(cam, who, x, hop, z, FRONT, { mode: "stand", expr, wave: on && i % 2 ? q(Math.sin(t * 9 + i), 30) : undefined, look: mode === "look" ? 1 : 0, blink: lidAt(t, i + 10) }));
      blob(out, x, 0, z, 1, hop > 0 ? 0.6 : 1);
    });
  }

  /** red "taken over" icons popping over the roofs one after another, then hovering */
  private takeovers(out: Stage, cam: CamInfo, f: number) {
    ROOFS.forEach(([x, y, z], i) => {
      if (cam.pos.distanceTo(new THREE.Vector3(x, y, z)) < 32) return; // a 6 m icon next to the lens is a red blob, not an icon
      const f0 = F.takeover0 + Math.floor(hh(i, 3) * 80), u = q(clamp01((f - f0) / 12), 30);
      if (u <= 0) return;
      fx(out, `take${u}`, 180, 180, (p) => takeover(p, u), x, y + 1.5 + 0.3 * Math.sin(f / 9 + i), z, 6, 6);
    });
  }

  private fridgeGag(out: Stage, cam: CamInfo, f: number, t: number) {
    const lock = q(clamp01((f - F.locks + 4) / 10), 30);
    out.places.push(cardPlace(cam, `fridge${lock}`, (p) => fridge(p, lock), 400, 800, 790, 1.85, FRIDGE[0], 0, FRIDGE[2], { yaw: 0.25 }));
    if (lock > 0) fx(out, `take${q(clamp01((f - F.locks) / 12), 30)}`, 180, 180, (p) => takeover(p, q(clamp01((f - F.locks) / 12), 30)), FRIDGE[0] + 0.1, 2.15, FRIDGE[2] + 0.1, 0.6, 0.6);
    const expr: Expr = f < F.locks + 4 ? "neutral" : f < F.locks + 24 ? "shock" : "nervous";
    // the parent tugs at the handle: a little lean toward the fridge after the lock
    out.places.push(person(cam, parentWho, PARENT_FRIDGE[0], 0, PARENT_FRIDGE[2], FRONT,
      { mode: "stand", expr, facing: -1, tilt: f > F.locks + 8 ? -4 - 3 * Math.sin(t * 14) : 0, blink: lidAt(t, 2, [T(F.locks + 4)]) }));
    blob(out, PARENT_FRIDGE[0], 0, PARENT_FRIDGE[2]);
  }

  private chase(out: Stage, cam: CamInfo, f: number, t: number) {
    const cx = catX(f), ph = q((T(f) * 3.2) % 1, 20);
    out.places.push(cardPlace(cam, `catrun${ph}`, (p) => cat(p, "run", ph, true), 600, 400, 385, 0.6, cx, 0, 0.3, { mirror: true })); // cartoon-sized
    blob(out, cx, 0, 0.3, 0.6);
    const vx = vacX(f), vt = q((f % 15) / 15, 15);
    out.places.push(cardPlace(cam, `vac${vt}`, (p) => vacuum(p, true, vt), 360, 180, 172, 0.22, vx, 0, 0.35));
    if (f > F.chase0 + 25) fx(out, `take${q(clamp01((f - F.chase0 - 25) / 10), 30)}`, 180, 180, (p) => takeover(p, q(clamp01((f - F.chase0 - 25) / 10), 30)), vx, 0.6, 0.36, 0.3, 0.3);
    // dust puffs kicked up behind the cat
    for (let n = 0; n < 3; n++) {
      const age = ((T(f) * 2 + n / 3) % 1);
      fx(out, `dust${q(age, 10)}`, 128, 128, (p) => { p.g.globalAlpha = 1 - age; p.ell(64, 64, 40 + 20 * age, 30 + 14 * age, "#e9e2d6", 6); p.g.globalAlpha = 1; },
        cx + 0.35 + age * 0.4, 0.08 + 0.1 * age, 0.32, 0.16, 0.12);
    }
  }

  private speakerGag(out: Stage, cam: CamInfo, f: number, t: number) {
    const on = f >= F.speakerOn, beat = on ? q(Math.max(0, Math.sin(t * Math.PI * 4)), 8) : 0;
    out.places.push(cardPlace(cam, `spk${beat}`, (p) => speaker(p, beat), 220, 400, 390, 0.42, SPEAKER[0], SPEAKER[1], SPEAKER[2]));
    if (on) {
      const u = q((T(f) * 1.6) % 1, 20);
      for (const [rot, dx] of [[0, 0.22], [Math.PI, -0.22]] as const)
        fx(out, `wv${u}`, 300, 300, (p) => waves(p, u, "#ffffff"), SPEAKER[0] + dx, SPEAKER[1] + 0.24, SPEAKER[2] + 0.05, 0.75, 0.75, { rot });
      for (let n = 0; n < 4; n++) {
        const age = (T(f) * 0.9 + n / 4) % 1, kind = n % 2;
        fx(out, `note${kind}`, 220, 260, (p) => fxNote(p, kind), SPEAKER[0] + (n % 2 ? 1 : -1) * (0.15 + 0.5 * age), SPEAKER[1] + 0.5 + 0.9 * age, SPEAKER[2], 0.14, 0.17, { rot: 0.4 * Math.sin(age * 6 + n) });
      }
    }
    const expr: Expr = !on ? "smile" : f < F.skip - 2 ? "pained" : "stern";
    out.places.push(person(cam, parentWho, PARENT_SPEAKER[0], 0, PARENT_SPEAKER[2], FRONT,
      { mode: "stand", expr, ears: on, tilt: on && f < F.skip - 2 ? 2 * Math.sin(t * 25) : 0, blink: lidAt(t, 2, [T(F.speakerOn), T(F.skip)]) }));
    blob(out, PARENT_SPEAKER[0], 0, PARENT_SPEAKER[2]);
  }

  /** cat videos streaming from the roofs into the monster */
  private dataStream(out: Stage, f: number, t: number) {
    for (let i = 0; i < 26; i++) {
      const S = ROOFS[i % ROOFS.length], u = (t * 0.35 + hh(i, 5)) % 1, e = u * u;
      const x = S[0] + (MON_HEAD[0] - S[0]) * e, z = S[2] + (MON_HEAD[2] - S[2]) * e;
      const y = S[1] + (MON_HEAD[1] - S[1]) * u + 6 * Math.sin(Math.PI * u);
      const sz = 2.0 * (1 - 0.6 * u);
      fx(out, "catvid", 128, 96, catVideo, x, y, z, sz, sz * 0.75, { rot: 0.3 * Math.sin(i + t * 2) });
    }
  }

  private idea(out: Stage, cam: CamInfo, f: number, t: number) {
    const got = f >= F.weakness - 2;
    out.places.push(person(cam, kidWho, HERO[0], 0, HERO[2], FRONT, { mode: "stand", expr: got ? "grin" : "nervous", look: got ? 0 : 1, wave: got ? 1 : undefined,
      blink: lidAt(t, 1, [T(F.weakness)]) }, {}, 0.72));
    blob(out, HERO[0], 0, HERO[2], 0.72);
    if (got && f < F.weakness + 8) { const u = q((f - F.weakness + 2) / 10, 30); fx(out, `burst${u}`, 500, 500, (p) => fxBurst(p, u, "#ffd23f"), HERO[0] + 0.35, 1.45, HERO[2] + 0.05, 0.7, 0.7); }
  }

  private microCU(out: Stage, cam: CamInfo, f: number, t: number) {
    const on = f >= F.microOn, ph = q((t * 0.5) % 1, 20);
    out.places.push(cardPlace(cam, `micro${on}${ph}`, (p) => microwave(p, on, ph * 12), 500, 320, 310, 0.36, MICRO[0], MICRO[1], MICRO[2], { yaw: 0, roll: on ? 0.012 * Math.sin(f * 2.7) : 0 })); // buzzes when on
    // waves out of both sides, like the speaker's (arcs above it read as eyebrows)
    if (on) { const u = q((T(f) * 1.4) % 1, 20); for (const [rot, dx] of [[0, 0.6], [Math.PI, -0.6]] as const) fx(out, `wv${u}y`, 300, 300, (p) => waves(p, u, "#ffd86b"), MICRO[0] + dx, MICRO[1] + 0.18, MICRO[2] + 0.05, 0.6, 0.6, { rot }); }
  }

  /** "the entire planet reheats leftovers at once": everyone in the square behind a humming microwave */
  private planet(out: Stage, cam: CamInfo, f: number, t: number) {
    const on = f >= F.planet + 6, ph = q((t * 0.5) % 1, 10);
    STANDS.forEach(([x, z], i) => {
      out.places.push(cardPlace(cam, `stand${on}${ph}`, microStand(on, ph * 12), 500, 620, 610, 1.15, x, 0, z));
      const who: Who = { i: i + 30, o: FOLK[i % 6], okey: `f${i % 6}` };
      out.places.push(person(cam, who, x + 0.85, 0, z - 0.2, FRONT, { mode: "stand", expr: on ? "grin" : "neutral", look: 1, blink: lidAt(t, i + 30) }));
      blob(out, x + 0.85, 0, z - 0.2);
      if (on) { const u = q((T(f) * 1.2 + hh(i)) % 1, 20); fx(out, `wv${u}y`, 300, 300, (p) => waves(p, u, "#ffd86b"), x, 1.6 + 1.5 * u, z, 1.6, 1.6, { rot: Math.PI / 2 }); }
    });
  }

  private fiveGhz(out: Stage, cam: CamInfo, f: number, t: number) {
    const five = f >= F.switches - 1;
    this.monster(out, five ? "five" : "glitch", five ? 3 : 1, f, five ? 1.05 : 0.85);
    if (f >= F.switches - 1 && f < F.switches + 9) { const u = q((f - F.switches + 1) / 10, 30); fx(out, `burst${u}w`, 500, 500, (p) => fxBurst(p, u, "#d9c8ff", 14, 60, 240), MON_HEAD[0], MON_HEAD[1], MON_HEAD[2] + 1, MON_SIZE * 1.3, MON_SIZE * 1.3); }
    if (f >= 1258) {
      // waves from the square sail straight past it now
      STANDS.slice(0, 6).forEach(([x, z], i) => {
        if (Math.hypot(cam.pos.x - x - 0.85, cam.pos.z - z + 0.2) < 7) return; // no cut-off faces under the lens
        out.places.push(cardPlace(cam, `standtrue0`, microStand(true, 0), 500, 620, 610, 1.15, x, 0, z));
        const who: Who = { i: i + 30, o: FOLK[i % 6], okey: `f${i % 6}` };
        out.places.push(person(cam, who, x + 0.85, 0, z - 0.2, FRONT, { mode: "stand", expr: "shock", look: 1, blink: lidAt(t, i + 30) }));
        blob(out, x + 0.85, 0, z - 0.2);
      });
      for (let n = 0; n < 6; n++) {
        const u = (T(f) * 0.6 + n / 6) % 1;
        fx(out, `wv${q(u * 3 % 1, 20)}y`, 300, 300, (p) => waves(p, q(u * 3 % 1, 20), "#ffd86b"), MON_HEAD[0] - 6 + n * 2.4, 4 + 30 * u, MON_HEAD[2] + 6, 4, 4, { rot: Math.PI / 2 });
      }
    }
  }

  private routerGag(out: Stage, cam: CamInfo, f: number, t: number) {
    const leds = f < F.unplug ? "evil" : f < F.plugBack ? "off" : f < F.bootOk ? "boot" : "ok";
    const lt = q((t * 2) % 1, 8);
    out.places.push(cardPlace(cam, `router${leds}${leds === "boot" ? lt : 0}`, (p) => router(p, leds, lt), 500, 340, 330, 0.3, ROUTER[0], ROUTER[1], ROUTER[2]));
    const walking = f < F.walk1;
    const x = walking ? parentWalkX(f) : PARENT_ROUTER[0];
    const holding = f >= F.unplug - 2 && f < F.plugBack;
    const expr: Expr = f < F.unplug ? "stern" : f < F.plugBack ? "neutral" : "smile_closed";
    if (walking && f > F.walk0) {
      const ph = q((T(f) * 0.8 / 1.4) % 1, 120), view = viewOf(cam, x, PARENT_ROUTER[2], 1, 0);
      out.places.push(person(cam, parentWho, x, 0, PARENT_ROUTER[2], view, { mode: "stroll", phase: ph, expr, blink: lidAt(t, 2) },
        { mode: "march", phase: ph, expr, stomp: 0.55, stride: 0.875 * view.fs, blink: lidAt(t, 2) }));
    } else {
      out.places.push(person(cam, parentWho, x, 0, PARENT_ROUTER[2], FRONT, { mode: "stand", expr, prop: holding ? "plug" : null, facing: 1,
        blink: lidAt(t, 2, [T(F.unplug), T(F.plugBack)]) }));
    }
    blob(out, x, 0, PARENT_ROUTER[2]);
  }

  private family(out: Stage, cam: CamInfo, f: number, t: number) {
    out.places.push(cardPlace(cam, "router-ok", (p) => router(p, "ok"), 500, 340, 330, 0.3, ROUTER[0], ROUTER[1], ROUTER[2]));
    out.places.push(person(cam, parentWho, PARENT_ROUTER[0], 0, PARENT_ROUTER[2], FRONT, { mode: "stand", expr: "dazed", prop: "phone", screen: screenPassword, screenKey: "pw", blink: lidAt(t, 2) }));
    blob(out, PARENT_ROUTER[0], 0, PARENT_ROUTER[2]);
    out.places.push(person(cam, kidWho, PARENT_ROUTER[0] - 0.85, 0, PARENT_ROUTER[2] + 0.2, FRONT, { mode: "stand", expr: "dazed", blink: lidAt(t, 1) }, {}, 0.72));
    blob(out, PARENT_ROUTER[0] - 0.85, 0, PARENT_ROUTER[2] + 0.2, 0.72);
    out.places.push(cardPlace(cam, "catsit", (p) => cat(p, "sit"), 600, 400, 385, 0.42, PARENT_ROUTER[0] - 1.5, 0, PARENT_ROUTER[2] + 0.5));
    blob(out, PARENT_ROUTER[0] - 1.5, 0, PARENT_ROUTER[2] + 0.5, 0.6);
  }
}
export { THREE };
