import { makeShort } from "../../engine/Short";
import { C } from "./story";
import { EvilWifiWorld } from "./set";

export const EvilWifiShort = makeShort(C, (kit) => new EvilWifiWorld(kit));
