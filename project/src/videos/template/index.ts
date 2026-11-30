import { makeShort } from "../../engine/Short";
import { C } from "./story";
import { TemplateWorld } from "./set";

export const TemplateShort = makeShort(C, (kit) => new TemplateWorld(kit));
