// EVILWIFI SHORT: the world (static set + moving pieces) and the cast per shot.
import * as THREE from "three";
import { StageWorld, quadUp } from "../../engine/world";
import { Batch, Kit, V, lam, prop, boxGeo } from "../../engine/build";
import { cobbleHD, grassHD, stoneHD, rng } from "../../engine/paint";
import { houseRow, hills, scatter, TREES } from "../../engine/sets";
import { Stage, CamInfo, newStage, beginStage, person, blob, fx, lidAt, viewOf, FRONT, LEAD, q, Who } from "../../engine/cast";
import { KID, PARENT, townsfolk, fxBurst, fxNote, Expr } from "../../engine/toon";
import { hh } from "../../engine/camera";
import { C, HERO, PARENT_AT, KID_GOLD, CHEER, JUMP, GROUP } from "./story";

const FOLK = [0, 1, 2, 3, 4, 5].map((v) => townsfolk(v));

export class EvilWifiWorld extends StageWorld {
  constructor(kit: Kit) { super(C, kit); }

  protected build() {
    const b = new Batch(), r = rng(7), R = this.root;
    // ground: cobbled square inside grass
    const grass = lam("grassHD", () => ({ map: grassHD() })), cob = lam("cobbleHD", () => ({ map: cobbleHD() }));
    b.add(quadUp(-900, 900, -900, 900, 450, 450, -0.01), grass);
    b.add(quadUp(-22, 22, -22, 22, 11, 11, 0.0), cob);
    // houses on four sides, fronts facing the square
    houseRow(b, r, { from: [-34, -26], dir: [1, 0], length: 68, facing: 0 });
    houseRow(b, r, { from: [-34, 26], dir: [1, 0], length: 68, facing: Math.PI });
    houseRow(b, r, { from: [-26, -18], dir: [0, 1], length: 36, facing: Math.PI / 2 });
    houseRow(b, r, { from: [26, -18], dir: [0, 1], length: 36, facing: -Math.PI / 2 });
    // fountain in the middle
    const stone = lam("fountainHD", () => ({ map: stoneHD("fountainHD") })), water = lam("fountainWater", () => ({ color: "#3fa7d6" }));
    b.add(new THREE.CylinderGeometry(2.6, 2.8, 0.7, 40), stone, new THREE.Matrix4().makeTranslation(0, 0.35, 0));
    b.add(new THREE.CylinderGeometry(2.3, 2.3, 0.05, 40), water, new THREE.Matrix4().makeTranslation(0, 0.66, 0));
    b.add(new THREE.CylinderGeometry(0.35, 0.45, 2.2, 16), stone, new THREE.Matrix4().makeTranslation(0, 1.1, 0));
    b.add(new THREE.CylinderGeometry(1.1, 0.4, 0.4, 24), stone, new THREE.Matrix4().makeTranslation(0, 2.3, 0));
    b.add(boxGeo(V(-9, 0, -14.6), V(-5, 0.45, -14)), lam("benchWood", () => ({ color: "#a8724a" })));
    // props + greenery
    for (const [x, z] of [[-18, -18], [18, -18], [-18, 18], [18, 18], [-6, -18], [6, 18]]) prop(b, this.kit, "lantern", x, 0, z, 2.8);
    prop(b, this.kit, "stall-red", -12, 0, -16, 3.2);
    prop(b, this.kit, "stall-green", 13, 0, -16.5, 3.2, 0.2);
    prop(b, this.kit, "cart", 15, 0, 14, 2.2, 2.2);
    scatter(b, this.kit, r, TREES, 120, { x0: -260, x1: 260, z0: -260, z1: 260, h0: 7, h1: 11, skip: (x, z) => Math.abs(x) < 40 && Math.abs(z) < 40 });
    hills(b, r);
    b.build(R);
    this.addSmoke([-14, 16, -30], 6);
  }

  protected stage(id: number, _f: number, t: number, cam: CamInfo): Stage {
    const out = newStage();
    beginStage(C.shot(id).light, cam);
    if (id === 1) this.hero(out, cam, t);
    if (id === 2) { this.crowd(out, cam, t); this.walker(out, cam, t); this.hero(out, cam, t); }
    if (id === 3) this.goldenPair(out, cam, t);
    return out;
  }

  /** the kid: neutral -> shocked on the punch word -> grin (blinks across each swap hide the change) */
  private hero(out: Stage, cam: CamInfo, t: number) {
    const swaps = [1.8, 2.4];
    const expr: Expr = t < 1.8 - LEAD ? "neutral" : t < 2.4 - LEAD ? "shock" : "grin";
    const who: Who = { i: 1, o: KID, okey: "kid" };
    out.places.push(person(cam, who, HERO[0], HERO[1], HERO[2], FRONT, { mode: "stand", expr, blink: lidAt(t, 1, swaps) }, {}, 0.72));
    blob(out, HERO[0], HERO[1], HERO[2], 0.72);
  }

  /** townsfolk: a loose ring round the square for the wide, plus a tight GROUP the medium shot is framed on.
   *  Everyone holds still and only waves / hops on the cheer cue. */
  private crowd(out: Stage, cam: CamInfo, t: number) {
    const on = t >= CHEER[0] - LEAD && t < CHEER[1];
    const spots: [number, number][] = [];
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2 + 0.2, d = 8 + hh(i) * 3;
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      if (Math.hypot(x - GROUP[0], z - GROUP[2]) > 3) spots.push([x, z]); // keep the ring out of the group's patch
    }
    // the group: two staggered rows, ~0.8 m apart, front row toward the square's centre
    ([[-1.2, 0.6], [0, 0.8], [1.2, 0.5], [-0.6, -0.4], [0.7, -0.5], [1.9, -0.3]] as const)
      .forEach(([dx, dz]) => spots.push([GROUP[0] + dx, GROUP[2] + dz]));
    for (let i = 0; i < spots.length; i++) {
      const [x, z] = spots[i];
      const o = FOLK[i % 6], who: Who = { i: i + 10, o, okey: `f${i % 6}` };
      const hop = on && i % 3 !== 1 ? Math.max(0, Math.sin(t * 7 + i)) * 0.15 : 0;
      const expr: Expr = on ? (["laugh", "grin", "smile"] as Expr[])[i % 3] : (["smile", "neutral", "smile_closed"] as Expr[])[i % 3];
      const wave = on && i % 4 !== 3 ? q(Math.sin(t * 9 + i * 1.3), 30) : undefined;
      out.places.push(person(cam, who, x, hop, z, FRONT, { mode: "stand", expr, wave, blink: lidAt(t, i + 10) }));
      blob(out, x, 0, z, 1, hop > 0 ? 0.6 : 1);
    }
  }

  /** someone strolling across the square along +x: side view when seen side-on, planted feet (0.7 m per step) */
  private walker(out: Stage, cam: CamInfo, t: number) {
    const sp = 1.1, x = -12 + sp * (t - 3.7), z = -4;
    const phase = q(((t * sp) / 1.4) % 1, 120);
    const view = viewOf(cam, x, z, 1, 0);
    const who: Who = { i: 40, o: FOLK[3], okey: "walker" };
    out.places.push(person(cam, who, x, 0, z, view, { mode: "stroll", phase, expr: "smile", blink: lidAt(t, 40) },
      { mode: "march", phase, expr: "smile", stomp: 0.55, stride: 0.875 * view.fs, blink: lidAt(t, 40) }));
    blob(out, x, 0, z);
    // a whistled note or two drifting up
    for (let n = 0; n < 2; n++) {
      const age = ((t + n * 0.8) % 1.6) / 1.6, pop = Math.min(1, age * 7) * (age > 0.82 ? (1 - age) / 0.18 : 1);
      if (pop > 0.02) fx(out, `note${n}`, 220, 260, (p) => fxNote(p, n), x + 0.25, 1.9 + 0.8 * age, z, 0.17 * pop, 0.2 * pop, { rot: 0.3 * Math.sin(age * 6 + n) });
    }
  }

  /** golden hour: parent + kid talking; the kid jumps on JUMP with a burst */
  private goldenPair(out: Stage, cam: CamInfo, t: number) {
    const talkP = Math.floor(t * 4) % 2 === 0 && t < JUMP;
    const parent: Who = { i: 2, o: PARENT, okey: "parent" }, kid: Who = { i: 1, o: KID, okey: "kid" };
    out.places.push(person(cam, parent, PARENT_AT[0], 0, PARENT_AT[2], FRONT, { mode: "stand", expr: talkP ? "grin" : "smile", facing: 1, blink: lidAt(t, 2) }));
    blob(out, PARENT_AT[0], 0, PARENT_AT[2]);
    const u = (t - JUMP) / 0.55, hop = u > 0 && u < 1 ? 0.55 * Math.sin(Math.PI * u) : 0;
    const expr: Expr = t < JUMP - LEAD ? "smile" : "laugh";
    out.places.push(person(cam, kid, KID_GOLD[0], hop, KID_GOLD[2], FRONT, { mode: "stand", expr, facing: -1, wave: hop > 0 ? 1 : undefined, blink: lidAt(t, 1, [JUMP]) }, {}, 0.72));
    blob(out, KID_GOLD[0], 0, KID_GOLD[2], 0.72, hop > 0 ? 0.5 : 1);
    if (t >= JUMP && t < JUMP + 6 / 30) {
      const b = (t - JUMP) / (6 / 30);
      fx(out, `burst${q(b, 30)}`, 500, 500, (p) => fxBurst(p, q(b, 30)), KID_GOLD[0], 1.2 + hop, KID_GOLD[2] + 0.05, 1.1, 1.1);
    }
  }
}
