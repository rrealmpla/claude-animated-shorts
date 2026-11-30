import { makeShort } from "../../engine/Short";
import { C, CARDS } from "./story";
import { EvilWifiWorld } from "./set";

export const EvilWifiShort = makeShort(C, (kit) => new EvilWifiWorld(kit), { cards: CARDS });
