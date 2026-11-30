// Timing check without a GPU: every Nth frame as a still, held N frames, cut to the mix.
//   node scripts/animatic.mjs <name> [every=6] [scale=0.35]   -> out/<name>/animatic.mp4
// At ~8 s a still in software GL, every=6 on a 1700-frame short is ~40 min (1 tab); on a GPU it's a few minutes.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
const [name, every = "6", scale = "0.35"] = process.argv.slice(2);
if (!name) { console.error("usage: node scripts/animatic.mjs <name> [every] [scale]"); process.exit(1); }
const comp = name.split("-").map((s) => s[0].toUpperCase() + s.slice(1)).join("") + "Short";
const sj = spawnSync("node", ["scripts/shots-json.mjs", name], { encoding: "utf8" });
const total = JSON.parse(sj.stdout).total, N = Number(every);
const dir = path.join("out", name, "animatic");
fs.mkdirSync(dir, { recursive: true });
const frames = [];
for (let f = 0; f < total; f += N) if (!fs.existsSync(path.join(dir, `a_${f}.jpg`))) frames.push(f); // resumable
if (frames.length) {
  const r = spawnSync("node", ["scripts/stills.mjs", comp, path.join(dir, "a_"), frames.join(","), scale], { stdio: "inherit" });
  if (r.status) process.exit(r.status);
}
const list = [];
for (let f = 0; f < total; f += N) list.push(`file '${path.resolve(dir, `a_${f}.jpg`)}'\nduration ${(Math.min(N, total - f) / 30).toFixed(4)}`);
fs.writeFileSync(path.join(dir, "list.txt"), list.join("\n") + "\n");
const mix = path.join("work", name, "audio", "mix.wav"), out = path.join("out", name, "animatic.mp4");
const a = ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", path.join(dir, "list.txt")];
if (fs.existsSync(mix)) a.push("-i", mix, "-map", "0:v:0", "-map", "1:a:0", "-c:a", "aac", "-b:a", "192k");
a.push("-vf", "fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2", "-c:v", "libx264", "-crf", "20", "-pix_fmt", "yuv420p", "-t", String(total / 30), "-movflags", "+faststart", out);
const r = spawnSync("ffmpeg", a, { stdio: "inherit" });
if (r.status) process.exit(r.status);
console.log("wrote", out);
