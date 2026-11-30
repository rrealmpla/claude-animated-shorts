// Scaffold a new short from the template: node scripts/new-short.mjs <name>      (name: lower-case-with-dashes)
//  - src/videos/<name>/  (story.ts, set.ts, index.ts copied from src/videos/template, classes renamed)
//  - registers the composition <Pascal>Short in src/Root.tsx
//  - work/<name>/        (SCRIPT.md skeleton, sound.json skeleton, voice/)
import fs from "node:fs";
import path from "node:path";
const name = process.argv[2];
if (!name || !/^[a-z][a-z0-9-]*$/.test(name)) { console.error("usage: node scripts/new-short.mjs <lower-case-name>"); process.exit(1); }
const Pascal = name.split("-").map((s) => s[0].toUpperCase() + s.slice(1)).join("");
const comp = `${Pascal}Short`, world = `${Pascal}World`;
const dst = path.join("src/videos", name);
if (fs.existsSync(dst)) { console.error(`${dst} exists`); process.exit(1); }
fs.mkdirSync(dst, { recursive: true });
for (const f of ["story.ts", "set.ts", "index.ts"]) {
  let s = fs.readFileSync(path.join("src/videos/template", f), "utf8");
  s = s.replaceAll("TemplateWorld", world).replaceAll("TemplateShort", comp).replaceAll("TEMPLATE SHORT", `${Pascal.toUpperCase()} SHORT`);
  fs.writeFileSync(path.join(dst, f), s);
}
const rootP = "src/Root.tsx";
let root = fs.readFileSync(rootP, "utf8");
root = root.replace("// new-short.mjs registers new shorts above this line", `import { ${comp} } from "./videos/${name}";\n// new-short.mjs registers new shorts above this line`);
root = root.replace("    {/* new-short.mjs registers new compositions above this line */}",
  `    <Composition id="${comp}" component={${comp}.Component} durationInFrames={${comp}.frames} fps={30} width={1080} height={1920} />\n    {/* new-short.mjs registers new compositions above this line */}`);
fs.writeFileSync(rootP, root);
const work = path.join("work", name);
fs.mkdirSync(path.join(work, "voice"), { recursive: true });
fs.writeFileSync(path.join(work, "SCRIPT.md"), `# ${Pascal} (working title) - script v1

Facts (with sources):
- ...

Hook line: the absurd true fact in one sentence.
Setting: year, place, pride.
Action beats 1-3, each a little bigger.
The snap.
Luckily ... / Unluckily ...
The idea, through one everyday analogy.
The consequence.
The callback twist.
`);
const snd = JSON.parse(fs.readFileSync("work/template/sound.json", "utf8"));
snd.sfx = []; snd.music.hits = [];
fs.writeFileSync(path.join(work, "sound.json"), JSON.stringify(snd, null, 2) + "\n");
console.log(`created ${dst}/ (composition ${comp}) and ${work}/`);
console.log(`stills: node scripts/stills.mjs ${comp} out/${name}/x_ 30,90 0.5`);
