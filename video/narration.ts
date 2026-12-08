import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { config } from "dotenv";
import { STORY } from "./story";

config({ path: ".env.local" });

const FPS = 30;
const VOICE_ID = "21m00Tcm4TlvDq8ikWAM"; // Rachel: calm, precise narration
const MODEL = "elevenlabs/eleven-v4";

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

async function main() {
  const outDir = path.resolve("video/public/audio");
  mkdirSync(outDir, { recursive: true });
  mkdirSync(path.resolve("artifacts"), { recursive: true });

  const ttsKey = process.env.AI_GATEWAY_TTS_API_KEY ?? process.env.AI_GATEWAY_API_KEY;
  if (!ttsKey) throw new Error("AI_GATEWAY_TTS_API_KEY or AI_GATEWAY_API_KEY is required");
  process.env.AI_GATEWAY_API_KEY = ttsKey;

  const { generateSpeech } = await import("ai");

  const timing = {
    fps: FPS,
    scenes: [] as {
      id: string;
      title: string;
      text: string;
      audio: string;
      audioSeconds: number;
      durationInFrames: number;
    }[],
    totalFrames: 0,
  };

  for (const [index, scene] of STORY.entries()) {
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
      "atempo=1.12,loudnorm=I=-16:TP=-1.5:LRA=11",
      "-ar",
      "48000",
      "-codec:a",
      "libmp3lame",
      "-b:a",
      "128k",
      mp3,
    ]);
    const audioSeconds = durationSeconds(mp3);
    const seconds = Math.max(scene.minSeconds, audioSeconds + 0.15);
    const durationInFrames = Math.ceil(seconds * FPS);
    timing.scenes.push({
      id: scene.id,
      title: scene.title,
      text: scene.narration,
      audio: `audio/scene-${index + 1}.mp3`,
      audioSeconds,
      durationInFrames,
    });
    timing.totalFrames += durationInFrames;
    console.log(`${scene.id}: ${audioSeconds.toFixed(2)}s narration -> ${seconds.toFixed(2)}s scene`);
  }

  writeFileSync(path.resolve("video/timing.json"), JSON.stringify(timing, null, 2));
  writeFileSync(
    path.resolve("artifacts/margin-narration.md"),
    `# Margin demo narration\n\nVoice: ElevenLabs v4 (Rachel) via Vercel AI Gateway.\n\n${STORY.map(
      (scene, index) => `## Scene ${index + 1} — ${scene.title}\n\n${scene.narration}`,
    ).join("\n\n")}\n`,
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
  writeFileSync(path.resolve("artifacts/margin-demo.srt"), srt);

  console.log(
    `Narration ready: ${(timing.totalFrames / FPS).toFixed(1)}s across ${timing.scenes.length} scenes`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
