// Set dressing helpers on top of build.ts: rows of houses along a street, rolling hills on the horizon, tree and
// flower scatter. Everything goes through house() / prop(), so the sight-line culler still keeps every lens clear.
// All helpers are deterministic: pass a seeded rng from paint.ts (rng(seed)), never Math.random.
import * as THREE from "three";
import { Batch, Kit, V, house, prop, lam } from "./build";

type R = () => number;
const pick = <T,>(r: R, a: readonly T[]) => a[Math.floor(r() * a.length) % a.length];

/** a terrace of gabled houses whose fronts face `facing` (radians; 0 = fronts toward +z), running from `from` along
 *  the unit direction `dir` for `length` m. Widths 7/9 m, wall heights 7/8.4/9.8 m, 8 m deep, 8 painted styles. */
export const houseRow = (b: Batch, r: R, o: {
  from: [number, number]; dir: [number, number]; length: number; facing: number; y?: number;
  gapChance?: number; skip?: (x: number, z: number) => boolean; heights?: number[]; widths?: number[];
}) => {
  const hs = o.heights ?? [7, 8.4, 9.8], ws = o.widths ?? [7, 9];
  let s = 0;
  while (s < o.length) {
    const w = pick(r, ws), h = pick(r, hs), c = s + w / 2;
    const x = o.from[0] + o.dir[0] * c, z = o.from[1] + o.dir[1] * c;
    if (!o.skip?.(x, z)) house(b, x, z, o.facing, w, 8, h, Math.floor(r() * 8), o.y ?? 0);
    s += w + (r() < (o.gapChance ?? 0.2) ? 2.5 : 0.25);
  }
};

/** a ring of soft green hills on the horizon (half-ellipsoids, radius ~ring m from the origin) */
export const hills = (b: Batch, r: R, o: { ring?: number; n?: number; y?: number; cols?: string[] } = {}) => {
  const ring = o.ring ?? 380, n = o.n ?? 8, cols = o.cols ?? ["#78b257", "#6aa24e", "#8bbf63"];
  const g = new THREE.SphereGeometry(1, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2);
  const ms = cols.map((c, i) => lam("hill" + i + c, () => ({ color: c })));
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.5, d = ring * (0.85 + r() * 0.3);
    b.add(g, ms[i % ms.length], new THREE.Matrix4().compose(V(Math.cos(a) * d, (o.y ?? 0) - 2, Math.sin(a) * d), new THREE.Quaternion(), V(160 + r() * 90, 40 + r() * 25, 120 + r() * 30)));
  }
};

export const TREES = ["tree_oak", "tree_default", "tree_detailed", "tree_fat", "tree-high-round", "tree"] as const;
export const BUSHES = ["plant_bushLarge", "plant_bushDetailed", "plant_bush"] as const;
export const FLOWERS = ["flower_redA", "flower_yellowA", "flower_purpleA"] as const;

/** scatter n Kenney props in the box x0..x1, z0..z1, heights h0..h1, skipping anything `skip` rejects */
export const scatter = (b: Batch, kit: Kit, r: R, names: readonly string[], n: number, o: {
  x0: number; x1: number; z0: number; z1: number; h0: number; h1: number; y?: number; skip?: (x: number, z: number) => boolean;
}) => {
  for (let i = 0; i < n; i++) {
    const x = o.x0 + r() * (o.x1 - o.x0), z = o.z0 + r() * (o.z1 - o.z0);
    if (o.skip?.(x, z)) continue;
    prop(b, kit, pick(r, names), x, o.y ?? 0, z, o.h0 + r() * (o.h1 - o.h0), r() * 6.28);
  }
};
