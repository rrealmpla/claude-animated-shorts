// usage: node scripts/stills.mjs <CompositionId> <outPrefix> <frame,frame,...> [scale=0.5]
// env: ENTRY=src/sandboxes/<n>/index.tsx (render a sandbox), CHROME=<path to chrome>, GL=angle|swangle|egl|vulkan
//      REMOTION_TMP=<big drive folder> (every bundle copies public/ into the temp dir)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
if (process.env.REMOTION_TMP) { fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true }); process.env.TEMP = process.env.TMP = process.env.TMPDIR = process.env.REMOTION_TMP; }
const { bundle } = await import("@remotion/bundler");
const { renderStill, selectComposition } = await import("@remotion/renderer");
const [id, prefix, frames, scale = "0.5"] = process.argv.slice(2);
if (!id || !prefix || !frames) { console.error("usage: node scripts/stills.mjs <CompositionId> <outPrefix> <frames,...> [scale]"); process.exit(1); }
const findChrome = () => {
  if (process.env.CHROME) return process.env.CHROME;
  const c = os.platform() === "win32" ? ["C:/Program Files/Google/Chrome/Application/chrome.exe"]
    : os.platform() === "darwin" ? ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"]
    : ["/opt/pw-browsers/chromium", "/usr/bin/google-chrome", "/usr/bin/chromium"];
  return c.find((p) => fs.existsSync(p) && fs.statSync(p).isFile()) ?? null; // null: Remotion downloads its own headless shell
};
const browserExecutable = findChrome();
// angle = real GPU (Windows/macOS/Linux with a GPU); swangle = software, works anywhere but slow
const chromiumOptions = { gl: process.env.GL || (os.platform() === "linux" && !fs.existsSync("/dev/dri") ? "swangle" : "angle") };
fs.mkdirSync(path.dirname(path.resolve(prefix)), { recursive: true });
const serveUrl = await bundle({ entryPoint: path.resolve(process.env.ENTRY || "src/index.ts"), publicDir: path.resolve("public") });
const composition = await selectComposition({ serveUrl, id, browserExecutable, chromiumOptions });
const onBrowserLog = (l) => { if (l.type === "error" || l.type === "warning") console.log(`[${l.type}]`, l.text.slice(0, 300)); };
for (const f of frames.split(",").map(Number)) {
  const t0 = Date.now();
  await renderStill({ composition, serveUrl, frame: f, output: `${prefix}${f}.jpg`, imageFormat: "jpeg", jpegQuality: 88, scale: Number(scale),
    browserExecutable, chromiumOptions, timeoutInMilliseconds: 120000, onBrowserLog, inputProps: { post: { dpr: Number(scale) } } });
  console.log("still", f, ((Date.now() - t0) / 1000).toFixed(1) + "s");
}
