import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const FPS = 30;
const PAD = 0.8;

const SCENES = [
  { id: "knowledge", audio: "film-audio/scene-1.mp3", min: 6.6 },
  { id: "math", audio: "film-audio/scene-2.mp3", min: 5.2 },
  { id: "hidden", audio: "film-audio/scene-4.mp3", min: 6.6 },
  { id: "night", audio: "film-audio/scene-5.mp3", min: 5.8 },
  { id: "clarity", audio: "film-audio/scene-6.mp3", min: 8.2 },
  { id: "fix", audio: "film-audio/scene-7.mp3", min: 7.2 },
  { id: "relief", audio: "film-audio/scene-8.mp3", min: 5.8 },
  { id: "end", audio: "film-audio/scene-9.mp3", min: 7.0 },
];

function duration(file: string): number {
  return Number.parseFloat(
    execFileSync("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "default=noprint_wrappers=1:nokey=1",
      file,
    ]).toString(),
  );
}

const scenes = SCENES.map((scene) => {
  const seconds = Math.max(scene.min, duration(path.resolve("video/public", scene.audio)) + PAD);
  return {
    id: scene.id,
    audio: scene.audio,
    durationInFrames: Math.ceil(seconds * FPS),
  };
});

const totalFrames = scenes.reduce((total, scene) => total + scene.durationInFrames, 0);
mkdirSync(path.resolve("video/film"), { recursive: true });
writeFileSync(
  path.resolve("video/film/timing-light.json"),
  JSON.stringify({ fps: FPS, totalFrames, scenes }, null, 2),
);
console.log(`light film: ${scenes.length} scenes, ${(totalFrames / FPS).toFixed(2)}s`);
