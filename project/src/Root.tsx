import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { TemplateShort } from "./videos/template";
// new-short.mjs registers new shorts above this line

export const Root: React.FC = () => (
  <>
    <Composition id="TemplateShort" component={TemplateShort.Component} durationInFrames={TemplateShort.frames} fps={30} width={1080} height={1920} />
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
    {/* new-short.mjs registers new compositions above this line */}
  </>
);
