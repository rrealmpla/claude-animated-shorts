// Add Kenney CC0 models (kenney.nl, e.g. Nature Kit, Fantasy Town Kit, City Kit) to public/kenney/:
//   node scripts/add-kenney.mjs <unzipped kit folder> [name ...]   (no names = every .glb in the kit)
// Copies the GLB files (and the Textures/ folder newer kits reference), refusing anything that is not a real
// binary glTF (a Git LFS pointer or an HTML error page would silently become a missing prop).
// Then list the new names in your short's makeShort(..., { kit: [...] }) or add them to KENNEY in src/engine/world.ts.
import fs from "node:fs";
import path from "node:path";
const [dir, ...names] = process.argv.slice(2);
if (!dir) { console.error("usage: node scripts/add-kenney.mjs <kit folder> [name ...]"); process.exit(1); }
const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
const all = walk(dir);
const glbs = all.filter((f) => f.endsWith(".glb") && (!names.length || names.includes(path.basename(f, ".glb"))));
fs.mkdirSync("public/kenney/Textures", { recursive: true });
let ok = 0;
for (const f of glbs) {
  const head = Buffer.alloc(4); const fd = fs.openSync(f, "r"); fs.readSync(fd, head, 0, 4, 0); fs.closeSync(fd);
  if (head.toString() !== "glTF") { console.warn("skip (not binary glTF):", f); continue; }
  fs.copyFileSync(f, path.join("public/kenney", path.basename(f))); ok++;
}
for (const t of all.filter((f) => /[\\/]Textures[\\/][^\\/]+\.png$/i.test(f))) fs.copyFileSync(t, path.join("public/kenney/Textures", path.basename(t)));
console.log(`added ${ok} models to public/kenney/`);
if (names.length) for (const n of names) if (!glbs.some((g) => path.basename(g, ".glb") === n)) console.warn("not found in kit:", n);
