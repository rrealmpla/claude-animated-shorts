import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { TemplateShort } from "./videos/template";
import { EvilWifiShort } from "./videos/evil-wifi";
import { ArtSheet } from "./videos/evil-wifi/ArtSheet";
// new-short.mjs registers new shorts above this line

export const Root: React.FC = () => (
  <>
    <Composition id="TemplateShort" component={TemplateShort.Component} durationInFrames={TemplateShort.frames} fps={30} width={1080} height={1920} />
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="EvilWifiShort" component={EvilWifiShort.Component} durationInFrames={EvilWifiShort.frames} fps={30} width={1080} height={1920} />
    <Composition id="EvilWifiArt" component={ArtSheet} durationInFrames={1} fps={30} width={1500} height={1320} />
    {/* new-short.mjs registers new compositions above this line */}
  </>
);
