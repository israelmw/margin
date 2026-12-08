import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import path from "node:path";

function probe(file: string) {
  return JSON.parse(
    execFileSync("ffprobe", [
      "-v",
      "error",
      "-show_streams",
      "-show_format",
      "-of",
      "json",
      file,
    ]).toString(),
  );
}

const file = path.resolve("artifacts/margin-demo.mp4");
if (!existsSync(file)) {
  console.error("Missing artifacts/margin-demo.mp4");
  process.exit(1);
}

const info = probe(file);
const video = info.streams.find((stream: { codec_type: string }) => stream.codec_type === "video");
const audio = info.streams.find((stream: { codec_type: string }) => stream.codec_type === "audio");
const duration = Number.parseFloat(info.format.duration);
const [fpsNumerator, fpsDenominator] = video.r_frame_rate.split("/");
const fps = Number(fpsNumerator) / Number(fpsDenominator || 1);

const checks = {
  codec: video.codec_name === "h264",
  width: video.width === 1920,
  height: video.height === 1080,
  fps: Math.abs(fps - 30) < 0.01,
  duration: duration >= 75 && duration <= 105,
  audio: Boolean(audio),
  thumbnail: existsSync(path.resolve("artifacts/margin-thumbnail.png")),
  captions: existsSync(path.resolve("artifacts/margin-demo.srt")),
  narration: existsSync(path.resolve("artifacts/margin-narration.md")),
};

console.log(
  JSON.stringify(
    {
      file,
      bytes: statSync(file).size,
      durationSeconds: duration,
      video: { codec: video.codec_name, width: video.width, height: video.height, fps },
      audio: audio ? { codec: audio.codec_name, channels: audio.channels } : null,
      checks,
    },
    null,
    2,
  ),
);

if (Object.values(checks).some((value) => !value)) process.exit(1);
