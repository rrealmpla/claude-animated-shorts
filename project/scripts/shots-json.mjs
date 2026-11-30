// Compile a short's story.ts and print what the QA + sound steps need: node scripts/shots-json.mjs <name> [out.json]
// Writes {"fps","total","shots":[{id,a,b,light}],"xfade":[[a,b]],"flash":[a,b],"planned":[[a,b] ranges of cuts + kicks]}
// story.ts must export the compiled story as `C` (compileStory(...)), like the template does.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { build } from "esbuild";
const name = process.argv[2];
if (!name) { console.error("usage: node scripts/shots-json.mjs <name> [out.json]"); process.exit(1); }
const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "shots-")), "story.mjs");
await build({ entryPoints: [path.resolve(`src/videos/${name}/story.ts`)], bundle: true, format: "esm", platform: "node", outfile: tmp, logLevel: "error" });
const { C } = await import(pathToFileURL(tmp).href);
if (!C) { console.error("story.ts does not export C"); process.exit(1); }
const S = C.story;
const xf = Object.entries(S.xfade ?? {}).map(([id, n]) => { const s = C.shot(Number(id)); return [s.a - Math.floor(n / 2), s.a + Math.ceil(n / 2)]; });
const cuts = [];
for (const s of C.shots) for (const k of S.cams[s.id]) if (k.cut) cuts.push([k.f - 1, k.f]);
const kicks = (S.kicks ?? []).map(([t]) => [Math.round(t * C.fps), Math.round(t * C.fps) + 7]);
const out = { fps: C.fps, total: C.total, seconds: C.total / C.fps,
  shots: C.shots.map((s) => ({ id: s.id, a: s.a, b: s.b, light: s.light })), xfade: xf,
  ...(C.flashAt !== undefined ? { flash: [C.flashAt, C.flashAt + 4] } : {}), planned: [...cuts, ...kicks] };
const txt = JSON.stringify(out, null, 1);
if (process.argv[3]) { fs.mkdirSync(path.dirname(process.argv[3]), { recursive: true }); fs.writeFileSync(process.argv[3], txt); console.log("wrote", process.argv[3]); }
else console.log(txt);
