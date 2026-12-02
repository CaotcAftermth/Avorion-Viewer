import { parseArgs } from "node:util";
import { spawn, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { basename, dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  copyFile,
  readFile,
  writeFile,
  stat,
  mkdir,
  rename,
  unlink,
  readdir,
} from "node:fs/promises";
import { bundle } from "@remotion/bundler";
import { renderMedia, selectComposition } from "@remotion/renderer";
import ffmpeg from "ffmpeg-static";
import probe from "ffprobe-static";
import { capture } from "./capture.mjs";
import { captureWorkshop } from "./workshop.mjs";

process.chdir(dirname(fileURLToPath(import.meta.url)));
const { values: args } = parseArgs({
  options: {
    config: { type: "string", default: "launch.json" },
    scene: { type: "string" },
    preview: { type: "boolean" },
    sample: { type: "boolean" },
    "compose-only": { type: "boolean" },
  },
});
const config = JSON.parse(await readFile(args.config, "utf8"));
const ids = config.scenes.map((s) => s.id);
if (
  new Set(ids).size !== 6 ||
  !["opening", "explore", "customize", "create", "share", "closing"].every(
    (id) => ids.includes(id),
  )
)
  throw Error("Specify all six unique scenes.");
if (config.scenes.some((s) => !Number.isFinite(s.seconds) || s.seconds < 0.5))
  throw Error("Each scene must last at least half a second.");
if (args.scene && !ids.includes(args.scene))
  throw Error("Unknown scene " + args.scene);
if (args.sample && (args.scene || args.preview))
  throw Error("Use --sample by itself.");
const profile = basename(args.config)
  .replace(/\.json$/, "")
  .replace(/[^a-z0-9_-]/gi, "-");
const folder = profile,
  plates = join("public", folder),
  out = join("out", profile);
await mkdir(plates, { recursive: true });
await mkdir(out, { recursive: true });
const sumFrames = (list) =>
  list.reduce((sum, s) => sum + Math.round(s.seconds * 60), 0);
const nframes = sumFrames(config.scenes);
function ff(args) {
  return new Promise((resolve, reject) => {
    const p = spawn(
      ffmpeg,
      ["-hide_banner", "-loglevel", "error", "-y", ...args],
      { stdio: "inherit", windowsHide: true },
    );
    p.on("error", reject);
    p.on("exit", (code) =>
      code === 0 ? resolve() : reject(Error("FFmpeg exited " + code)),
    );
  });
}
function verify(file, w, h, frames) {
  const data = JSON.parse(
    execFileSync(
      probe.path,
      ["-v", "error", "-show_streams", "-show_format", "-of", "json", file],
      { encoding: "utf8" },
    ),
  );
  const v = data.streams[0];
  if (
    data.streams.length !== 1 ||
    v.codec_name !== "h264" ||
    v.pix_fmt !== "yuv420p" ||
    v.width !== w ||
    v.height !== h ||
    v.avg_frame_rate !== "60/1" ||
    Number(v.nb_frames) !== frames
  )
    throw Error("Verification failed for " + file);
  return {
    file,
    width: w,
    height: h,
    frames,
    seconds: Number(data.format.duration),
    bytes: Number(data.format.size),
    codec: v.codec_name,
    fps: 60,
  };
}
const fingerprint = createHash("sha256").update(
  JSON.stringify([
    config.ship,
    config.shipName,
    config.turretName,
    config.component,
    config.paint,
    config.camera,
    config.turretSocket,
    config.scenes.map((s) => [s.id, s.seconds]),
    process.env.AVORION_TEXTURE_DIR || config.textures,
    config.workshop,
  ]),
);
for (const file of [
  config.ship,
  config.turret,
  ...(config.component.file ? [config.component.file] : []),
  "stage.js",
  "capture.mjs",
  "server.mjs",
  "workshop.mjs",
])
  fingerprint.update(await readFile(file));
for (const file of [
  config.workshop.exportStill,
  config.workshop.modelStill,
  config.workshop.workshopStill,
  ...(config.workshop.views || []),
])
  fingerprint.update(await readFile(file));
const sourceVersion = await readFile("../../src/version.js");
fingerprint.update(sourceVersion);
const textureRoot = process.env.AVORION_TEXTURE_DIR || config.textures;
for (const name of (await readdir(textureRoot))
  .filter((n) => /\.(png|bmp|jpe?g|webp)$/i.test(n))
  .sort()) {
  const info = await stat(join(textureRoot, name));
  fingerprint.update(JSON.stringify([name, info.size, info.mtimeMs]));
}
const key = fingerprint.digest("hex"),
  signature = join(plates, "inputs.sha256");
const previous = await readFile(signature, "utf8").catch(() => null);
if (previous && previous !== key) {
  if (args["compose-only"])
    throw Error(
      "Capture inputs changed. Run without --compose-only to capture the new inputs.",
    );
  const source = resolve(plates),
    archive = resolve(".cache", profile + "-" + Date.now());
  if (
    dirname(source) !== resolve("public") ||
    dirname(archive) !== resolve(".cache")
  )
    throw Error("Unexpected cache path");
  await mkdir(".cache", { recursive: true });
  await rename(source, archive);
  await mkdir(plates);
}
await writeFile(signature, key);
await copyFile(
  config.brand.emblem || "../../favicon.svg",
  join(plates, "brand.svg"),
);
const chosen = args.sample
  ? ["opening", "explore"]
  : args.scene
    ? [args.scene]
    : ids;
if (!args["compose-only"] && chosen.some((id) => id !== "closing")) {
  await capture(config, plates, chosen, args.sample);
  if (chosen.includes("share") && !config.workshop.views?.length)
    await captureWorkshop(config, plates);
}
const compatible = ["-an", "-pix_fmt", "yuv420p", "-movflags", "+faststart"];
if (args.sample) {
  const sample = join(out, "capture-sample-4k.mp4");
  await ff([
    "-framerate",
    "60",
    "-i",
    join(plates, "opening/%04d.jpg"),
    "-framerate",
    "60",
    "-i",
    join(plates, "explore/%04d.jpg"),
    "-filter_complex",
    "[0:v]trim=end_frame=12,setpts=PTS-STARTPTS[a];[1:v]trim=end_frame=12,setpts=PTS-STARTPTS,pad=3840:2160:0:(oh-ih)/2[b];[a][b]concat=n=2:v=1:a=0,setsar=1[v]",
    "-map",
    "[v]",
    "-c:v",
    "libx264",
    "-crf",
    "15",
    ...compatible,
    sample,
  ]);
  console.log(verify(sample, 3840, 2160, 24));
  process.exit(0);
}
const result = await bundle({ entryPoint: resolve("composition.jsx") });
const only = args.scene || null,
  renderId = only || "Launch";
const shareMode = await stat(
  join(plates, "workshop-live", "complete.json"),
).then(
  () => true,
  () => false,
);
const inputProps = {
  config: { ...config, workshop: { ...config.workshop, live: shareMode } },
  folder,
  only,
};
const browserExecutable =
  process.env.REMOTION_BROWSER_EXECUTABLE ||
  (process.platform === "win32"
    ? "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe"
    : undefined);
const composition = await selectComposition({
  serveUrl: result,
  id: renderId,
  inputProps,
  browserExecutable,
});
const scale = args.preview ? 1 / 3 : 1;
const file = join(
  out,
  args.preview || only ? renderId + "-preview.mp4" : "Avorion-Viewer-4K.mp4",
);
const temp = file.replace(/\.mp4$/, ".partial.mp4");
let logged = -1;
await renderMedia({
  serveUrl: result,
  composition,
  codec: "h264",
  outputLocation: temp,
  inputProps,
  browserExecutable,
  concurrency: 3,
  scale,
  crf: args.preview ? 18 : 14,
  colorSpace: "bt709",
  pixelFormat: "yuv420p",
  imageFormat: "jpeg",
  jpegQuality: 97,
  muted: true,
  x264Preset: "fast",
  onProgress: ({ progress }) => {
    const step = Math.floor(progress * 10);
    if (step !== logged) {
      console.log("Composition " + step * 10 + "%");
      logged = step;
    }
  },
});
const reports = [
  verify(
    temp,
    Math.round(3840 * scale),
    Math.round(2160 * scale),
    composition.durationInFrames,
  ),
];
await rename(temp, file);
reports[0].file = file;
if (!args.preview && !only) {
  const hd = join(out, "Avorion-Viewer-1080p.mp4"),
    discord = join(out, "Avorion-Viewer-Discord.mp4");
  await ff([
    "-i",
    file,
    "-vf",
    "scale=1920:1080:flags=lanczos",
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-crf",
    "17",
    ...compatible,
    hd,
  ]);
  reports.push(verify(hd, 1920, 1080, nframes));
  const rate = Math.floor((config.discordBytes * 8 * 0.95) / (nframes / 60)),
    log = resolve(out, "discord-pass");
  const mobile = [
    "-i",
    file,
    "-vf",
    "scale=1280:720:flags=lanczos",
    "-c:v",
    "libx264",
    "-preset",
    "fast",
    "-b:v",
    String(rate),
    "-passlogfile",
    log,
  ];
  await ff([...mobile, "-pass", "1", "-an", "-f", "null", "-"]);
  await ff([...mobile, "-pass", "2", ...compatible, discord]);
  for (const suffix of ["-0.log", "-0.log.mbtree"])
    await unlink(log + suffix).catch(() => {});
  const check = verify(discord, 1280, 720, nframes);
  if (check.bytes > config.discordBytes)
    throw Error("Discord file exceeds the configured byte target");
  reports.push(check);
  const previews = join(out, "scene-previews");
  await mkdir(previews, { recursive: true });
  let frame = 0;
  for (const scene of config.scenes) {
    const count = Math.round(scene.seconds * 60),
      clip = join(previews, scene.id + ".mp4");
    await ff([
      "-ss",
      (frame / 60).toFixed(8),
      "-i",
      hd,
      "-frames:v",
      String(count),
      "-vf",
      "scale=1280:720:flags=lanczos",
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "18",
      ...compatible,
      clip,
    ]);
    reports.push(verify(clip, 1280, 720, count));
    frame += count;
  }
  let start = 0;
  const posterFrames = config.scenes.map((scene) => {
    const count = Math.round(scene.seconds * 60),
      position =
        { customize: 0.56, create: 0.82, share: 0.88 }[scene.id] ?? 0.52;
    const selected = start + Math.floor(position * count);
    start += count;
    return "eq(n," + selected + ")";
  });
  await ff([
    "-i",
    hd,
    "-vf",
    "select='" +
      posterFrames.join("+") +
      "',scale=640:360,tile=2x3:padding=6:color=0x080e18",
    "-frames:v",
    "1",
    "-q:v",
    "2",
    join(previews, "contact-sheet.jpg"),
  ]);
  await writeFile(
    join(out, "verification.json"),
    JSON.stringify(reports, null, 2),
  );
}
console.table(reports);
