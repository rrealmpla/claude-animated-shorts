// makeShort(): one Remotion component per short, from a compiled story and a StageWorld subclass.
// Post chain: InkPass (world ink lines, own pass) -> lens blur pre + main (thin-lens DOF from the story's DOF table)
//   -> bloom (emissive only) -> NEUTRAL tone mapping -> colour grade, MSAA 4.
// Ink runs before the DOF so lines blur with what they belong to; bloom after the DOF so glows defocus with their
// source; the grade is display-referred, so it comes after tone mapping. Every pixel-sized parameter is specified at
// 1080x1920 and scaled with the output size, so stills at --scale 0.5 and the 1440x2560 final match.
// Place changes crossfade by stacking a second canvas for the fade frames; an optional 4-frame white flash.
import React, { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { AbsoluteFill, continueRender, delayRender, getInputProps, useCurrentFrame } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import { EffectComposer } from "@react-three/postprocessing";
import { BlendFunction, BloomEffect, ToneMappingEffect, ToneMappingMode } from "postprocessing";
import { InkPass, noInkFallback } from "./ink";
import { LensBlur, GrainEffect } from "./lensblur";
import { GradeEffect, GRADES, GRADE_STRENGTH, gradeFor } from "./grade";
import type { Kit } from "./build";
import type { Compiled } from "./camera";
import { loadKit, StageWorld } from "./world";
import { CardOverlay, Card } from "./cards";

/** A/B switches for test stills only (inputProps `{ post: { ink: false, ... } }`); everything but grain is on by default. */
type PostToggles = { ink: boolean; lens: boolean; pre: boolean; bloom: boolean; grade: boolean; grain: boolean };
const toggles = (): PostToggles => ({ ink: true, lens: true, pre: true, bloom: true, grade: true, grain: false, ...((getInputProps() as { post?: Partial<PostToggles> }).post ?? {}) });

/** Bloom for emissive sources only. Its MIP chain always starts at 540x960 whatever the output size, so the glow keeps
 *  the same size relative to the frame at 540, 1080 and 1440 widths. ADD blend: HDR-safe. */
const makeBloom = () => {
  const b = new BloomEffect({ blendFunction: BlendFunction.ADD, intensity: 0.5, luminanceThreshold: 1.0, luminanceSmoothing: 0.2, mipmapBlur: true, levels: 6, radius: 0.6 });
  const mip = b.mipmapBlurPass;
  const setSize = mip.setSize.bind(mip);
  mip.setSize = (w: number, h: number) => setSize(Math.round((1920 * w) / Math.max(h, 1)), 1920);
  return b;
};
const fwd = new THREE.Vector3();
/** test stills only: inputProps `{ post: { dpr: 0.5 } }` forces the WebGL buffer size (R3F clamps dpr to >= 1) */
const dprOverride = () => (getInputProps() as { post?: { dpr?: number } }).post?.dpr;

export type ShortOpts = {
  /** Kenney model names this short uses (default: the whole KENNEY list in world.ts) */
  kit?: string[];
  /** background colour behind the canvases (only visible if a frame fails to draw) */
  bg?: string;
  /** on-screen title cards (what-if timestamps). Off by default: most shorts have no text on screen. */
  cards?: Card[];
};

export const makeShort = (C: Compiled, makeWorld: (kit: Kit) => StageWorld, opts: ShortOpts = {}) => {
  const useKit = () => {
    const [kit, setKit] = useState<Kit | null>(null);
    const [handle] = useState(() => delayRender("set kit"));
    useEffect(() => { loadKit(opts.kit).then((k) => { setKit(k); continueRender(handle); }); }, [handle]);
    return kit;
  };

  const Inner: React.FC<{ id: number; kit: Kit }> = ({ id, kit }) => {
    const f = useCurrentFrame();
    const { camera, scene } = useThree();
    const world = useMemo(() => makeWorld(kit), [kit]);
    const on = useMemo(toggles, []);
    const fx = useMemo(() => ({
      ink: new InkPass(scene, camera as THREE.PerspectiveCamera),
      lens: new LensBlur({ maxCoC: 24, nearScale: 1.2 }),
      bloom: makeBloom(),
      tone: new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL }),
      grade: new GradeEffect(GRADES.day, GRADE_STRENGTH.day),
      grain: new GrainEffect({ amount: 0.025, cellPx: 1.5 }), // OFF by default: the reference has no grain and it quadruples the file size
    }), [camera, scene]);
    useEffect(() => () => fx.ink.dispose(), [fx]);
    const post = useMemo(() => {
      const passes: object[] = [];
      if (on.ink) passes.push(fx.ink);
      if (on.lens && on.pre) passes.push(fx.lens.pre);
      if (on.lens) passes.push(fx.lens.main);
      if (on.bloom) passes.push(fx.bloom);
      passes.push(fx.tone);
      if (on.grade) passes.push(fx.grade);
      if (on.grain) passes.push(fx.grain);
      return (
        <EffectComposer multisampling={4}>
          {passes.map((p, i) => <primitive key={i} object={p} dispose={null} />)}
        </EffectComposer>
      );
    }, [fx, on]);
    const cam = camera as THREE.PerspectiveCamera;
    const fpt = world.update(id, f, cam, scene);
    noInkFallback(world.root);
    // thin-lens focus: distance along the view axis to the focus point
    cam.getWorldDirection(fwd);
    fx.lens.focus = Math.max(0.3, fpt.sub(cam.position).dot(fwd));
    fx.lens.cInf = C.dofAt(f).cInf;
    gradeFor(fx.grade, C.shot(id).light);
    fx.grain.seed = f;
    return (
      <>
        <primitive object={world.root} dispose={null} />
        {post}
      </>
    );
  };

  const ShotView: React.FC<{ id: number; kit: Kit; alpha: number }> = ({ id, kit, alpha }) => (
    <AbsoluteFill style={{ opacity: alpha }}>
      <ThreeCanvas width={1080} height={1920} {...(dprOverride() ? { dpr: dprOverride() } : {})} shadows gl={{ antialias: false, stencil: false, powerPreference: "high-performance", toneMappingExposure: 1.0 }}
        camera={{ fov: 40, near: 0.2, far: 1500 }}>
        <Inner id={id} kit={kit} />
      </ThreeCanvas>
    </AbsoluteFill>
  );

  const Component: React.FC = () => {
    const f = useCurrentFrame();
    const kit = useKit();
    if (!kit) return null;
    const fa = C.flashAt;
    const flash = fa !== undefined && f >= fa && f < fa + 4 ? [1, 0.75, 0.45, 0.2][f - fa] : 0;
    return (
      <AbsoluteFill style={{ background: opts.bg ?? "#cfe3f2" }}>
        {C.layersAt(f).map((l, i) => <ShotView key={i ? "over" : "base"} id={l.id} kit={kit} alpha={l.alpha} />)}
        {flash > 0 && <AbsoluteFill style={{ background: "#ffffff", opacity: flash }} />}
        {opts.cards?.length ? <CardOverlay cards={opts.cards} /> : null}
      </AbsoluteFill>
    );
  };
  return { Component, frames: C.total, fps: C.fps };
};
