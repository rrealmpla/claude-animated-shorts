// Timeline + camera grammar shared by every short. A short describes itself as plain data (a Story): shots, camera
// keys, impact kicks, a depth-of-field table and foreground framing props. compileStory() turns that into the
// functions the renderer needs (camAt, layersAt, dofAt, ...).
//
// Camera grammar (measured from the reference, see references/reports/motion.md):
// - every move is a symmetric smootherstep glide of 18-40 f; a reframe bigger than ~half a frame or 40 % zoom is a CUT
// - every hold creeps: push-in 0.15-0.35 %/f (pushK), ~0.6 %/f for ~35 f on punch words
// - rolls of 4-5 deg (0.035-0.08 rad) over >= 18 f on emphasis beats
// - impacts = kicks: the image offset flips sign every frame and decays over 7 f. No hand-held float.
import type { Light } from "./lights";

export type V3 = [number, number, number];
export const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const u = clamp01(x); return u * u * (3 - 2 * u); };
export const easeOut = (u: number) => 1 - (1 - clamp01(u)) ** 4;
/** piecewise-linear lookup: pts sorted by x */
export const lin = (pts: [number, number][], x: number) => {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return pts[pts.length - 1][1];
};
/** deterministic hash in [0, 1) for per-character variation (never Math.random: every frame must be reproducible) */
export const hh = (i: number, s = 0) => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

// ---------------- camera ----------------
export type Cam = { pos: V3; look: V3; fov: number; roll: number };
export type Shot = Partial<Cam> & { pos: V3; look: V3 };
/** a camera key: from frame f use framing s; glide into it over dur frames (default 24), or hard-cut when cut = true.
 *  Glides are centred on the beat: start a glide dur/2 before the word it lands on. */
export type Key = { f: number; dur?: number; cut?: boolean; s: (f: number) => Shot };
/** reference camera ease: symmetric smootherstep (attack = release) */
export const glide = (u: number) => { const x = clamp01(u); return x * x * x * (x * (6 * x - 15) + 10); };
const mixCam = (a: Cam, b: Cam, k: number): Cam => ({
  pos: a.pos.map((v, i) => v + (b.pos[i] - v) * k) as V3, look: a.look.map((v, i) => v + (b.look[i] - v) * k) as V3,
  fov: a.fov + (b.fov - a.fov) * k, roll: a.roll + (b.roll - a.roll) * k,
});
const full = (c: Shot): Cam => ({ fov: 40, roll: 0, ...c });
export const runKeys = (keys: Key[], f: number) => {
  let cur = full(keys[0].s(f));
  for (let i = 1; i < keys.length; i++) {
    const k = keys[i];
    if (f < k.f) break;
    cur = k.cut ? full(k.s(f)) : mixCam(cur, full(k.s(f)), glide((f - k.f) / (k.dur ?? 24)));
  }
  return cur;
};
/** push-in factor since f0: the subject grows ~rate per frame; `punch` raises it (8 f soft edges) for the first n frames */
export const pushK = (f: number, f0: number, rate: number, punch = 0, n = 35) => {
  const x = Math.max(0, f - f0);
  let s = rate * x;
  if (punch > rate) for (let i = 0; i < Math.min(x, n); i++) s += (punch - rate) * Math.max(0, Math.min(1, (i + 0.5) / 8, (n - i - 0.5) / 8));
  return Math.exp(-s);
};
/** dolly push: the camera slides toward the look point by factor k (1 = at pos, <1 = closer) */
export const dolly = (pos: V3, look: V3, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos: [look[0] + (pos[0] - look[0]) * k, look[1] + (pos[1] - look[1]) * k, look[2] + (pos[2] - look[2]) * k], look, ...rest });
/** zoom push (camera stays put; use when the lens sits right next to a wall or tower): tan(fov/2) shrinks by k */
export const zoom = (pos: V3, look: V3, fov: number, k: number, rest: Partial<Cam> = {}): Shot =>
  ({ pos, look, fov: (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * k), ...rest });
/** a roll-only move on top of an existing framing */
export const rolled = (s: (f: number) => Shot, roll: number) => (f: number): Shot => ({ ...s(f), roll });
/** the usual creeping hold: dolly from pos toward look, pushing in at rate %/f from frame f0 */
export const creep = (pos: V3, look: V3, f0: number, o: { rate?: number; punch?: number; n?: number; fov?: number; roll?: number } = {}) =>
  (f: number): Shot => dolly(pos, look, pushK(f, f0, o.rate ?? 0.0022, o.punch ?? 0, o.n ?? 35), { fov: o.fov ?? 40, roll: o.roll ?? 0 });

// ---------------- story ----------------
export type ShotDef = {
  id: number; a: number; b: number; light: Light;
  /** sun override for this shot (degrees, camera-relative: az 0 = backlight, +90 = from screen right, 180 = behind the lens) */
  sunAz?: number; sunEl?: number;
  /** keep scenery that stands in front of this shot's lens (rooftops framing a sky shot); default: the culler removes it */
  noCull?: boolean;
};
/** depth of field: cInf = blur-disc radius in px at 1080x1920 for things at infinity (0 = all sharp). Switches on
 *  cuts, or ramps over dur frames. focus = world point (default: the camera look point). */
export type Dof = { f: number; dur?: number; cInf: number; focus?: (f: number) => V3 };
/** near framing prop, visible while a <= f < b (keep a..b inside ONE shot). kit = a Kenney name build.ts kitClone() accepts */
export type Fg = { a: number; b: number; kit: string; pos: V3; s?: number; yaw?: number };

export type Story = {
  fps: number;
  total: number;
  shots: ShotDef[];
  cams: Record<number, Key[]>;
  /** crossfade length in frames INTO shot id (place/time changes only; everything else is a cut) */
  xfade?: Record<number, number>;
  /** a 4-frame white flash at this frame (after the hook), or undefined */
  flashAt?: number;
  /** impact kicks: [time in s, gain] (1 = a bolt snapping, 1.6 = a bridge hitting water, 0.5 = a hammer blow) */
  kicks?: [number, number][];
  dof?: Dof[];
  foreground?: Fg[];
};

export type Compiled = ReturnType<typeof compileStory>;
export const compileStory = (S: Story) => {
  const shots = S.shots, xfade = S.xfade ?? {}, kicks = S.kicks ?? [], dof = S.dof ?? [{ f: 0, cInf: 0 }];
  for (const s of shots) if (!S.cams[s.id]) throw new Error(`story: shot ${s.id} has no camera keys`);
  const shot = (id: number) => { const s = shots.find((x) => x.id === id); if (!s) throw new Error(`story: no shot ${id}`); return s; };
  const shotAt = (f: number) => shots.find((s) => f >= s.a && f < s.b) ?? shots[shots.length - 1];
  /** layers to draw at frame f: base shot, plus the next shot fading in during a crossfade */
  const layersAt = (f: number): { id: number; alpha: number }[] => {
    for (let i = 1; i < shots.length; i++) {
      const s = shots[i], x = xfade[s.id];
      if (x && f >= s.a - x / 2 && f < s.a + x / 2) return [{ id: shots[i - 1].id, alpha: 1 }, { id: s.id, alpha: (f - (s.a - x / 2) + 1) / (x + 1) }];
    }
    return [{ id: shotAt(f).id, alpha: 1 }];
  };
  const kickAt = (t: number) => {
    let a = 0;
    for (const [t0, g] of kicks) {
      const n = Math.floor((t - t0) * S.fps + 1e-6);
      if (n >= 0 && n < 7) a += g * (n % 2 ? -1 : 1) * (1 - n / 7) ** 1.5;
    }
    return a;
  };
  const camAt = (id: number, f: number): Cam => {
    const c = runKeys(S.cams[id], f), a = kickAt(f / S.fps);
    if (!a) return c;
    const d: V3 = [c.look[0] - c.pos[0], c.look[1] - c.pos[1], c.look[2] - c.pos[2]];
    const L = Math.hypot(...d), h = Math.hypot(d[0], d[2]) || 1;
    const m = (3 / 640) * Math.tan((c.fov * Math.PI) / 360) * L * a; // metres at the look distance for 3 px x a
    return { ...c, look: [c.look[0] - (d[2] / h) * m, c.look[1] + 0.6 * m, c.look[2] + (d[0] / h) * m], roll: c.roll + a * 0.004 };
  };
  const dofAt = (f: number) => {
    let i = 0; while (i + 1 < dof.length && f >= dof[i + 1].f) i++;
    const d = dof[i], p = dof[Math.max(0, i - 1)];
    const k = d.dur ? Math.min(1, (f - d.f) / d.dur) : 1;
    return { cInf: p.cInf + (d.cInf - p.cInf) * k, focus: d.focus };
  };
  return { story: S, fps: S.fps, total: S.total, shots, shot, shotAt, layersAt, camAt, dofAt, kickAt, flashAt: S.flashAt, foreground: S.foreground ?? [] };
};
