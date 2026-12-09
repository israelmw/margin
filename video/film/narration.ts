import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { config } from "dotenv";
import { FILM } from "./story";

config({ path: ".env.local" });

const FPS = 30;
const VOICE_ID = "21m00Tcm4TlvDq8ikWAM";
const MODEL = "elevenlabs/eleven-v4";

function durationSeconds(file: string): number {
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

function timestamp(seconds: number): string {
  const ms = Math.round(seconds * 1000);
  const h = String(Math.floor(ms / 3600000)).padStart(2, "0");
  const m = String(Math.floor((ms % 3600000) / 60000)).padStart(2, "0");
  const s = String(Math.floor((ms % 60000) / 1000)).padStart(2, "0");
  const milli = String(ms % 1000).padStart(3, "0");
  return `${h}:${m}:${s},${milli}`;
}

async function main() {
  const outDir = path.resolve("video/public/film-audio");
  mkdirSync(outDir, { recursive: true });
  mkdirSync(path.resolve("artifacts"), { recursive: true });
  const key = process.env.AI_GATEWAY_TTS_API_KEY ?? process.env.AI_GATEWAY_API_KEY;
  if (!key) throw new Error("AI_GATEWAY_TTS_API_KEY is required");
  process.env.AI_GATEWAY_API_KEY = key;
  const { generateSpeech } = await import("ai");

  const timing = {
    fps: FPS,
    scenes: [] as {
      id: string;
      title: string;
      text: string;
      clip?: string;
      audio: string;
      audioSeconds: number;
      durationInFrames: number;
    }[],
    totalFrames: 0,
  };

  for (const [index, scene] of FILM.entries()) {
    const raw = path.join(outDir, `scene-${index + 1}-raw.mp3`);
    const mp3 = path.join(outDir, `scene-${index + 1}.mp3`);
    const result = await generateSpeech({
      model: MODEL,
      text: scene.narration,
      voice: VOICE_ID,
      outputFormat: "mp3",
    });
    writeFileSync(raw, result.audio.uint8Array);
    execFileSync("ffmpeg", [
      "-y",
      "-v",
      "error",
      "-i",
      raw,
      "-af",
      "loudnorm=I=-16:TP=-1.5:LRA=11",
      "-ar",
      "48000",
      "-codec:a",
      "libmp3lame",
      "-b:a",
      "128k",
      mp3,
    ]);
    const audioSeconds = durationSeconds(mp3);
    const seconds = Math.max(scene.minSeconds, audioSeconds + 0.7);
    const durationInFrames = Math.ceil(seconds * FPS);
    timing.scenes.push({
      id: scene.id,
      title: scene.title,
      text: scene.narration,
      clip: scene.clip,
      audio: `film-audio/scene-${index + 1}.mp3`,
      audioSeconds,
      durationInFrames,
    });
    timing.totalFrames += durationInFrames;
    console.log(`${scene.id}: ${audioSeconds.toFixed(2)}s -> ${seconds.toFixed(2)}s`);
  }

  writeFileSync(path.resolve("video/film/timing.json"), JSON.stringify(timing, null, 2));
  writeFileSync(
    path.resolve("artifacts/margin-film-narration.md"),
    `# Margin — What the invoice doesn't say\n\nVoice: ElevenLabs v4 (Rachel) via Vercel AI Gateway.\n\n${FILM.map(
      (scene, index) => `## Scene ${index + 1} — ${scene.title}\n\n${scene.narration}`,
    ).join("\n\n")}\n`,
  );

  let elapsed = 0;
  const srt = timing.scenes
    .map((scene, index) => {
      const start = elapsed;
      elapsed += scene.durationInFrames / FPS;
      return `${index + 1}\n${timestamp(start)} --> ${timestamp(elapsed)}\n${scene.text}\n`;
    })
    .join("\n");
  writeFileSync(path.resolve("artifacts/margin-film.srt"), srt);
  console.log(`Film narration ready: ${(timing.totalFrames / FPS).toFixed(1)}s`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
