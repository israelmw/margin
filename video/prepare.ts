import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

const CLIPS: Record<string, number> = {
  product: 10,
  inbox: 6,
  investigation: 14,
  decision: 8,
  durable: 8,
  execution: 7,
  verified: 9,
  schedule: 8,
};
const dir = path.resolve("video/public/clips");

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

for (const [name, tail] of Object.entries(CLIPS)) {
  const input = path.join(dir, `${name}.webm`);
  if (!existsSync(input)) {
    console.log(`skip ${name} (no recording)`);
    continue;
  }
  const output = path.join(dir, `${name}.mp4`);
  const total = duration(input);
  const start = Math.max(0, total - tail);
  const loop = total < tail;
  const args = ["-y", "-v", "error"];
  if (loop) args.push("-stream_loop", "-1");
  args.push(
    "-ss",
    String(start),
    "-i",
    input,
    "-t",
    String(tail),
    "-vf",
    "scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,fps=30",
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-crf",
    "20",
    "-pix_fmt",
    "yuv420p",
    "-an",
    output,
  );
  execFileSync("ffmpeg", args);
  console.log(`${name}: ${total.toFixed(1)}s -> ${tail}s`);
}
