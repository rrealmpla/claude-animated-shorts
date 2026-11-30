// Final render + sound + QA: node scripts/render.mjs <name> [--scale 1.3333] [--frames 0-89] [--crf 16]
//   1. remotion render -> out/<name>/video.mp4 (silent: Remotion writes an empty audio track)
//   2. mux work/<name>/audio/mix.wav (if present) -> out/<name>/final.mp4, mapping the video of 1 and the audio of 2
//   3. shots.json + scripts/short_qa.py -> out/<name>/qa/ (report + contact sheets)
// --scale 1.3333 = the 1440x2560 (2K vertical) final; --scale 0.5 for quick previews. GL=swangle on machines without a GPU.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
const args = process.argv.slice(2);
const name = args[0];
if (!name) { console.error("usage: node scripts/render.mjs <name> [--scale 1.3333] [--frames a-b] [--crf 16]"); process.exit(1); }
const opt = (k, d) => { const i = args.indexOf(k); return i > 0 ? args[i + 1] : d; };
const comp = name.split("-").map((s) => s[0].toUpperCase() + s.slice(1)).join("") + "Short";
const out = path.join("out", name);
fs.mkdirSync(out, { recursive: true });
if (process.env.REMOTION_TMP) { fs.mkdirSync(process.env.REMOTION_TMP, { recursive: true }); process.env.TEMP = process.env.TMP = process.env.TMPDIR = process.env.REMOTION_TMP; }
const run = (cmd, a) => { console.log(">", cmd, a.join(" ")); const r = spawnSync(cmd, a, { stdio: "inherit", shell: process.platform === "win32" }); if (r.status) process.exit(r.status); };
const video = path.join(out, "video.mp4");
const ra = ["remotion", "render", "src/index.ts", comp, video, "--codec", "h264", "--crf", opt("--crf", "16"), "--scale", opt("--scale", "1.3333")];
if (opt("--frames")) ra.push("--frames", opt("--frames"));
if (process.env.GL) ra.push("--gl", process.env.GL);
if (process.env.CHROME) ra.push("--browser-executable", process.env.CHROME);
ra.push("--timeout", opt("--timeout", "300000")); // 3D frames with 4096 shadow maps can take far longer than the 30 s default
const soft = process.env.GL === "swangle" || process.env.GL === "swiftshader";
if (opt("--concurrency") || soft) ra.push("--concurrency", opt("--concurrency", "1"));
// previews below 1x: R3F clamps dpr to >= 1, so force the smaller WebGL buffer (the final at 1.3333 needs nothing)
if (Number(opt("--scale", "1.3333")) < 1) ra.push("--props", JSON.stringify({ post: { dpr: Number(opt("--scale")) } }));
run("npx", ra);
let final = video;
const mix = path.join("work", name, "audio", "mix.wav");
if (fs.existsSync(mix)) {
  final = path.join(out, "final.mp4");
  const from = opt("--frames") ? Number(opt("--frames").split("-")[0]) / 30 : 0; // a partial render takes the matching audio
  run("ffmpeg", ["-y", "-v", "error", "-i", video, "-ss", String(from), "-i", mix, "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "320k", "-shortest", "-movflags", "+faststart", final]);
} else console.log(`(no ${mix} yet: run python audio/sound.py work/${name}/sound.json, then this again)`);
run("node", ["scripts/shots-json.mjs", name, path.join(out, "shots.json")]);
run(process.platform === "win32" ? "python" : "python3", ["scripts/short_qa.py", final, path.join(out, "qa"), path.join(out, "shots.json")]);
console.log("final:", final);
