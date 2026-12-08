import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

export const SCENES = [
  {
    id: "opening",
    minSeconds: 8,
    text: "Commerce platforms tell you how much you sell. But that doesn't mean you know how much you're actually making.",
  },
  {
    id: "apparent-profit",
    minSeconds: 10,
    text: "This product looks incredibly profitable. Until you look at its real costs.",
  },
  {
    id: "investigation",
    minSeconds: 13,
    text: "When a supplier invoice arrives, Margin's agents automatically investigate costs across your commerce systems.",
  },
  {
    id: "real-cost",
    minSeconds: 12,
    text: "After freight, duties, payment fees, shipping, and advertising, this twenty-five-dollar product contributes just one dollar.",
  },
  {
    id: "approval",
    minSeconds: 12,
    text: "Margin identifies the problem, calculates corrective actions, and waits for your approval.",
  },
  {
    id: "execution",
    minSeconds: 13,
    text: "Once approved, its durable workflow resumes, applies the changes, and verifies them directly against your connected systems.",
  },
  {
    id: "continuous",
    minSeconds: 11,
    text: "Powered by eve, Margin doesn't just analyze your business. It continuously works to protect its profitability.",
  },
  {
    id: "closing",
    minSeconds: 10,
    text: "Margin. Know what every product really costs. Protect every dollar of profit.",
  },
];

const FPS = 30;
const outDir = path.resolve("video/public/audio");
mkdirSync(outDir, { recursive: true });

function durationSeconds(file: string): number {
  const output = execFileSync("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    file,
  ]).toString();
  return Number.parseFloat(output.trim());
}

const timing = {
  fps: FPS,
  scenes: [] as {
    id: string;
    text: string;
    audio: string;
    audioSeconds: number;
    durationInFrames: number;
  }[],
  totalFrames: 0,
};

for (const [index, scene] of SCENES.entries()) {
  const aiff = path.join(outDir, `scene-${index + 1}.aiff`);
  const mp3 = path.join(outDir, `scene-${index + 1}.mp3`);
  execFileSync("say", ["-v", "Samantha", "-o", aiff, scene.text]);
  execFileSync("ffmpeg", ["-y", "-v", "error", "-i", aiff, "-codec:a", "libmp3lame", "-q:a", "4", mp3]);
  const audioSeconds = durationSeconds(mp3);
  const seconds = Math.max(scene.minSeconds, audioSeconds + 0.8);
  const durationInFrames = Math.ceil(seconds * FPS);
  timing.scenes.push({
    id: scene.id,
    text: scene.text,
    audio: `audio/scene-${index + 1}.mp3`,
    audioSeconds,
    durationInFrames,
  });
  timing.totalFrames += durationInFrames;
}

writeFileSync(path.resolve("video/timing.json"), JSON.stringify(timing, null, 2));
writeFileSync(
  path.resolve("artifacts/margin-narration.md"),
  `# Margin demo narration\n\n${SCENES.map((scene, index) => `## Scene ${index + 1}\n\n${scene.text}`).join("\n\n")}\n`,
);

const toTimestamp = (seconds: number) => {
  const ms = Math.round(seconds * 1000);
  const h = String(Math.floor(ms / 3600000)).padStart(2, "0");
  const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, "0");
  const s = String(Math.floor((ms % 60000) / 1000)).padStart(2, "0");
  const milli = String(ms % 1000).padStart(3, "0");
  return `${h}:${m}:${s},${milli}`;
};

let elapsed = 0;
const srt = timing.scenes
  .map((scene, index) => {
    const start = elapsed;
    elapsed += scene.durationInFrames / FPS;
    return `${index + 1}\n${toTimestamp(start)} --> ${toTimestamp(elapsed)}\n${scene.text}\n`;
  })
  .join("\n");
mkdirSync(path.resolve("artifacts"), { recursive: true });
writeFileSync(path.resolve("artifacts/margin-demo.srt"), srt);

console.log(
  `Narration ready: ${(timing.totalFrames / FPS).toFixed(1)}s across ${timing.scenes.length} scenes`,
);
